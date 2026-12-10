'use client';

import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import {trackWorkspaceViewport} from '@/lib/workspace-viewport';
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
  const clearSearch = useCallback(() => {setSearch(null);setFocusTarget(null);}, []);
  const locateBookmark=useCallback((id:string)=>{setSearch(null);setFocusTarget({id,event:++sequence.current,bookmark:catalogRef.current.bookmarks.find(n=>n.id===id)});},[]);
  const onResult = useCallback((result: WorkspaceResult) => {
    if (result.kind === 'search') {
      setFocusTarget(null);
      setSearch({ query: result.query!, bookmarks: result.bookmarks ?? [], edges: result.edges ?? [],searchReasons:result.searchReasons??{} });
    } else if (result.id) {
      setSearch(null);
      setSavedBookmark({ id: result.id, event: ++sequence.current });
      router.refresh();
    }
  }, [router]);

  return <WorkspaceActivity value={{ composing, savedBookmark, search, clearSearch,catalog,publishCatalog,focusTarget,locateBookmark }}>
    <WorkspaceHeader account={account} workspace/>
    <main className="cheese-workspace capture-page" data-view="graph" data-detail-open={detailOpen} data-search-open={Boolean(search)}>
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
