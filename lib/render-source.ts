import {webUrl} from './urls';
import {renderProxy,publicTarget} from './render-proxy';

export function publicPageUrl(value:string){const url=webUrl(value);for(const key of [...url.searchParams.keys()])if(/^(?:xsec_token|msToken|a_bogus|verifyFp|fp)$/i.test(key))url.searchParams.delete(key);url.hash='';return url;}
/** Fresh, read-only browser context per task. No user's cookies, login or browser profile is imported. */
export async function renderSource(input:URL,accept:(html:string,url:URL)=>boolean){
 await publicTarget(input.hostname,input.protocol==='https:'?443:80);
 const [{default:chromium},{default:puppeteer}]=await Promise.all([import('@sparticuz/chromium'),import('puppeteer-core')]);
 const proxy=await renderProxy();let browser:Awaited<ReturnType<typeof puppeteer.launch>>|undefined;
 try{
  browser=await puppeteer.launch({executablePath:process.env.CHEESECOOL_CHROMIUM_PATH||await chromium.executablePath(),headless:true,args:[...chromium.args.filter(arg=>!['--disable-web-security','--allow-running-insecure-content','--disable-site-isolation-trials'].includes(arg)&&!arg.startsWith('--disable-features=')),'--proxy-server='+proxy.url,'--proxy-bypass-list=<-loopback>','--disable-quic','--force-webrtc-ip-handling-policy=disable_non_proxied_udp','--disable-background-networking']});
  const page=await browser.newPage();await page.setViewport({width:1280,height:900});await page.setRequestInterception(true);let xhsTarget:string|undefined;
  page.on('request',request=>{
   try{
    const url=webUrl(request.url());
    if(/(^|\.)xiaohongshu\.com$/.test(url.hostname)&&/\/(?:explore|discovery\/item)\/[a-f\d]{24}/i.test(url.pathname)&&url.searchParams.has('xsec_token'))xhsTarget=url.href;
    if(!['GET','HEAD'].includes(request.method())||['image','media','font','websocket','other'].includes(request.resourceType())){void request.abort().catch(()=>{});return;}
    void request.continue().catch(()=>{});
   }catch{void request.abort().catch(()=>{});}
  });
  await page.setBypassServiceWorker(true);page.setDefaultNavigationTimeout(18000);
  await page.goto(input.href,{waitUntil:'domcontentloaded'}).catch(()=>{});
  const started=Date.now();let redirected=false;
  while(Date.now()-started<36000){
   const current=publicPageUrl(page.url());
   if(xhsTarget&&!redirected&&/\/(?:login|404|error)/.test(current.pathname)){
    redirected=true;const target=new URL(xhsTarget);target.hostname='www.xiaohongshu.com';target.pathname=target.pathname.replace('/discovery/item/','/explore/');await page.goto(target.href,{waitUntil:'domcontentloaded'}).catch(()=>{});continue;
   }
   const html=await page.content();if(Buffer.byteLength(html)>3_000_000)throw new Error('渲染页面超过容量');
   if(accept(html,current))return {text:html,url:current};
   await new Promise(r=>setTimeout(r,1500));
  }
  return {text:await page.content(),url:publicPageUrl(page.url())};
 }finally{await browser?.close().catch(()=>{});proxy.close();}
}
