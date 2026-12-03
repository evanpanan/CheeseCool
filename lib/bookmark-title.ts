import {ApiError} from './knowledge-api';
export function bookmarkTitle(value:unknown){
 if(typeof value!=='string')throw new ApiError(400,'请输入标题');
 const title=value.replace(/\s+/gu,' ').trim();
 if(!title)throw new ApiError(400,'标题不能为空');
 if(Array.from(title).length>240)throw new ApiError(400,'标题最多 240 个字');
 return title;
}
