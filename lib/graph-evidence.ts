import {sourceAddress} from './source-clues';
import type {NetworkEdge} from './knowledge-network';

// Categories remain available for browsing, but cannot by themselves establish a link.
const generic=new Set(['人工智能','ai','artificial intelligence','社交媒体','科技','互联网','投资','股票','金融','商业','企业战略','工具','资讯','新闻','视频','网页','未分类','知识管理','个人成长','前端开发','软件开发','编程','设计','教育','科普']);
export function specificTag(tag:string){
 return !generic.has(tag.normalize('NFKC').trim().toLowerCase().replace(/^tag:/,''));
}

// Only a standalone symbol or leading symbol of a named home page, never every acronym in a title.
export function titleSymbol(title:string){
 const candidate=title.trim().match(/^(?:Home\s+)?\$?([A-Z][A-Z0-9]{3,15})(?:\s+[|—–-]\s+.*)?$/u)?.[1];
 return candidate&&!/^(HOME|NEWS|ABOUT|LOGIN|HELP|OPEN|FREE|SITE|BLOG|HTML|HTTP|HTTPS|JSON|README|INDEX|APP|TOOLS|MORE|INFO)$/.test(candidate)?candidate:undefined;
}

export function sourceSymbol(item:{title:string;original_url?:string}){
 const profile=item.original_url&&sourceAddress(item.original_url);
 if(profile&&!profile.article&&/^[a-z][a-z0-9]{6,15}$/.test(profile.handle))return profile.handle.toUpperCase();
 return titleSymbol(item.title||'');
}
export function symbolIndex(items:{id:string;title:string;original_url?:string}[]){
 const index=new Map<string,string|null>();
 for(const item of items){
  const name=sourceSymbol(item);
  if(name)index.set(name,index.has(name)?null:item.id);
 }
 return new Map([...index].filter((pair):pair is [string,string]=>!!pair[1]));
}
export function mentionEdges(index:Map<string,string>,hits:{id:string;symbol:string}[]):NetworkEdge[]{
 const links=new Map<string,NetworkEdge>();
 for(const {id,symbol} of hits){
  const target=index.get(symbol);
  if(!target||target===id)continue;
  const [source_id,target_id]=[id,target].sort();
  links.set(source_id+':'+target_id,{source_id,target_id,score:.98,mention:symbol,mentionFrom:id});
 }
 return [...links.values()];
}
