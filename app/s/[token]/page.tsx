import {notFound} from 'next/navigation';
import {database} from '@/lib/supabase';
import {readCollectionShare} from '@/lib/collection-shares';
import {ApiError} from '@/lib/knowledge-api';
import {SharedCollection} from './shared-collection';
export const dynamic='force-dynamic';
export const metadata={title:'分享的芝士星群',robots:{index:false,follow:false},referrer:'no-referrer' as const};
export default async function SharedPage({params}:{params:Promise<{token:string}>}){const{token}=await params;let share;try{share=await readCollectionShare(token);}catch(e){if(e instanceof ApiError&&e.status===404)notFound();throw e;}const{data:{user}}=await(await database()).auth.getUser();return <SharedCollection token={token} collection={share.snapshot} signedIn={Boolean(user)}/>;}
