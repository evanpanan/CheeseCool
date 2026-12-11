import type {database} from './supabase';
import {ApiError} from './knowledge-api';
import {shareService,validShareToken} from './collection-shares';
import {publicNeighborhood} from './public-constellation';
import type {NetworkBookmark,NetworkEdge} from './knowledge-network';
import type {PublicCollection} from './collection-shares';
export const importedGraphLimit=2000;
/** A private view of the recipient's copies, including existing duplicates outside the recent graph. */
export async function importedCollection(db:Awaited<ReturnType<typeof database>>,userId:string,token:string,root?:string){
 if(!validShareToken(token)||root!==undefined&&(!root||root.length>100))throw new ApiError(404,'无法找到已加入的星群');
 // Revocation still blocks the public snapshot/import API. It does not revoke the recipient's own copies.
 const {data:share,error}=await shareService().from('collection_shares').select('id,title').eq('token',token).maybeSingle();if(error)throw error;if(!share)throw new ApiError(404,'无法找到已加入的星群');
 const mappings:{item_key:string;bookmark_id:string|null}[]=[];
 for(let from=0;;from+=500){const result=await db.from('collection_share_imports').select('item_key,bookmark_id').eq('share_id',share.id).eq('user_id',userId).order('item_key').range(from,from+499);if(result.error)throw result.error;mappings.push(...(result.data||[]));if((result.data?.length||0)<500)break;if(mappings.length>10000)throw new ApiError(413,'星群资料过多，请在芝士库中搜索查看');}
 if(!mappings.length)throw new ApiError(404,'无法找到已加入的星群，请先从分享页加入');
 if(root&&!mappings.some(n=>n.item_key===root))throw new ApiError(404,'无法找到已加入的星群，请先从分享页加入');
 const {data:material,error:materialError}=await shareService().from('collection_shares').select('snapshot').eq('id',share.id).maybeSingle();if(materialError)throw materialError;if(!material)throw new ApiError(404,'无法找到已加入的星群');
 const snapshot=material.snapshot as PublicCollection,subset=root?publicNeighborhood(snapshot,root):snapshot;if(!subset)throw new ApiError(404,'无法找到已加入的星群');const included=new Set(subset.items.map(n=>n.id));
 const resolved=new Map(mappings.map(n=>[n.item_key,n.bookmark_id]));const orderedKeys=root?[root,...subset.items.map(n=>n.id).filter(id=>id!==root)]:subset.items.map(n=>n.id);const ids=[...new Set(orderedKeys.filter(key=>included.has(key)&&resolved.get(key)).map(key=>resolved.get(key)!))],bookmarks:NetworkBookmark[]=[];
 let total=0;for(let i=0;i<ids.length;i+=200){const {data,error}=await db.from('bookmarks').select(bookmarks.length<importedGraphLimit?'id,title,title_edited_at,original_url,final_url,platform,summary,ai_summary,tags,status,source_hash,created_at,processing_attempted_at,record_type,attributes':'id').eq('user_id',userId).in('id',ids.slice(i,i+200)).is('deleted_at',null);if(error)throw error;total+=data?.length||0;if(bookmarks.length<importedGraphLimit)bookmarks.push(...((data||[]) as unknown as NetworkBookmark[]).slice(0,importedGraphLimit-bookmarks.length));}
 const known=new Set(bookmarks.map(n=>n.id)),edges:NetworkEdge[]=[];
 for(let i=0;i<bookmarks.length;i+=100){for(let offset=0;;offset+=500){const {data,error}=await db.from('bookmark_edges').select('source_id,target_id,score,kind').eq('user_id',userId).in('source_id',bookmarks.slice(i,i+100).map(n=>n.id)).order('source_id').order('target_id').range(offset,offset+499);if(error)throw error;edges.push(...(data||[]).filter(n=>known.has(n.target_id)));if((data?.length||0)<500)break;}}
 return {title:subset.title||share.title,bookmarks,edges,total};
}
