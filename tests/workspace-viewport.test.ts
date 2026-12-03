import test from 'node:test';
import assert from 'node:assert/strict';
import {JSDOM} from 'jsdom';
import {trackWorkspaceViewport,workspaceViewportGeometry} from '../lib/workspace-viewport';
test('composer uses visible bottom through first keyboard pan, resizing and dismissal',()=>{
 assert.deepEqual(workspaceViewportGeometry(844,{height:500,offsetTop:75,scale:1}),{height:500,bottom:575,keyboard:true});
 const dom=new JSDOM('<!doctype html><input>'),w=dom.window;
 const viewport=new w.EventTarget() as EventTarget&{height:number;offsetTop:number;scale:number};Object.assign(viewport,{height:844,offsetTop:0,scale:1});Object.defineProperty(w,'visualViewport',{value:viewport});Object.defineProperty(w,'innerHeight',{value:844});
 const frames=new Map<number,FrameRequestCallback>();let sequence=0;w.requestAnimationFrame=callback=>{frames.set(++sequence,callback);return sequence;};w.cancelAnimationFrame=id=>{frames.delete(id);};
 const stop=trackWorkspaceViewport(w as unknown as Window,w.document),root=w.document.documentElement;
 try{
 assert.equal(root.style.getPropertyValue('--visual-viewport-bottom'),'844px');
 Object.assign(viewport,{height:500,offsetTop:75});w.document.querySelector('input')!.focus();assert.equal(root.style.getPropertyValue('--visual-viewport-bottom'),'575px');assert.equal(root.dataset.workspaceKeyboard,'true');
 Object.assign(viewport,{height:470,offsetTop:0});viewport.dispatchEvent(new w.Event('resize'));assert.equal(root.style.getPropertyValue('--visual-viewport-bottom'),'470px');
 Object.assign(viewport,{height:844,offsetTop:0});w.document.querySelector('input')!.blur();viewport.dispatchEvent(new w.Event('scroll'));assert.equal(root.style.getPropertyValue('--visual-viewport-bottom'),'844px');assert.equal(root.dataset.workspaceKeyboard,'false');
 }finally{stop();assert.equal(frames.size,0);assert.equal(root.dataset.workspaceViewport,undefined);assert.equal(root.style.getPropertyValue('--visual-viewport-bottom'),'');dom.window.close();}
});
