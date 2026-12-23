import assert from 'node:assert/strict';
import test from 'node:test';
import { workspaceIntent } from '../lib/workspace-input';

test('routes links and share text to saving while preserving natural language search', () => {
  for (const value of ['https://github.com/evanpanan/CheeseCool', '看这个 https://x.com/test/status/123 分享给你', 'https://']) {
    assert.equal(workspaceIntent(value).kind, 'save');
  }
  assert.deepEqual(workspaceIntent(' github.com/evanpanan/CheeseCool '), {
    kind: 'save', value: 'https://github.com/evanpanan/CheeseCool',
  });
  assert.equal(workspaceIntent('www.example.org/path?q=1').kind, 'save');
  for (const value of ['如何设计智能收藏产品', 'CheeseCool', 'example.com 的资料', '  ']) {
    assert.equal(workspaceIntent(value).kind, 'search');
  }
});

import {pastedLinks} from '../lib/urls';
test('mixed research notes yield four destinations without challenge tokens or surrounding prose',()=>{
 const result=pastedLinks(String.raw`早期专栏（现在打不开）\
现用研究专栏 https\://crosscheckresearch.substack.com/\
Medium个人专栏 https\://veereinpala.medium.com/?\_\_cf_chl_rt_tk=test\
LinkedIn个人主页 https\://www\.linkedin.com/in/veereinpala?utm_source=share_via&utm_content=profile&utm_medium=member_android\
X账号 https\://x.com/CrosscheckEq\
其他文字无需收藏。`);
 assert.deepEqual(result,{urls:['https://crosscheckresearch.substack.com/','https://veereinpala.medium.com/','https://www.linkedin.com/in/veereinpala','https://x.com/CrosscheckEq'],duplicates:0,invalid:0});
});
test('batch extraction handles markdown, duplicates, unsafe credentials and signed queries',()=>{
 const result=pastedLinks('[文档](https://a.example/wiki/A_(B))，https://a.example/wiki/A_(B)?utm_source=test https://user:password@b.example/ https://c.example/?q=a%20b&v=1#part;https://d.example。');
 assert.deepEqual(result,{urls:['https://a.example/wiki/A_(B)','https://c.example/?q=a%20b&v=1#part','https://d.example/'],duplicates:1,invalid:1});
});
