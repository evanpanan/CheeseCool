import {publicNeighborhood} from '@/lib/public-constellation';
import {revalidatePath} from 'next/cache';
import {after} from 'next/server';
import {apiUser,apiFailure,jsonBody,ApiError} from '@/lib/knowledge-api';
import {shareService,readCollectionShare} from '@/lib/collection-shares';
import {runKnowledgeJobs} from '@/lib/knowledge-jobs';
export const maxDuration=120;
export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){try{const{user}=await apiUser(request,true),{token}=await params,body=await jsonBody(request);const share=await readCollectionShare(token);let keys:string[]|undefined;if(body.root!==undefined){if(typeof body.root!=='string'||body.root.length>100)throw new ApiError(400,'星群节点无效');const subset=publicNeighborhood(share.snapshot,body.root);if(!subset)throw new ApiError(404,'星群节点不存在');keys=subset.items.map(item=>item.id);}if(!Number.isInteger(body.start)||body.start<0||body.start>10000)throw new ApiError(400,'导入进度无效');const{data,error}=await shareService().rpc(keys?'import_collection_share_subset':'import_collection_share',{share_token:token,recipient:user.id,start_at:body.start,...(keys?{item_keys:keys}:{})});if(error){if(/share unavailable/.test(error.message))throw new ApiError(404,'分享已关闭');throw error;}after(async()=>{await runKnowledgeJobs(user.id);});if(data?.done){revalidatePath('/');revalidatePath('/manage');}return Response.json(data,{headers:{'Cache-Control':'private, no-store'}});}catch(e){return apiFailure(e);}}
