'use client';

import { startTransition, useActionState, useEffect,useMemo, useRef, useState } from 'react';
import {useRouter} from 'next/navigation';
import {workspaceCommands,type WorkspaceCommand} from '@/lib/workspace-commands';
import {toggleAppearance} from './theme-switch';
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
  const input = useRef<HTMLInputElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const inFlight = useRef(false);
  const submitted = useRef('');
  const discardSearch = useRef(false);
  const { search, clearSearch,catalog,locateBookmark } = useWorkspaceActivity();
  const router=useRouter(),captureToken=useRef('');
  const [activeCommand,setActiveCommand]=useState(0);
  const [commandNavigated,setCommandNavigated]=useState(false);
  const previousSearch = useRef(search);
  const [value, setValue] = useState('');
  useEffect(()=>{if(restoredQuery)setValue(restoredQuery);},[restoredQuery]);
  const [expanded, setExpanded] = useState(true);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [showResult, setShowResult] = useState(false);
  const [feedbackLeaving, setFeedbackLeaving] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [state, action, pending] = useActionState(submitWithFeedback, {});
  const intent = workspaceIntent(value).kind;
  const error = showResult && !pending ? state.error : undefined;
  const commands=useMemo(()=>workspaceCommands(value,catalog),[value,catalog]);
  const commandsOpen=focused&&intent!=='save'&&!pending&&commands.length>0;
  const commandIndex=Math.min(activeCommand,Math.max(0,commands.length-1));
  useEffect(()=>{const compose=()=>{setExpanded(true);setFocused(true);setActiveCommand(0);setCommandNavigated(false);requestAnimationFrame(()=>input.current?.focus({preventScroll:true}));};window.addEventListener('cheesecool:compose',compose);return()=>window.removeEventListener('cheesecool:compose',compose);},[]);
  useEffect(()=>{const key=(e:KeyboardEvent)=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();setExpanded(true);setFocused(true);setActiveCommand(0);setCommandNavigated(false);input.current?.focus()}};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[]);
  useEffect(()=>{if(!commandsOpen)return;const list=document.getElementById('workspace-command-list'),option=document.getElementById('workspace-command-'+commandIndex);if(!list||!option)return;const outer=list.getBoundingClientRect(),inner=option.getBoundingClientRect();if(inner.bottom>outer.bottom)list.scrollTop+=inner.bottom-outer.bottom;else if(inner.top<outer.top)list.scrollTop-=outer.top-inner.top;},[commandsOpen,commandIndex]);

  useEffect(() => {
    const collapse=()=>{
      const active=document.activeElement;
      if(active instanceof HTMLElement && form.current?.contains(active))active.blur();
      setFocused(false);setHovered(false);setExpanded(false);
    };
    const outside=(event:PointerEvent)=>{
      if(event.target instanceof Node && !form.current?.contains(event.target))collapse();
    };
    document.addEventListener('pointerdown',outside,true);
    window.addEventListener('cheesecool:workspace-outside',collapse);
    return ()=>{
      document.removeEventListener('pointerdown',outside,true);
      window.removeEventListener('cheesecool:workspace-outside',collapse);
    };
  },[]);

  useEffect(() => {
    if (!pending) return;
    const started = performance.now();
    setElapsed(0);
    const timer = window.setInterval(() => setElapsed((performance.now() - started) / 1000), 500);
    return () => window.clearInterval(timer);
  }, [pending]);

  useEffect(() => {
    inFlight.current = false;
    if(state.kind==='save'&&(state.ok||state.error)&&captureToken.current){window.dispatchEvent(new CustomEvent('cheesecool:capture',{detail:{token:captureToken.current,phase:'result',id:state.id,duplicate:state.duplicate,error:state.error}}));captureToken.current='';}
    if (!state.ok || (state.kind === 'search' && discardSearch.current)) return;
    if (state.kind === 'save') {setValue(current => current === submitted.current ? '' : current);setFocused(false);input.current?.blur();}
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
    if (focused || hovered || pending || error || search || (intent==='search'&&value.trim())) return;
    const timeout = window.setTimeout(() => setExpanded(false), 2400);
    return () => window.clearTimeout(timeout);
  }, [focused, hovered, pending, error, value, state,search,intent]);

  useEffect(() => {
    const oldQuery = previousSearch.current?.query;
    if (oldQuery && !search && state.kind !== 'save') {
      setShowResult(false);
    }
    previousSearch.current = search;
  }, [search, state.kind]);

  function submit() {
    const composer = form.current;
    if (!composer || !value.trim() || pending || inFlight.current) return;
    if (!composer.reportValidity()) return;
    if(workspaceIntent(value).kind==='search'){setFocused(false);input.current?.blur();}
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
  const message = pending ? (workspaceIntent(submitted.current).kind === 'save' ? '正在保存链接' : '正在寻找相关芝士')
    : error || (saved ? (state.duplicate ? '已在芝士库，已为你定位' : '已收藏，内容将在后台解析') : found ? (matches ? `${state.searchMode==='semantic'?'语义匹配':'找到'} ${matches} 条相关芝士` : '暂未找到相关芝士，试试其他关键词') : '');
  const feedbackState = pending ? 'pending' : error ? 'error' : saved ? 'saved' : found ? 'matched' : 'idle';

  return <form ref={form} className="capture-form unified-input" data-state={feedbackState}
    onKeyDownCapture={event=>{if(!commandsOpen||event.nativeEvent.isComposing||event.nativeEvent.keyCode===229)return;if(event.key==='ArrowDown'||event.key==='ArrowUp'){event.preventDefault();event.stopPropagation();setCommandNavigated(true);setActiveCommand((commandIndex+(event.key==='ArrowDown'?1:-1)+commands.length)%commands.length);}else if(event.key==='Enter'){event.preventDefault();event.stopPropagation();if(commandNavigated)chooseCommand(commands[commandIndex]);else submit();}else if(event.key==='Escape'){event.preventDefault();event.stopPropagation();setFocused(false);input.current?.blur();}}}
    data-expanded={expanded} aria-busy={pending} aria-label="收藏或搜索芝士库"
    onPointerEnter={event => {
      if (event.pointerType === 'mouse') { setHovered(true); setExpanded(true); }
    }} onPointerLeave={() => setHovered(false)}
    onFocus={() => { setFocused(true); setExpanded(true); }}
    onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setFocused(false); }}
    onSubmit={event => { event.preventDefault(); submit(); }}>
    <div className="capture-field">
      <span className="capture-link-icon">{pending?<AiSignal state="thinking" size={22}/>:value?<Icon name={intent === 'save' ? 'link' : 'search'} size={19}/>:<AiSignal state={focused?'listening':'idle'} size={22}/>}</span>
      <input ref={input} id="capture-url" name="url" aria-label="粘贴链接收藏，或输入文字搜索芝士库"
        role="combobox" aria-autocomplete="list" aria-expanded={commandsOpen} aria-controls="workspace-command-list" aria-activedescendant={commandsOpen?'workspace-command-'+commandIndex:undefined}
        aria-invalid={Boolean(error)} aria-describedby="capture-feedback"
        autoCapitalize="off" autoComplete="off" autoCorrect="off" spellCheck={false}
        enterKeyHint={intent === 'save' ? 'done' : 'search'} placeholder={expanded ? '存个链接，或搜搜你的芝士…' : '收藏或搜索芝士…'}
        required maxLength={8000} value={value}
        onChange={event => { setValue(event.target.value);setFocused(true);setActiveCommand(0);setCommandNavigated(false); setShowResult(false); }}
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
      {(value || search) && <button type="button" className="composer-clear icon-button" aria-label="清空输入与搜索" onClick={clear}><Icon name="close" size={17}/></button>}
      <button className="primary add-button" type="button" onClick={submit}
        aria-label={intent === 'save' ? '收藏链接' : '搜索芝士库'}
        title={intent === 'save' ? '收藏链接' : '搜索芝士库'} disabled={pending || !value.trim()}>
        <span className="action-glyph" key={pending ? 'pending' : saved && !value ? 'saved' : intent}>
          {pending ? <span className="capture-progress" aria-hidden="true"/> :
            <Icon name={saved && !value ? 'check' : intent === 'save' ? 'plus' : 'search'} size={20}/>}
        </span>
      </button>
      <button type="button" className="composer-fold icon-button" aria-label="收起输入框"
        onClick={() => { input.current?.blur(); setFocused(false); setHovered(false); setExpanded(false); }}>
        <Icon name="chevron" size={16}/>
      </button>
    </div>
    {commandsOpen&&<div className="workspace-command-panel"><div className="workspace-command-list" id="workspace-command-list" role="listbox" aria-label="芝士、主题和快捷操作">{commands.map((command,index)=><div key={command.id}>{(index===0||commands[index-1].type!==command.type)&&<div className="workspace-command-group">{command.type==='bookmark'?'芝士':command.type==='topic'?'主题':'操作'}</div>}<div role="option" id={'workspace-command-'+index} aria-selected={index===commandIndex}><button type="button" tabIndex={-1} onPointerDown={e=>e.preventDefault()} onPointerMove={e=>{if(e.pointerType==='mouse')setActiveCommand(index)}} onClick={()=>chooseCommand(command)}><Icon name={command.type==='bookmark'?'link':command.type==='topic'?'search':'chevron'} size={17}/><span><strong>{command.label}</strong><small>{command.description}</small></span></button></div></div>)}</div><div className="workspace-command-footer">Enter 搜索 · ↑ ↓ 选择 · Esc 收起<span>⌘ / Ctrl K</span></div></div>}
    <div className="capture-feedback" hidden={!error&&(pending?workspaceIntent(submitted.current).kind==='save':saved)} data-visible={Boolean(message)} data-leaving={feedbackLeaving}>
      <span className={message ? 'capture-status' : undefined} data-phase={feedbackState}>
        {message && <AiSignal size={18} state={pending ? 'thinking' : error ? 'error' : saved ? 'done' : 'connected'}/>}
        <span id="capture-feedback" role="status" key={feedbackState}>{message}</span>
        {pending && <span className="capture-elapsed" aria-hidden="true">{elapsed.toFixed(1)}s</span>}
      </span>
    </div>
  </form>;
}
