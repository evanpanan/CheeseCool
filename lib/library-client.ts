import type {NetworkBookmark} from './knowledge-network';
export type LibraryItem=NetworkBookmark&{created_at:string;detail_title:string};
export type LibraryPage={items:LibraryItem[];next:string|null;previous:string|null};
export function isLibraryItem(value:unknown):value is LibraryItem{const v=value as LibraryItem;return !!v&&typeof v.id==='string'&&/^[a-f\d]{8}(-[a-f\d]{4}){3}-[a-f\d]{12}$/i.test(v.id)&&['title','summary','original_url','platform','status','created_at','detail_title'].every(key=>typeof(v as unknown as Record<string,unknown>)[key]==='string')&&Array.isArray(v.tags)&&v.tags.every(tag=>typeof tag==='string');}
export async function requestLibrary(cursor='',direction='next',signal?:AbortSignal):Promise<LibraryPage>{
 const response=await fetch('/api/library?'+new URLSearchParams({cursor,direction}),{cache:'no-store',signal}),data=await response.json().catch(()=>{throw Error('资料返回异常，请重试');});if(!response.ok)throw Error(data.error||'资料暂时无法读取');
 if(!Array.isArray(data.items)||data.items.length>30||!data.items.every(isLibraryItem)||new Set(data.items.map((n:LibraryItem)=>n.id)).size!==data.items.length||![data.next,data.previous].every(v=>v===null||typeof v==='string'&&/^[A-Za-z0-9_-]{1,400}$/.test(v)))throw Error('资料返回异常，请重试');return data;
}
export async function requestLibraryItem(id:string,signal?:AbortSignal):Promise<LibraryItem>{const response=await fetch('/api/library?id='+encodeURIComponent(id),{cache:'no-store',signal}),data=await response.json().catch(()=>{throw Error('资料返回异常，请重试');});if(!response.ok)throw Error(data.error||'资料暂时无法读取');if(!isLibraryItem(data.item)||data.item.id!==id)throw Error('资料返回异常，请重试');return data.item;}
