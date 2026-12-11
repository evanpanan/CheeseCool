/** Shared input rules, safe to use in the browser without importing database code. */
export function bookmarkTitleInput(value:unknown){
 if(typeof value!=='string')throw new Error('请输入标题');
 const title=value.replace(/\s+/gu,' ').trim();
 if(!title)throw new Error('标题不能为空');
 if(Array.from(title).length>240)throw new Error('标题最多 240 个字');
 return title;
}
