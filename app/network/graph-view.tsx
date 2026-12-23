import {sourceEdges} from '@/lib/source-clues';
import {symbolIndex,mentionEdges} from '@/lib/graph-evidence';
import {Suspense} from 'react';
import {after} from 'next/server';
import {runSourceTasks} from '@/lib/source-lifecycle';
import { siteAiConfig } from '@/lib/site-ai';
import { scheduleBookmarkBackfill } from '@/lib/bookmark-backfill';
import type { database } from '@/lib/supabase';
import type { NetworkBookmark, NetworkEdge } from '@/lib/knowledge-network';
import { RefreshCollection } from './refresh-collection';
import { NetworkExplorer } from './network-explorer';
import {graphLimit,loadGraphBookmarks} from '@/lib/graph-collection';

const edgeBatchSize = 50;
const edgePageSize = 500;

export async function GraphView({ db, userId }: {
  db: Awaited<ReturnType<typeof database>>;
  userId: string;
}) {
  const started=performance.now();
  const { data, error } = await loadGraphBookmarks(db,userId);
  const metadataAt=performance.now();
  const bookmarks = ((data ?? []) as (NetworkBookmark & { created_at: string; processing_attempted_at: string | null })[]).slice(0, graphLimit);
  const batches = Array.from({ length: Math.ceil(bookmarks.length / edgeBatchSize) }, (_, index) => {
    return bookmarks.slice(index * edgeBatchSize, (index + 1) * edgeBatchSize).map(item => item.id);
  });
  const symbols=symbolIndex(bookmarks);
  const matches=symbols.size?db.rpc('graph_body_mentions',{symbols:[...symbols.keys()]}):{data:[],error:null};
  const [mentions,results] = await Promise.all([matches,Promise.all(batches.map(async ids => {
    const edges: NetworkEdge[] = [];
    for (let offset = 0; ; offset += edgePageSize) {
      const { data, error } = await db.from('bookmark_edges')
        .select('source_id,target_id,score,kind').eq('user_id', userId).in('source_id', ids)
        .order('source_id').order('target_id').range(offset, offset + edgePageSize - 1);
      if (error) return { edges, error };
      edges.push(...((data ?? []) as NetworkEdge[]));
      if (!data || data.length < edgePageSize) return { edges, error: null };
    }
  }))]);
  const edges = [...results.flatMap(result => result.edges),...sourceEdges(bookmarks),...mentionEdges(symbols,mentions.data??[])];
  const finished=performance.now();if(finished-started>750)console.info('workspace-graph-slow',{metadataMs:Math.round(metadataAt-started),edgesMs:Math.round(finished-metadataAt),nodes:bookmarks.length,edges:edges.length});
  const refreshUntil = Math.max(0, ...bookmarks.filter(item => item.status === 'saved' || item.status === 'extracted')
    .map(item => Math.max(Date.parse(item.created_at), item.processing_attempted_at ? Date.parse(item.processing_attempted_at) : 0) + 65_000));

  return <>
    <Suspense fallback={null}><GraphMaintenance db={db} userId={userId}/></Suspense>
    {error ? <p className="error" role="alert">暂时无法读取收藏，请刷新后重试。</p> :
      <>
        {(mentions.error||results.some(result => result.error)) && <p className="error" role="alert">部分关联暂时无法加载。</p>}
        {(data?.length ?? 0) > graphLimit && <p className="network-note">当前显示最近 {graphLimit} 条收藏及它们之间的关联。</p>}
        {(refreshUntil > Date.now()) && <RefreshCollection until={refreshUntil}/>}
        <NetworkExplorer fullLibrary bookmarks={bookmarks} edges={edges}/>
      </>}
  </>;
}

/** Maintenance may suspend without keeping the user’s saved graph off screen. */
export async function GraphMaintenance({db,userId}:{db:Awaited<ReturnType<typeof database>>;userId:string}){
 try{
  const aiConfig = await siteAiConfig().catch(() => null);
  const backfilling = aiConfig?.chat ? await scheduleBookmarkBackfill(db, Boolean(aiConfig.embedding)).catch(() => false) : false;
  const sourceWork=aiConfig?.chat?await db.from('knowledge_source_tasks').select('id').eq('user_id',userId).in('state',['queued','running']).lte('available_at',new Date().toISOString()).limit(1):null;
  const sourcePending=Boolean(sourceWork?.data?.length);if(sourcePending)after(async()=>{await runSourceTasks(userId);});
  return backfilling||sourcePending?<RefreshCollection until={Date.now()+65000}/>:null;
 }catch{return null;}
}
