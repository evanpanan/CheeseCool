import test from 'node:test';import assert from 'node:assert/strict';
import {productThemes} from '../lib/design-system';
function luminance(hex:string){const rgb=hex.slice(1,7).match(/../g)!.map(v=>parseInt(v,16)/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722;}
function contrast(a:string,b:string){const x=luminance(a),y=luminance(b);return (Math.max(x,y)+.05)/(Math.min(x,y)+.05);}
test('shared light and dark product text stays readable on page and card surfaces',()=>{
 for(const [mode,theme] of Object.entries(productThemes)){
  for(const background of [theme.bg,theme.surface])for(const ink of [theme.text,theme.body,theme.muted,theme.accentText,theme.error])assert(contrast(ink,background)>=4.5,mode+': '+ink+' on '+background);
  assert(contrast(theme.onAccent,theme.accent)>=4.5);
 }
});
test('workspace surfaces and typography stay neutral in both themes',()=>{
 for(const [mode,theme] of Object.entries(productThemes)){
  for(const key of ['bg','surface','elevated','soft','selected','chrome','text','body','muted','line','actionBorder','actionHover','accentSoft'] as const){
   const [r,g,b]=theme[key].slice(1,7).match(/../g)!;
   assert(r===g&&g===b,mode+' '+key+': '+theme[key]);
  }
  for(const background of [theme.soft,theme.selected,theme.accentSoft,theme.actionHover]){
   for(const ink of [theme.text,theme.body,theme.muted,theme.accentText]){
    assert(contrast(ink,background)>=4.5,mode+': '+ink+' on '+background);
   }
  }
 }
});
