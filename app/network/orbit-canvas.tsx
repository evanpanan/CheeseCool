'use client';
import {canvasHealthAction} from '@/lib/canvas-watchdog';
import {flushSync} from 'react-dom';
import {useLanguage} from '../language';
import {TranslationReader,type TranslationInput} from '../translation-reader';
import {VoicePanel} from '../voice-panel';
import {GraphLoading} from './graph-loading';
import {requestLibrary,requestLibraryItem,requestLibraryTags,type LibraryItem} from '@/lib/library-client';
import {requestCaptureRetry} from '@/lib/capture-retry';

import { useEffect, useRef, useState } from 'react';
import {CollectionSharePanel} from '../collection-share-panel';
import {setShareCategories} from '@/lib/share-categories';
import {neighborhoodScope,categoryScope} from '@/lib/share-neighborhood';
import type {SearchMatch} from '@/lib/search-match';
import type {CollectionScope} from '@/lib/bookmark-export';
import {useReferenceCopy} from '../copy-ai';
import {exportSourceUrl} from '@/lib/bookmark-export';
import {loadReference} from '@/lib/copy-reference';
import {type RenamedBookmark} from '../title-editor';
import {SourceEditor,type SourceEditorItem} from '../source-editor';
import {useRouter} from 'next/navigation';
import {bookmarkPreviewMatcher} from '@/lib/bookmark-search';
import {previewIds} from '@/lib/question-focus';
import {WorkspaceQuestion,type QuestionScope} from '../workspace-question';
import {useWorkspaceActivity} from '../workspace-activity';
import {workspaceNavigationStorage,readWorkspaceNavigation,readOrbitNavigation,saveWorkspaceNavigation} from '@/lib/workspace-navigation';
import {VideoDownloadPanel} from '../video-download';
import {needsXMediaInspection} from '@/lib/x-media';
import {requestVideoPresence} from '@/lib/video-presence-client';
import {videoDownloadUrl} from '@/lib/video-download';
import { orbitDocument } from '@/lib/orbit-document';
import {topicsPreferenceKey,readTopicsCollapsed} from '@/lib/orbit-preferences';
import {orbitEntryOrigin} from '@/lib/orbit-handoff';
import type { buildNetwork } from '@/lib/knowledge-network';

type Props = {
  libraryPaging?:boolean;onLibraryOpen?:(item:LibraryItem,select?:boolean)=>void;
  graph: ReturnType<typeof buildNetwork>;
  night: boolean;
  query: string;
  resultKind?:'search'|'import';resultTitle?:string;resultTotal?:number;
  searchIds?:string[]|null;
  searchReasons?:Record<string,SearchMatch>;
  onClearSearch?:()=>void;
  selected: string;
  saved: { id: string; event: number } | null;
  onSelect: (id: string) => void;
  onRename:(item:RenamedBookmark)=>void;
};

export function OrbitCanvas(props: Props) {
  const router=useRouter();
  const libraryRequest=useRef<AbortController|null>(null),libraryRestoreAbort=useRef<AbortController|null>(null),libraryItems=useRef(new Map<string,LibraryItem>()),libraryRestore=useRef<{id:string;state:'loading'|'success'|'failed'}|null>(null);
  useEffect(()=>()=>{libraryRequest.current?.abort();libraryRestoreAbort.current?.abort();},[]);
  const questionDrafts=useRef(new Map<string,string>());
  const [translation,setTranslation]=useState<TranslationInput|null>(null);
  const [questionScope,setQuestionScope]=useState<QuestionScope|null>(null),[questionOpen,setQuestionOpen]=useState(false);
  const locale=useLanguage();
  const [anchor,setAnchor]=useState<{right:number;bottom:number}|null>(null);
  const [voice,setVoice]=useState<{x:number;y:number}|null>(null);
  const {navigationUserId,navigationReady,composing,locateBookmark}=useWorkspaceActivity();
  const navigation=useRef({userId:navigationUserId,ready:navigationReady});navigation.current={userId:navigationUserId,ready:navigationReady};
  // Keep restored focus until React acknowledges it; queued empty state messages must not reopen or recenter the sheet.
  const restoredNavigation=useRef(false),frameReady=useRef(false),restoringFocus=useRef<string|null>(null);
  const [navigationApplied,setNavigationApplied]=useState(false);
  const navigationAppliedRef=useRef(false);navigationAppliedRef.current=navigationApplied;
  const [sourceItem,setSourceItem]=useState<SourceEditorItem|null>(null),sourceDrafts=useRef(new Map<string,string>()),titleDrafts=useRef(new Map<string,string>());
  type Annotations={notes:string;supplements:{id:string;content:string;createdAt:string}[];next:number;hasMore:boolean};
  const annotationCache=useRef(new Map<string,Annotations>()),annotationRequests=useRef(new Map<string,Promise<Annotations|null>>());
  const copier=useReferenceCopy();
  const [sharing,setSharing]=useState<{scope:CollectionScope;title:string;count?:number;items?:{id:string;title:string}[]}|null>(null);
  const [downloadItem,setDownloadItem]=useState<{id:string;title:string;url:string}|null>(null);
  const videoPresence=useRef<Record<string,string>>({});
  const frame = useRef<HTMLIFrameElement>(null);
  const latest = useRef(props);
  const locatedSave = useRef('');
  const topicsCollapsed=useRef(true);
  const icons = useRef<Record<string,string>>({});
  const siteIconRequests=useRef(new Map<string,Promise<string|null>>());
  latest.current = props;
  useEffect(()=>{setShareCategories(props.graph.groups.map(group=>({scope:categoryScope(props.graph,group.key)!,title:group.label,count:group.nodes.length,items:group.nodes.map(n=>({id:n.id,title:n.display_title||n.title}))})));return()=>setShareCategories(null);},[props.graph]);
  // Keep one iframe alive while metadata and inferred links arrive.
  const [document] = useState(() => orbitDocument.replace('__PAYLOAD__',
    'window.__cheesecool=' + JSON.stringify(props.graph).replace(/</g, '\\u003c') + ';'));
  const sentGraph = useRef<Props['graph'] | null>(null);
  const currentDocument = useRef(document);
  currentDocument.current = document;
  const [paintedDocument, setPaintedDocument] = useState('');
  useEffect(()=>{
    frame.current?.contentWindow?.postMessage({type:'cheesecool:composer-focus',active:composing},'*');
  },[composing,paintedDocument]);

  const [revision,setRevision]=useState(0);
  const [recovery,setRecovery]=useState<'idle'|'retrying'|'failed'>('idle');
  const lastHealth=useRef(Date.now()),lastHealthCheck=useRef(Date.now());
  const lastRestart=useRef(Date.now());
  const attempts=useRef(0);
  function restart(manual=false,reason='manual'){
    performance.mark?.('cheesecool:frame-restart',{detail:{reason,manual}});
    if(manual)attempts.current=0;
    if(attempts.current>=2){setRecovery('failed');return;}
    attempts.current++;lastRestart.current=Date.now();lastHealth.current=Date.now();
    setNavigationApplied(false);frameReady.current=false;restoredNavigation.current=false;sentGraph.current=null;setPaintedDocument('');setRecovery('retrying');setRevision(value=>value+1);
  }

  function synchronize() {
    frame.current?.contentWindow?.postMessage({type:'cheesecool:language',locale:window.document.documentElement.lang},'*');
    const value = latest.current;
    const savedNavigation=navigation.current.userId?readWorkspaceNavigation(workspaceNavigationStorage(window),navigation.current.userId):null;
    if(restoringFocus.current!==null&&value.selected===restoringFocus.current)restoringFocus.current=null;
    const frameBox=frame.current?.getBoundingClientRect();
    const loader=window.document.querySelector('.session-motion.is-arriving .brand-loader>img,.app-state .brand-loader>img')?.getBoundingClientRect();
    const origin=loader&&loader.width>0?{x:loader.left+loader.width/2,y:loader.top+loader.height/2,size:loader.width,capturedAt:Date.now()}:window.__cheesecoolLoaderOrigin;
    try{const stored=localStorage.getItem(topicsPreferenceKey);if(stored!==null)topicsCollapsed.current=readTopicsCollapsed(stored);}catch{/* The in-memory preference still survives frame recovery. */}
    if(sentGraph.current!==value.graph){
      frame.current?.contentWindow?.postMessage({type:'cheesecool:graph',graph:value.graph},'*');
      sentGraph.current=value.graph;
    }
    // Input focus never pauses the orbit; motion belongs to the canvas controls.
    frame.current?.contentWindow?.postMessage({
      type: 'cheesecool:state',directVoice:!!navigation.current.userId&&/Apple/i.test(navigator.vendor),skipEntry:Boolean(savedNavigation),libraryPaging:value.libraryPaging===true, mode: window.document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light',
      resultKind:value.resultKind,resultTitle:value.resultTitle,resultTotal:value.resultTotal,query: value.query, searchIds:value.searchIds??null, searchReasons:value.searchReasons??{}, focus: restoringFocus.current??value.selected,
      saved: value.saved && `${value.saved.id}:${value.saved.event}` !== locatedSave.current ? value.saved : null,
      topicsCollapsed:topicsCollapsed.current,
      entryOrigin:frameBox?orbitEntryOrigin(frameBox,{width:innerWidth,height:innerHeight},origin):undefined,
    }, '*');
    if(frameReady.current&&navigation.current.userId&&navigation.current.ready&&!restoredNavigation.current){
      const saved=savedNavigation;
      const missing=saved?.orbit?.view==='list'&&saved.orbit.selected&&!value.graph.nodes.some(n=>n.id===saved.orbit!.selected)?saved.orbit.selected:'';
      if(value.libraryPaging&&missing&&value.onLibraryOpen&&libraryRestore.current?.state!=='failed'){
        if(libraryRestore.current?.id!==missing){libraryRestore.current={id:missing,state:'loading'};const controller=new AbortController();libraryRestoreAbort.current=controller;void requestLibraryItem(missing,AbortSignal.any([controller.signal,AbortSignal.timeout(30000)])).then(item=>{if(controller.signal.aborted||restoredNavigation.current||!frame.current)return;libraryRestore.current={id:missing,state:'success'};latest.current.onLibraryOpen?.(item,false);}).catch(()=>{if(controller.signal.aborted)return;libraryRestore.current={id:missing,state:'failed'};synchronize();});}return;
      }
      restoredNavigation.current=true;
      if(saved?.orbit){restoringFocus.current=value.graph.nodes.some(n=>n.id===saved.orbit!.selected)?saved.orbit.selected:'';frame.current?.contentWindow?.postMessage({type:'cheesecool:restore-navigation',state:saved.orbit},'*');}else setNavigationApplied(true);
    }
    frame.current?.contentWindow?.postMessage({type:'cheesecool:icons',icons:icons.current},'*');
    for(const [id,url] of Object.entries(videoPresence.current)){const node=value.graph.nodes.find(n=>n.id===id);const allowed=node&&(videoDownloadUrl(node)||needsXMediaInspection(node));if(!allowed)delete videoPresence.current[id];frame.current?.contentWindow?.postMessage({type:'cheesecool:video-presence',id,url:allowed?url:null},'*');}
  }

  function loadAnnotations(id:string,append=false):Promise<Annotations|null>{
    const pending=annotationRequests.current.get(id);if(pending)return pending;
    const before=annotationCache.current.get(id);
    frame.current?.contentWindow?.postMessage({type:'cheesecool:annotations',id,data:before||null,loading:true},'*');
    const request=(async()=>{try{const response=await fetch('/api/bookmarks/'+encodeURIComponent(id)+'/annotations?offset='+(append?before?.next||0:0),{cache:'no-store',signal:AbortSignal.timeout(30000)}),data=await response.json();if(!response.ok)throw Error(data.error||'笔记与补充暂未读取');if(data.id!==id||!Array.isArray(data.supplements)||typeof data.notes!=='string')throw Error('资料返回异常，请重试');if(!latest.current.graph.nodes.some(n=>n.id===id))return null;
      const next:Annotations={...data,supplements:append?[...new Map([...(before?.supplements||[]),...data.supplements].map(n=>[n.id,n])).values()]:data.supplements};annotationCache.current.set(id,next);frame.current?.contentWindow?.postMessage({type:'cheesecool:annotations',id,data:next},'*');return next;
    }catch(error){frame.current?.contentWindow?.postMessage({type:'cheesecool:annotations',id,data:before||null,error:error instanceof Error?error.message:'暂时无法读取'},'*');return null;}finally{annotationRequests.current.delete(id);}})();annotationRequests.current.set(id,request);return request;
  }
  async function openEditor(id:string){const item=latest.current.graph.nodes.find(n=>n.id===id);if(!item)return;if(item.attributes?.workspace_kind){router.push('/write?id='+encodeURIComponent(id));return;}const data=await loadAnnotations(id);if(!data||latest.current.selected!==id)return;if(!sourceDrafts.current.has(id))sourceDrafts.current.set(id,data.notes);setSourceItem({id,title:item.detail_title,url:item.final_url||item.original_url,video:Boolean(videoDownloadUrl(item)||videoPresence.current[id])});}
  function inspectVideo(id:string){
    const item=latest.current.graph.nodes.find(n=>n.id===id);if(!item||!needsXMediaInspection(item))return;
    const source=item.final_url||item.original_url;
    void requestVideoPresence(id,source).then(result=>{if(!result.video||!result.url)return;const current=latest.current.graph.nodes.find(n=>n.id===id);if(!current||(current.final_url||current.original_url)!==source)return;videoPresence.current[id]=result.url;frame.current?.contentWindow?.postMessage({type:'cheesecool:video-presence',id,url:result.url},'*');});
  }
  useEffect(() => {
    function receive(event: MessageEvent) {
      if (event.source !== frame.current?.contentWindow) return;
      if(event.data?.type==='cheesecool:translate'){
        const {field,id}=event.data;
        if(!navigation.current.userId||!['summary','title'].includes(field))return;
        const item=latest.current.graph.nodes.find(n=>n.id===id);
        const text=field==='title'?item?.title:item?.ai_summary||item?.summary;
        if(text?.trim())setTranslation({id,text,field});
        return;
      }
      if(event.data?.type==='cheesecool:layout-empty'){window.dispatchEvent(new Event('cheesecool:layout-empty'));return;}
      if(event.data?.type==='cheesecool:voice-anchor'&&/Apple/i.test(navigator.vendor)){
        const {visible,right,bottom}=event.data;
        setAnchor(visible===true&&Number.isInteger(right)&&right>=0&&right<=64&&Number.isInteger(bottom)&&bottom>=0&&bottom<=240?{right,bottom}:null);
        return;
      }
      if(event.data?.type==='cheesecool:voice-call'){
        const box=frame.current?.getBoundingClientRect();
        const {x,y}=event.data;
        if(!box||!navigation.current.userId||window.document.hidden||window.document.querySelector('dialog[open]'))return;
        if(navigator.userActivation&&!navigator.userActivation.isActive)return;
        if(Number.isFinite(x)&&Number.isFinite(y)&&x>=0&&x<=box.width&&y>=0&&y<=box.height){
          setVoice({x:box.left+x,y:box.top+y});
        }
        return;
      }
      if (event.data?.type === 'cheesecool:ready') {performance.mark?.('cheesecool:frame-ready');frameReady.current=true;sentGraph.current=null;synchronize();}
      if(event.data?.type==='cheesecool:library-page'&&latest.current.libraryPaging){
        const {cursor,direction,request}=event.data;const tag=typeof event.data.tag==='string'?event.data.tag:'';if(tag.length>200)return;if(typeof cursor!=='string'||cursor.length>900||!['next','previous'].includes(direction)||!Number.isSafeInteger(request)||request<1)return;
        libraryRequest.current?.abort();const controller=new AbortController();libraryRequest.current=controller;const target=event.source;
        void requestLibrary(cursor,direction,AbortSignal.any([controller.signal,AbortSignal.timeout(30000)]),tag).then(page=>{if(controller.signal.aborted||target!==frame.current?.contentWindow)return;libraryItems.current=new Map(page.items.map(item=>[item.id,item]));frame.current?.contentWindow?.postMessage({type:'cheesecool:library-page-result',request,page},'*');}).catch(error=>{if(controller.signal.aborted||target!==frame.current?.contentWindow)return;frame.current?.contentWindow?.postMessage({type:'cheesecool:library-page-result',request,error:error instanceof Error&&!['TimeoutError','TypeError'].includes(error.name)?error.message:'资料暂时无法读取，请重试'},'*');});
      }
      if(event.data?.type==='cheesecool:library-tags'&&latest.current.libraryPaging){const target=event.source;void requestLibraryTags(AbortSignal.timeout(30000)).then(tags=>{if(target===frame.current?.contentWindow)frame.current?.contentWindow?.postMessage({type:'cheesecool:library-tags-result',tags},'*');}).catch(()=>{if(target===frame.current?.contentWindow)frame.current?.contentWindow?.postMessage({type:'cheesecool:library-tags-result',error:'标签暂时无法读取，可重试'},'*');});}
      if(event.data?.type==='cheesecool:library-open'&&latest.current.libraryPaging){const item=libraryItems.current.get(event.data.id);if(item)latest.current.onLibraryOpen?.(item);}
      if(event.data?.type==='cheesecool:library-all-action'&&latest.current.libraryPaging){const tag=typeof event.data.tag==='string'&&event.data.tag.length<=200?event.data.tag:'';const scope:CollectionScope=tag?{kind:'tag',key:tag}:{kind:'all'};if(event.data.action==='copy')void copier.copy(progress=>loadReference(scope,progress));else if(event.data.action==='share')setSharing({scope,title:tag==='untagged'?'未分类':tag?tag.slice(4):'全部芝士'});}
      if(event.data?.type==='cheesecool:navigation-applied'){performance.mark?.('cheesecool:navigation-restored');setNavigationApplied(true);}
      if(event.data?.type==='cheesecool:navigation'&&navigation.current.userId&&navigation.current.ready&&restoredNavigation.current){const orbit=readOrbitNavigation(event.data.state);if(orbit)saveWorkspaceNavigation(workspaceNavigationStorage(window),navigation.current.userId,{query:latest.current.query,orbit});}
      if(event.data?.type==='cheesecool:topics-preference'&&typeof event.data.collapsed==='boolean'){
        topicsCollapsed.current=event.data.collapsed;
        try{localStorage.setItem(topicsPreferenceKey,event.data.collapsed?'collapsed':'expanded');}catch{/* Restricted storage does not block navigation. */}
      }
      if(event.data?.type==='cheesecool:render-health'){
        if(event.data.ok===true){lastHealth.current=Date.now();if(Date.now()-lastRestart.current>30000)attempts.current=0;setRecovery('idle');}
        else if(event.data.reason==='paint'&&Date.now()-lastRestart.current>750)restart(false,'paint');
      }
      if (event.data?.type === 'cheesecool:painted') {setPaintedDocument(currentDocument.current);performance.mark?.('cheesecool:graph-first-visible');window.__cheesecoolGraphEntryAt=Date.now();window.dispatchEvent(new Event('cheesecool:graph-entry'));}
      if (event.data?.type === 'cheesecool:located' && latest.current.saved && event.data.id === latest.current.saved?.id && event.data.event === latest.current.saved.event) {
        locatedSave.current = `${event.data.id}:${event.data.event}`;
      }
      if(event.data?.type==='cheesecool:clear-search'){latest.current.onClearSearch?.();}
      if(event.data?.type==='cheesecool:share-search'||event.data?.type==='cheesecool:copy-search'){const value=latest.current,known=new Set(value.graph.nodes.map(n=>n.id)),ids=[...new Set(value.searchIds||[])].filter(id=>known.has(id));if(value.query&&ids.length){const scope:CollectionScope={kind:'items',ids};if(event.data.type==='cheesecool:copy-search')void copier.copy(progress=>loadReference(scope,progress));else setSharing({scope,title:value.resultKind==='import'?value.resultTitle||value.query:'“'+value.query+'”的搜索结果',count:ids.length,items:ids.map(id=>{const n=value.graph.nodes.find(n=>n.id===id)!;return{id,title:n.display_title||n.title};})});}}
      if(['cheesecool:ask-scope','cheesecool:share-library'].includes(event.data?.type)){const known=new Set(latest.current.graph.nodes.map(n=>n.id));if(Array.isArray(event.data.ids)&&event.data.ids.length<=2000){const ids=[...new Set<string>(event.data.ids.filter((id:unknown)=>typeof id==='string'&&known.has(id)))];if(ids.length){const title=typeof event.data.title==='string'?event.data.title.slice(0,240):'所选资料';if(event.data.type==='cheesecool:ask-scope'){const selected=new Set(ids);
        const items=latest.current.graph.nodes.filter(n=>selected.has(n.id)).map(n=>({id:n.id,title:n.display_title||n.title}));
        setQuestionScope({ids:ids.sort(),title,items});setQuestionOpen(true);}else {
          const graph=latest.current.graph;
          const category=event.data.categoryKey?categoryScope(graph,event.data.categoryKey):null;
          const members=new Set(ids);
          if(category&&('ids' in category)&&(category.ids.length!==ids.length||category.ids.some(id=>!members.has(id))))return;
          setSharing({scope:category||{kind:'items',ids},title,count:ids.length,items:graph.nodes.filter(n=>members.has(n.id)).map(n=>({id:n.id,title:n.display_title||n.title}))});
        }}}}
      if(event.data?.type==='cheesecool:share-category'){const graph=latest.current.graph,group=graph.groups.find(g=>g.key===event.data.key),scope=categoryScope(graph,event.data.key);if(group&&scope)setSharing({scope,title:group.label,count:group.nodes.length,items:group.nodes.map(n=>({id:n.id,title:n.display_title||n.title}))});}
      if(event.data?.type==='cheesecool:share-neighborhood'){const graph=latest.current.graph,item=graph.nodes.find(node=>node.id===event.data.id),scope=neighborhoodScope(graph,event.data.id);if(item&&scope&&scope.kind==='neighborhood')setSharing({scope,title:item.display_title||item.title,count:scope.ids.length,items:scope.ids.map(id=>({id,title:graph.nodes.find(n=>n.id===id)?.display_title||graph.nodes.find(n=>n.id===id)?.title||''}))});}
      if(event.data?.type==='cheesecool:copy-source'){const item=latest.current.graph.nodes.find(node=>node.id===event.data.id),url=item&&exportSourceUrl(item.original_url);if(url)void copier.copy(async()=>url,'原文链接');}
      if(event.data?.type==='cheesecool:export'){
        const item=latest.current.graph.nodes.find(node=>node.id===event.data.id);if(item){const scope=neighborhoodScope(latest.current.graph,item.id);if(scope&&scope.kind==="neighborhood")void copier.copy(progress=>loadReference(scope,progress),scope.ids.length+" 条资料（含笔记与批注）");}
      }
      if(event.data?.type==='cheesecool:read-source'){if(latest.current.graph.nodes.some(n=>n.id===event.data.id))router.push('/document/'+encodeURIComponent(event.data.id)+'?from=workspace');}
      if(event.data?.type==='cheesecool:annotation-load'){if(latest.current.graph.nodes.some(n=>n.id===event.data.id))void loadAnnotations(event.data.id,event.data.more===true);}
      if(['cheesecool:edit-notes','cheesecool:edit-title','cheesecool:supplement','cheesecool:video-transcript'].includes(event.data?.type))void openEditor(event.data.id);
      if(event.data?.type==='cheesecool:video-download'){
        const item=latest.current.graph.nodes.find(n=>n.id===event.data.id),url=item&&(videoDownloadUrl(item)||(needsXMediaInspection(item)?videoPresence.current[item.id]:null));
        if(item&&url&&(!item.record_type||item.record_type==='web'))setDownloadItem({id:item.id,title:item.title,url});
      }
      if(event.data?.type==='cheesecool:recapture'){
        const item=latest.current.graph.nodes.find(n=>n.id===event.data.id);
        if(!item||item.record_type&&item.record_type!=='web')return;
        void requestCaptureRetry(item.id,Boolean(item.source_hash))
          .then(()=>{frame.current?.contentWindow?.postMessage({type:'cheesecool:recapture-result',id:item.id,ok:true,message:'已提交，正在重新读取'},'*');router.refresh();})
          .catch(error=>{frame.current?.contentWindow?.postMessage({type:'cheesecool:recapture-result',id:item.id,ok:false,message:error.message},'*');});
      }
      if (event.data?.type === 'cheesecool:relation') {
        const {source_id,target_id,token,analyze}=event.data;
        const graph=latest.current.graph;
        if(typeof token!=='string'||token.length>180||typeof source_id!=='string'||typeof target_id!=='string'||!graph.nodes.some(n=>n.id===source_id)||!graph.nodes.some(n=>n.id===target_id)||source_id===target_id)return;
        void fetch('/api/relations',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({source_id,target_id,analyze:analyze===true})})
          .then(async response=>{const data=await response.json();if(!response.ok)throw new Error(data.error||'关联依据暂时不可用');return data;})
          .then(data=>{if(event.source===frame.current?.contentWindow)frame.current.contentWindow?.postMessage({type:'cheesecool:relation-result',token,data},'*');})
          .catch(error=>{if(event.source===frame.current?.contentWindow)frame.current.contentWindow?.postMessage({type:'cheesecool:relation-result',token,error:error instanceof Error?error.message:'关联依据暂时不可用'},'*');});
      }
      if (event.data?.type === 'cheesecool:interact') {
        if(!navigationAppliedRef.current){libraryRestoreAbort.current?.abort();restoringFocus.current=null;restoredNavigation.current=true;setNavigationApplied(true);if(!navigation.current.ready)latest.current.onClearSearch?.();}
        window.dispatchEvent(new Event('cheesecool:workspace-outside'));
      }
      if (event.data?.type === 'cheesecool:select' && typeof event.data.id === 'string') {latest.current.onSelect(event.data.id);if(event.data.id){inspectVideo(event.data.id);void loadAnnotations(event.data.id);}}
    }
    window.addEventListener('message', receive);
    // Theme chrome changes immediately; do not wait for a React passive effect.
    let observer:ResizeObserver|undefined;
    function highlight(ids:string[],preview:boolean,layout?:string){
      observer?.disconnect();
      const call=window.document.querySelector<HTMLElement>('.voice-call[open][data-review=false]');
      if(call)call.dataset.focused=String(!!layout||ids.length>0&&latest.current.graph.nodes.some(node=>ids.includes(node.id)));
      const element=call?.querySelector('.call-dock')??window.document.querySelector('.voice-panel[open],.finding-dialog[open],.workspace-question-overlay[data-graph-focus=true] .workspace-question');
      const send=()=>{
        const canvas=frame.current,box=canvas?.getBoundingClientRect(),panel=element?.getBoundingClientRect();
        const area=panel&&box&&panel.width>0?(!call&&panel.left-box.left>200?{right:panel.left-box.left-12}:{bottom:panel.top-box.top-10,call:!!call}):undefined;
        canvas?.contentWindow?.postMessage({type:'cheesecool:voice-focus',ids,preview,area,layout},'*');
      };
      send();
      if(element&&(ids.length||layout)&&typeof ResizeObserver!=='undefined'){
        observer=new ResizeObserver(send);observer.observe(element);
        if(frame.current)observer.observe(frame.current);
      }
    }
    function layoutVoice(event:Event){
      const {detail}=event as CustomEvent<{layout:string;accepted:boolean;ids?:string[];topic?:string}>;
      if(!frameReady.current||!latest.current.graph.nodes.length)return;
      const reset=detail.layout==='reset';
      let ids=reset?undefined:detail.ids;
      if(!reset&&detail.topic){
        const match=bookmarkPreviewMatcher(detail.topic==='ui设计'?'ui':detail.topic);
        ids=latest.current.graph.nodes.filter(n=>match([n.title,n.display_title,n.summary,n.ai_summary].join(' '),n.tags)>0).map(n=>n.id);
      }
      if(ids&&!ids.length)return;
      detail.accepted=true;
      highlight(ids??[],false,reset?undefined:detail.layout);
    }
    function voiceFocus(event:Event){highlight((event as CustomEvent<string[]>).detail,false);}
    function preview(event:Event){
      const {question,scope}=(event as CustomEvent<{question:string;scope?:string[]}>).detail;
      const matches=previewIds(question,latest.current.graph.nodes,scope);
      highlight(matches.length?matches:scope||[],true);
    }
    window.addEventListener('cheesecool:question-preview',preview);
    window.addEventListener('cheesecool:voice-focus',voiceFocus);
    window.addEventListener('cheesecool:voice-layout',layoutVoice);
    window.addEventListener('cheesecool:language', synchronize);
    window.addEventListener('cheesecool:appearance', synchronize);
    window.addEventListener('storage', synchronize);
    function command(event:Event){const data=(event as CustomEvent).detail;if(!data||!['topic','fit','restore'].includes(data.action))return;frame.current?.contentWindow?.postMessage({...data,type:'cheesecool:command'},'*');}
    // Hover never moves keyboard focus into the sandbox.
    function dismissHover(event:KeyboardEvent){
      if(event.key==='Escape')frame.current?.contentWindow?.postMessage({type:'cheesecool:dismiss-hover'},'*');
    }
    window.addEventListener('keydown',dismissHover);
    window.addEventListener('cheesecool:command',command);
    function check(){
      const now=Date.now(),action=canvasHealthAction(now,lastHealthCheck.current,lastHealth.current,window.document.hidden,{started:lastRestart.current,ready:frameReady.current,applied:navigationAppliedRef.current});lastHealthCheck.current=now;
      if(action==='grace'){lastHealth.current=now;if(window.document.hidden)return;}
      if(action==='restart'){restart(false,'heartbeat');return;}
      frame.current?.contentWindow?.postMessage({type:'cheesecool:render-check'},'*');
    }
    const healthTimer=window.setInterval(check,1500);
    function resume(){if(!window.document.hidden){lastHealth.current=Date.now();synchronize();check();}}
    window.addEventListener('pageshow',resume);
    window.document.addEventListener('visibilitychange',resume);
    return () => {
      window.removeEventListener('message', receive);
      observer?.disconnect();
      window.removeEventListener('cheesecool:question-preview',preview);
      window.removeEventListener('cheesecool:voice-focus',voiceFocus);
      window.removeEventListener('cheesecool:voice-layout',layoutVoice);
      window.removeEventListener('cheesecool:language', synchronize);
    window.removeEventListener('cheesecool:appearance', synchronize);
      window.removeEventListener('storage', synchronize);
      window.removeEventListener('keydown',dismissHover);
      window.removeEventListener('cheesecool:command',command);
      window.clearInterval(healthTimer);
      window.removeEventListener('pageshow',resume);
      window.document.removeEventListener('visibilitychange',resume);
    };
  }, []);

  useEffect(()=>{
    let alive=true;
    const sites=new Map<string,string[]>();
    for(const node of props.graph.nodes){
      if(node.record_type&&node.record_type!=='web')continue;
      try{
        const url=new URL(node.final_url||node.original_url);
        if(!['https:','http:'].includes(url.protocol))continue;
        const ids=sites.get(url.origin)||[];ids.push(node.id);sites.set(url.origin,ids);
      }catch{/* non-web records keep the CheeseCool mark */}
    }
    const queue=[...sites];let cursor=0;
    async function loadIcon(id:string){
      try{
        const response=await fetch('/api/site-icon?v=3&id='+encodeURIComponent(id),{signal:AbortSignal.timeout(20000)});
        if(!response.ok||response.status===204||response.headers.get('content-type')!=='image/png')return null;
        const blob=await response.blob();if(blob.size>65536)return null;
        return await new Promise<string>((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(String(reader.result));reader.onerror=()=>reject(new Error('icon'));reader.readAsDataURL(blob);});
      }catch{return null;}
    }
    async function worker(){
      while(alive&&cursor<queue.length){
        const [origin,ids]=queue[cursor++];
        let pending=siteIconRequests.current.get(origin);
        if(!pending){pending=loadIcon(ids[0]);siteIconRequests.current.set(origin,pending);}
        const value=await pending;if(!alive)return;if(!value)continue;
        const updates:Record<string,string>={};
        for(const id of ids){icons.current[id]=value;updates[id]=value;}
        frame.current?.contentWindow?.postMessage({type:'cheesecool:icons',icons:updates},'*');
      }
    }
    // Source identity never blocks the canvas, and repeated domains share a request.
    for(let i=0;i<Math.min(4,queue.length);i++)void worker();
    return()=>{alive=false;};
  },[props.graph]);

  useEffect(synchronize, [props.graph, props.night, props.query, props.searchIds, props.searchReasons, props.selected, props.saved,navigationReady,props.resultKind,props.resultTitle,props.resultTotal,props.libraryPaging]);
  useEffect(()=>{if(props.selected){inspectVideo(props.selected);void loadAnnotations(props.selected);}},[props.selected,props.graph]);
  const callLabel=locale==='en'?'Voice call':locale==='ja'?'音声通話':'语音通话';
  return <>{anchor&&navigationUserId&&paintedDocument===document&&recovery==='idle'&&
    <button type="button" className="direct-call-entry" style={anchor} title={callLabel} aria-label={callLabel} aria-haspopup="dialog"
      onClick={event=>{
        if(window.document.hidden||window.document.querySelector('dialog[open]'))return;
        const box=event.currentTarget.getBoundingClientRect();
        // Mount and start speech before returning from the native click.
        flushSync(()=>setVoice({x:box.left+box.width/2,y:box.top+box.height/2}));
      }}>
      <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round"><path d="M3 10v4M7.5 6v12M12 3v18M16.5 7v10M21 10v4"/></svg>
    </button>}
    {voice&&navigationUserId&&<VoicePanel key={navigationUserId} owner={navigationUserId} origin={voice}
    onClose={saved=>{setVoice(null);if(saved)router.refresh();}} onLocate={locateBookmark}/>}
    {translation&&navigationUserId&&<TranslationReader input={translation} close={()=>setTranslation(null)}/>}
    {questionScope&&<WorkspaceQuestion graphFocus key={questionScope.ids.join(',')} scope={questionScope} draft={questionDrafts.current.get(questionScope.ids.join(','))} onDraft={text=>{questionDrafts.current.set(questionScope.ids.join(','),text);if(questionDrafts.current.size>20)questionDrafts.current.delete(questionDrafts.current.keys().next().value!);}} open={questionOpen} onClose={()=>setQuestionOpen(false)}/ >}{sharing&&<CollectionSharePanel selection={sharing.scope.kind==='all'?undefined:sharing} onClose={()=>setSharing(null)}/ >}{copier.feedback}{sourceItem&&<SourceEditor key={sourceItem.id} mode="edit" titleDraft={titleDrafts.current.get(sourceItem.id)} onTitleDraft={text=>titleDrafts.current.set(sourceItem.id,text)} item={sourceItem} draft={sourceDrafts.current.get(sourceItem.id)||''} onDraft={text=>sourceDrafts.current.set(sourceItem.id,text)} onClose={()=>{frame.current?.contentWindow?.postMessage({type:'cheesecool:annotation-close',id:sourceItem.id,mode:'notes'},'*');setSourceItem(null);}} onSaved={data=>{if(data?.renamed){latest.current.onRename(data);router.refresh();}sourceDrafts.current.delete(sourceItem.id);titleDrafts.current.delete(sourceItem.id);void (async()=>{await annotationRequests.current.get(sourceItem.id);await loadAnnotations(sourceItem.id);})();setSourceItem(null);}}/>}{downloadItem&&<VideoDownloadPanel key={'video-download:'+downloadItem.id} item={downloadItem} onClose={()=>setDownloadItem(null)} onTranscript={()=>{void openEditor(downloadItem.id);setDownloadItem(null);}}/>}<iframe key={revision} ref={frame} title="芝士库" className="orbit-library-frame"
    style={{ visibility: recovery!=='failed'&&paintedDocument === document ? 'visible' : 'hidden' }}
    sandbox="allow-scripts allow-popups allow-popups-to-escape-sandbox" srcDoc={document} onLoad={synchronize}/>
    {recovery==='idle'&&paintedDocument!==document&&<GraphLoading/>}
    {recovery!=='idle'&&<div className="orbit-recovery" role="status">
      <p>{recovery==='failed'?'画布暂时未能加载 你的收藏仍已保存':'正在恢复芝士库…'}</p>
      {recovery==='failed'&&<div><button type="button" onClick={()=>restart(true)}>重新加载画布</button><a href="/manage">查看收藏</a></div>}
    </div>}
  </>;
}
