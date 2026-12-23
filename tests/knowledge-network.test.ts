import assert from 'node:assert/strict';
import test from 'node:test';
import { buildNetwork, type NetworkBookmark } from '../lib/knowledge-network';

function bookmark(id: string, tags: string[]): NetworkBookmark {
  return {
    id, title: id, tags, status: 'indexed', original_url: 'https://example.org/' + id,
    final_url: null, platform: 'web', summary: '', ai_summary: null,
  };
}

test('groups related tags, sizes nodes by actual connections, and preserves isolated bookmarks', () => {
  const bookmarks = [
    bookmark('hub', ['工具', 'AI']), bookmark('related', ['ai']),
    bookmark('article', ['工具']), bookmark('other', []),
  ];
  const edges = [
    { source_id: 'hub', target_id: 'related', score: .96 },
    { source_id: 'hub', target_id: 'article', score: .62 },
    { source_id: 'other', target_id: 'outside-current-view', score: .9 },
  ];
  const graph = buildNetwork(bookmarks, edges);
  assert.equal(graph.links.length, 2);
  assert.equal(graph.nodes.length, 4);
  assert.deepEqual(graph.groups.map(group => [group.label, group.size]), [['AI', 2], ['工具', 1], ['未分类', 1]]);
  const byId = new Map(graph.nodes.map(node => [node.id, node]));
  assert.deepEqual(byId.get('hub')?.connections.map(item => item.id), ['related', 'article']);
  assert.equal(byId.get('other')?.connections.length, 0);
  assert.ok(byId.get('hub')!.radius > byId.get('related')!.radius);
  assert.ok(graph.nodes.every(node => node.x >= 0 && node.x <= graph.width && node.y >= 0 && node.y <= graph.height));
  assert.deepEqual(buildNetwork(bookmarks, edges), graph);
});

test('uses bounded, distinguishable tag links when vectors are absent', () => {
  const bookmarks = Array.from({ length: 16 }, (_, n) => bookmark('id-' + n, ['同一主题']));
  const graph = buildNetwork(bookmarks, []);
  assert.ok(graph.links.length > 0);
  assert.ok(graph.links.every(link => link.kind === 'tag'));
  assert.ok(graph.nodes.every(node => node.connections.length <= 2));
  assert.equal(new Set(graph.links.map(edge => [edge.source_id, edge.target_id].sort().join(':'))).size, graph.links.length);
});

test('adapts clusters to portrait without changing collections or their relationships', () => {
  const bookmarks = Array.from({ length: 45 }, (_, index) =>
    bookmark('portrait-' + index, ['主题' + index % 5, '连接' + index % 3]));
  const landscape = buildNetwork(bookmarks, []);
  const portrait = buildNetwork(bookmarks, [], true);
  assert.ok(portrait.height > portrait.width);
  assert.deepEqual(portrait.nodes.map(node => node.id).sort(), landscape.nodes.map(node => node.id).sort());
  assert.deepEqual(portrait.links, landscape.links);
  assert.ok(portrait.nodes.every(node => node.x >= 0 && node.x <= portrait.width && node.y >= 0 && node.y <= portrait.height));
});

import {symbolIndex,mentionEdges} from '../lib/graph-evidence';
import {bodyMention} from '../lib/knowledge-relations';
import {neighborhoodScope} from '../lib/share-neighborhood';

test('explicit body mentions bridge categories without connecting every AI bookmark',()=>{
 const root={...bookmark('root',['人工智能','投资']),title:'Home XMAX - Invest in the Future of Humanity'};
 const top={...bookmark('top',['股票']),title:'Short TOP Financial ($TOP)'};
 const rows=[root,top,...Array.from({length:8},(_,i)=>bookmark('ai'+i,['人工智能']))];
 const persisted=rows.slice(2,5).map(n=>({source_id:'root',target_id:n.id,score:.43,kind:'tag' as const}));
 const hits=mentionEdges(symbolIndex(rows),[{id:'root',symbol:'XMAX'},{id:'top',symbol:'XMAX'}]);
 const graph=buildNetwork(rows,[...persisted,...hits]);
 assert.equal(graph.links.length,1);
 assert.equal(graph.links[0].mention,'XMAX');
 assert.deepEqual(graph.nodes.find(n=>n.id==='root')?.connections.map(n=>n.id),['top']);
 const scope=neighborhoodScope(graph,'root');
 assert.deepEqual(scope?.kind==='neighborhood'&&scope.ids,['root','top']);
 assert.equal(graph.groups.find(g=>g.label==='人工智能')?.size,9);
 assert.equal(buildNetwork(rows,persisted,false,false).links.length,3);
});
test('symbol boundaries, ambiguity, evidence and manual precedence',()=>{
 const a={...bookmark('a',[]),title:'ABCD',content:'',source_hash:'a'};
 const b={...bookmark('b',[]),content:'非目标 XABCD ABCD2',source_hash:'b'};
 assert.equal(bodyMention(b,a),undefined);
 b.content='资料'.repeat(2400)+'中文提到 $abcd，代码。';
 assert.match(bodyMention(b,a)!.quote,/\$abcd/);
 assert.equal(symbolIndex([a,{...a,id:'another'}]).size,0);
 const hit=mentionEdges(symbolIndex([a,b]),[{id:'b',symbol:'ABCD'}]);
 const manual={source_id:'a',target_id:'b',kind:'manual' as const,score:1};
 assert.deepEqual(buildNetwork([a,b],[manual,...hit]).links,[manual]);
 assert.deepEqual(buildNetwork([a,b],[...hit,manual]).links,[manual]);
});
