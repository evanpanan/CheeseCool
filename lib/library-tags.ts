import type {database} from './supabase';
import {ApiError} from './knowledge-api';
import {normalizedTag} from './bookmark-export';
export type LibraryTag={key:string;label:string};
export function libraryTagKey(value:unknown):string{if(value===null||value===undefined||value==='')return '';if(typeof value==='string'&&value.length<=200&&(value==='untagged'||value.startsWith('tag:')&&value.length>4&&normalizedTag(value.slice(4))===value))return value;throw new ApiError(400,'标签筛选无效');}
/** Resolve raw spellings using precisely the same JavaScript normalization as sharing/export.
 * SQL only aggregates raw values: it must not approximate JS Unicode casing in another locale. */
export async function libraryTags(db:Awaited<ReturnType<typeof database>>){
 const values:string[]=[];for(let offset=0;offset<=5000;offset+=500){const{data,error}=await db.rpc('library_tag_values').range(offset,offset+499);if(error)throw error;values.push(...(data||[]).map((row:{value:string})=>row.value));if(values.length>5000)throw new ApiError(413,'标签数量超过当前筛选范围，请使用搜索查找资料');if((data?.length||0)<500)break;}
 const variants=new Map<string,string[]>(),groups=new Map<string,LibraryTag>();variants.set('untagged',[]);
 for(const raw of values){const key=raw.trim()?normalizedTag(raw):'untagged',list=variants.get(key)||[];list.push(raw);variants.set(key,list);if(key!=='untagged'&&key.length<=200&&!groups.has(key))groups.set(key,{key,label:Array.from(raw.trim()).slice(0,100).join('')});}
 return{tags:[{key:'untagged',label:'未分类（无标签）'},...[...groups.values()].sort((a,b)=>a.label.localeCompare(b.label,'zh-CN'))],variants};
}

export function libraryTagArray(values:string[]){return '{'+values.map(value=>'"'+value.replace(/\\/g,'\\\\').replace(/"/g,'\\"')+'"').join(',')+'}';}

export async function libraryTagPredicate(db:Awaited<ReturnType<typeof database>>,value:string){
 const key=libraryTagKey(value);if(!key)throw new ApiError(400,'请选择标签');
 const {variants,tags}=await libraryTags(db),values=libraryTagArray(variants.get(key)||[]);
 if(values.length>7000)throw new ApiError(413,'该标签的历史写法过多，请使用搜索查找资料');
 return{key,values,label:key==='untagged'?'未分类':tags.find(tag=>tag.key===key)?.label||key.slice(4)};
}
