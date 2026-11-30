import {extract} from '../lib/extract';
import {publicPageUrl} from '../lib/render-source';
const urls=process.argv.slice(2);
if(!urls.length)throw new Error('提供真实公开链接，例如 npm run eval:capture -- https://123.box/');
const results=[];
for(const value of urls){const url=new URL(value),started=Date.now();try{const result=await extract(url);results.push({url:publicPageUrl(value).href,platform:result.platform,scope:result.completeness,quality:result.quality||null,characters:result.data?.content.length||0,failure:result.failure,elapsed_ms:Date.now()-started});}catch{results.push({url:publicPageUrl(value).href,failure:'evaluation_failed',elapsed_ms:Date.now()-started});}}
console.log(JSON.stringify({scope:'live-public-capture-no-user-login',tested:results.length,usable:results.filter(r=>'quality' in r&&r.quality?.state==='usable').length,results},null,2));
