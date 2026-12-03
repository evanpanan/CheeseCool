'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import type { AccountMenuProps } from './account-menu';
import { WorkspaceInput } from './workspace-input';
import { WorkspaceHeader } from './workspace-header';
import { WorkspaceActivity, type WorkspaceSearch,type WorkspaceCatalog,type WorkspaceFocus } from './workspace-activity';
import {CaptureNotifications} from './capture-notifications';
import type { WorkspaceResult } from './actions';

export function CaptureShell({ account, children }: { account: AccountMenuProps; children: ReactNode }) {
  const router = useRouter();
  const [detailOpen,setDetailOpen]=useState(false);
  useEffect(()=>{
    const root=document.documentElement,viewport=window.visualViewport;
    const update=()=>{const height=viewport?.height||window.innerHeight;root.style.setProperty('--mobile-viewport',height+'px');root.style.setProperty('--keyboard-inset',Math.max(0,window.innerHeight-height-(viewport?.offsetTop||0))+'px');};
    const select=(event:MessageEvent)=>{if(event.data?.type==='cheesecool:select'&&[...document.querySelectorAll('iframe')].some(frame=>frame.contentWindow===event.source))setDetailOpen(Boolean(event.data.id));};
    update();viewport?.addEventListener('resize',update);viewport?.addEventListener('scroll',update);window.addEventListener('resize',update);window.addEventListener('message',select);
    return()=>{viewport?.removeEventListener('resize',update);viewport?.removeEventListener('scroll',update);window.removeEventListener('resize',update);window.removeEventListener('message',select);root.style.removeProperty('--mobile-viewport');root.style.removeProperty('--keyboard-inset');};
  },[]);
  const sequence = useRef(0);
  const [composing, setComposing] = useState(false);
  const [savedBookmark, setSavedBookmark] = useState<{ id: string; event: number } | null>(null);
  const [search, setSearch] = useState<WorkspaceSearch | null>(null);
  const [catalog,publishCatalog]=useState<WorkspaceCatalog>({bookmarks:[],topics:[]});
  const [focusTarget,setFocusTarget]=useState<WorkspaceFocus|null>(null);
  const catalogRef=useRef(catalog);catalogRef.current=catalog;
  const clearSearch = useCallback(() => {setSearch(null);setFocusTarget(null);}, []);
  const locateBookmark=useCallback((id:string)=>{setSearch(null);setFocusTarget({id,event:++sequence.current,bookmark:catalogRef.current.bookmarks.find(n=>n.id===id)});},[]);
  const onResult = useCallback((result: WorkspaceResult) => {
    if (result.kind === 'search') {
      setFocusTarget(null);
      setSearch({ query: result.query!, bookmarks: result.bookmarks ?? [], edges: result.edges ?? [] });
    } else if (result.id) {
      setSearch(null);
      setSavedBookmark({ id: result.id, event: ++sequence.current });
      router.refresh();
    }
  }, [router]);

  return <WorkspaceActivity value={{ composing, savedBookmark, search, clearSearch,catalog,publishCatalog,focusTarget,locateBookmark }}>
    <WorkspaceHeader account={account} workspace/>
    <main className="cheese-workspace capture-page" data-view="graph" data-detail-open={detailOpen}>
      <div className="workspace-composer" onFocusCapture={() => setComposing(true)}
        onBlurCapture={event => {
          if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setComposing(false);
        }}>
        <WorkspaceInput onResult={onResult}/>
      </div>
      <div className="workspace-content">{children}</div>
    </main>
    <CaptureNotifications/>
  </WorkspaceActivity>;
}
