import {revalidatePath} from 'next/cache';
import {after} from 'next/server';
import {apiUser,apiFailure,jsonBody,ApiError} from '@/lib/knowledge-api';
import {shareService,readCollectionShare} from '@/lib/collection-shares';
import {runKnowledgeJobs} from '@/lib/knowledge-jobs';
export const maxDuration=120;
export async function POST(request:Request,{params}:{params:Promise<{token:string}>}){try{const{user}=await apiUser(request,true),{token}=await params,body=await jsonBody(request);await readCollectionShare(token);if(!Number.isInteger(body.start)||body.start<0||body.start>10000)throw new ApiError(400,'导入进度无效');const{data,error}=await shareService().rpc('import_collection_share',{share_token:token,recipient:user.id,start_at:body.start});if(error){if(/share unavailable/.test(error.message))throw new ApiError(404,'分享已关闭');throw error;}after(async()=>{await runKnowledgeJobs(user.id);});if(data?.done){revalidatePath('/');revalidatePath('/manage');}return Response.json(data,{headers:{'Cache-Control':'private, no-store'}});}catch(e){return apiFailure(e);}}
