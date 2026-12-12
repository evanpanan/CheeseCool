'use client';
import {Children,isValidElement,useLayoutEffect,useRef,type SelectHTMLAttributes} from 'react';
import {mountProductSelect} from '@/lib/product-select';
type Props=SelectHTMLAttributes<HTMLSelectElement>;
export function ProductSelect(props:Props){
 const select=useRef<HTMLSelectElement>(null),trigger=useRef<HTMLButtonElement>(null),picker=useRef<ReturnType<typeof mountProductSelect>|null>(null);
 useLayoutEffect(()=>{picker.current=mountProductSelect(select.current!,trigger.current!);return()=>{picker.current?.destroy();picker.current=null;};},[]);
 useLayoutEffect(()=>{picker.current?.sync();});
 const options=Children.toArray(props.children).filter(isValidElement<{value?:string|number;children?:React.ReactNode}>),value=String(props.value??props.defaultValue??''),chosen=options.find(o=>String(o.props.value??'')===value)||options[0];
 return <span className="cc-select"><select {...props} ref={select} hidden tabIndex={-1} aria-hidden="true" data-product-native=""/><button ref={trigger} type="button" className="cc-select-trigger" role="combobox" aria-haspopup="listbox" aria-expanded="false" aria-label={props['aria-label']} aria-describedby={props['aria-describedby']} disabled={props.disabled}><span data-select-label>{chosen?.props.children||'请选择'}</span><svg viewBox="0 0 20 20" width="16" height="16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="m5 8 5 5 5-5"/></svg></button></span>;
}
