'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {trackWorkspaceViewport} from '@/lib/workspace-viewport';
import { useRouter } from 'next/navigation';
import type { AccountMenuProps } from './account-menu';
import { WorkspaceInput } from './workspace-input';
import { WorkspaceHeader } from './workspace-header';
import { WorkspaceActivity, type WorkspaceSearch,type WorkspaceCatalog,type WorkspaceFocus } from './workspace-activity';
import {CaptureNotifications} from './capture-notifications';
import {submitWorkspace,type WorkspaceResult} from './actions';
import {workspaceNavigationStorage,readWorkspaceNavigation,saveWorkspaceNavigation} from '@/lib/workspace-navigation';
import {workspaceIntent} from '@/lib/workspace-input';

export function CaptureShell({ userId, account, children }: { userId:string; account: AccountMenuProps; children: ReactNode }) {
  const router = useRouter();
  const [navigationReady,setNavigationReady]=useState(false),[restoreQuery,setRestoreQuery]=useState(''),[restoreError,setRestoreError]=useState('');
  const restoreGeneration=useRef(0);
  async function restoreSearch(query:string){
    const generation=++restoreGeneration.current;setRestoreError('');
    try{const form=new FormData();form.set('url',query);const result=await submitWorkspace({},form);if(generation!==restoreGeneration.current)return;if(!result.ok||result.kind!=='search')throw Error(result.error||'暂时无法恢复搜索');setSearch({query:result.query!,bookmarks:result.bookmarks??[],edges:result.edges??[],searchReasons:result.searchReasons??{}});setNavigationReady(true);}
    catch{if(generation===restoreGeneration.current)setRestoreError('搜索词已保留，暂时无法重新加载结果。');}
  }
  useEffect(()=>{
    const saved=readWorkspaceNavigation(workspaceNavigationStorage(window),userId);
    if(saved?.query&&workspaceIntent(saved.query).kind==='search'){setRestoreQuery(saved.query);void restoreSearch(saved.query);}else setNavigationReady(true);
    return()=>{restoreGeneration.current++;};
  },[userId]);

  const [detailOpen,setDetailOpen]=useState(false);
  useEffect(()=>{
    const stopViewport=trackWorkspaceViewport(window,document);
    const select=(event:MessageEvent)=>{if(event.data?.type==='cheesecool:select'&&[...document.querySelectorAll('iframe')].some(frame=>frame.contentWindow===event.source))setDetailOpen(Boolean(event.data.id||event.data.search));};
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
  const clearSearch = useCallback(() => {restoreGeneration.current++;setRestoreQuery('');setRestoreError('');setNavigationReady(true);setSearch(null);setFocusTarget(null);saveWorkspaceNavigation(workspaceNavigationStorage(window),userId,{query:'',orbit:null});}, [userId]);
  const locateBookmark=useCallback((id:string)=>{setSearch(null);setFocusTarget({id,event:++sequence.current,bookmark:catalogRef.current.bookmarks.find(n=>n.id===id)});},[]);
  const onResult = useCallback((result: WorkspaceResult) => {
    restoreGeneration.current++;setRestoreError('');setRestoreQuery('');setNavigationReady(true);
    saveWorkspaceNavigation(workspaceNavigationStorage(window),userId,{query:result.kind==='search'?result.query||'':'',orbit:null});
    if (result.kind === 'search') {
      setFocusTarget(null);
      setSearch({ query: result.query!, bookmarks: result.bookmarks ?? [], edges: result.edges ?? [],searchReasons:result.searchReasons??{} });
    } else if (result.id) {
      setSearch(null);
      setSavedBookmark({ id: result.id, event: ++sequence.current });
      router.refresh();
    }
  }, [router,userId]);

  return <WorkspaceActivity value={{ navigationUserId:userId,navigationReady,composing, savedBookmark, search, clearSearch,catalog,publishCatalog,focusTarget,locateBookmark }}>
    <WorkspaceHeader account={account} workspace/>
    <main className="cheese-workspace capture-page" data-view="graph" data-detail-open={detailOpen} data-search-open={Boolean(search)}>
      <div className="workspace-composer" onFocusCapture={() => setComposing(true)}
        onBlurCapture={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setComposing(false);
        }}>
        <WorkspaceInput onResult={onResult} restoredQuery={restoreQuery}/>
        {!navigationReady&&<div className="workspace-restore-status" role="status">{restoreError?<>{restoreError}<button type="button" onClick={()=>void restoreSearch(restoreQuery)}>重试</button><button type="button" onClick={clearSearch}>暂不恢复</button></>:'正在恢复搜索结果…'}</div>}
      </div>
      <div className="workspace-content">{children}</div>
    </main>
    <CaptureNotifications/>
  </WorkspaceActivity>;
}
