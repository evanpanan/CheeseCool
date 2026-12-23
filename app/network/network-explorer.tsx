'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import {graphFindings} from '@/lib/source-clues';
import { buildNetwork, type NetworkBookmark, type NetworkEdge } from '@/lib/knowledge-network';
import { GraphLoading } from './graph-loading';
import { particleStory } from '@/lib/cheese-particles';
import { useWorkspaceActivity } from '../workspace-activity';
import { useAppearance } from '../theme-switch';
import { CheeseSculpture } from '../auth/cheese-sculpture';
import { useRouter } from 'next/navigation';
import { useText } from '../language';
import { VoicePanel } from '../voice-panel';
import { OrbitCanvas } from './orbit-canvas';
import { GenerativeText } from '../generative-text';


// An empty library has no graph toolbar yet. Keep voice notes and history accessible.
function EmptyLibraryVoice(){
  const {navigationUserId,locateBookmark}=useWorkspaceActivity();
  const router=useRouter(),tr=useText();
  const [open,setOpen]=useState(false);
  if(!navigationUserId)return null;
  return <>
    <button type="button" className="app-action" data-emphasis="quiet" aria-haspopup="dialog"
      onClick={()=>setOpen(true)}>{tr('语音通话')}</button>
    {open&&<VoicePanel key={navigationUserId} owner={navigationUserId} onLocate={locateBookmark}
      onClose={saved=>{setOpen(false);if(saved)router.refresh();}}/>}
  </>;
}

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
  // buildNetwork resolves duplicate pairs by evidence priority, independent of search order.
  const allEdges = useMemo(() => [...edges,...(search?.edges??[])], [edges,search]);
  const graph = useWorkspaceGraph(allBookmarks,allEdges);
  const previousCanvas=useRef<React.ReactElement|null>(null);

  useEffect(() => {
    if (!graph || !savedBookmark || savedBookmark === handledSave.current || !graph.nodes.some(node => node.id === savedBookmark.id)) return;
    handledSave.current = savedBookmark;
    setSelected('');
  }, [savedBookmark, graph]);

  useEffect(() => setSelected(search?'':focusTarget?.id||''), [search,focusTarget]);
  useEffect(()=>{if(graph)publishCatalog({findings:graphFindings(graph.nodes,graph.links,savedBookmark?.id),bookmarks:graph.nodes,topics:graph.groups.map(({key,label,size})=>({key,label,size}))});},[graph,publishCatalog,savedBookmark?.id]);

  const canvas=graph?<OrbitCanvas libraryPaging={fullLibrary} onLibraryOpen={(item,select=true)=>{setLibraryExtra(item);if(select)setSelected(item.id);}} resultKind={search?.kind} resultTitle={search?.title} resultTotal={search?.total} graph={graph} night={night} query={search?.query ?? ''} searchIds={search?.bookmarks.map(n=>n.id)??null} onClearSearch={clearSearch} searchReasons={search?.searchReasons}
    selected={selected} saved={savedBookmark} onRename={item=>setRenamed(current=>({...current,[item.id]:{title:item.title,title_edited_at:item.title_edited_at}}))} onSelect={id => { if (!id || graph.nodes.some(node => node.id === id)) setSelected(id); }}/>:null;
  useEffect(()=>{if(canvas)previousCanvas.current=canvas;},[canvas]);
  if(!graph&&!previousCanvas.current)return <GraphLoading/>;
  const isEmpty = graph&&!graph.nodes.length && !search;


  if (isEmpty) {
    return <section className="workspace-empty hero" aria-labelledby="hero-title"><div className="intelligent-empty"><CheeseSculpture shape={particleStory[emptyPhase].shape} onActivate={()=>setEmptyPhase(value=>(value+1)%particleStory.length)}/><h1 id="hero-title" aria-label="收藏第一条芝士"><GenerativeText text="收藏第一条芝士" paused={composing}/></h1><p className="first-capture-intro">从一个你想留下的链接开始。</p><button type="button" className="app-action first-capture-start" data-emphasis="primary" onClick={()=>window.dispatchEvent(new Event('cheesecool:compose'))}>收藏一个链接</button><EmptyLibraryVoice/><small className="first-capture-types">粘贴链接即可收藏，输入关键词就能找回</small></div></section>;
  }

  return <section className="reference-library-page" aria-label="芝士库" aria-busy={!graph} inert={!graph}>
    {canvas??previousCanvas.current}
  </section>;
}

type Graph=ReturnType<typeof buildNetwork>;
function useWorkspaceGraph(bookmarks:NetworkBookmark[],edges:NetworkEdge[]){
  const small=bookmarks.length<150;
  const immediate=useMemo(()=>small?buildNetwork(bookmarks,edges):null,[small,bookmarks,edges]);
  const [ready,setReady]=useState<{graph:Graph;bookmarks:NetworkBookmark[];edges:NetworkEdge[]}|null>(null);
  useEffect(()=>{
    if(small){setReady(null);return;}
    let worker:Worker|undefined,finished=false;
    const finish=(graph?:Graph)=>{
      if(finished)return;
      finished=true;worker?.terminate();clearTimeout(timer);
      setReady({graph:graph??buildNetwork(bookmarks,edges),bookmarks,edges});
    };
    const timer=setTimeout(()=>finish(),3500);
    try{
      worker=new Worker('/workspace-graph.js');
      worker.onmessage=e=>finish(e.data);
      worker.onerror=e=>{e.preventDefault();finish();};
      worker.postMessage({bookmarks,edges});
    }catch{finish();}
    return ()=>{finished=true;clearTimeout(timer);worker?.terminate();};
  },[small,bookmarks,edges]);
  // Only apply a result to the exact input that produced it.
  return immediate??(ready?.bookmarks===bookmarks&&ready.edges===edges?ready.graph:null);
}
