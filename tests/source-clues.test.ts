import test from 'node:test';
import assert from 'node:assert/strict';
import {sourceEdges,sourceAddress,graphFindings} from '../lib/source-clues';
import {mentionEdges,symbolIndex} from '../lib/graph-evidence';
import {bodyMention} from '../lib/knowledge-relations';
import {buildNetwork} from '../lib/knowledge-network';

const item=(id:string,path:string,title=id)=>({id,title,original_url:'https://'+path,platform:'web' as const,final_url:null,summary:'',ai_summary:null,tags:['人工智能'],status:'limited',content:'',source_hash:''});
const rows=[item('publication','crosscheckresearch.substack.com/','Crosscheck Research'),
 item('medium','veereinpala.medium.com/?token=secret'),
 item('linkedin','www.linkedin.com/in/veereinpala?utm_source=share','Sign Up'),
 item('x','x.com/CrosscheckEq'),item('top','crosscheckresearch.substack.com/p/short-top-financial-top','Short TOP Financial'),
 item('stock','example.org','XMAX')];
test('profiles, possible matches and published articles stay distinct without inventing a common author',()=>{
 const links=sourceEdges([...rows,item('copy','linkedin.com/in/VeereinPala/')]);
 assert.deepEqual(links.map(e=>[e.source_id,e.target_id,e.clue?.type]).sort(),[['linkedin','medium','handle'],['publication','x','stem'],['top','publication','channel']]);
 const findings=graphFindings(rows,links,'medium');
 assert.equal(findings[0].signal?.term,'veereinpala');
 assert.doesNotMatch(JSON.stringify(findings),/secret|utm_source|Sign Up/);
 assert.equal(sourceAddress('https://evilx.com/CrosscheckEq'),undefined);
 assert.equal(sourceAddress('https://x.com/research'),undefined);
 assert.deepEqual(sourceEdges([rows[0],item('other','x.com/NewResearch')]),[]);
});
test('a mention through an article surfaces a trail without inventing a direct link',()=>{
 const hits=mentionEdges(symbolIndex(rows),[{id:'top',symbol:'XMAX'}]);
 const graph=buildNetwork(rows,[...sourceEdges(rows),...hits]);
 const findings=graphFindings(graph.nodes,graph.links);
 assert.equal(findings[0].signal?.type,'trail');
 assert.deepEqual(findings[0].items.map(i=>i.id),['publication','top','stock']);
 assert.equal(findings.length,3);
 assert.equal(graph.links.length,4);
 assert.equal(graphFindings(rows,[...sourceEdges(rows),{...hits[0],mentionFrom:'stock'}]).some(f=>f.signal?.type==='trail'),false);
});
test('manual links take precedence, and profile mentions require a whole handle',()=>{
 const links=sourceEdges(rows);
 const graph=buildNetwork(rows,[...links,{source_id:'medium',target_id:'linkedin',score:1,kind:'manual'}]);
 assert.equal(graph.links.filter(l=>l.clue?.type==='handle').length,0);
 assert.equal(bodyMention({...rows[4],content:'@CrossCheckEq posted'},rows[3])?.symbol,'CROSSCHECKEQ');
 assert.equal(bodyMention({...rows[4],content:'CrossCheckEquipment'},rows[3]),undefined);
});
