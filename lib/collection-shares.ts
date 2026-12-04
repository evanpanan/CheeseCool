import {serviceDatabase} from './supabase';
import {ApiError} from './knowledge-api';
import type {ExportBundle} from './bookmark-export';
export type PublicCollection=ExportBundle&{title:string;createdAt:string};
export function shareService(){const service=serviceDatabase();if(!service)throw new ApiError(503,'分享服务暂不可用');return service;}
export function validShareToken(token:string){return /^[A-Za-z0-9_-]{43}$/.test(token);}
export async function readCollectionShare(token:string){if(!validShareToken(token))throw new ApiError(404,'分享不存在或已关闭');const {data,error}=await shareService().from('collection_shares').select('id,title,snapshot,created_at,item_count').eq('token',token).is('revoked_at',null).maybeSingle();if(error)throw error;if(!data)throw new ApiError(404,'分享不存在或已关闭');return{...data,snapshot:data.snapshot as PublicCollection};}
