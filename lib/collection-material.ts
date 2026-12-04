import {createHash} from 'node:crypto';
import type {database} from './supabase';
import {ApiError,bookmarkId} from './knowledge-api';
import {exportSourceUrl,normalizedTag,type CollectionScope,type ExportBundle} from './bookmark-export';
import {canonical,identify} from './urls';
type DB=Awaited<ReturnType<typeof database>>;
type Row={id:string;title:string;title_edited_at:string|null;original_url:string;canonical_url:string;tags:string[];summary:string;ai_summary:string;source_hash:string|null;status:string;record_type:string;content?:string;notes?:string;attributes?:Record<string,unknown>};
export function collectionScope(value:unknown,items=true):CollectionScope{const s=value as CollectionScope;if(s?.kind==='all')return{kind:'all'};if(s?.kind==='tag'&&typeof s.key==='string'&&s.key.length<=200&&(s.key==='untagged'||s.key.startsWith('tag:')))return{kind:'tag',key:s.key};if(items&&s?.kind==='items'&&Array.isArray(s.ids)&&s.ids.length&&s.ids.length<=10000)return{kind:'items',ids:[...new Set(s.ids.map(bookmarkId))]};throw new ApiError(400,'请选择整个星群或一个组别');}
export async function collectionRows(db:DB,userId:string,full=false,notes=false,selected?:string[]){
 const rows:Row[]=[];let bytes=0;
 const fields='id,title,title_edited_at,original_url,canonical_url,tags,summary,ai_summary,source_hash,status,record_type,attributes'+(full?',content':'')+(notes?',notes':'');
 const collect=(data:Row[])=>{rows.push(...data);bytes+=Buffer.byteLength(JSON.stringify(data));if(rows.length>10000||bytes>64*1024*1024)throw new ApiError(413,'资料量超过单次处理范围，请选择一个组别');};
 if(selected){for(let at=0;at<selected.length;at+=100){const{data,error}=await db.from('bookmarks').select(fields).eq('user_id',userId).is('deleted_at',null).in('id',selected.slice(at,at+100)).order('id').returns<Row[]>();if(error)throw error;collect(data||[]);}return rows;}
 for(let offset=0;offset<=10000;offset+=500){const{data,error}=await db.from('bookmarks').select(fields).eq('user_id',userId).is('deleted_at',null).order('id').range(offset,offset+499).returns<Row[]>();if(error)throw error;collect(data||[]);if(!data||data.length<500)break;}return rows;
}
export function collectionGroups(rows:Row[]){const map=new Map<string,{key:string;label:string;count:number}>();for(const row of rows){const tags=[...new Map((row.tags||[]).map(t=>t.trim()).filter(Boolean).map(tag=>[normalizedTag(tag),tag])).values()];for(const tag of tags.length?tags:['']){const key=tag?normalizedTag(tag):'untagged',entry=map.get(key)||{key,label:tag||'未分类',count:0};entry.count++;map.set(key,entry);}}return[...map.values()].sort((a,b)=>b.count-a.count);}
export function scopeRows(rows:Row[],scope:CollectionScope){if(scope.kind==='all')return rows;if(scope.kind==='tag')return rows.filter(row=>scope.key==='untagged'?!(row.tags||[]).some(t=>t.trim()):(row.tags||[]).some(tag=>normalizedTag(tag)===scope.key));const set=new Set(scope.ids),selected=rows.filter(r=>set.has(r.id));if(selected.length!==set.size)throw new ApiError(404,'所选芝士已被移除或不可访问');return scope.ids.map(id=>selected.find(row=>row.id===id)!);}
export async function collectionMaterial(db:DB,userId:string,scope:CollectionScope,includeNotes:boolean){
 const chosen=scope.kind==='items'?scope.ids:scope.kind==='tag'?scopeRows(await collectionRows(db,userId),scope).map(row=>row.id):undefined;
 const rows=scopeRows(await collectionRows(db,userId,true,includeNotes,chosen),scope);if(chosen&&rows.length!==chosen.length)throw new ApiError(409,'星群内容已变化，请重新选择');if(!rows.length)throw new ApiError(400,'这个范围还没有芝士');
 const sources=new Map<string,{extracted_content:string;metadata:Record<string,unknown>;truncated:boolean}>();let bytes=0;
 for(let at=0;at<rows.length;at+=100){const batch=rows.slice(at,at+100),hashes=batch.flatMap(r=>r.source_hash?[r.source_hash]:[]);if(!hashes.length)continue;
  for(let offset=0;;offset+=500){const{data,error}=await db.from('bookmark_sources').select('bookmark_id,source_hash,extracted_content,metadata,truncated').eq('user_id',userId).in('bookmark_id',batch.map(r=>r.id)).in('source_hash',hashes).order('id').range(offset,offset+499);if(error)throw error;for(const source of data||[])if(batch.some(r=>r.id===source.bookmark_id&&r.source_hash===source.source_hash)){sources.set(source.bookmark_id,source);bytes+=Buffer.byteLength(source.extracted_content||'');if(bytes>64*1024*1024)throw new ApiError(413,'正文过大，请选择一个组别');}if(!data||data.length<500)break;}
 }
 const warnings:string[]=[];
 const items=rows.map((r,index)=>{const source=sources.get(r.id),content=source?.extracted_content||r.content||'',level=String(source?.metadata?.capture_level||r.attributes?.capture_level||''),personal=r.record_type!=='web',url=personal?undefined:exportSourceUrl(r.original_url);let key:string|undefined;if(url){try{key=canonical(new URL(exportSourceUrl(r.canonical_url)||url));}catch{key=canonical(new URL(url));}}
  if(!content)warnings.push('['+(index+1)+'] 尚无已保存正文。');if(source?.truncated)warnings.push('['+(index+1)+'] 来源存档已截断。');
  const scope=level.startsWith('homepage')?'网站首页资料':/^video_(description_partial|metadata_only)$/.test(level)?'视频简介或元信息，尚无字幕或转写':source?.truncated||r.status==='limited'?'部分读取的资料':'当前已保存资料';
  return{id:'item-'+(index+1),title:r.title,originalTitle:typeof source?.metadata?.title==='string'?source.metadata.title:undefined,url,tags:r.tags||[],summary:r.ai_summary||r.summary||'',summaryKind:r.ai_summary?'ai' as const:'source' as const,sourceSummary:r.summary||'',original:content,notes:includeNotes?r.notes||'':undefined,scope:(personal?'个人记录；':'')+scope,recordType:r.record_type||'web',canonical:key,platform:url?identify(new URL(url)):'web',hash:content?createHash('sha256').update(content).digest('hex'):undefined,captureLevel:level,titleEdited:Boolean(r.title_edited_at)};});
 const ids=new Map(rows.map((row,index)=>[row.id,items[index].id])),relations:NonNullable<ExportBundle['relations']>=[];
 for(let at=0;at<rows.length;at+=100)for(let offset=0;;offset+=500){const{data,error}=await db.from('bookmark_edges').select('source_id,target_id,score,kind').eq('user_id',userId).in('source_id',rows.slice(at,at+100).map(r=>r.id)).order('source_id').order('target_id').range(offset,offset+499);if(error)throw error;for(const edge of data||[]){const source=ids.get(edge.source_id),target=ids.get(edge.target_id);if(source&&target)relations.push({source,target,score:edge.score,kind:edge.kind});}if(!data||data.length<500)break;}
 const bundle:ExportBundle={items,warnings,relations};if(Buffer.byteLength(JSON.stringify(bundle))>64*1024*1024)throw new ApiError(413,'资料过大，请选择一个组别');return bundle;
}
