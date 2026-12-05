import {ApiError} from './knowledge-api';
export type TranscriptTask={status:string;stage:string;processed_seconds:number;total_seconds:number|null;text:string;coverage:string;source:string;language:string;error:string|null};
const terminal=new Set(['completed','failed','cancelled']);
export const transcriptFinished=(task:TranscriptTask)=>terminal.has(task.status);
const messages:Record<string,string>={UNAUTHORIZED:'轻影授权暂不可用，请联系管理员',QUOTA_EXCEEDED:'当前转写额度已用完，请稍后继续查询',RATE_LIMITED:'查询较频繁，请稍后重试',LOGIN_REQUIRED:'作品需要登录，暂时无法提取',ACCESS_RESTRICTED:'平台暂时限制了这个作品的读取',MEDIA_UNAVAILABLE:'作品的音视频暂时不可读取',UNAVAILABLE:'作品暂时无法读取',DURATION_LIMIT:'视频超过当前 30 分钟转写限制',MEDIA_TOO_LARGE:'音视频超过当前 200 MB 限制',PROVIDER_BALANCE_LOW:'轻影转写额度不足，请联系管理员',BILLING_OUTCOME_UNKNOWN:'轻影无法确认本次识别结果，请勿重复新建任务',TIMEOUT:'转写超时，已提取的内容仍会保留',IDEMPOTENCY_CONFLICT:'这条芝士的作品链接已变化，请联系管理员核对原转写任务，避免重复计费',NO_SPEECH:'音轨中未识别到可提取的语音',IMAGE_POST:'这是图文作品，请选择视频',IMAGE_GALLERY:'这是图文作品，请选择视频',UNSUPPORTED_CONTENT:'当前作品不支持视频转写',CONFIG_MISSING:'轻影转写服务尚未配置完成，请联系管理员',PROVIDER_AUTH_FAILED:'轻影识别服务授权暂不可用，请联系管理员',RESULT_EXPIRED:'轻影任务结果已过期，请查看已经保存的结果',NOT_FOUND:'轻影任务已过期或不可访问，请联系管理员'};
export function transcriptionError(code:unknown){return messages[String(code)]||'轻影转写暂时未完成，请稍后继续查询';}
export class TranscriptionRequestError extends ApiError{
 constructor(public code:string,public retryable:boolean,public retryAfterSeconds:number,status:number){super(status===429?429:502,transcriptionError(code));}
}
export function normalizeTranscript(raw:any):TranscriptTask{
 if(!['queued','processing','completed','failed','cancelled'].includes(raw?.status))throw new ApiError(502,'轻影返回的任务状态无效');
 const result=raw.result||raw.partial,number=(n:unknown)=>typeof n==='number'&&Number.isFinite(n)&&n>=0?n:0;
 if(result?.text!==undefined&&(typeof result.text!=='string'||result.text.length>500000))throw new ApiError(502,'转写正文超出支持范围');
 return{status:raw.status,stage:['resolving','preparing_audio','recognizing','completed','queued'].includes(raw.stage)?raw.stage:raw.status,processed_seconds:number(raw.processed_seconds),total_seconds:typeof raw.total_seconds==='number'&&raw.total_seconds>0?number(raw.total_seconds):null,text:result?.text||'',coverage:['complete','partial','unknown'].includes(result?.coverage?.status)?result.coverage.status:'unknown',source:result?.source==='speech_recognition'?'speech_recognition':'subtitles',language:typeof result?.language==='string'?result.language.slice(0,30):'und',error:raw.error?transcriptionError(raw.error.code):null};
}
export async function transcriptionRequest(method:'POST'|'GET'|'DELETE',options:{url?:string;key?:string;task?:string},signal?:AbortSignal,fetcher:typeof fetch=fetch){
 const secret=process.env.LIGHTVID_API_KEY,base=new URL(process.env.LIGHTVID_API_BASE_URL||'https://www.lightvid.app/api/v1');
 if(base.pathname.replace(/\/$/,'')==='/api/v1')base.pathname='/api/v1/transcriptions';
 // Credentials must never follow provider-controlled redirects, status URLs or arbitrary hosts.
 if(base.origin!=='https://www.lightvid.app'||!['/api/v1/transcriptions','/api/v1/transcriptions/'].includes(base.pathname)||base.search||base.hash||base.username||base.password||!secret)throw new ApiError(503,'轻影授权转写尚未配置');
 const endpoint=base.href.replace(/\/$/,'')+(options.task?'/'+encodeURIComponent(options.task):'');
 const response=await fetcher(endpoint,{method,headers:{Authorization:'Bearer '+secret,...(method==='POST'?{'Content-Type':'application/json','Idempotency-Key':options.key!}:{})},body:method==='POST'?JSON.stringify({url:options.url}):undefined,redirect:'error',cache:'no-store',signal:AbortSignal.any([AbortSignal.timeout(20000),...(signal?[signal]:[])])});
 const text=await response.text();if(text.length>4000000)throw new ApiError(502,'轻影返回内容过大');let raw;try{raw=JSON.parse(text);}catch{throw new ApiError(502,'轻影服务暂时不可用');}
 if(!response.ok){const value=raw.code||raw.error?.code,code=typeof value==='string'&&Object.hasOwn(messages,value)?value:'HTTP_'+response.status;
  const retry=response.headers.get('retry-after'),seconds=retry?(/^\d+$/.test(retry)?Number(retry):(Date.parse(retry)-Date.now())/1000):0;
  throw new TranscriptionRequestError(code,![401,403,404,410].includes(response.status)&&raw.retryable!==false&&raw.error?.retryable!==false,Number.isFinite(seconds)?Math.max(0,Math.min(86400,Math.ceil(seconds))):0,response.status);}
 return raw;
}
