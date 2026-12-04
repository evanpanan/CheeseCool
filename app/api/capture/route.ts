import {after} from 'next/server';
import {revalidatePath} from 'next/cache';
import {apiUser,apiFailure,jsonBody,ApiError,bookmarkId} from '@/lib/knowledge-api';
import {canonical,webUrl} from '@/lib/urls';
import {runKnowledgeJobs} from '@/lib/knowledge-jobs';
export const maxDuration=240;
export async function POST(request:Request){try{
 const {db,user}=await apiUser(request,true),body=await jsonBody(request);
 let target:{original_url:string;final_url:string|null;canonical_url:string;title:string;record_type:string;deleted_at:string|null}|null=null;
 if(Object.hasOwn(body,'id')){
  const {data,error}=await db.from('bookmarks').select('original_url,final_url,canonical_url,title,record_type,deleted_at').eq('id',bookmarkId(body.id)).eq('user_id',user.id).maybeSingle();
  if(error)throw error;if(!data)throw new ApiError(404,'芝士不存在');if(data.deleted_at)throw new ApiError(409,'请先恢复这条芝士');if(data.record_type!=='web')throw new ApiError(400,'此记录的原件受保护，请新建修订记录');target=data;
 }
 let url:URL;try{url=webUrl(target?(target.final_url||target.original_url):String(body.url||''));}catch{throw new ApiError(400,'来源链接无效');}
 if(typeof body.content!=='string'||body.content.trim().length<8||body.content.length>500000||typeof body.html!=='string'||Buffer.byteLength(body.html)>1500000)throw new ApiError(400,'采集正文为空或超过单次容量');
 const {data,error}=await db.rpc('capture_browser_document',{source_url:url.href,canonical:target?.canonical_url||canonical(url),source_title:Array.from(target?.title||String(body.title||url.hostname)).slice(0,240).join(''),source_text:body.content,source_html:body.html||body.content});if(error)throw new ApiError(409,'采集暂未保存，可能有同一材料正在处理；原文仍保留在当前页面');
 after(async()=>{await runKnowledgeJobs(user.id);});revalidatePath('/');revalidatePath('/network');revalidatePath('/manage');return Response.json({ok:true,id:data});
 }catch(e){return apiFailure(e);}}
