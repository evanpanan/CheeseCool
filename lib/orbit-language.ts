import {messages} from './messages';

// Only UI controls in the sandbox. Never translate bookmark rows, user tags or document text.
function installLanguage(labels:Record<string,readonly [string,string]>){
 let locale='zh-CN';
 const controls=[
  'button[data-presentation]','button.voice-entry','#topics-toggle .theme-label','[data-g="-1"] .topic-name',
  '[data-library-exit]','[data-library-ask]','[data-library-share]','[data-library-copy]','[data-library-page]',
  '[data-search-clear]','[data-search-share]','[data-search-copy]','.search-result-kicker','.search-bridge-key','.sheet-position button','.sheet-grip','.detail-translate','[data-search-ask]',
  '[data-ask-ai]','[data-research-cluster]','[data-tab]','[data-tab]>span','.detail-action>span',
  '.detail-tool-label','[aria-controls="detail-original-title"]','.detail-source-title>span',
  '[data-close]','[data-edit-title]','[data-open-node]','[data-relation-back]','[data-evidence]','.detail-copy-scope','[data-search-copy]>small'
 ].join(',');
 const original=new WeakMap<Node,{before:string;after:string}>();
 function update(node:Node){
  const text=node.nodeValue;
  if(!text)return;
  const previous=original.get(node);
  const before=previous?.after===text?previous.before:text;
  const key=before.trim();
  let after=before;
  if(locale!=='zh-CN'){
   const en=locale==='en';
   if(Object.hasOwn(labels,key))after=before.replace(key,labels[key][en?0:1]);
   else after=before.replace(/^星群洞察 · (\d+) 条$/,en?'Insights · $1':'星群のインサイト · $1')
    .replace(/^复制本条与关联共 (\d+) 条 · 含笔记与批注$/,en?'$1 items with notes and annotations':'$1 件・メモと注釈を含む')
    .replace(/^搜索结果 · (\d+) 条$/,en?'Results · $1':'検索結果 · $1')
    .replace(/^复制 (\d+) 条给 AI$/,en?'Copy $1 for AI':'$1 件を AI にコピー');
  }
  if(after!==text){original.set(node,{before,after});node.nodeValue=after;}
 }
 function visit(el:Element){
  el.childNodes.forEach(n=>{if(n.nodeType===3)update(n);});
  for(const name of ['title','aria-label']){
   const attr=el.getAttributeNode(name);
   if(attr)update(attr);
  }
 }
 function scan(el:Element){
  if(el.matches(controls))visit(el);
  el.querySelectorAll(controls).forEach(visit);
 }
 const observer=new MutationObserver(records=>{
  for(const record of records){
   if(record.target instanceof Element&&record.target.matches(controls))visit(record.target);
   record.addedNodes.forEach(n=>{if(n instanceof Element&&n.isConnected)scan(n);});
  }
 });
 window.addEventListener('message',e=>{
  if(e.source!==parent||e.data?.type!=='cheesecool:language')return;
  const value=e.data.locale;
  if(!['zh-CN','en','ja'].includes(value)||value===locale)return;
  locale=value;document.documentElement.lang=value;
  observer.disconnect();
  scan(document.body);
  if(locale!=='zh-CN')observer.observe(document.body,{subtree:true,childList:true});
 });
}
const controlLabels=Object.fromEntries([
 '翻译摘要','翻译标题','调整阅读高度','上一条','下一条','虚线为临时连线','星群','语音通话','列表','芝士星群','全部芝士','问 AI','分享','复制给 AI','上一页','下一页','退出搜索','分享结果星群',
 '含笔记与批注','仅基于当前资料问 AI','AI 摘要','关联','资料','网站介绍','网页摘录','打开原文','下载视频',
 '阅读批注','复制链接','提取文案','重新读取','原标题','收起原标题','关闭详情','查看详情','‹ 返回关联',
 '依据','仅复制本条 · 含笔记与批注'
].map(key=>[key,messages[key]]));
export const orbitLanguage=';(()=>{const __name=(fn)=>fn;('+installLanguage.toString()+')('+JSON.stringify(controlLabels).replace(/</g,'\\u003c')+');})();';
