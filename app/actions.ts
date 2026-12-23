'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import { after } from 'next/server';
import { database } from '@/lib/supabase';
import { canonical, identify, pastedUrl, webUrl } from '@/lib/urls';
import {bookmarkDisplayTitle} from '@/lib/display-title';
import {explainSearchMatch,type SearchMatch} from '@/lib/search-match';
import {bookmarkSearchQuery} from '@/lib/bookmark-search';
import { embed } from '@/lib/ai';
import { siteAiConfig } from '@/lib/site-ai';

type State = { error?: string; ok?: boolean };
type CaptureState = State & { quotaReached?:boolean; trashed?:boolean; duplicate?: boolean; id?: string };
import { runKnowledgeJobs } from '@/lib/knowledge-jobs';

async function authenticated() {
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  if (!user) redirect('/login');
  return db;
}


export async function saveBookmark(_state: CaptureState, form: FormData): Promise<CaptureState> {
  const db = await authenticated();
  let url: URL;
  try { url = pastedUrl(String(form.get('url') ?? '').slice(0, 8000)); }
  catch { return { error: '这段文字里还没找到链接，请检查后再试。' }; }
  const result=await insertBookmark(db,url);
  if(result.ok)await refreshBookmarks(db);
  return result;
}

async function insertBookmark(db:Awaited<ReturnType<typeof authenticated>>,url:URL):Promise<CaptureState>{
  const {data:allowed,error:quotaError}=await db.rpc('consume_knowledge_quota',{action_key:'capture'});
  if(quotaError)return {error:'收藏服务暂不可用，请稍后重试。'};
  if(!allowed)return {quotaReached:true,error:'今日收藏次数已达 200 次，请明天再试。'};
  const key = canonical(url);
  const { data: inserted, error } = await db.from('bookmarks').upsert({
    original_url: url.href, canonical_url: key, platform: identify(url), title: url.hostname,
  }, { onConflict: 'user_id,canonical_url', ignoreDuplicates: true }).select('id').maybeSingle();
  if (error) return { error: '暂时无法保存，请重试。' };

  let id = inserted?.id;
  if (!id) {
    const { data: existing } = await db.from('bookmarks').select('id,deleted_at').eq('canonical_url', key).maybeSingle();
    if (!existing) return { error: '暂时无法确认收藏，请重试。' };
    if(existing.deleted_at)return {id:existing.id,error:'这条芝士在回收站中',trashed:true};
    id = existing.id;
  }
  const bookmarkId = id;
  return { ok: true, duplicate: !inserted, id: bookmarkId };
}

async function refreshBookmarks(db:Awaited<ReturnType<typeof authenticated>>){
  const {data:{user}}=await db.auth.getUser();
  if(user)after(async()=>{try{await runKnowledgeJobs(user.id);}catch{console.error('Saved link is queued; immediate worker unavailable');}});
  revalidatePath('/');
  revalidatePath('/network');
}

export async function retryBookmark(_state: State, form: FormData): Promise<State> {
  const db = await authenticated();
  try {
    const {data:retried,error}=await db.rpc('retry_own_bookmark',{bookmark_id:String(form.get('id')??'')});
    if(error||!retried)return {error:'任务正在处理或收藏不存在。'};
    const {data:{user}}=await db.auth.getUser();
    if(user)after(async()=>{await runKnowledgeJobs(user.id);});
    revalidatePath('/');
    revalidatePath('/network');
    return { ok: true };
  } catch {
    return { error: '处理失败，请稍后重试。' };
  }
}

export type WorkspaceResult = {
  results?:CaptureState[];
  trashed?:boolean;
  kind?: 'save' | 'search';
  ok?: boolean;
  id?: string;
  duplicate?: boolean;
  error?: string;
  query?: string;
  searchMode?: 'semantic' | 'keyword';
  searchReasons?:Record<string,SearchMatch>;
  bookmarks?: import('@/lib/knowledge-network').NetworkBookmark[];
  edges?: import('@/lib/knowledge-network').NetworkEdge[];
};

export async function submitWorkspace(_state: WorkspaceResult, form: FormData): Promise<WorkspaceResult> {
  const links=form.getAll('links');
  if(links.length){
    if(links.length>5)return {kind:'save',error:'单次请求最多 5 条链接'};
    const db=await authenticated();
    const results=await Promise.all(links.map(async (value):Promise<CaptureState>=>{
      let url:URL;
      try{url=webUrl(String(value));}catch{return {error:'链接无效'};}
      try{return await insertBookmark(db,url);}catch{return {error:'暂时无法保存，请重试。'};}
    }));
    if(results.some(item=>item.ok))await refreshBookmarks(db);
    return {kind:'save',results};
  }
  const { workspaceIntent } = await import('@/lib/workspace-input');
  const intent = workspaceIntent(String(form.get('url') ?? '').slice(0, 8000));
  if (intent.kind === 'save') {
    const capture = new FormData();
    capture.set('url', intent.value);
    return { ...await saveBookmark({}, capture), kind: 'save' };
  }
  const query = intent.value;
  if (!query || query.length > 240) return { kind: 'search', error: '搜索内容请控制在 240 字以内。' };
  const db = await authenticated();
  const config = await siteAiConfig().catch(() => null);
  const vector = config?.embedding ? await embed(query, config.embedding,1800).catch(() => null) : null;
  const expandedQuery=bookmarkSearchQuery(query);
  const { data, error } = await db.rpc('search_bookmarks_v2', {
    query_text: expandedQuery, query_embedding: vector ? JSON.stringify(vector) : null, query_space:config?.embedding?.space||'openai:text-embedding-3-small:1536',
  });
  if (error) return { kind: 'search', error: '这次没能完成搜索，请稍后再试。' };
  const ids = (data ?? []).map((item: { id: string }) => item.id);
  if (!ids.length) return { kind: 'search', ok: true, query, searchMode: vector ? 'semantic' : 'keyword', bookmarks: [], edges: [] };
  const { data: rows, error: readError } = await db.from('bookmarks')
    .select('id,title,title_edited_at,original_url,final_url,platform,summary,ai_summary,tags,status,source_hash,record_type,attributes,content,notes,canonical_url').is('deleted_at',null).in('id', ids);
  if (readError) return { kind: 'search', error: '搜索结果暂时没能加载，请再试一次。' };
  const annotations=new Map<string,string>();
  // Only keep a single matching comment per record, never a thread of private notes.
  const pending=new Set<string>(ids);
  for(let offset=0;;offset+=500){
    const page=await db.from('bookmark_annotations').select('bookmark_id,comment').in('bookmark_id',ids).is('deleted_at',null).order('id').range(offset,offset+499);
    if(page.error||!page.data?.length)break;
    for(const a of page.data){
      if(!pending.has(a.bookmark_id))continue;
      const hit=explainSearchMatch({title:'',tags:[],summary:null,ai_summary:null,annotation:a.comment},query,expandedQuery);
      if(hit.field==='阅读批注'){annotations.set(a.bookmark_id,a.comment);pending.delete(a.bookmark_id);}
    }
    if(!pending.size||page.data.length<500)break;
  }
  const searchReasons:Record<string,SearchMatch>={};
  const bookmarks = ids.flatMap((id: string) => {const row=(rows??[]).find(item=>item.id===id);if(!row)return[];searchReasons[id]=explainSearchMatch({...row,displayTitle:bookmarkDisplayTitle(row),annotation:annotations.get(id)},query,expandedQuery,Boolean(vector));const {content,notes,canonical_url,...bookmark}=row;return[bookmark];});
  const edges: import('@/lib/knowledge-network').NetworkEdge[] = [];
  const idList = ids.join(',');
  for (let offset = 0; ; offset += 500) {
    const { data: links, error: edgeError } = await db.from('bookmark_edges')
      .select('source_id,target_id,score,kind')
      .or(`source_id.in.(${idList}),target_id.in.(${idList})`)
      .order('source_id').order('target_id').range(offset, offset + 499);
    if (edgeError) return { kind: 'search', error: '关联暂时没能加载，请再试一次。' };
    edges.push(...(links ?? []));
    if (!links || links.length < 500) break;
  }
  return { kind: 'search', ok: true, query, searchMode: vector ? 'semantic' : 'keyword', searchReasons, bookmarks, edges };
}
