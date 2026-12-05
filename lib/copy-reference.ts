/** Start the clipboard write during the click, including Safari's promise-backed ClipboardItem. */
export async function copyReference(load:()=>Promise<string>){
 let pending:Promise<string>|undefined;const get=()=>pending||(pending=load());
 try{
  if(typeof ClipboardItem!=='undefined'&&navigator.clipboard?.write){const value=get();await navigator.clipboard.write([new ClipboardItem({'text/plain':value.then(text=>new Blob([text],{type:'text/plain'}))})]);return{ok:true as const};}
  const text=await get();await navigator.clipboard.writeText(text);return{ok:true as const};
 }catch(error){const text=await get();return{ok:false as const,text,error};}
}
export async function loadReference(scope:unknown){const response=await fetch('/api/bookmark-export',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({scope})});const data=await response.json();if(!response.ok||typeof data.text!=='string')throw Error(data.error||'资料读取失败，请重试');return data.text;}
/** Search and canvas limits are presentation only; resolve public nodes on the server. */
export async function loadSharedReference(token:string,node:string){const response=await fetch('/api/collection-shares/'+encodeURIComponent(token)+'/reference?node='+encodeURIComponent(node),{cache:'no-store'});const data=await response.json();if(!response.ok||typeof data.text!=='string')throw Error(data.error||'资料读取失败，请重试');return data.text;}
