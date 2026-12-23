import {synthesizeReply,streamVoiceReply} from '@/lib/voice-audio';
import {apiUser,privateApiFailure,ApiError,jsonBody} from '@/lib/knowledge-api';
import {siteAiConfig} from '@/lib/site-ai';
import {advancedRetrieve} from '@/lib/advanced-retrieval';
import {answerFromEvidence} from '@/lib/ai';
import {language} from '@/lib/language';
import {conversationTopic,memoryMatches} from '@/lib/voice-context';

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
  const answer=sources.length?await answerFromEvidence(result.standalone,sources,config.chat,true,locale):{answer:'',citations:[]};
  if(!answer.citations.length)answer.answer=locale==='en'?'I could not find enough evidence in your library.':locale==='ja'?'十分な根拠が見つかりませんでした。':'暂时没有找到足够的依据，试试补充关键词。';
  const speech=body.speak===true&&body.useMemory===false&&answer.citations.length
   ?synthesizeReply(answer.answer,locale,config.chat,request.signal):undefined;
  if(speech&&body.stream===true&&process.env.VOICE_TTS_ENABLED==='true')return streamVoiceReply(answer,speech);
  return Response.json({...answer,audio:await speech},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return privateApiFailure(e);}
}
