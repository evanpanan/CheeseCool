'use client';

import {useText} from '@/app/language';
import { startTransition, useActionState, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import {useRouter} from 'next/navigation';
import {workspaceCommands,type WorkspaceCommand} from '@/lib/workspace-commands';
import {toggleAppearance} from './theme-switch';
import {pastedLinks} from '@/lib/urls';
import {LinkBatch} from './link-batch';
import { workspaceIntent } from '@/lib/workspace-input';
import { submitWorkspace, type WorkspaceResult } from './actions';
import { useWorkspaceActivity } from './workspace-activity';
import { Icon } from './icons';
import { AiSignal } from './ai-signal';

async function submitWithFeedback(state: WorkspaceResult, form: FormData): Promise<WorkspaceResult> {
  try {
    return await submitWorkspace(state, form);
  } catch (error) {
    // Let Next.js complete authentication redirects.
    if (error instanceof Error && 'digest' in error && String(error.digest).startsWith('NEXT_REDIRECT')) throw error;
    return {
      kind: workspaceIntent(String(form.get('url') ?? '')).kind,
      error: '这次没能提交成功，内容已保留，请再试一次。',
    };
  }
}

export function WorkspaceInput({ onResult,restoredQuery }: { onResult: (result: WorkspaceResult) => void;restoredQuery?:string }) {
  const tr=useText();

  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  const submitted = useRef('');
  const discardSearch = useRef(false);
  const { search, clearSearch,catalog,locateBookmark } = useWorkspaceActivity();
  const router=useRouter(),captureToken=useRef('');
  // Plain Enter always searches. Only explicit keyboard navigation picks an option.
  const [activeCommand,setActiveCommand]=useState(-1);
  const previousSearch = useRef(search);
  const [batch,setBatch]=useState<ReturnType<typeof pastedLinks>>();
  const [value, setValue] = useState('');
  useEffect(()=>{if(restoredQuery)setValue(restoredQuery);},[restoredQuery]);
  const [expanded, setExpanded] = useState(false);
  const [focused, setFocused] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [feedbackLeaving, setFeedbackLeaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [state, action, pending] = useActionState(submitWithFeedback, {});
  const intent = workspaceIntent(value).kind;
  const error = showResult && !pending && !state.trashed ? state.error : undefined;
  const commands=useMemo(()=>workspaceCommands(value,catalog),[value,catalog]);
  const commandsOpen=focused&&intent!=='save'&&!pending&&commands.length>0;
  const commandIndex=activeCommand < commands.length ? activeCommand : -1;
  useEffect(()=>{const compose=()=>{setExpanded(true);setFocused(true);setActiveCommand(-1);requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));};window.addEventListener('cheesecool:compose',compose);return()=>window.removeEventListener('cheesecool:compose',compose);},[]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();if(document.querySelector('dialog[open],[aria-modal="true"]'))return;setExpanded(true);setFocused(true);setActiveCommand(-1);input.current?.focus()}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[]);
  useEffect(()=>{if(!commandsOpen)return;const list=document.getElementById('workspace-command-list'),option=document.getElementById('workspace-command-'+commandIndex);if(!list)return;if(!option){list.scrollTop=0;return;}const outer=list.getBoundingClientRect(),inner=option.getBoundingClientRect();if(inner.bottom>outer.bottom)list.scrollTop+=inner.bottom-outer.bottom;else if(inner.top<outer.top)list.scrollTop-=outer.top-inner.top;},[commandsOpen,commandIndex]);

  useEffect(() => {
    const dismissCommands=()=>{
      const active=document.activeElement;
      if(active instanceof HTMLElement && form.current?.contains(active))active.blur();
      setFocused(false);
      setExpanded(false);
    };
    const outside=(event:PointerEvent)=>{
      if(event.target instanceof Node && !form.current?.contains(event.target))dismissCommands();
    };
    document.addEventListener('pointerdown',outside,true);
    window.addEventListener('cheesecool:workspace-outside',dismissCommands);
    return ()=>{
      document.removeEventListener('pointerdown',outside,true);
      window.removeEventListener('cheesecool:workspace-outside',dismissCommands);
    };
  },[]);

  useEffect(() => {
    if (!pending) return;
    const started = performance.now();
    setElapsed(0);
    const timer = window.setInterval(() => setElapsed((performance.now() - started) / 1000), 500);
    return () => window.clearInterval(timer);
  }, [pending]);

  // The retry button must be usable as soon as the error is displayed.
  useLayoutEffect(() => {
    if (!pending) inFlight.current = false;
  }, [pending, state]);

  useEffect(() => {
    if(state.kind==='save'&&(state.ok||state.error)&&captureToken.current){window.dispatchEvent(new CustomEvent('cheesecool:capture',{detail:{token:captureToken.current,phase:'result',id:state.id,trashed:state.trashed,duplicate:state.duplicate,error:state.error}}));captureToken.current='';}
    if (!state.ok || (state.kind === 'search' && discardSearch.current)) return;
    if (state.kind === 'save') {setValue(current => current === submitted.current ? '' : current);setFocused(false);setExpanded(false);input.current?.blur();}
    onResult(state);
  }, [state, onResult]);

  useEffect(() => {
    setFeedbackLeaving(false);
    if (!showResult || pending || !state.ok || state.kind !== 'save') return;
    const fade = window.setTimeout(() => setFeedbackLeaving(true), 2300);
    const dismiss = window.setTimeout(() => { setShowResult(false); setFeedbackLeaving(false); }, 2700);
    return () => { window.clearTimeout(fade); window.clearTimeout(dismiss); };
  }, [state, pending, showResult]);


  useEffect(() => {
    const oldQuery = previousSearch.current?.query;
    if (oldQuery && !search && state.kind !== 'save') {
      setShowResult(false);
    }
    previousSearch.current = search;
  }, [search, state.kind]);

  function reviewLinks(text:string){
    const parsed=pastedLinks(text);
    if(!parsed.urls.length||parsed.urls.length+parsed.duplicates+parsed.invalid<2)return false;
    setValue(text.replace(/[\r\n]+/g,' '));
    setShowResult(false);setFocused(false);setExpanded(false);
    input.current?.blur();setBatch(parsed);
    return true;
  }

  function submit() {
    const composer = form.current;
    if (!composer || !value.trim() || pending || inFlight.current) return;
    if (batch||reviewLinks(value)||!composer.reportValidity()) return;
    if(intent==='search'){setFocused(false);setExpanded(false);input.current?.blur();}
    submitted.current = value;
    discardSearch.current = false;
    setShowResult(true);
    inFlight.current = true;
    const data = new FormData(composer);
    if(workspaceIntent(value).kind==='save'){captureToken.current=crypto.randomUUID();window.dispatchEvent(new CustomEvent('cheesecool:capture',{detail:{token:captureToken.current,phase:'saving',url:value}}));}
    startTransition(() => action(data));
  }

  function chooseCommand(command:WorkspaceCommand){
    if(command.type==='search'){setFocused(false);input.current?.blur();submit();return;}
    clearSearch();if(command.type!=='bookmark')setValue('');setFocused(false);setShowResult(false);input.current?.blur();
    if(command.type==='bookmark'){locateBookmark(command.value);return;}
    if(command.type==='topic'){window.dispatchEvent(new CustomEvent('cheesecool:command',{detail:{action:'topic',key:command.value}}));return;}
    if(command.value==='theme'){toggleAppearance();return;}
    if(command.value==='manage'){router.push('/manage');return;}
    window.dispatchEvent(new CustomEvent('cheesecool:command',{detail:{action:command.value}}));
  }

  function clear() {
    discardSearch.current = true;
    setValue('');
    setShowResult(false);
    clearSearch();
    setExpanded(true);
    input.current?.focus();
  }

  const saved = showResult && !pending && state.kind === 'save' && state.ok;
  const found = showResult && !pending && state.kind === 'search' && state.ok;
  const matches=state.bookmarks?.length ?? 0;
  const message = pending ? (workspaceIntent(submitted.current).kind === 'save' ? tr("正在保存链接") : tr("正在寻找相关芝士"))
    : error || (saved ? (state.duplicate ? tr("已在芝士库，已为你定位") : tr("已收藏，内容将在后台解析")) : found ? (matches ? tr(state.searchMode==='semantic'?'语义匹配':'找到')+' '+matches+tr(' 条相关芝士')+(matches===60?tr('（最多显示 60 条）'):'') : tr("暂未找到相关芝士，试试其他关键词")) : '');
  const failedSearch = Boolean(error && state.kind === 'search' && submitted.current === value);
  const previousResults = search?.kind === 'import' ? search.title : search?.query;
  const feedbackState = pending ? 'pending' : error ? 'error' : saved ? 'saved' : found ? 'matched' : 'idle';

  return <><form ref={form} className="capture-form unified-input" data-state={feedbackState}
    onKeyDownCapture={event=>{
      if(event.target!==input.current||!commandsOpen||event.nativeEvent.isComposing||event.nativeEvent.keyCode===229)return;
      const key=event.key;
      if(!['ArrowDown','ArrowUp','Enter','Escape'].includes(key))return;
      event.preventDefault();
      event.stopPropagation();
      if(key==='ArrowDown'||key==='ArrowUp'){
        setActiveCommand(commandIndex<0 ? (key==='ArrowDown'?0:commands.length-1) :
          (commandIndex+(key==='ArrowDown'?1:-1)+commands.length)%commands.length);
      }else if(key==='Enter'){
        if(commandIndex>=0)chooseCommand(commands[commandIndex]);else submit();
      }else{setFocused(false);input.current?.blur();}
    }}
    data-expanded={expanded || pending} aria-busy={pending} aria-label={tr("收藏或搜索芝士库")}
    onPointerLeave={event => {
      if (event.pointerType === 'mouse' && !event.currentTarget.contains(document.activeElement)) setExpanded(false);
    }}
    onFocus={() => setExpanded(true)}
    onBlur={event => {
      if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
      setFocused(false);
      setExpanded(false);
    }}
    onSubmit={event => { event.preventDefault(); submit(); }}>
    <div className="capture-field"
      onPointerEnter={event => { if (event.pointerType === 'mouse') setExpanded(true); }}
      onMouseDown={event => {
        // Safari blurs the input before firing a button click, which would hide the button.
        if (event.target instanceof Element && event.target.closest('button')) event.preventDefault();
      }}>
      <span className="capture-link-icon">{pending?<AiSignal state="thinking" size={22}/>:value?<Icon name={intent === 'save' ? 'link' : 'search'} size={19}/>:<AiSignal state={focused?'listening':'idle'} size={22}/>}</span>
      <input ref={input} id="capture-url" name="url" aria-label={tr("粘贴链接收藏，或输入文字搜索芝士库")}
        onFocus={()=>{setFocused(true);setActiveCommand(-1);}}
        role="combobox" aria-autocomplete="list" aria-expanded={commandsOpen} aria-controls="workspace-command-list" aria-activedescendant={commandsOpen&&commandIndex>=0?'workspace-command-'+commandIndex:undefined}
        aria-invalid={Boolean(error)} aria-describedby="capture-feedback"
        autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
        enterKeyHint={intent === 'save' ? 'done' : 'search'} placeholder={expanded ? tr("粘贴链接或搜索芝士") : tr("收藏或搜索芝士…")}
        required maxLength={8000} value={value}
        onPaste={event=>{
          if(pending||inFlight.current)return;
          const text=event.clipboardData.getData('text/plain');
          if(!text)return;
          const field=event.currentTarget;
          const combined=value.slice(0,field.selectionStart??0)+text+value.slice(field.selectionEnd??value.length);
          if(reviewLinks(combined)){event.preventDefault();return;}
          if(/[\r\n]|https?\\:/i.test(text)){
            const parsed=pastedLinks(combined);
            if(parsed.urls.length===1){
              event.preventDefault();setValue(parsed.urls[0]);setShowResult(false);setActiveCommand(-1);
            }
          }
        }}
        onChange={event => { setValue(event.target.value);setFocused(true);setActiveCommand(-1); setShowResult(false); }}
        onKeyDown={event => {
          if (event.key === 'Enter' && !event.nativeEvent.isComposing&&event.nativeEvent.keyCode!==229) {
            event.preventDefault();
            submit();
          }
          if (event.key === 'Escape') {
            if (value || search) clear();
            else { input.current?.blur(); setExpanded(false); }
          }
        }}/>
      {(value || search) && <button type="button" className="composer-clear icon-button" aria-label={tr("清空输入与搜索")} onClick={clear}><Icon name="close" size={17}/></button>}
      <button className="primary add-button" type="button" onClick={submit}
        aria-label={intent === 'save' ? tr("收藏链接") : tr("搜索芝士库")}
        title={intent === 'save' ? tr("收藏链接") : tr("搜索芝士库")} disabled={pending || !value.trim()}>
        <span className="action-glyph" key={pending ? 'pending' : saved && !value ? 'saved' : intent}>
          {pending ? <span className="capture-progress" aria-hidden="true"/> :
            <Icon name={saved && !value ? 'check' : intent === 'save' ? 'plus' : 'search'} size={20}/>}
        </span>
        <span className="composer-action-label">{intent === 'save' ? tr("收藏") : tr("搜索")}</span>
      </button>
      <button type="button" className="composer-fold icon-button" aria-label={tr("收起输入框")}
        onClick={() => { input.current?.blur(); setFocused(false); setExpanded(false); }}>
        <Icon name="chevron" size={16}/>
      </button>
    </div>
    {commandsOpen&&<div className="workspace-command-panel"><div className="workspace-command-list" id="workspace-command-list" role="listbox" aria-label={tr("芝士、主题和快捷操作")}>{commands.map((command,index)=><div key={command.id}>{(index===0||commands[index-1].type!==command.type)&&<div className="workspace-command-group">{command.type==='bookmark'?tr("芝士"):command.type==='topic'?tr("主题"):tr("操作")}</div>}<div role="option" id={'workspace-command-'+index} aria-selected={index===commandIndex}><button type="button" tabIndex={-1} onPointerDown={e=>e.preventDefault()} onClick={()=>chooseCommand(command)}><Icon name={command.type==='bookmark'?'link':command.type==='topic'?'search':'chevron'} size={17}/><span><strong>{command.type==='action'||command.type==='search'?tr(command.label):command.label}</strong><small>{command.type==='action'?tr(command.description):command.type==='search'?tr('搜索')+'「'+command.value+'」':command.description}</small></span></button></div></div>)}</div><div className="workspace-command-footer">{tr("Enter 搜索 · ↑ ↓ 选择 · Esc 收起")}<span>⌘ / Ctrl K</span></div></div>}
    <div className="capture-feedback" hidden={(!pending&&!!state.trashed)||!error&&(pending?workspaceIntent(submitted.current).kind==='save':saved)} data-visible={Boolean(message)} data-leaving={feedbackLeaving}>
      <span className={message ? 'capture-status' : undefined} data-phase={feedbackState}>
        {message && <AiSignal size={18} state={pending ? 'thinking' : error ? 'error' : saved ? 'done' : 'connected'}/>}
        <span id="capture-feedback" role="status" key={feedbackState}>
          {message}
          {failedSearch&&previousResults&&<span className="search-previous-results">仍显示「{previousResults}」的结果</span>}
        </span>
        {failedSearch&&<button className="search-retry" type="button" onClick={submit} aria-label={tr("重试搜索")}>{tr("重试")}</button>}
        {pending && <span className="capture-elapsed" aria-hidden="true">{elapsed.toFixed(1)}s</span>}
      </span>
    </div>
  </form>
  {batch&&<LinkBatch batch={batch} save={data=>submitWithFeedback({},data)} close={(result,remaining)=>{
    setBatch(undefined);
    if(result){setValue(remaining?.join(' ')??'');onResult({...result,kind:'save'});}
    else input.current?.focus();
  }}/>}
  </>;
}
