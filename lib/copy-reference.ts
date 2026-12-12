/** Start the clipboard write during the click, including Safari's promise-backed ClipboardItem. */
export async function copyReference(load:()=>Promise<string>){
 let pending:Promise<string>|undefined;const get=()=>pending||(pending=load());
 try{
  if(typeof ClipboardItem!=='undefined'&&navigator.clipboard?.write){const value=get();await navigator.clipboard.write([new ClipboardItem({'text/plain':value.then(text=>new Blob([text],{type:'text/plain'}))})]);return{ok:true as const};}
  const text=await get();await navigator.clipboard.writeText(text);return{ok:true as const};
 }catch(error){const text=await get();return{ok:false as const,text,error};}
}
/** Only a verified terminal frame can turn streamed material into clipboard content. */
export async function readReferenceResponse(response:Response,onProgress?:(count:number,total:number)=>void){
 if(!response.ok||!response.headers.get('Content-Type')?.includes('application/x-ndjson')){const data=await response.json();if(!response.ok||typeof data.text!=='string')throw Error(data.error||'资料读取失败，请重试');return data.text as string;}
 if(!response.body)throw Error('资料传输中断，请重试');
 const reader=response.body.getReader(),decoder=new TextDecoder(),parts:string[]=[];let buffer='',count=0,total=0,bytes=0,done=false;
 const fail=()=>Error('资料传输不完整，请重试；未复制部分内容');
 try{for(;;){const packet=await reader.read();buffer+=packet.done?decoder.decode():decoder.decode(packet.value,{stream:true});if(buffer.length>512*1024*1024)throw fail();
   let end:number;while((end=buffer.indexOf('\n'))>=0){const line=buffer.slice(0,end);buffer=buffer.slice(end+1);if(!line)continue;if(done)throw fail();const frame=JSON.parse(line);
    if(frame.type==='error')throw Error(typeof frame.error==='string'?frame.error:'资料读取失败，请重试');
    if(frame.type==='text'){if(typeof frame.text!=='string'||!Number.isSafeInteger(frame.count)||!Number.isSafeInteger(frame.total)||frame.total<1||frame.total>100000||frame.count<=count||frame.count>frame.total||total&&total!==frame.total)throw fail();bytes+=new TextEncoder().encode(frame.text).byteLength;if(bytes>64*1024*1024)throw Error('完整资料超过 64 MB，请选择较小范围复制');parts.push(frame.text);count=frame.count;total=frame.total;onProgress?.(count,total);}
    else if(frame.type==='done'){if(!total||frame.count!==count||count!==total)throw fail();done=true;}
    else throw fail();
   }if(packet.done)break;
  }if(!done||buffer.trim())throw fail();return parts.join('\n');
 }catch(error){await reader.cancel().catch(()=>{});throw error instanceof SyntaxError||error instanceof TypeError?fail():error;}finally{reader.releaseLock();}
}
export async function loadReference(scope:unknown,onProgress?:(count:number,total:number)=>void){const response=await fetch('/api/bookmark-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scope,stream:true}),signal:AbortSignal.timeout(120000)});return readReferenceResponse(response,onProgress);}
/** Search and canvas limits are presentation only; resolve public nodes on the server. */
export async function loadSharedReference(token:string,node:string){const response=await fetch('/api/collection-shares/'+encodeURIComponent(token)+'/reference?node='+encodeURIComponent(node),{cache:'no-store'});const data=await response.json();if(!response.ok||typeof data.text!=='string')throw Error(data.error||'资料读取失败，请重试');return data.text;}
