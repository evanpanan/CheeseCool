'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { buildNetwork, type NetworkBookmark, type NetworkEdge } from '@/lib/knowledge-network';
import { particleStory } from '@/lib/cheese-particles';
import { useWorkspaceActivity } from '../workspace-activity';
import { useAppearance } from '../theme-switch';
import { CheeseSculpture } from '../auth/cheese-sculpture';
import { OrbitCanvas } from './orbit-canvas';
import { GenerativeText } from '../generative-text';


export function NetworkExplorer({ bookmarks, edges, fullLibrary=false }: {
  bookmarks: NetworkBookmark[]; edges: NetworkEdge[]; relationMessage?: string;fullLibrary?:boolean;
}) {
  const { composing, savedBookmark, search,clearSearch,focusTarget,publishCatalog } = useWorkspaceActivity();
  const night = useAppearance() === 'dark';
  const [selected, setSelected] = useState('');
  const [libraryExtra,setLibraryExtra]=useState<NetworkBookmark|null>(null);
  useEffect(()=>{setLibraryExtra(item=>item?bookmarks.find(n=>n.id===item.id)||item:null);},[bookmarks]);
  const [renamed,setRenamed]=useState<Record<string,{title:string;title_edited_at:string}>>({});
  useEffect(()=>{setRenamed(current=>Object.fromEntries(Object.entries(current).filter(([id,edit])=>!bookmarks.some(n=>n.id===id&&n.title_edited_at&&n.title_edited_at>=edit.title_edited_at))));},[bookmarks]);
  const [emptyPhase,setEmptyPhase]=useState(1);
  const handledSave = useRef<typeof savedBookmark>(null);
  const focusedExtra=focusTarget?.bookmark&&!bookmarks.some(n=>n.id===focusTarget.id)&&!search?.bookmarks.some(n=>n.id===focusTarget.id)?focusTarget.bookmark:undefined;
  const allBookmarks = useMemo(() => [...new Map([...bookmarks, ...(search?.bookmarks ?? []),...(focusedExtra?[focusedExtra]:[]),...(libraryExtra?[libraryExtra]:[])]
    .map(item => [item.id, renamed[item.id]?{...item,...renamed[item.id]}:item])).values()], [bookmarks, search,focusedExtra,renamed,libraryExtra]);
  const allEdges = useMemo(() => [...new Map([...edges, ...(search?.edges ?? [])]
    .map(item => [[item.source_id, item.target_id].sort().join(':'), item])).values()], [edges, search]);
  const graph = useMemo(() => buildNetwork(allBookmarks, allEdges), [allBookmarks, allEdges]);

  useEffect(() => {
    if (!savedBookmark || savedBookmark === handledSave.current || !graph.nodes.some(node => node.id === savedBookmark.id)) return;
    handledSave.current = savedBookmark;
    setSelected('');
  }, [savedBookmark, graph]);

  useEffect(() => setSelected(search?'':focusTarget?.id||''), [search,focusTarget]);
  useEffect(()=>{publishCatalog({bookmarks:graph.nodes,topics:graph.groups.map(({key,label,size})=>({key,label,size}))});},[graph,publishCatalog]);

  const isEmpty = !graph.nodes.length && !search;


  if (isEmpty) {
    return <section className="workspace-empty hero" aria-labelledby="hero-title"><div className="intelligent-empty"><CheeseSculpture shape={particleStory[emptyPhase].shape} onActivate={()=>setEmptyPhase(value=>(value+1)%particleStory.length)}/><h1 id="hero-title" aria-label="收藏第一条芝士"><GenerativeText text="收藏第一条芝士" paused={composing}/></h1><p className="first-capture-intro">从一个你想留下的链接开始。</p><button type="button" className="app-action first-capture-start" data-emphasis="primary" onClick={()=>window.dispatchEvent(new Event('cheesecool:compose'))}>收藏一个链接</button><small className="first-capture-types">网页、文章和视频链接都可以</small></div></section>;
  }

  return <section className="reference-library-page" aria-label="芝士库">
    <OrbitCanvas libraryPaging={fullLibrary} onLibraryOpen={(item,select=true)=>{setLibraryExtra(item);if(select)setSelected(item.id);}} resultKind={search?.kind} resultTitle={search?.title} resultTotal={search?.total} graph={graph} night={night} query={search?.query ?? ''} searchIds={search?.bookmarks.map(n=>n.id)??null} onClearSearch={clearSearch} searchReasons={search?.searchReasons}
      selected={selected} saved={savedBookmark} onRename={item=>setRenamed(current=>({...current,[item.id]:{title:item.title,title_edited_at:item.title_edited_at}}))} onSelect={id => { if (!id || graph.nodes.some(node => node.id === id)) setSelected(id); }}/>
  </section>;
}
