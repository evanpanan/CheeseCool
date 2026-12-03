'use client';
type Presence={video:boolean;url:string|null};
const pending=new Map<string,{until:number;request:Promise<Presence>}>();
/** Coalesce a visible list card and graph selection; transient failures can be retried. */
export function requestVideoPresence(id:string,source:string):Promise<Presence>{
 const key=id+':'+source,hit=pending.get(key);if(hit&&hit.until>Date.now())return hit.request;
 const request=fetch('/api/video-presence',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({id}),signal:AbortSignal.timeout(15000)})
  .then(async r=>{if(!r.ok)throw Error('media unavailable');const data=await r.json();if(data.kind==='unknown')pending.delete(key);return{video:data.video===true,url:typeof data.url==='string'?data.url:null};})
  .catch(()=>{pending.delete(key);return{video:false,url:null};});
 if(pending.size>=128)pending.delete(pending.keys().next().value!);pending.set(key,{until:Date.now()+600000,request});return request;
}
