import type {EvidenceChunk} from './ai';
import type {database} from './supabase';

type Intro={id:string;bookmark_id:string;source_hash:string;content:string;
 bookmarks:{title:string;original_url:string;source_hash:string}};

// A general synthesis question may share no keywords with the collection.
// Give distinct sources a first turn before using a second passage.
export function insightEvidence(ids:string[],ranked:EvidenceChunk[],intros:Intro[]){
 const scope=new Set(ids),seen=new Set<string>(),documents=new Set<string>();
 const first:EvidenceChunk[]=[],extra:EvidenceChunk[]=[];
 const fallback=intros.flatMap(row=>row.source_hash&&row.source_hash===row.bookmarks?.source_hash?
  [{bookmark_id:row.bookmark_id,source_hash:row.source_hash,chunk_id:row.id,content:row.content,
    title:row.bookmarks.title,url:row.bookmarks.original_url,score:0}]:[]);
 for(const chunk of [...ranked,...fallback]){
  const text=chunk.content.trim();
  if(!scope.has(chunk.bookmark_id)||!chunk.source_hash||text.length<8||seen.has(text))continue;
  seen.add(text);
  (documents.has(chunk.bookmark_id)?extra:first).push(chunk);
  documents.add(chunk.bookmark_id);
 }
 return [...first,...extra].slice(0,12);
}

export async function collectInsightEvidence(db:Awaited<ReturnType<typeof database>>,user:string,ids:string[],ranked:EvidenceChunk[]){
 const samples:Intro[]=[];
 // Bound extra reads even for a library-wide selection. Include opening passages when ranking misses a document.
 for(let i=0;i<ids.length;i+=100){
  const {data,error}=await db.from('bookmark_chunks')
   .select('id,bookmark_id,content,source_hash,bookmarks!inner(title,original_url,source_hash)')
   .eq('user_id',user).eq('bookmarks.user_id',user).is('bookmarks.deleted_at',null)
   .in('bookmark_id',ids.slice(i,i+100)).eq('ordinal',0).order('bookmark_id').limit(12);
  if(error)throw error;
  samples.push(...(data||[]) as unknown as Intro[]);
  if(samples.length>=12)break;
 }
 return insightEvidence(ids,ranked,samples);
}
