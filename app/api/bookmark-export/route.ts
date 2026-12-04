import {apiUser,apiFailure,jsonBody,bookmarkId,ApiError} from '@/lib/knowledge-api';
import {excerpt,exportLimit,exportSourceUrl,type ExportBundle,type ExportItem} from '@/lib/bookmark-export';
type ExportRow={id:string;title:string;original_url:string;tags:unknown;summary:string|null;ai_summary:string|null;source_hash:string|null;status:string;record_type:string|null;content?:string|null;notes?:string|null};
type SourceRow={extracted_content?:string;metadata?:Record<string,unknown>;truncated?:boolean};
/** A preview read only: no public publication, storage writes, AI calls or cross-owner data. */
export async function POST(request:Request){try{
 const {db,user}=await apiUser(request,true),body=await jsonBody(request);
 if(!Array.isArray(body.ids)||!body.ids.length||body.ids.length>exportLimit)throw new ApiError(400,'请选择 1–10 条芝士');
 const ids=[...new Set<string>(body.ids.map(bookmarkId))];
 if(typeof body.includeOriginal!=='boolean'||typeof body.includeNotes!=='boolean')throw new ApiError(400,'导出选项无效');
 const fields='id,title,original_url,tags,summary,ai_summary,source_hash,status,record_type'+(body.includeOriginal?',content':'')+(body.includeNotes?',notes':'');
 const {data:rows,error}=await db.from('bookmarks').select(fields).eq('user_id',user.id).in('id',ids).is('deleted_at',null).returns<ExportRow[]>();
 if(error)throw error;if(!rows||rows.length!==ids.length)throw new ApiError(404,'所选芝士已删除或不可访问，请重新选择');
 const byId=new Map(rows.map(row=>[row.id,row])),warnings:string[]=[],items:ExportItem[]=[];
 for(const [index,id]of ids.entries()){
  const row=byId.get(id)!;let source:SourceRow|null=null;
  if(row.source_hash){const result=await db.from('bookmark_sources').select('metadata,truncated'+(body.includeOriginal?',extracted_content':'')).eq('user_id',user.id).eq('bookmark_id',id).eq('source_hash',row.source_hash).returns<SourceRow[]>().maybeSingle();if(result.error)throw result.error;source=result.data;}
  const title=excerpt(row.title,240),originalTitle=excerpt(source?.metadata?.title,500),summary=excerpt(row.ai_summary||row.summary,1200),original=body.includeOriginal?excerpt(source?.extracted_content||row.content,4000):null,notes=body.includeNotes?excerpt(row.notes,1000):null;
  const label='['+(index+1)+'] '+title.text;
  if(row.status!=='indexed')warnings.push(label+'：资料仍在处理或读取受限，整理摘要可能尚未更新。');
  if(title.truncated)warnings.push(label+'：标题保留前 240 个字符。');
  if(originalTitle.truncated)warnings.push(label+'：原标题保留前 500 个字符。');
  if(source?.truncated)warnings.push(label+'：来源存档已截断，仅供部分参考。');
  if(summary.truncated)warnings.push(label+'：摘要保留前 1,200 个字符。');
  if(original?.truncated)warnings.push(label+'：原文仅包含前 4,000 个字符。');
  if(notes?.truncated)warnings.push(label+'：笔记仅包含前 1,000 个字符。');
  if(body.includeOriginal&&!original?.text)warnings.push(label+'：暂无可导出的原文正文。');
  const level=String(source?.metadata?.capture_level||''),partial=source?.truncated||row.status==='limited'||/partial|metadata/.test(level);
  const scope=level.startsWith('homepage')?'网站首页资料摘录，非单篇文章':/^video_(description_partial|metadata_only)$/.test(level)?'仅视频简介或元信息，尚未读取字幕或转写内容':partial?'部分读取或来源资料不完整，请结合原文核对':original?.text?'已保存资料的摘录，不代表完整原文':'仅包含已有简介或整理摘要，未包含原文正文';
  const url=(!row.record_type||row.record_type==='web')?exportSourceUrl(row.original_url):undefined;
  items.push({id,title:title.text,originalTitle:originalTitle.text||undefined,url,tags:Array.isArray(row.tags)?row.tags.filter((v:unknown):v is string=>typeof v==='string').slice(0,12).map(tag=>excerpt(tag,80).text):[],summary:summary.text,summaryKind:row.ai_summary?'ai':'source',scope:(row.record_type&&row.record_type!=='web'?'个人记录；':'')+scope,...(original?.text?{original:original.text}:{}),...(notes?.text?{notes:notes.text}:{})});
 }
 const bundle:ExportBundle={items,warnings};return Response.json(bundle,{headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
 }catch(error){return apiFailure(error);}}
