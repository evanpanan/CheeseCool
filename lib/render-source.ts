import {webUrl} from './urls';
import {renderProxy,publicTarget} from './render-proxy';

export function publicPageUrl(value:string){const url=webUrl(value);for(const key of [...url.searchParams.keys()])if(/^(?:xsec_token|msToken|a_bogus|verifyFp|fp)$/i.test(key))url.searchParams.delete(key);url.hash='';return url;}
export function publicNoteMarkup(note:{id:string;title:string;desc:string;author:string}){
 if(!/^[a-f\d]{24}$/i.test(note.id))return '';
 const state={note:{noteDetailMap:{[note.id]:{note:{noteId:note.id,title:note.title.slice(0,240),desc:note.desc.slice(0,120000),user:{nickname:note.author.slice(0,160)}}}}}};
 return '<script>window.__INITIAL_STATE__='+JSON.stringify(state).replace(/</g,'\\u003c')+'</script>';
}
export function publicReadRequest(method:string,url:URL,body:string|undefined,noteId?:string){
 if(['GET','HEAD'].includes(method))return true;
 if(method!=='POST'||(body?.length||0)>8192||!/(^|\.)(?:xiaohongshu|rednote)\.com$/.test(url.hostname)||url.pathname!=='/api/sns/web/v1/feed'||!noteId)return false;
 try{return JSON.parse(body||'{}').source_note_id===noteId;}catch{return false;}
}
/** Fresh, read-only browser context per task. No user's cookies, login or browser profile is imported. */
export async function renderSource(input:URL,accept:(html:string,url:URL)=>boolean){
 await publicTarget(input.hostname,input.protocol==='https:'?443:80);
 const [{default:chromium},{default:puppeteer}]=await Promise.all([import('@sparticuz/chromium'),import('puppeteer-core')]);
 const proxy=await renderProxy();let browser:Awaited<ReturnType<typeof puppeteer.launch>>|undefined;
 try{
  browser=await puppeteer.launch({executablePath:process.env.CHEESECOOL_CHROMIUM_PATH||await chromium.executablePath(),headless:true,args:[...chromium.args.filter(arg=>!['--disable-web-security','--allow-running-insecure-content','--disable-site-isolation-trials'].includes(arg)&&!arg.startsWith('--disable-features=')),'--proxy-server='+proxy.url,'--proxy-bypass-list=<-loopback>','--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--disable-background-networking']});
  const page=await browser.newPage();await page.setViewport({width:1280,height:900});await page.setRequestInterception(true);let xhsTarget:string|undefined,noteId:string|undefined;
  page.on('request',request=>{
   try{
    const url=webUrl(request.url());
    if(request.isNavigationRequest()&&request.frame()===page.mainFrame())noteId ||=url.pathname.match(/\/(?:explore|discovery\/item)\/([a-f\d]{24})(?:\/|$)/i)?.[1];
    if(/(^|\.)xiaohongshu\.com$/.test(url.hostname)&&/\/(?:explore|discovery\/item)\/[a-f\d]{24}/i.test(url.pathname)&&url.searchParams.has('xsec_token'))xhsTarget=url.href;
    if(!publicReadRequest(request.method(),url,request.postData(),noteId)||['image','media','font','websocket','other'].includes(request.resourceType())){void request.abort().catch(()=>{});return;}
    void request.continue().catch(()=>{});
   }catch{void request.abort().catch(()=>{});}
  });
  await page.setBypassServiceWorker(true);page.setDefaultNavigationTimeout(18000);
  await page.goto(input.href,{waitUntil:'domcontentloaded'}).catch(()=>{});
  const started=Date.now();let redirected=false;
  while(Date.now()-started<36000){
   const current=publicPageUrl(page.url());
   if(xhsTarget&&!redirected&&(/\/(?:login|404|error)/.test(current.pathname)||Date.now()-started>6000)){
    redirected=true;const target=new URL(xhsTarget);target.hostname='www.xiaohongshu.com';target.pathname=target.pathname.replace('/discovery/item/','/explore/');target.searchParams.set('xsec_source','pc_feed');await page.goto(target.href,{waitUntil:'domcontentloaded'}).catch(()=>{});continue;
   }
   // Modern clients may fill this published state after hydration without rewriting script tags.
   const note=await page.evaluate(()=>{
    if(!/(^|\.)(?:xiaohongshu|rednote)\.com$/.test(location.hostname))return null;
    const id=location.pathname.match(/\/(?:explore|discovery\/item)\/([a-f\d]{24})(?:\/|$)/i)?.[1];
    if(!id)return null;const data=(window as any).__INITIAL_STATE__?.note?.noteDetailMap?.[id]?.note;
    if(!data||data.noteId!==id)return null;
    return {id,title:typeof data.title==='string'?data.title.slice(0,240):'',desc:typeof data.desc==='string'?data.desc.slice(0,120000):'',author:typeof data.user?.nickname==='string'?data.user.nickname.slice(0,160):''};
   }).catch(()=>null);
   const html=(note?publicNoteMarkup(note):'')+await page.content();if(Buffer.byteLength(html)>3_000_000)throw new Error('渲染页面超过容量');
   if(accept(html,current))return {text:html,url:current};
   await new Promise(r=>setTimeout(r,1500));
  }
  return {text:await page.content(),url:publicPageUrl(page.url())};
 }finally{await browser?.close().catch(()=>{});proxy.close();}
}
