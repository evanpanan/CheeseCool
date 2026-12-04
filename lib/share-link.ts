/** Human sharing contains only a title and a browsable link, never exported source data. */
export async function shareHumanLink(url:string,title:string,share:((data:ShareData)=>Promise<void>)|undefined,copy:(url:string)=>Promise<void>){
 if(share){try{await share({title,url});return;}catch(error){if(error&&typeof error==='object'&&'name'in error&&error.name==='AbortError')return;}}
 await copy(url);
}
