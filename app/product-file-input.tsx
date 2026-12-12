'use client';
import {useRef,useState,type InputHTMLAttributes} from 'react';
/** The system file picker still opens on a user gesture; its in-page control is ours. */
export function ProductFileInput(props:InputHTMLAttributes<HTMLInputElement>){
 const input=useRef<HTMLInputElement>(null),[name,setName]=useState('');
 return <span className="cc-file"><input {...props} ref={input} type="file" hidden tabIndex={-1} aria-hidden="true" data-product-native="" onChange={event=>{setName(Array.from(event.target.files||[]).map(file=>file.name).join('、'));props.onChange?.(event);}}/><button type="button" disabled={props.disabled} onClick={()=>input.current?.click()}>选择文件</button><span title={name} aria-live="polite">{name||'尚未选择文件'}</span></span>;
}
