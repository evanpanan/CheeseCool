export type SourceAnnotation={id:string;bookmark_id:string;source_hash:string;start_pos:number;end_pos:number;quote:string;comment:string;version:number;updated_at?:string};
/** Unicode codepoint offsets match PostgreSQL substring, including Emoji. */
export function annotationSegments(text:string,annotations:SourceAnnotation[]){const chars=Array.from(text),valid=annotations.filter(a=>a.start_pos>=0&&a.end_pos<=chars.length&&chars.slice(a.start_pos,a.end_pos).join('')===a.quote),bounds=[...new Set([0,chars.length,...valid.flatMap(a=>[a.start_pos,a.end_pos])])].sort((a,b)=>a-b);return bounds.slice(0,-1).map((start,i)=>({text:chars.slice(start,bounds[i+1]).join(''),ids:valid.filter(a=>a.start_pos<=start&&a.end_pos>=bounds[i+1]).map(a=>a.id)}));}

/** Map normalized rendered newlines back to raw-source codepoint positions. */
export function rawSourceOffset(text:string,normalizedOffset:number){const chars=Array.from(text);let display=0,index=0;while(index<chars.length&&display<normalizedOffset){if(chars[index]==='\r'&&chars[index+1]==='\n')index+=2;else index++;display++;}return index;}
