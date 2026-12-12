import {bookmarkSearchQuery,bookmarkMatchIndex,bookmarkPreviewMatcher} from './bookmark-search';
import type {NetworkBookmark} from './knowledge-network';
import {bookmarkDisplayTitle} from './display-title';
import {workspaceIntent} from './workspace-input';
export type WorkspaceCommand={id:string;type:'bookmark'|'topic'|'action'|'search';label:string;description:string;value:string};
export function workspaceCommands(query:string,catalog:{bookmarks:NetworkBookmark[];topics:{key:string;label:string;size:number}[]}):WorkspaceCommand[]{
 const q=query.trim().normalize('NFKC').toLowerCase();
 if(!q||workspaceIntent(query).kind==='save')return[];
 const terms=bookmarkSearchQuery(query).split(' ').filter(Boolean),rankMatch=bookmarkPreviewMatcher(query);
 const bookmarks=catalog.bookmarks.map((n,index)=>({n,index,rank:Math.max(rankMatch(n.title,n.tags),rankMatch(bookmarkDisplayTitle(n),[]))})).filter(n=>n.rank>0).sort((a,b)=>b.rank-a.rank||a.index-b.index).slice(0,6).map(({n})=>n).map(n=>({id:'bookmark:'+n.id,type:'bookmark' as const,label:n.title_edited_at?n.title:bookmarkDisplayTitle(n),description:n.tags.slice(0,2).join(' · ')||'打开芝士',value:n.id}));
 const topics=catalog.topics.filter(n=>terms.some(term=>bookmarkMatchIndex(n.label.normalize('NFKC'),term)>=0)).slice(0,4).map(n=>({id:'topic:'+n.key,type:'topic' as const,label:n.label,description:n.size+' 条芝士',value:n.key}));
 const actions=[['fit','适应画布','完整显示当前芝士','恢复画布 重置缩放 全局 fit'],['restore','恢复初始布局','还原拖动过的节点'],['theme','切换明暗主题','切换外观'],['manage','内容管理','查看原文和处理任务']].filter(a=>!q||a.join(' ').toLowerCase().includes(q)).map(([value,label,description])=>({id:'action:'+value,type:'action' as const,label,description,value}));
 return [...bookmarks,...topics,...actions,...(q?[{id:'search',type:'search' as const,label:'搜索全部芝士',description:'搜索「'+query.trim()+'」',value:query.trim()}]:[])];
}
