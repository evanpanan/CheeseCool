import {readdir,readFile} from 'node:fs/promises';import assert from 'node:assert/strict';
const approved=new Set(['app/product-select.tsx','lib/orbit-all-library.ts']);
async function walk(directory:string):Promise<string[]>{const entries=await readdir(directory,{withFileTypes:true});return(await Promise.all(entries.map(entry=>entry.isDirectory()?walk(directory+'/'+entry.name):Promise.resolve(/\.(tsx?|jsx?|html)$/.test(entry.name)?[directory+'/'+entry.name]:[])))).flat();}
const violations:string[]=[];
for(const path of(await Promise.all(['app','lib','public'].map(walk))).flat()){
 const source=await readFile(path,'utf8');
 for(const match of source.matchAll(/<input\b[^>]*type=["']file["'][^>]*>/g))if(!['app/product-file-input.tsx','app/manage/knowledge-manager.tsx'].includes(path))violations.push(path+': native file input outside the themed upload control');
 if(/<datalist\b/.test(source))violations.push(path+': native suggestion menu');
 for(const match of source.matchAll(/<select\b[^>]*>/g))if(!approved.has(path)||!match[0].includes('hidden'))violations.push(path+': visible native select');
 if(/type=["'](?:date|datetime-local|time|month|week|color|range)["']/.test(source))violations.push(path+': native picker input');
 if(/\b(?:window\.)?(?:alert|confirm|prompt)\s*\(/.test(source))violations.push(path+': native browser dialog');
}
assert.deepEqual(violations,[],'Use the shared product controls for visible in-page UI');
console.log('PASS native control audit: no visible native selects, picker inputs or browser alert/confirm/prompt');
