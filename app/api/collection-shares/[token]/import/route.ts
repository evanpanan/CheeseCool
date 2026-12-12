import {publicNeighborhood} from '@/lib/public-constellation';
import {revalidatePath} from 'next/cache';
import {after} from 'next/server';
import {apiUser,privateApiFailure,jsonBody,ApiError} from '@/lib/knowledge-api';
import {shareService,readCollectionShare,validShareToken} from '@/lib/collection-shares';
import {runKnowledgeJobs} from '@/lib/knowledge-jobs';
export const maxDuration=120;
export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){try{const{user}=await apiUser(request,true),{token}=await params,body=await jsonBody(request);const keys=await selectedKeys(token,body.root,body.root!==undefined);if(!Number.isInteger(body.start)||body.start<0||body.start>10000)throw new ApiError(400,'导入进度无效');const{data,error}=await shareService().rpc('import_collection_share_tracked',{share_token:token,recipient:user.id,start_at:body.start,...(keys?{item_keys:keys}:{})});if(error){if(/share unavailable/.test(error.message))throw new ApiError(404,'分享已关闭');if(/import progress changed/.test(error.message))throw new ApiError(409,'加入进度已更新，请点击继续加入');throw error;}after(async()=>{await runKnowledgeJobs(user.id);});if(data?.done){revalidatePath('/');revalidatePath('/manage');}return Response.json(data,{headers:{'Cache-Control':'private, no-store'}});}catch(e){return privateApiFailure(e);}}

/** Read-only progress comes from the recipient's server-side mapping, never browser storage. */
export async function GET(request:Request,{params}:{params:Promise<{token:string}>}){try{
 const{user}=await apiUser(request),{token}=await params,root=new URL(request.url).searchParams.get('root');
 const keys=await selectedKeys(token,root,root!==null);
 const{data,error}=await shareService().rpc('collection_share_import_status',{share_token:token,recipient:user.id,...(keys?{item_keys:keys}:{})});
 if(error){if(/share unavailable/.test(error.message))throw new ApiError(404,'分享已关闭');throw error;}
 return Response.json(data,{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return privateApiFailure(e);}}

async function selectedKeys(token:string,root:unknown,present:boolean){
 if(!validShareToken(token))throw new ApiError(404,'分享不存在或已关闭');
 if(!present)return undefined;
 if(typeof root!=='string'||!root||root.length>100)throw new ApiError(400,'星群节点无效');
 const share=await readCollectionShare(token),subset=publicNeighborhood(share.snapshot,root);if(!subset)throw new ApiError(404,'星群节点不存在');return subset.items.map(item=>item.id);
}
