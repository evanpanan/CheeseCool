'use client';
import {useLayoutEffect,useId,useState} from 'react';
import {createPortal} from 'react-dom';
/** Keep browser constraint checking, but present its feedback in the product's own UI. */
export function ProductValidation(){
 const id=useId(),[failure,setFailure]=useState<{anchor:HTMLElement;text:string;left:number;top:number}|null>(null);
 useLayoutEffect(()=>{
  let first=true,timer:ReturnType<typeof setTimeout>|undefined,anchor:HTMLElement|null=null,previousDescription:string|null=null;
  function clear(){if(anchor){anchor.removeAttribute('aria-invalid');if(previousDescription===null)anchor.removeAttribute('aria-describedby');else anchor.setAttribute('aria-describedby',previousDescription);}anchor=null;setFailure(null);}
  function position(element:HTMLElement){const box=element.getBoundingClientRect(),view=window.visualViewport,leftEdge=view?.offsetLeft||0,topEdge=view?.offsetTop||0,width=view?.width||innerWidth,height=view?.height||innerHeight,tipWidth=Math.min(280,width-32);return{left:Math.max(leftEdge+16,Math.min(box.left,leftEdge+width-tipWidth-16)),top:box.bottom+60<topEdge+height?box.bottom+8:Math.max(topEdge+8,box.top-52)};}
  function relocate(){if(!anchor)return;if(!anchor.isConnected){clear();return;}const coordinates=position(anchor);setFailure(current=>current?{...current,...coordinates}:current);}
  function invalid(event:Event){
   const field=event.target;if(!(field instanceof HTMLInputElement||field instanceof HTMLSelectElement||field instanceof HTMLTextAreaElement))return;
   event.preventDefault();if(!first)return;first=false;timer=setTimeout(()=>{first=true;},0);clear();
   anchor=field instanceof HTMLSelectElement?field.parentElement?.querySelector<HTMLButtonElement>('.cc-select-trigger')||field:field instanceof HTMLInputElement&&field.type==='file'?field.parentElement?.querySelector<HTMLButtonElement>('button')||field:field;
   const text=field.validity.valueMissing?(field instanceof HTMLSelectElement?'请选择一项':'请填写此项'):field.validity.typeMismatch?(field instanceof HTMLInputElement&&field.type==='email'?'请输入有效的邮箱地址':'请输入有效的链接'):field.validity.patternMismatch?'请按要求填写此项':field.validity.rangeOverflow||field.validity.rangeUnderflow?'请填写允许范围内的值':'请检查此项内容';
   previousDescription=anchor.getAttribute('aria-describedby');anchor.setAttribute('aria-describedby',[previousDescription,id].filter(Boolean).join(' '));anchor.setAttribute('aria-invalid','true');anchor.focus({preventScroll:false});
   setFailure({anchor,text,...position(anchor)});
  }
  const outside=(event:Event)=>{if(anchor&&event.target instanceof Node&&!anchor.contains(event.target))clear();};
  document.addEventListener('pointerdown',outside,true);document.addEventListener('focusin',outside,true);
  document.addEventListener('invalid',invalid,true);document.addEventListener('input',clear,true);document.addEventListener('change',clear,true);window.addEventListener('scroll',relocate,true);window.addEventListener('resize',relocate);window.visualViewport?.addEventListener('resize',relocate);window.visualViewport?.addEventListener('scroll',relocate);
  const escape=(e:KeyboardEvent)=>{if(e.key==='Escape')clear();};document.addEventListener('keydown',escape);
  return()=>{clearTimeout(timer);document.removeEventListener('pointerdown',outside,true);document.removeEventListener('focusin',outside,true);document.removeEventListener('invalid',invalid,true);document.removeEventListener('input',clear,true);document.removeEventListener('change',clear,true);window.removeEventListener('scroll',relocate,true);window.removeEventListener('resize',relocate);window.visualViewport?.removeEventListener('resize',relocate);window.visualViewport?.removeEventListener('scroll',relocate);document.removeEventListener('keydown',escape);};
 },[id]);
 return failure&&createPortal(<div id={id} className="cc-validation-message" role="alert" style={{left:failure.left,top:failure.top}}>{failure.text}</div>,document.body);
}
