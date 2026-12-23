'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {trackWorkspaceViewport} from '@/lib/workspace-viewport';
import { useRouter } from 'next/navigation';
import type { AccountMenuProps } from './account-menu';
import { WorkspaceInput } from './workspace-input';
import { WorkspaceHeader } from './workspace-header';
import { WorkspaceActivity, type WorkspaceSearch,type WorkspaceCatalog,type WorkspaceFocus } from './workspace-activity';
import {requestLibraryItem} from '@/lib/library-client';
import {CaptureNotifications} from './capture-notifications';
import {ConnectionDiscoveries} from './connection-discoveries';
import {submitWorkspace,type WorkspaceResult} from './actions';
import {workspaceNavigationStorage,readWorkspaceNavigation,saveWorkspaceNavigation} from '@/lib/workspace-navigation';
import {importLocation,type ImportLocation} from '@/lib/import-navigation';
import {workspaceIntent} from '@/lib/workspace-input';

export function CaptureShell({ userId, account, children,initialImport }: { initialImport?:ImportLocation|null;userId:string; account: AccountMenuProps; children: ReactNode }) {
  const router = useRouter();
  const [firstCaptureId,setFirstCaptureId]=useState<string|null>(null);const firstCaptureRef=useRef(firstCaptureId);firstCaptureRef.current=firstCaptureId;
  const [navigationReady,setNavigationReady]=useState(false),[restoreQuery,setRestoreQuery]=useState(''),[restoreError,setRestoreError]=useState('');
  const restoreGeneration=useRef(0);
  async function restoreSearch(query:string){
    const generation=++restoreGeneration.current;setRestoreError('');
    try{const form=new FormData();form.set('url',query);const result=await submitWorkspace({},form);if(generation!==restoreGeneration.current)return;if(!result.ok||result.kind!=='search')throw Error(result.error||'暂时无法恢复搜索');setSearch({query:result.query!,bookmarks:result.bookmarks??[],edges:result.edges??[],searchReasons:result.searchReasons??{}});setNavigationReady(true);}
    catch{if(generation===restoreGeneration.current)setRestoreError('搜索词已保留，暂时无法重新加载结果。');}
  }
  function clearImportUrl(){const url=new URL(window.location.href);if(url.searchParams.has('collection')){url.searchParams.delete('collection');url.searchParams.delete('node');window.history.replaceState(window.history.state,'',url.pathname+url.search+url.hash);}}
  async function restoreImport(value:NonNullable<ReturnType<typeof importLocation>>){
    const token=++restoreGeneration.current;setRestoreError('');setRestoreQuery('');setNavigationReady(false);
    try{const params=new URLSearchParams({token:value.token});if(value.root)params.set('root',value.root);const response=await fetch('/api/collection-imports?'+params,{cache:'no-store',signal:AbortSignal.timeout(60000)}),data=await response.json();if(token!==restoreGeneration.current)return;if(!response.ok)throw Error(data.error||'暂时无法读取已加入的星群');if(typeof data.title!=='string'||!Array.isArray(data.bookmarks)||!Array.isArray(data.edges)||!Number.isInteger(data.total)||data.total<data.bookmarks.length)throw Error('星群资料暂未加载完整，请重试');setSearch({kind:'import',title:data.title,total:data.total,query:'已加入的星群',bookmarks:data.bookmarks,edges:data.edges});setNavigationReady(true);}
    catch(e){if(token===restoreGeneration.current)setRestoreError(e instanceof Error&&!['TypeError','TimeoutError','SyntaxError'].includes(e.name)?e.message:'读取暂时中断，已加入的资料仍在你的芝士库中');}
  }
  const importTarget=useRef<NonNullable<ReturnType<typeof importLocation>>|null>(null);
  useEffect(()=>{
    const saved=readWorkspaceNavigation(workspaceNavigationStorage(window),userId);
    const params=new URLSearchParams(window.location.search),imported=importLocation(params.has('collection')?{token:params.get('collection'),root:params.get('node')??undefined}:saved?.collection);
    if(imported){importTarget.current=imported;saveWorkspaceNavigation(workspaceNavigationStorage(window),userId,{collection:imported,query:'',orbit:saved?.collection?.token===imported.token&&saved?.collection?.root===imported.root?saved.orbit:null});void restoreImport(imported);}
    else if(saved?.query&&workspaceIntent(saved.query).kind==='search'){setRestoreQuery(saved.query);void restoreSearch(saved.query);}else setNavigationReady(true);
    return()=>{restoreGeneration.current++;};
  },[userId,initialImport?.token,initialImport?.root]);

  const [detailOpen,setDetailOpen]=useState(false);
  useEffect(()=>{
    const stopViewport=trackWorkspaceViewport(window,document);
    const select=(event:MessageEvent)=>{if(event.data?.type==='cheesecool:select'&&[...document.querySelectorAll('iframe')].some(frame=>frame.contentWindow===event.source)){setDetailOpen(Boolean(event.data.id||event.data.search));if(event.data.id===firstCaptureRef.current)setFirstCaptureId(null);}};
    window.addEventListener('message',select);
    return()=>{stopViewport();window.removeEventListener('message',select);};
  },[]);
  const sequence = useRef(0);
  const [composing, setComposing] = useState(false);
  const [savedBookmark, setSavedBookmark] = useState<{ id: string; event: number } | null>(null);
  const [search, setSearch] = useState<WorkspaceSearch | null>(null);
  const [catalog,publishCatalog]=useState<WorkspaceCatalog>({bookmarks:[],topics:[]});
  const [focusTarget,setFocusTarget]=useState<WorkspaceFocus|null>(null);
  const catalogRef=useRef(catalog);catalogRef.current=catalog;
  const clearSearch = useCallback(() => {restoreGeneration.current++;setRestoreQuery('');setRestoreError('');setNavigationReady(true);setSearch(null);setFocusTarget(null);importTarget.current=null;clearImportUrl();saveWorkspaceNavigation(workspaceNavigationStorage(window),userId,{query:'',orbit:null,collection:null});}, [userId]);
  const [locateError,setLocateError]=useState('');
  const locateBookmark=useCallback((id:string)=>{
    clearSearch();setLocateError('');
    const token=restoreGeneration.current,bookmark=catalogRef.current.bookmarks.find(n=>n.id===id);
    if(bookmark){setFocusTarget({id,event:++sequence.current,bookmark});return;}
    void requestLibraryItem(id,AbortSignal.timeout(15000)).then(item=>{
      if(token===restoreGeneration.current)setFocusTarget({id,event:++sequence.current,bookmark:item});
    }).catch(()=>{if(token===restoreGeneration.current)setLocateError('暂时无法打开这条芝士，请重新定位');});
  },[clearSearch]);
  const onResult = useCallback((result: WorkspaceResult) => {
    restoreGeneration.current++;setRestoreError('');setRestoreQuery('');setNavigationReady(true);
    importTarget.current=null;clearImportUrl();saveWorkspaceNavigation(workspaceNavigationStorage(window),userId,{collection:null,query:result.kind==='search'?result.query||'':'',orbit:null});
    if (result.kind === 'search') {
      setFocusTarget(null);
      setSearch({ query: result.query!, bookmarks: result.bookmarks ?? [], edges: result.edges ?? [],searchReasons:result.searchReasons??{} });
    } else if (result.id) {
      if(result.duplicate){locateBookmark(result.id);return;}
      if(!catalogRef.current.bookmarks.length)setFirstCaptureId(result.id);
      setSearch(null);
      setSavedBookmark({ id: result.id, event: ++sequence.current });
      router.refresh();
    }
  }, [router,userId,locateBookmark]);

  return <WorkspaceActivity value={{ firstCaptureId,navigationUserId:userId,navigationReady,composing, savedBookmark, search, clearSearch,catalog,publishCatalog,focusTarget,locateBookmark }}>
    <WorkspaceHeader account={account} workspace/>
    <main className="cheese-workspace capture-page" data-view="graph" data-detail-open={detailOpen} data-search-open={Boolean(search)}>
      <div className="workspace-composer" onFocusCapture={() => setComposing(true)}
        onBlurCapture={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setComposing(false);
        }}>
        <WorkspaceInput onResult={onResult} restoredQuery={restoreQuery}/>
        {!navigationReady&&<div className="workspace-restore-status" role="status">{restoreError?<>{restoreError}<button type="button" onClick={()=>void (importTarget.current?restoreImport(importTarget.current):restoreSearch(restoreQuery))}>重试</button><button type="button" onClick={clearSearch}>暂不恢复</button></>:importTarget.current?'正在定位已加入的星群…':'正在恢复搜索结果…'}</div>}
      </div>
      <div className="workspace-content">{children}</div>
    </main>
    {navigationReady&&<ConnectionDiscoveries clues={catalog.findings} key={userId} owner={userId} recent={savedBookmark?.id} hidden={!!(search||composing||detailOpen||importTarget.current)} locate={locateBookmark}/>}
    {locateError&&<button className="reference-copy-feedback" onClick={()=>setLocateError("")}>{locateError} ×</button>}<CaptureNotifications/>
  </WorkspaceActivity>;
}
