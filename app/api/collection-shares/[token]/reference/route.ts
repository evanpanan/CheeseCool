import {apiFailure,ApiError} from '@/lib/knowledge-api';
import {readCollectionShare} from '@/lib/collection-shares';
import {publicNeighborhood} from '@/lib/public-constellation';
import {formatBookmarkExport} from '@/lib/bookmark-export';
export const dynamic='force-dynamic';
export const maxDuration=120;
/** Match /s/:token?node= and subset imports: one hop in the published snapshot. */
export async function GET(request:Request,{params}:{params:Promise<{token:string}>}){try{
 const {token}=await params,node=new URL(request.url).searchParams.get('node');
 if(!node||node.length>100)throw new ApiError(400,'星群节点无效');
 const share=await readCollectionShare(token),subset=publicNeighborhood(share.snapshot,node);
 if(!subset)throw new ApiError(404,'星群节点不存在');
 return Response.json({text:formatBookmarkExport(subset),count:subset.items.length},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){const response=apiFailure(error);response.headers.set('Cache-Control','private, no-store');return response;}}
