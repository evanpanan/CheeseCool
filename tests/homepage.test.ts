import test from 'node:test';import assert from 'node:assert/strict';
import {extractHtml} from '../lib/extract';import {buildNetwork} from '../lib/knowledge-network';import {homepageTitle} from '../lib/display-title';import {understand} from '../lib/ai';
const intro='Example builds artificial intelligence software and cloud infrastructure for enterprises. Its platform helps teams deploy and manage AI agents.';
const news='On April 15 the subsidiary subscribed US dollars to an investment fund and acquired shares. '.repeat(20);
const home='<title>Home Example - Build the future</title><nav>News Login</nav><main><h1>Enterprise AI infrastructure</h1><p>'+intro+'</p><a href="/features"><h2>Deploy AI agents</h2><p>Manage enterprise agents with one platform.</p></a><section class="news"><h2>Latest news</h2><article><a href="/news/report"><h2>April 21 8-K Current report</h2></a><p>'+news+'</p></article></section></main>';

test('home pages capture site identity and capabilities instead of a long news preview',()=>{
 const result=extractHtml(home,new URL('https://example.org/'));assert.equal(result.capture,'homepage');assert(result.content.includes(intro));assert(result.content.includes('Deploy AI agents'));assert(!result.content.includes('Current report'));assert(!result.content.includes('subscribed US dollars'));assert.equal(result.title,'Home Example - Build the future');
 const graph=buildNetwork([{id:'home',title:result.title,original_url:'https://example.org/',final_url:null,platform:'web',summary:result.summary,ai_summary:null,tags:[],status:'extracted',source_hash:'new',attributes:{capture_level:'homepage',node_title:{text:'Example投资基金',source_hash:'new',original_title:result.title}}}],[]);
 assert.equal(graph.nodes[0].display_title,'Example');assert.equal(homepageTitle('Home XMAX - Invest in the Future of Humanity'),'XMAX');
});
test('explicit articles and routed articles remain article captures, including root articles',()=>{
 for(const url of ['https://example.org/news/report','https://example.org/?p=42','https://example.org/']){
  const result=extractHtml('<title>Current report</title><meta property="og:type" content="article"><article><h1>Current report</h1><p>'+news+'</p></article>',new URL(url));assert.equal(result.capture,'article');assert(result.content.includes('subscribed US dollars'));
 }
 assert.match(extractHtml('<title>Single essay</title><article><p>'+intro+'</p></article>',new URL('https://essay.example.org/')).capture,/article$/);
});
test('homepage summarization tells the model to describe the site while retaining evidence checks',async()=>{
 const previous=globalThis.fetch;let request:any;
 try{globalThis.fetch=async(_url,init)=>{request=JSON.parse(String(init?.body));return Response.json({choices:[{message:{content:JSON.stringify({summary:'Example 为企业提供人工智能软件和云基础设施。',tags:['人工智能','云计算','企业服务'],evidence:['artificial intelligence software and cloud infrastructure']})}}]});};
  await understand('Home Example',intro,{provider:'deepseek',key:'test',model:'test'},4500,'complete','homepage');
  assert.equal(JSON.parse(request.messages[1].content).page_kind,'homepage');assert(request.messages[0].content.includes('不得把某条新闻、公告'));
 }finally{globalThis.fetch=previous;}
});

test('generic shop titles use explicit site identity or host and metadata never counts as captured body',()=>{
 const shell='<title>商店</title><meta name="description" content="AI 与学习会员订阅、短信接码，套餐价格公开，订单进度可查。"><div id="root"></div><script src="/app.js"></script>';
 const result=extractHtml(shell,new URL('https://123.box/'));assert.equal(result.title,'123.box');assert.equal(result.capture,'homepage_metadata_only');assert.equal(homepageTitle('商店','https://123.box/'),'123.box');
 assert.equal(extractHtml(shell.replace('<title>商店</title>','<title>商店</title><meta property="og:site_name" content="Example Shop">'),new URL('https://example.org/')).title,'Example Shop');
 const longMeta=extractHtml('<title>Home</title><meta name="description" content="'+intro.repeat(5)+'"><div id="root"></div>',new URL('https://example.org/'));assert.equal(longMeta.capture,'homepage_metadata_only');
});

test('homepage product cards preserve availability and pricing along with their description',()=>{
 const html='<title>Example Shop</title><main><h1>Our subscriptions</h1><article><h3>ChatGPT Plus</h3><div>Available</div><p>Upgrade your own account</p><div>¥128 / month</div><button>Buy now</button></article><article><h3>Claude Pro</h3><div>Coming soon</div><p>Subscription options</p><div>¥151.80 / month</div></article></main>';
 const result=extractHtml(html,new URL('https://example.org/'));assert.equal(result.capture,'homepage');for(const detail of ['ChatGPT Plus','Available','¥128','Claude Pro','Coming soon'])assert(result.content.includes(detail));assert(!result.content.includes('Buy now'));
});

test('div-based homepage feature grids keep useful capability text and exclude hidden blocks and navigation',()=>{
 const result=extractHtml('<title>Example AI</title><main><h1>AI tools</h1><div><span>Build reliable applications using reusable interaction components.</span></div><div><span>Search and preview the complete library of interface blocks.</span></div><div style="display:none">Never include hidden promotion</div></main><footer>Never include footer links</footer>',new URL('https://example.org/'));
 assert.equal(result.capture,'homepage');assert(result.content.includes('reusable interaction'));assert(result.content.includes('complete library'));assert(!result.content.includes('hidden promotion'));assert(!result.content.includes('footer links'));
});

test('homepage metadata repeated in visible content is archived only once',()=>{
 const description='Example provides reusable public interface components and useful developer tools.';
 const result=extractHtml('<title>Example</title><meta name="description" content="'+description+'"><main><h1>Example</h1><div>'+description+'</div></main>',new URL('https://example.org/'));
 assert.equal(result.content.split(description).length-1,1);
});
