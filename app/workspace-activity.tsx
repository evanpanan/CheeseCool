'use client';

import { createContext, useContext } from 'react';
import type {SearchMatch} from '@/lib/search-match';
import type { NetworkBookmark, NetworkEdge } from '@/lib/knowledge-network';

export type WorkspaceSearch = { kind?:'search'|'import';title?:string;total?:number;query: string; bookmarks: NetworkBookmark[]; edges: NetworkEdge[];searchReasons?:Record<string,SearchMatch> };
export type WorkspaceCatalog={findings?:import('@/lib/connection-discoveries').Finding[];bookmarks:NetworkBookmark[];topics:{key:string;label:string;size:number}[]};
export type WorkspaceFocus={id:string;event:number;bookmark?:NetworkBookmark};
export const WorkspaceActivity = createContext<{
  firstCaptureId?:string|null;
  navigationUserId?:string;
  navigationReady?:boolean;
  composing: boolean;
  savedBookmark: { id: string; event: number } | null;
  search: WorkspaceSearch | null;
  clearSearch: () => void;
  catalog:WorkspaceCatalog;
  publishCatalog:(catalog:WorkspaceCatalog)=>void;
  focusTarget:WorkspaceFocus|null;
  locateBookmark:(id:string)=>void;
}>({ composing: false, savedBookmark: null, search: null, clearSearch: () => {},catalog:{bookmarks:[],topics:[]},publishCatalog:()=>{},focusTarget:null,locateBookmark:()=>{} });

export const useWorkspaceActivity = () => useContext(WorkspaceActivity);
