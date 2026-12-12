import test from'node:test';import assert from'node:assert/strict';import{build}from'esbuild';import vm from'node:vm';import{publicNeighborhood}from'../lib/public-constellation';import{formatBookmarkExport}from'../lib/bookmark-export';
const uid='00000000-0000-0000-0000-000000000001',id='00000000-0000-0000-0000-000000000002',token='a'.repeat(43);
async function fixture(entry='app/api/collection-shares/route.ts'){
 const state={user:{id:uid}as{id:string}|null,available:true,materialCalls:[]as any[],writes:[]as any[],rpcCalls:[]as any[],reads:[]as string[],dbReads:[]as string[],snapshot:{title:'公开星群',createdAt:'2026-12-05',rootId:'item-1',warnings:[],items:['item-1','item-2','item-3'].map(id=>({id,title:id,tags:[],scope:'已保存',summary:'摘要',summaryKind:'ai',original:'正文'})),relations:[{source:'item-1',target:'item-2',score:.8,kind:'semantic'},{source:'item-2',target:'item-3',score:.7,kind:'semantic'}]} as any};
 function query(service=false){const filters:any={};let update:any;const q:any={select:()=>q,eq:(k:string,v:unknown)=>{filters[k]=v;return q;},is:(k:string,v:unknown)=>{filters[k]=v;return q;},order:()=>q,limit:()=>q,insert:(row:unknown)=>{state.writes.push(row);return q;},update:(row:unknown)=>{update=row;state.writes.push({update:row});return q;},single:async()=>({data:{id},error:null}),maybeSingle:async()=>({data:service?state.available&&filters.token===token?{id,snapshot:state.snapshot}:null:filters.id===id&&filters.user_id===uid?{id}:null,error:null}),then:(resolve:any)=>Promise.resolve({data:[],count:0,error:null}).then(resolve)};return q;}
 const db={auth:{getUser:async()=>({data:{user:state.user}})},from:(table:string)=>{state.dbReads.push(table);return query()}},service={from:(table:string)=>{state.reads.push(table);return query(true);},rpc:async(name:string,args:unknown)=>{state.rpcCalls.push({name,args});return{data:{next:2,total:2,added:2,done:true},error:null};}};
 const mocks:Record<string,string>={'supabase':'export const database=async()=>globalThis.bridge.db;export const serviceDatabase=()=>globalThis.bridge.service;','collection-material':`export const collectionRows=async()=>[];export const collectionGroups=()=>[];export const collectionScope=(s)=>{if(!s||!['all','tag','items','neighborhood','category'].includes(s.kind))throw Error('invalid');return s;};export const collectionMaterial=async(db,user,scope,notes)=>{globalThis.bridge.state.materialCalls.push({user,scope,notes});return{...(scope.kind==='neighborhood'?{rootId:'item-1'}:{}),items:[{id:'item-1',title:'测试',tags:[],scope:'已保存',summary:'',summaryKind:'source'}],warnings:[]};};`,'next/cache':'export const revalidatePath=()=>{};','next/server':'export const after=()=>{};','knowledge-jobs':'export const runKnowledgeJobs=async()=>{};'};
 const code=await build({entryPoints:[entry],bundle:true,write:false,platform:'node',format:'cjs',plugins:[{name:'mocks',setup(b){b.onResolve({filter:/.*/},a=>{const key=a.path.startsWith('next/')?a.path:a.path.split('/').pop()!;if(key in mocks)return{path:key,namespace:'mock'};});b.onLoad({filter:/.*/,namespace:'mock'},a=>({contents:mocks[a.path]}));}}]});const c:any={module:{exports:{}},require,bridge:{state,db,service},Request,Response,URL,Buffer,console,setTimeout,clearTimeout,setInterval,clearInterval,performance,process:{env:{NEXT_PUBLIC_SITE_URL:'https://cheese.test'}}};c.exports=c.module.exports;vm.runInNewContext(code.outputFiles[0].text,c);return{state,get:(query='',shareToken=token)=>c.module.exports.GET(new Request('https://cheese.test/api/collection-shares/'+shareToken+'/reference'+query),{params:Promise.resolve({token:shareToken})}),post:(body:unknown,origin='https://cheese.test')=>c.module.exports.POST(new Request('https://cheese.test/api/collection-shares',{method:'POST',headers:{origin},body:JSON.stringify(body)}),{params:Promise.resolve({token})})};
}
test('creating a share uses the authenticated owner, explicit collection scope and unguessable CheeseCool URL',async()=>{const h=await fixture(),r=await h.post({scope:{kind:'all'},includeNotes:false,user_id:'attacker'}),d=await r.json();assert.equal(r.status,200);assert.match(d.url,/^https:\/\/cheese.test\/s\/[A-Za-z0-9_-]{43}$/);assert.equal(h.state.materialCalls[0].user,uid);assert.equal(h.state.materialCalls[0].notes,false);assert.equal(h.state.writes[0].user_id,uid);assert.equal(h.state.writes[0].item_count,1);assert.equal(h.state.writes[0].snapshot.items[0].title,'测试');});
test('revocation checks ownership and never changes the snapshot; unsigned writes fail',async()=>{const h=await fixture();assert.equal((await h.post({operation:'revoke',id})).status,200);assert.deepEqual(Object.keys(h.state.writes[0].update),['revoked_at']);assert.equal((await h.post({operation:'revoke',id:'00000000-0000-0000-0000-000000000003'})).status,404);assert.equal((await h.post({},'https://other.test')).status,403);h.state.user=null;assert.equal((await h.post({scope:{kind:'all'},includeNotes:false})).status,401);});
test('joining a share always imports into the session account, supports batches, and rejects revoked links',async()=>{const h=await fixture('app/api/collection-shares/[token]/import/route.ts');let r=await h.post({start:0,recipient:'attacker'});assert.equal(r.status,200);assert.equal(h.state.rpcCalls[0].args.recipient,uid);assert.equal(h.state.rpcCalls[0].args.share_token,token);assert.equal((await h.post({start:-1})).status,400);h.state.available=false;assert.equal((await h.post({start:0})).status,404);h.state.user=null;assert.equal((await h.post({start:0})).status,401);assert.equal(h.state.rpcCalls.length,1);});

test('node neighborhood sharing creates a CheeseCool page with the selected node as its root',async()=>{const h=await fixture(),scope={kind:'neighborhood',id,ids:[id],links:[]},r=await h.post({scope,includeNotes:false}),d=await r.json();assert.equal(r.status,200);assert.match(d.url,/https:\/\/cheese.test\/s\//);assert.equal(h.state.materialCalls[0].scope.kind,'neighborhood');assert.equal(h.state.writes[0].snapshot.rootId,'item-1');assert.match(h.state.writes[0].title,/关联星群/);});

test('joining a nested public node page imports only that root and its direct constellation',async()=>{const h=await fixture('app/api/collection-shares/[token]/import/route.ts');const r=await h.post({start:0,root:'item-1',recipient:'attacker'});assert.equal(r.status,200);assert.equal(h.state.rpcCalls[0].name,'import_collection_share_subset');assert.deepEqual([...h.state.rpcCalls[0].args.item_keys],['item-1','item-2']);assert.equal(h.state.rpcCalls[0].args.recipient,uid);assert.equal((await h.post({start:0,root:'not-public'})).status,404);assert.equal(h.state.rpcCalls.length,1);});

test('category pages keep the category name and exact selected scope',async()=>{const h=await fixture(),scope={kind:'category',key:'tag:人工智能',ids:[id],links:[]};const r=await h.post({scope,includeNotes:false});assert.equal(r.status,200);assert.equal(h.state.writes[0].title,'人工智能');assert.equal(h.state.materialCalls[0].scope.kind,'category');assert.equal(h.state.writes[0].scope.key,'tag:人工智能');});

test('public AI reference uses the same published one-hop scope as node pages and imports, regardless of search or nesting',async()=>{
 const h=await fixture('app/api/collection-shares/[token]/reference/route.ts');h.state.user=null;
 const parent=publicNeighborhood(h.state.snapshot,'item-1')!;
 assert.deepEqual(parent.items.map(i=>i.id),['item-1','item-2']);
 const local=publicNeighborhood(parent,'item-2')!;
 assert(!local.items.some(i=>i.id==='item-3'),'the nested browser has only its parent subset');
 for(const query of ['?node=item-1&query=item-1&limit=1','?node=item-2']){
  const response=await h.get(query),data=await response.json(),node=new URLSearchParams(query).get('node')!;
  const canonical=publicNeighborhood(h.state.snapshot,node)!;
  assert.equal(response.status,200);assert.equal(data.text,formatBookmarkExport(canonical));assert.equal(data.count,canonical.items.length);
  assert.equal(response.headers.get('cache-control'),'private, no-store');
 }
 assert.equal((await(await h.get('?node=item-2')).json()).count,3,'re-rooting uses the original published snapshot');
 assert(h.state.reads.every(table=>table==='collection_shares'),'never read private bookmarks or notes');
 assert.equal(h.state.rpcCalls.length,0,'reading does not import or start processing');
});

test('public AI reference includes direct neighbors beyond the 2000-node canvas boundary without including second hops',async()=>{
 const h=await fixture('app/api/collection-shares/[token]/reference/route.ts');
 h.state.snapshot={title:'大型已发布星群',createdAt:'2026-12-05',exactLinks:true,warnings:[],items:Array.from({length:2005},(_,i)=>({id:'item-'+i,title:'资料 '+i,tags:[],scope:'已保存',summary:'',summaryKind:'source',original:'完整原文 '+i})),relations:[{source:'item-0',target:'item-2001',score:.8,kind:'semantic'},{source:'item-0',target:'item-2003',score:.7,kind:'semantic'},{source:'item-2001',target:'item-2004',score:.6,kind:'semantic'}]};
 const page=publicNeighborhood(h.state.snapshot,'item-0')!;assert.deepEqual(page.items.map(i=>i.id),['item-0','item-2001','item-2003']);
 const response=await h.get('?node=item-0'),data=await response.json();assert.equal(response.status,200);assert.equal(data.count,3);assert.equal(data.text,formatBookmarkExport(page));assert.match(data.text,/完整原文 2001/);assert.match(data.text,/完整原文 2003/);assert(!data.text.includes('完整原文 2004'));
 const importer=await fixture('app/api/collection-shares/[token]/import/route.ts');importer.state.snapshot=h.state.snapshot;assert.equal((await importer.post({start:0,root:'item-0'})).status,200);assert.deepEqual([...importer.state.rpcCalls[0].args.item_keys],page.items.map(i=>i.id));
});

test('public AI reference honors revocation and only exposes notes already present in the published snapshot',async()=>{
 const h=await fixture('app/api/collection-shares/[token]/reference/route.ts');
 let response=await h.get('?node=item-1&includeNotes=true');assert.equal(response.status,200);assert(!(await response.json()).text.includes('附加笔记'));
 h.state.snapshot.items[0].notes='主动公开的笔记';response=await h.get('?node=item-1');assert.match((await response.json()).text,/主动公开的笔记/);
 assert.equal((await h.get('?node=not-published')).status,404);assert.equal((await h.get('')).status,400);assert.equal((await h.get('?node='+ 'x'.repeat(101))).status,400);assert.equal((await h.get('?node=item-1','invalid')).status,404);
 h.state.available=false;response=await h.get('?node=item-1');assert.equal(response.status,404);assert.equal(response.headers.get('cache-control'),'private, no-store');assert(!(await response.text()).includes('主动公开的笔记'));assert.equal(h.state.writes.length,0);
});


test('search result share titles remain the same in the persisted public page and reject invalid labels',async()=>{
 const h=await fixture();assert.equal((await h.post({scope:{kind:'items',ids:[id]},title:'“马斯克”的搜索结果',includeNotes:false})).status,200);
 assert.equal(h.state.writes[0].title,'“马斯克”的搜索结果');assert.equal(h.state.writes[0].snapshot.title,'“马斯克”的搜索结果');
 for(const title of ['', '🧀'.repeat(241),42])assert.equal((await h.post({scope:{kind:'items',ids:[id]},title,includeNotes:false})).status,400);
 assert.equal(h.state.writes.length,1);
});

test('share management reads link records without loading the library and private failures remain uncached',async()=>{const h=await fixture(),response=await h.get('?mode=manage'),data=await response.json();assert.equal(response.status,200);assert.equal(Object.hasOwn(data,'total'),false);assert.equal(Object.hasOwn(data,'groups'),false);assert.deepEqual(h.state.dbReads,['collection_shares']);assert.equal(response.headers.get('cache-control'),'private, no-store');h.state.user=null;const denied=await h.get('?mode=manage');assert.equal(denied.status,401);assert.equal(denied.headers.get('cache-control'),'private, no-store');});
