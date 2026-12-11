import type {NetworkBookmark} from './knowledge-network';
import {captureIsPartial} from './capture-quality';
export function captureNoticeState(bookmark:NetworkBookmark){
 const level=String(bookmark.attributes?.capture_level||'');
 if(bookmark.status==='failed')return{phase:'error',message:'读取未完成，已保存的资料仍保留，可重试'};
 if(bookmark.status==='limited')return{phase:'waiting',message:'已保存，等待服务恢复后整理'};
 if(bookmark.status==='indexed'){
  if(level==='video_metadata_only')return{phase:'partial',message:'已读取视频简介，尚未获得字幕'};
  const quality=bookmark.attributes?.capture_quality as {state?:unknown}|undefined;
  if(bookmark.attributes?.capture_failure||/blocked|unavailable|link_only|metadata/.test(level)||['blocked','empty','metadata'].includes(String(quality?.state)))return{phase:'partial',message:'链接已保存，正文暂未完整读取'};
  if(captureIsPartial(level,bookmark.attributes?.capture_truncated))return{phase:'partial',message:'已整理可读取的内容，原文可能不完整'};
  return{phase:'complete',message:bookmark.ai_summary?'整理完成，已更新芝士':'内容已读取，已更新芝士'};
 }
 return{phase:'parsing',message:bookmark.status==='extracted'?'内容已读取，正在整理':'已保存，正在读取内容'};
}
