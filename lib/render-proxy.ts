import http from 'node:http';
import net from 'node:net';
import {lookup} from 'node:dns/promises';
import {isPublicAddress} from './public-http';

export async function publicTarget(host:string,port:number){
 if(![80,443].includes(port)||!host.includes('.')||host.length>253)throw new Error('非公开网页地址');
 let timer:ReturnType<typeof setTimeout>|undefined;
 const records=await Promise.race([lookup(host,{all:true}),new Promise<never>((_,reject)=>{timer=setTimeout(()=>reject(new Error('DNS timeout')),2500);})]).finally(()=>clearTimeout(timer));
 if(!records.length||records.some(r=>!isPublicAddress(r.address)))throw new Error('非公开网页地址');
 return records[0];
}
/** All browser connections, including redirects and subresources, use DNS-pinned public sockets. */
export async function renderProxy(){
 const sockets=new Set<net.Socket>();let requests=0,total=0;
 const track=(socket:net.Socket)=>{sockets.add(socket);socket.on('close',()=>sockets.delete(socket));socket.on('error',()=>{});socket.setTimeout(45000,()=>socket.destroy());return socket;};
 const server=http.createServer(async(req,res)=>{
  try{
   if(++requests>160||!['GET','HEAD'].includes(req.method||''))throw new Error();
   const url=new URL(req.url||'');if(url.protocol!=='http:'||url.username||url.password||url.port&&url.port!=='80')throw new Error();
   const target=await publicTarget(url.hostname,80);
   const headers:http.OutgoingHttpHeaders={...req.headers,host:url.host};delete headers['proxy-authorization'];delete headers['proxy-connection'];
   const upstream=http.request(url,{method:req.method,agent:false,lookup:(_h,_o,cb)=>cb(null,target.address,target.family),headers},response=>{res.writeHead(response.statusCode||502,response.headers);response.on('data',(bytes:Buffer)=>{total+=bytes.length;if(total>20_000_000)response.destroy();});response.pipe(res);});
   upstream.on('socket',track);upstream.on('error',()=>res.destroy());req.on('error',()=>upstream.destroy());upstream.end();
  }catch{res.writeHead(403);res.end();}
 });
 server.on('connect',async(req,client,head)=>{
  track(client as net.Socket);
  try{
   if(++requests>160||!/^[-a-zA-Z0-9.]+:443$/.test(req.url||''))throw new Error();
   const host=req.url!.slice(0,-4),target=await publicTarget(host,443);
   if(client.destroyed)return;
   const upstream=track(net.connect({host:target.address,port:443,family:target.family}));
   upstream.once('connect',()=>{client.write('HTTP/1.1 200 Connection Established\r\n\r\n');if(head.length)upstream.write(head);client.pipe(upstream);upstream.pipe(client);});
   upstream.on('data',(bytes:Buffer)=>{total+=bytes.length;if(total>20_000_000)upstream.destroy();});
   upstream.on('error',()=>client.destroy());client.on('error',()=>upstream.destroy());client.on('close',()=>upstream.destroy());
  }catch{client.end('HTTP/1.1 403 Forbidden\r\n\r\n');}
 });
 server.on('connection',socket=>track(socket));
 await new Promise<void>((resolve,reject)=>{server.once('error',reject);server.listen(0,'127.0.0.1',resolve);});
 const address=server.address() as net.AddressInfo;
 return {url:'http://127.0.0.1:'+address.port,close:()=>{for(const socket of sockets)socket.destroy();server.close();}};
}
