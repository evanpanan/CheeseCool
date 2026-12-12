export type ShareImportProgress={next:number;completed:number;total:number;done:boolean;readyToFinish:boolean};
/** Public filtering is presentation only; progress must describe the whole selected snapshot. */
export function shareImportProgress(value:unknown,total:number):ShareImportProgress{
 const v=value as Record<string,unknown>|null;
 if(!v||!Number.isSafeInteger(v.next)||!Number.isSafeInteger(v.total)||v.total!==total||typeof v.done!=='boolean')throw Error('加入进度返回异常，请重试');
 const next=v.next as number,completed=v.completed===undefined?next:v.completed,readyToFinish=v.readyToFinish===true;
 if(v.readyToFinish!==undefined&&typeof v.readyToFinish!=='boolean')throw Error('加入进度返回异常，请重试');
 if(!Number.isSafeInteger(completed)||(completed===total)!==(next===total)||next<0||next>total||(completed as number)<next||(completed as number)>total||v.done&&(next!==total||completed!==total||readyToFinish)||readyToFinish&&(v.done||next!==total||completed!==total)||!v.done&&next===total&&!readyToFinish)throw Error('加入进度返回异常，请重试');
 return{next,completed:completed as number,total,done:v.done,readyToFinish};
}
