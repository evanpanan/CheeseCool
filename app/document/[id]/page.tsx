import {ReadingPosition} from '../reading-position';
import {notFound,redirect} from 'next/navigation';
import Link from 'next/link';
import{SourceReader}from'@/app/source-reader';import{OfflineButton}from'@/app/offline-button';
import {database} from '@/lib/supabase';
import {isAiAdmin} from '@/lib/ai-admin';
import {WorkspaceHeader} from '@/app/workspace-header';
export const dynamic='force-dynamic';
export const metadata={title:'芝士原件',robots:{index:false,follow:false}};
export default async function Document({params,searchParams}:{params:Promise<{id:string}>;searchParams:Promise<{version?:string;from?:string}>}){
 const {id}=await params;if(!/^[a-f\d-]{36}$/i.test(id))notFound();
 const db=await database();const {data:{user}}=await db.auth.getUser();if(!user)redirect('/login');
 const {data:record}=await db.from('bookmarks').select('id,title,record_type,content,source_hash,attributes').eq('id',id).is('deleted_at',null).maybeSingle();if(!record)notFound();
 const {data:assets}=await db.from('bookmark_assets').select('id,filename').eq('bookmark_id',id);
 const {version,from}=await searchParams;if(version&&(typeof version!=='string'||!/^([a-f\d]{64})$/i.test(version)))notFound();const sourceQuery=db.from('bookmark_sources').select('id,source_hash,captured_at,extracted_content,metadata').eq('bookmark_id',id).order('captured_at',{ascending:false}).limit(1);
 const {data:sources}=await (version?sourceQuery.eq('source_hash',version):record.source_hash?sourceQuery.eq('source_hash',record.source_hash):sourceQuery);if(version&&!sources?.length)notFound();
 return <><ReadingPosition userId={user.id} id={id} version={sources?.[0]?.source_hash||record.source_hash}/><WorkspaceHeader account={{email:user.email,avatarUrl:user.user_metadata?.avatar_url,showAdmin:isAiAdmin(user.id)}}/><main className="frame content-page document-page"><Link href={from==='workspace'?'/':record.attributes?.workspace_kind?'/write?id='+record.id:'/manage'}>{from==='workspace'?'‹ 返回星群':record.attributes?.workspace_kind?'我的创作':'内容管理'}</Link><h1>{version&&typeof sources?.[0]?.metadata?.title==='string'?sources[0].metadata.title:record.title}</h1>{version&&<p style={{fontSize:12,color:'var(--subtle)'}}>来源存档版本 · {sources?.[0]?.captured_at}</p>}{assets?.map(asset=><p key={asset.id}><a href={'/api/assets?id='+asset.id}>下载原始文件 · {asset.filename}</a></p>)}{sources?.[0]&&<a href={'/api/documents?source='+sources[0].id}>{assets?.length?'下载提取文本':'下载完整原件'}</a>}{['asr','ocr'].includes(record.attributes?.extraction_method)&&<p style={{fontSize:13,color:'var(--subtle)'}}>这是自动识别文本，请核对专名与说话人；原始文件已保留。</p>}<p style={{color:'var(--subtle)',fontSize:12,margin:'14px 0'}}>原件只读 · 高亮与批注独立保存，仅自己可见</p><div style={{marginTop:20}}><OfflineButton id={record.id} hash={version}/><Link className="app-action" href="/offline" style={{marginLeft:12}}>离线资料</Link></div><SourceReader fromWorkspace={from==='workspace'} id={record.id} hash={sources?.[0]?.source_hash||null} text={version?sources?.[0]?.extracted_content||'':record.content||''}/></main></>;
}
