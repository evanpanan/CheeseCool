/** Shared retry contract for the canvas and capture notifications. */
export async function requestCaptureRetry(id:string,hasSource:boolean,request:typeof fetch=fetch){
 try{
  const response=await request('/api/bookmarks',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id,operation:hasSource?'recapture':'retry'}),signal:AbortSignal.timeout(30000)});
  const result=await response.json().catch(()=>{throw Error('服务暂时未能返回结果，已保存的资料仍保留，请重试');});
  if(!response.ok)throw Error(typeof result?.error==='string'?result.error:'暂时无法提交，请稍后重试');return result;
 }catch(error){
  if(error instanceof TypeError||(error instanceof Error&&['TimeoutError','AbortError'].includes(error.name)))throw Error('连接暂时中断，已保存的资料仍保留，可重试');
  throw error;
 }
}
export function captureStateStamp(item:unknown){const n=item as {status?:unknown;source_hash?:unknown;processing_attempted_at?:unknown;attributes?:{capture_level?:unknown;capture_failure?:unknown}}|undefined;return JSON.stringify([n?.status,n?.source_hash,n?.processing_attempted_at,n?.attributes?.capture_level,n?.attributes?.capture_failure]);}
