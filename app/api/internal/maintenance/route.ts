import {syncVideoTranscriptions} from '@/lib/transcript-sync';
import {timingSafeEqual} from 'node:crypto';
import {serviceDatabase} from '@/lib/supabase';
import {runBackups} from '@/lib/knowledge-backups';
export const dynamic='force-dynamic';
export const maxDuration=240;
export async function GET(request:Request){const secret=process.env.CRON_SECRET,received=request.headers.get('authorization')||'',expected='Bearer '+secret;if(!secret||Buffer.byteLength(received)!==Buffer.byteLength(expected)||!timingSafeEqual(Buffer.from(received),Buffer.from(expected)))return new Response(null,{status:401});try{const [backupRun,transcriptRun]=await Promise.allSettled([runBackups(),syncVideoTranscriptions()]);const db=serviceDatabase();const incidents=await db?.rpc('check_knowledge_incidents');const failed=backupRun.status==='rejected'||transcriptRun.status==='rejected'||Boolean(incidents?.error);return Response.json({backups:backupRun.status==='fulfilled'?backupRun.value:{error:'备份维护暂未完成'},transcriptions:transcriptRun.status==='fulfilled'?transcriptRun.value:{error:'转写结果保留暂未完成'},incidents:incidents?.error?{error:'运行检查暂未完成'}:incidents?.data},{status:failed?503:200});}catch{return Response.json({error:'维护任务暂未完成'},{status:503});}}
