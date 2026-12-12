/** A delayed parent timer is not evidence that the child canvas stopped responding. */
export function canvasHealthAction(now:number,lastCheck:number,lastHealth:number,hidden:boolean,startup?:{started:number;ready:boolean;applied:boolean}){
 if(hidden||now<lastCheck||now-lastCheck>3500)return 'grace';
 if(startup&&!startup.applied&&now-startup.started<(startup.ready?35000:15000))return 'grace';
 return now-lastHealth>5000?'restart':'check';
}
