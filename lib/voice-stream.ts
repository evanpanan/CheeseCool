// Both the provider's chat SSE and our private NDJSON response can split UTF-8
// characters or combine multiple records in one network packet.
export async function* lines(stream:ReadableStream<Uint8Array>){
 const reader=stream.getReader(),decoder=new TextDecoder();
 let buffer='';
 try{
  while(true){
   const {value,done}=await reader.read();
   buffer+=decoder.decode(value,{stream:!done});
   const records=buffer.split('\n');
   buffer=records.pop()!;
   for(const record of records)if(record.trim())yield record.trim();
   if(done){if(buffer.trim())yield buffer.trim();return;}
   if(buffer.length>256000)throw Error('Response too large');
  }
 }finally{await reader.cancel().catch(()=>{});}
}

export async function streamClaims(endpoint:string,key:string,body:object,signal:AbortSignal,partial:(value:unknown)=>void){
 const response=await fetch(endpoint,{
  method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify({...body,stream:true}),cache:'no-store',redirect:'error',
  signal:AbortSignal.any([signal,AbortSignal.timeout(30000)])
 });
 if(!response.ok||!response.body)throw Error('AI 服务暂不可用');
 if(response.headers.get('content-type')?.includes('application/json')){
  const result=await response.json();
  if(result.choices?.[0]?.finish_reason==='length')throw Error('模型输出未完整生成');
  return JSON.parse(result.choices[0].message.content);
 }
 let text='',complete=false;
 for await(const line of lines(response.body)){
  if(!line.startsWith('data:'))continue;
  const data=line.slice(5).trim();
  if(data==='[DONE]'){complete=true;break;}
  const choice=JSON.parse(data).choices?.[0];
  if(!choice)continue;
  if(choice.finish_reason&&choice.finish_reason!=='stop')throw Error('模型输出未完整生成');
  if(choice.finish_reason==='stop')complete=true;
  const token=choice.delta?.content;
  if(typeof token!=='string')continue;
  const start=text.length;
  text+=token;
  if(text.length>64000)throw Error('Response too large');
  // Only a complete claims array element can close the top-level object.
  for(let i=text.indexOf('}',start);i>=0;i=text.indexOf('}',i+1)){
   let parsed;
   try{parsed=JSON.parse(text.slice(0,i+1)+']}');}catch{continue;}
   if(Array.isArray(parsed.claims))partial(parsed);
  }
 }
 if(!complete)throw Error('模型输出未完整生成');
 return JSON.parse(text);
}
