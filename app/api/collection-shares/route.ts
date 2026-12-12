import {bookmarkTitle} from '@/lib/bookmark-title';
import {randomBytes} from 'node:crypto';
import {apiUser,privateApiFailure,jsonBody,bookmarkId,ApiError} from '@/lib/knowledge-api';
import {collectionScope,collectionMaterial} from '@/lib/collection-material';
import {collectionSummary} from '@/lib/collection-summary';
import {shareService} from '@/lib/collection-shares';
import {normalizedTag,sharedItemTitle} from '@/lib/bookmark-export';
import {siteOrigin} from '@/lib/site-metadata';
export const maxDuration=120;
export async function GET(request:Request){try{const{db,user}=await apiUser(request),params=new URL(request.url).searchParams,mode=params.get('mode');if(mode&&mode!=='manage')throw new ApiError(400,'读取方式无效');const summary=mode==='manage'?null:await collectionSummary(db,user.id,params.get('tag')||'');const{data,error}=await db.from('collection_shares').select('id,token,title,item_count,created_at,revoked_at').eq('user_id',user.id).is('revoked_at',null).order('created_at',{ascending:false}).limit(50);if(error)throw error;return Response.json({...summary,shares:data?.map(share=>({...share,url:(siteOrigin()?.origin||new URL(request.url).origin)+'/s/'+share.token}))},{headers:{'Cache-Control':'private, no-store'}});}catch(e){return privateApiFailure(e);}}
export async function POST(request:Request){try{const{db,user}=await apiUser(request,true),body=await jsonBody(request);
 if(body.operation==='revoke'){const{data,error}=await db.from('collection_shares').update({revoked_at:new Date().toISOString()}).eq('id',bookmarkId(body.id)).eq('user_id',user.id).select('id').maybeSingle();if(error)throw error;if(!data)throw new ApiError(404,'分享不存在');return Response.json({ok:true});}
 const scope=collectionScope(body.scope);if(typeof body.includeNotes!=='boolean')throw new ApiError(400,'分享选项无效');
 const{count,error:countError}=await db.from('collection_shares').select('id',{count:'exact',head:true}).eq('user_id',user.id).is('revoked_at',null);if(countError)throw countError;if((count||0)>=50)throw new ApiError(429,'请先关闭不再使用的分享链接');
 const resultTitle=scope.kind==='items'&&body.title!==undefined?bookmarkTitle(body.title):'精选芝士星群';
 const material=await collectionMaterial(db,user.id,scope,body.includeNotes),title=scope.kind==='neighborhood'?sharedItemTitle(material.items[0])+' · 关联星群':scope.kind==='items'?resultTitle:(scope.kind==='tag'||scope.kind==='category')?(scope.key==='untagged'?'未分类':material.items.flatMap(item=>item.tags).find(tag=>normalizedTag(tag)===scope.key)||scope.key.slice(4)):'我的芝士星群',snapshot={...material,title,createdAt:new Date().toISOString()};if(Buffer.byteLength(JSON.stringify(snapshot))>16*1024*1024)throw new ApiError(413,'这个星群的正文过大，请选择一个组别分享');
 const token=randomBytes(32).toString('base64url'),{data,error}=await shareService().from('collection_shares').insert({user_id:user.id,token,title,scope,item_count:material.items.length,snapshot}).select('id').single();if(error)throw error;
 const origin=siteOrigin()?.origin||new URL(request.url).origin;return Response.json({id:data.id,url:origin+'/s/'+token,count:material.items.length},{headers:{'Cache-Control':'private, no-store'}});
 }catch(e){return privateApiFailure(e);}}
