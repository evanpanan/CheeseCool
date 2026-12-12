import type {database} from './supabase';
import {ApiError} from './knowledge-api';
import {libraryTagPredicate} from './library-tags';
import {collectionMaterial} from './collection-material';
import {formatBookmarkExport,type CollectionScope} from './bookmark-export';
type DB=Awaited<ReturnType<typeof database>>;
const maxItems=100000,maxBytes=64*1024*1024;
/** Freeze only membership metadata; material is reauthorized per batch and never cached. */
export async function exportSelection(db:DB,userId:string,scope:CollectionScope,signal:AbortSignal){
 if(scope.kind!=='all'&&scope.kind!=='tag')return scope.ids;
 const predicate=scope.kind==='tag'?await libraryTagPredicate(db,scope.key):null,ids:string[]=[],cutoff=new Date().toISOString();let after='';
 for(;;){signal.throwIfAborted();let query=db.from('bookmarks').select('id').eq('user_id',userId).is('deleted_at',null).lte('created_at',cutoff);
  if(predicate)query=predicate.key==='untagged'?query.containedBy('tags',predicate.values):query.overlaps('tags',predicate.values);
  if(after)query=query.gt('id',after);
  const {data,error}=await query.order('id').limit(500);if(error)throw error;signal.throwIfAborted();
  const page=(data||[]).map(r=>r.id);ids.push(...page);
  if(ids.length>maxItems)throw new ApiError(413,'一次最多复制 100000 条资料，请选择较小的范围');
  if(page.length<500)return ids;
  const last=page.at(-1)!;if(last<=after)throw new ApiError(503,'资料分页异常，请重试');after=last;
 }
}
/** One pull reads one batch. A terminal done frame is required before any clipboard success. */
export async function collectionExportStream(db:DB,userId:string,scope:CollectionScope,signal:AbortSignal){
 const ids=await exportSelection(db,userId,scope,signal);if(!ids.length)throw new ApiError(400,'这个范围还没有芝士');
 // Explicit graph scopes retain their exact published links through the existing exporter.
 const explicit=scope.kind!=='all'&&scope.kind!=='tag';
 const publicIds=new Map(ids.map((id,i)=>[id,'item-'+(i+1)])),numbers=new Map([...publicIds.values()].map((id,i)=>[id,i+1]));
 let at=0,bytes=0,cancelled=false;const encoder=new TextEncoder();
 const stream=new ReadableStream<Uint8Array>({async pull(controller){
  if(cancelled)return;try{signal.throwIfAborted();
   if(at===ids.length){controller.enqueue(encoder.encode(JSON.stringify({type:'done',count:at})+'\n'));controller.close();return;}
   const batch=explicit?ids:ids.slice(at,at+50),bundle=await collectionMaterial(db,userId,explicit?scope:{kind:'items',ids:batch},true,explicit?undefined:publicIds);
   signal.throwIfAborted();if(cancelled)return;
   const text=formatBookmarkExport(bundle,explicit?{}:{offset:at,header:at===0,index:false,numbers});bytes+=encoder.encode(text).byteLength;
   if(bytes>maxBytes)throw new ApiError(413,'完整资料超过 64 MB，请选择较小的星群复制');
   at+=batch.length;controller.enqueue(encoder.encode(JSON.stringify({type:'text',text,count:at,total:ids.length})+'\n'));
  }catch(error){if(cancelled)return;controller.enqueue(encoder.encode(JSON.stringify({type:'error',error:error instanceof ApiError?error.message:'资料传输中断，请重试；未复制不完整的内容'})+'\n'));controller.close();}
 },cancel(){cancelled=true;}},{highWaterMark:0});
 return new Response(stream,{headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
}
