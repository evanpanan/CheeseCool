import {synthesizeReply} from '@/lib/voice-audio';
import {apiUser,privateApiFailure,ApiError,jsonBody} from '@/lib/knowledge-api';
import {siteAiConfig} from '@/lib/site-ai';
import {advancedRetrieve} from '@/lib/advanced-retrieval';
import {answerFromEvidence} from '@/lib/ai';
import {language} from '@/lib/language';
import {bookmarkDisplayTitle,detailTitle} from '@/lib/display-title';
import {conversationTopic,memoryMatches,latestBookmarkQuestion} from '@/lib/voice-context';

export const maxDuration=120;
// Ephemeral personal session. No conversation append, snapshot export or MCP access.
export async function POST(request:Request){
 try{
  const {db,user}=await apiUser(request,true),body=await jsonBody(request);
  const question=typeof body.question==='string'?body.question.trim():'';
  if(!question||question.length>240)throw new ApiError(400,'问题限 240 字');
  const locale=language(body.locale);
  const history=Array.isArray(body.history)?body.history.slice(-3).map((turn:unknown)=>{
   if(!turn||typeof turn!=='object'||!('question' in turn)||!('answer' in turn)||typeof turn.question!=='string'||typeof turn.answer!=='string')throw new ApiError(400,'对话格式无效');
   return {question:turn.question.slice(0,240),answer:turn.answer.slice(0,800),citations:[]};
  }):[];
  const quota=await db.rpc('consume_knowledge_quota',{action_key:'answer'});
  if(quota.error)throw quota.error;
  if(!quota.data)throw new ApiError(429,'问答次数已达上限');
  // Collection order is metadata, independent of indexing, relevance and prior topics.
  if(latestBookmarkQuestion(question,history)){
   const {data:row,error}=await db.from('bookmarks')
    .select('id,title,title_edited_at,created_at,record_type,platform,tags,attributes,source_hash,original_url,final_url')
    .eq('user_id',user.id).is('deleted_at',null).neq('record_type','note').neq('record_type','knowledge_note')
    .order('created_at',{ascending:false}).order('id',{ascending:false}).limit(1).maybeSingle();
   if(error)throw error;
   const title=row?detailTitle({...row,display_title:bookmarkDisplayTitle(row)}):'';
   const answer=row?(locale==='en'?'Your latest bookmark is “'+title+'”.':locale==='ja'?'最後に保存したのは「'+title+'」です。':'你最近收藏的是《'+title+'》。')+'〔1〕'
    :locale==='en'?'Your library is empty.':locale==='ja'?'まだ保存した資料はありません。':'你还没有收藏。';
   const citations=row?[{bookmark_id:row.id,chunk_id:'created:'+row.id,title,quote:row.created_at}]:[];
   return Response.json({answer,citations},{headers:{'Cache-Control':'private, no-store'}});
  }
  const config=await siteAiConfig();
  if(!config.chat)throw new ApiError(503,'请先配置模型服务');
  const topic=conversationTopic(question,history);
  const contextual=topic===question?question:Array.from(topic).slice(0,100).join('')+' · '+question.trim();
  const [result,memories]=await Promise.all([
   advancedRetrieve(db,contextual,history,config,!history.length),
   body.useMemory===true?db.from('personal_memories').select('id,kind,content,updated_at').eq('user_id',user.id).order('updated_at',{ascending:false}):{data:[],error:null}
  ]);
  if(memories.error)throw memories.error;
  const selected=memoryMatches(topic,memories.data||[]);
  const context=selected.map(m=>({
   bookmark_id:'memory:'+m.id,chunk_id:'memory:'+m.id,url:'',score:1,
   title:m.kind+' · '+m.updated_at.slice(0,10),content:m.content
  }));
  const sources=[...context,...result.sources];
  const fallback=locale==='en'?'I could not find enough evidence in your library.':locale==='ja'?'十分な根拠が見つかりませんでした。':'暂时没有找到足够的依据，试试补充关键词。';
  if(body.stream===true&&sources.length&&body.speak!==true){
   const chat=config.chat,resultQuestion=result.standalone;
   const controller=new AbortController();
   const signal=AbortSignal.any([request.signal,controller.signal]);
   const stream=new ReadableStream({
    async start(out){
     const encoder=new TextEncoder();
     const send=(record:object)=>{if(!controller.signal.aborted)out.enqueue(encoder.encode(JSON.stringify(record)+'\n'));};
     try{
      const result=await answerFromEvidence(resultQuestion,sources,chat,true,locale,{signal,emit:part=>send({part})});
      send({done:result.citations.length?result:{answer:fallback,citations:[]}});
     }catch{send({error:true});}
     finally{if(!controller.signal.aborted)out.close();}
    },
    cancel(){controller.abort();}
   });
   return new Response(stream,{headers:{'Content-Type':'application/x-ndjson; charset=utf-8','Cache-Control':'private, no-store, no-transform','X-Accel-Buffering':'no'}});
  }
  const answer=sources.length?await answerFromEvidence(result.standalone,sources,config.chat,true,locale):{answer:'',citations:[]};
  if(!answer.citations.length)answer.answer=fallback;
  const audio=body.speak===true&&body.useMemory===false&&answer.citations.length
   ?await synthesizeReply(answer.answer,locale,config.chat,request.signal):undefined;
  return Response.json({...answer,audio},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return privateApiFailure(e);}
}
