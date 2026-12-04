import type {CollectionScope} from './bookmark-export';
export type ShareCategory={scope:CollectionScope;title:string;count:number;items:{id:string;title:string}[]};
const empty:ShareCategory[]=[];let categories=empty;const listeners=new Set<()=>void>();
export function setShareCategories(value:ShareCategory[]|null){categories=value||empty;listeners.forEach(listener=>listener());}
export const getShareCategories=()=>categories;
export const getServerShareCategories=()=>empty;
export function subscribeShareCategories(listener:()=>void){listeners.add(listener);return()=>{listeners.delete(listener);};}
