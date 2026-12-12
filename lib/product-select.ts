/** Self-contained so the React forms and sandboxed graph use the exact same picker. */
export function mountProductSelect(select:HTMLSelectElement,trigger:HTMLButtonElement){
 const doc=select.ownerDocument,win=doc.defaultView!;
 const uid='cc-select-'+Math.random().toString(36).slice(2);
 let menu:HTMLDivElement|null=null,search:HTMLInputElement|null=null,rows:HTMLDivElement|null=null,active=0,query='',dead=false;
 let shown:HTMLOptionElement[]=[],all:HTMLOptionElement[]=[];
 const label=trigger.querySelector<HTMLElement>('[data-select-label]')!;
 trigger.type='button';trigger.classList.add('cc-select-trigger');trigger.setAttribute('role','combobox');trigger.setAttribute('aria-haspopup','listbox');trigger.setAttribute('aria-expanded','false');trigger.setAttribute('aria-controls',uid);
 select.hidden=true;select.tabIndex=-1;select.setAttribute('aria-hidden','true');select.dataset.productNative='';
 function focus(){if(trigger.isConnected&&!trigger.disabled)trigger.focus({preventScroll:true});}
 function close(restore=false){menu?.remove();menu=null;search=null;rows=null;trigger.setAttribute('aria-expanded','false');trigger.removeAttribute('aria-activedescendant');if(restore)focus();}
 function sync(){
  all=Array.from(select.options);label.textContent=select.selectedOptions[0]?.textContent||'请选择';
  trigger.disabled=select.matches(':disabled');trigger.setAttribute('aria-required',String(select.required));
  if(trigger.disabled||!trigger.isConnected)close();else if(menu)render();
 }
 function place(){
  if(!menu)return;const r=trigger.getBoundingClientRect(),v=win.visualViewport,x=v?.offsetLeft||0,y=v?.offsetTop||0,w=v?.width||win.innerWidth,h=v?.height||win.innerHeight;
  // A sandbox can briefly report a zero viewport during host layout/resize.
  if(w<32||h<80||r.width===0||r.height===0)return;
  if(r.bottom<y||r.top>y+h){close();return;}
  const width=Math.min(Math.max(r.width,220),w-16),below=y+h-r.bottom-8,above=r.top-y-8,down=below>=Math.min(280,above),height=Math.min(360,Math.max(60,down?below:above));
  Object.assign(menu.style,{width:width+'px',maxHeight:height+'px',left:Math.max(x+8,Math.min(r.left,x+w-width-8))+'px',top:down?r.bottom+6+'px':'auto',bottom:down?'auto':Math.max(8,win.innerHeight-r.top+6)+'px'});
 }
 function mark(){
  if(!rows)return;const buttons=Array.from(rows.querySelectorAll<HTMLButtonElement>('[role=option]'));
  buttons.forEach((button,i)=>button.dataset.active=String(i===active));
  const button=buttons[active];if(button){trigger.setAttribute('aria-activedescendant',button.id);search?.setAttribute('aria-activedescendant',button.id);const r=rows.getBoundingClientRect(),b=button.getBoundingClientRect();if(b.bottom>r.bottom)rows.scrollTop+=b.bottom-r.bottom;else if(b.top<r.top)rows.scrollTop-=r.top-b.top;}
 }
 function choose(option:HTMLOptionElement){if(option.disabled||select.matches(':disabled'))return;close(true);select.value=option.value;select.dispatchEvent(new win.Event('change',{bubbles:true}));if(!dead)sync();}
 function render(){
  if(!rows)return;const normalized=query.trim().normalize('NFKC').toLocaleLowerCase();
  const matches=all.filter(o=>!o.disabled&&!(o.parentElement?.tagName==='OPTGROUP'&&(o.parentElement as HTMLOptGroupElement).disabled)&&(!normalized||(o.textContent||'').normalize('NFKC').toLocaleLowerCase().includes(normalized)));
  shown=matches.slice(0,150);const selected=matches.find(o=>o.value===select.value);if(!normalized&&selected&&!shown.includes(selected))shown=[selected,...shown.slice(0,149)];
  rows.replaceChildren();shown.forEach((option,i)=>{const button=doc.createElement('button');button.type='button';button.tabIndex=-1;button.id=uid+'-'+i;button.className='cc-select-option';button.setAttribute('role','option');button.setAttribute('aria-selected',String(option.value===select.value));button.dataset.value=option.value;
   const text=doc.createElement('span');text.textContent=option.textContent;button.append(text);const check=doc.createElement('span');check.className='cc-select-check';check.textContent='✓';check.setAttribute('aria-hidden','true');button.append(check);
   button.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){active=i;mark();}});button.addEventListener('pointerdown',e=>e.preventDefault());button.addEventListener('click',()=>choose(option));rows!.append(button);
  });
  if(!shown.length||matches.length>150){const note=doc.createElement('p');note.className='cc-select-empty';note.setAttribute('role','status');note.textContent=shown.length?'显示前 150 项，输入关键词查找更多':'没有匹配的选项';rows.append(note);}
  active=Math.max(0,shown.findIndex(o=>o.value===select.value));mark();place();
 }
 function open(e?:Event){
  if(dead||trigger.disabled||select.matches(':disabled'))return;if(menu){close(true);return;}
  query='';menu=doc.createElement('div');menu.className='cc-select-menu';menu.dataset.productPopup='';
  if(all.length>8){const field=doc.createElement('input');field.className='cc-select-search';field.type='search';field.placeholder='搜索选项…';field.setAttribute('aria-label','搜索'+(trigger.getAttribute('aria-label')||'选项'));field.setAttribute('role','combobox');field.setAttribute('aria-controls',uid);field.setAttribute('aria-expanded','true');field.autocomplete='off';field.addEventListener('input',()=>{query=field.value;render();});menu.append(field);search=field;}
  rows=doc.createElement('div');rows.className='cc-select-options';rows.id=uid;rows.setAttribute('role','listbox');rows.setAttribute('aria-label',trigger.getAttribute('aria-label')||'选择选项');menu.append(rows);menu.addEventListener('keydown',key);doc.body.append(menu);trigger.setAttribute('aria-expanded','true');render();if(search&&e?.type!=='click')search.focus({preventScroll:true});
 }
 function key(e:KeyboardEvent){
  if(e.isComposing||e.keyCode===229)return;
  if(e.key==='Escape'&&menu){e.preventDefault();e.stopPropagation();close(true);return;}
  if(e.key==='Tab'&&menu){close(true);return;}
  if(e.target===search&&['Home','End'].includes(e.key))return;
  if(e.key==='ArrowDown'||e.key==='ArrowUp'||e.key==='Home'||e.key==='End'){
   if(!menu&&['Home','End'].includes(e.key))return;e.preventDefault();if(!menu){open();return;}
   active=e.key==='Home'?0:e.key==='End'?shown.length-1:Math.max(0,Math.min(shown.length-1,active+(e.key==='ArrowDown'?1:-1)));mark();return;
  }
  if(e.key==='Enter'||e.key===' '&&e.target===trigger){e.preventDefault();if(menu){if(shown[active])choose(shown[active]);}else open();}
 }
 const outside=(e:PointerEvent)=>{if(!trigger.contains(e.target as Node)&&!menu?.contains(e.target as Node))close();};
 const scroll=(e:Event)=>{if(!(e.target instanceof win.Node)||!menu?.contains(e.target))place();};
 const invalid=(e:Event)=>{const shouldFocus=!e.defaultPrevented;e.preventDefault();trigger.setAttribute('aria-invalid','true');if(shouldFocus)focus();};
 const change=()=>{trigger.removeAttribute('aria-invalid');sync();};
 const blur=()=>close();
 trigger.addEventListener('click',open);trigger.addEventListener('keydown',key);select.addEventListener('change',change);select.addEventListener('invalid',invalid);
 doc.addEventListener('pointerdown',outside,true);win.addEventListener('scroll',scroll,true);win.addEventListener('resize',place);win.addEventListener('blur',blur);win.visualViewport?.addEventListener('resize',place);win.visualViewport?.addEventListener('scroll',place);
 const observer=new win.MutationObserver(sync);observer.observe(select,{subtree:true,childList:true,attributes:true,characterData:true});const fieldset=select.closest('fieldset');if(fieldset)observer.observe(fieldset,{attributes:true,attributeFilter:['disabled']});
 const labels=Array.from(select.labels||[]),labelClick=(e:MouseEvent)=>{if(e.target===e.currentTarget){e.preventDefault();focus();open(e);}};labels.forEach(el=>el.addEventListener('click',labelClick));sync();
 return{sync,close,destroy(){dead=true;close();observer.disconnect();trigger.removeEventListener('click',open);trigger.removeEventListener('keydown',key);select.removeEventListener('change',change);select.removeEventListener('invalid',invalid);labels.forEach(el=>el.removeEventListener('click',labelClick));doc.removeEventListener('pointerdown',outside,true);win.removeEventListener('scroll',scroll,true);win.removeEventListener('resize',place);win.removeEventListener('blur',blur);win.visualViewport?.removeEventListener('resize',place);win.visualViewport?.removeEventListener('scroll',place);}};
}
