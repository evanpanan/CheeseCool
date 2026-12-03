import {unstable_cache} from 'next/cache';
import {readPublic} from './public-http';
import {xPostId,xMediaKind,type XMediaKind} from './x-media';
export async function readXMedia(id:string,read:typeof readPublic=readPublic):Promise<XMediaKind>{
 if(!/^\d{1,25}$/.test(id))return 'unknown';
 const endpoint=new URL('https://cdn.syndication.twimg.com/tweet-result');endpoint.search=new URLSearchParams({id,lang:'en',token:'x'}).toString();
 const result=await read(endpoint,'application/json');return xMediaKind(JSON.parse(result.text),id);
}
const cached=unstable_cache(async(id:string)=>{const kind=await readXMedia(id);if(kind==='unknown')throw Error('media type unavailable');return kind;},['x-post-media-v1'],{revalidate:600});
export async function sourceXMedia(url:string){const id=xPostId(url);return id?cached(id):'unknown' as const;}
