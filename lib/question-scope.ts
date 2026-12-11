import {ApiError,bookmarkId} from './knowledge-api';
export function questionScope(value:unknown):string[]|undefined{
 if(value===undefined||value===null)return undefined;
 if(!Array.isArray(value)||value.length<1||value.length>2000)throw new ApiError(400,'请选择 1 至 2,000 条资料');
 return [...new Set(value.map(id=>bookmarkId(id).toLowerCase()))].sort();
}
export function sameQuestionScope(a:string[]|undefined,b:string[]|undefined){return JSON.stringify(a||null)===JSON.stringify(b||null);}
