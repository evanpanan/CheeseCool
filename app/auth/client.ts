import {lockWorkspaceNavigation} from '@/lib/workspace-navigation';
import{hasPendingOffline,clearOfflineDevice}from'@/lib/offline-client';
import type { AuthState } from './actions';
async function requestSession(operation: string, form = new FormData()): Promise<AuthState> {
  form.set('operation',operation);
  try {
    const response=await fetch('/auth/session',{method:'POST',body:form,credentials:'same-origin',cache:'no-store'});
    const state: AuthState=await response.json();
    if(!response.ok && !state.error) return {error:'暂时无法连接登录服务，请重试。'};
    return state;
  } catch { return {error:'网络连接中断，请检查网络后重试。'}; }
}
export function oauthSignIn(_: AuthState, form: FormData) { return requestSession('oauth',form); }
export async function signOut(_: AuthState,form?:FormData):Promise<AuthState> {if(!form?.get('clearOffline')&&await hasPendingOffline(true))return{error:'此设备还有未同步或未保存的修改。请先同步或导出，或明确选择清除后退出。',offlinePending:true};const state=await requestSession('logout');if(state.ok){try{lockWorkspaceNavigation(window);await clearOfflineDevice(true);}catch{/* A local block prevents reading a cache that could not be removed. */}}return state; }
