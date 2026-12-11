import{apiFailure,jsonBody}from'@/lib/knowledge-api';import{readAiContext}from'@/lib/ai-access';
export const contextHeaders={'Cache-Control':'private, no-store','Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Authorization, Content-Type','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Vary':'Authorization'};
export function OPTIONS(){return new Response(null,{status:204,headers:contextHeaders});}
async function answer(request:Request,input:Record<string,unknown>){try{return Response.json(await readAiContext(request,input),{headers:contextHeaders});}catch(e){const response=apiFailure(e);for(const[k,v]of Object.entries(contextHeaders))response.headers.set(k,v);if(response.status===401)response.headers.set('WWW-Authenticate','Bearer');if(response.status===429)response.headers.set('Retry-After','60');return response;}}
export async function GET(request:Request){return answer(request,Object.fromEntries(new URL(request.url).searchParams));}
export async function POST(request:Request){try{return answer(request,await jsonBody(request));}catch(e){const response=apiFailure(e);for(const[k,v]of Object.entries(contextHeaders))response.headers.set(k,v);return response;}}
