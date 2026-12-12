import {Suspense} from 'react';
import {GraphLoading} from './network/graph-loading';
import {importLocation} from '@/lib/import-navigation';
import type { Metadata } from 'next';
import { WelcomePage } from './welcome';
import { database, supabaseConfig } from '@/lib/supabase';
import { isAiAdmin } from '@/lib/ai-admin';
import { CaptureShell } from './capture-shell';
import { GraphView } from './network/graph-view';

export const metadata:Metadata={alternates:{canonical:'/'}};

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function Home({searchParams}:{searchParams:Promise<{collection?:string;node?:string}>}) {
  if (!supabaseConfig()) return <WelcomePage/>;
  const authStarted=performance.now();
  const db = await database();
  const { data: { user } } = await db.auth.getUser();
  const authMs=performance.now()-authStarted;if(authMs>750)console.info('workspace-auth-slow',{ms:Math.round(authMs)});
  if (!user) return <WelcomePage/>;

  const params=await searchParams,initialImport=importLocation({token:params.collection,root:params.node});
  return <CaptureShell initialImport={initialImport} key={user.id} userId={user.id} account={{ email: user.email, avatarUrl: user.user_metadata?.avatar_url || user.user_metadata?.picture, displayName: user.user_metadata?.full_name || user.user_metadata?.name, showAdmin: isAiAdmin(user.id) }}>
    <Suspense fallback={<GraphLoading/>}><GraphView db={db} userId={user.id}/></Suspense>
  </CaptureShell>;
}
