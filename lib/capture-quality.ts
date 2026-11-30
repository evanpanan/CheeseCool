/** Completeness describes the collected scope, never permission to infer missing material. */
export function captureIsPartial(level:unknown,truncated:unknown=false){
 return truncated===true||typeof level==='string'&&/(?:partial|truncated|metadata|blocked|limited)/i.test(level);
}

export type CaptureEvidence={title?:string;content?:string;capture?:string;capture_scope?:string;restriction?:string|null};
/** Brief public posts are valid; arbitrary platform shells and metadata are never promoted by length. */
export function captureQuality(value:CaptureEvidence|null|undefined){
 const level=value?.capture_scope||value?.capture||'',content=value?.content?.trim()||'',title=value?.title?.trim()||'';
 if(!content)return {state:'empty',score:0,reason:'no_content'};
 if(level==='blocked'||value?.restriction||/^(?:access denied|just a moment|登录|安全验证|sign in|log in)/i.test(title))return {state:'blocked',score:0,reason:'access_shell'};
 if(/metadata|limited/.test(level)||!level)return {state:'metadata',score:20,reason:'metadata_only'};
 if(/^(?:public_embed|social_post_partial|video_description_partial|repository|github_)/.test(level))return {state:'usable',score:90,reason:'bound_source'};
 if(content.length<80)return {state:'metadata',score:30,reason:'insufficient_body'};
 return {state:'usable',score:85,reason:'readable_body'};
}
