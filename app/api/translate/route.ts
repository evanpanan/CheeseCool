import {apiUser,ApiError,bookmarkId,jsonBody,privateApiFailure} from '@/lib/knowledge-api';
import {siteAiConfig} from '@/lib/site-ai';
import {requestAi} from '@/lib/ai';
import {translationLimit,translationRequest} from '@/lib/translation';

export const maxDuration=60;
export async function POST(request:Request){
 try{
  const {db,user}=await apiUser(request,true);
  const {id:raw,target,field,text,hash}=await jsonBody(request);
  const id=bookmarkId(raw);
  if(!['title','summary','content'].includes(field)||!['zh-CN','en','ja'].includes(target)||
   typeof text!=='string'||!text.trim()||text.length>translationLimit)throw new ApiError(400,'翻译参数无效');
  const {data:item,error}=await db.from('bookmarks').select('title,ai_summary,summary,source_hash')
   .eq('user_id',user.id).eq('id',id).is('deleted_at',null).maybeSingle();
  if(error)throw error;
  if(!item)throw new ApiError(404,'资料已不可用');
  let source=field==='title'?item.title:item.ai_summary||item.summary;
  if(field==='content'){
   if(hash&&hash!==item.source_hash){
    if(typeof hash!=='string'||!/^[a-f0-9]{64}$/.test(hash))throw new ApiError(400,'无效版本');
    const version=await db.from('bookmark_sources').select('extracted_content').eq('user_id',user.id)
     .eq('bookmark_id',id).eq('source_hash',hash).maybeSingle();
    if(version.error)throw version.error;
    source=version.data?.extracted_content;
   }else{
    const original=await db.from('bookmarks').select('content').eq('user_id',user.id).eq('id',id).is('deleted_at',null).maybeSingle();
    if(original.error)throw original.error;
    source=original.data?.content;
   }
  }
  if(!source?.includes(text))throw new ApiError(409,'资料已更新，请重新打开');
  const {chat}=await siteAiConfig();
  if(!chat)throw new ApiError(503,'未配置翻译服务');
  const quota=await db.rpc('consume_knowledge_quota',{action_key:'answer'});
  if(quota.error)throw quota.error;
  if(!quota.data)throw new ApiError(429,'本小时额度已用完');
  try{
   const result=await requestAi(chat.provider,chat.key,'chat/completions',{
    model:chat.model,messages:translationRequest(text,target),response_format:{type:'json_object'},
    ...(chat.provider==='openai'?{max_completion_tokens:4096}:{max_tokens:4096}),
    ...(chat.provider==='deepseek'||chat.provider==='kimi'&&chat.model.startsWith('kimi-k')?{thinking:{type:'disabled'}}:{})
   },40000) as {choices?:{message?:{content:string}}[]};
   const value=JSON.parse(result.choices?.[0]?.message?.content||'{}').translation;
   if(typeof value!=='string'||!value.trim())throw Error();
   return Response.json({translation:value.trim()},{headers:{'Cache-Control':'private, no-store'}});
  }catch{throw new ApiError(502,'翻译失败，请重试');}
 }catch(e){return privateApiFailure(e);}
}
