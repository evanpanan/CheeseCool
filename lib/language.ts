export const languages={'zh-CN':'简体中文',en:'English',ja:'日本語'} as const;
export type Language=keyof typeof languages;
export const languageKey='cheesecool:language';
export function language(value:unknown):Language{
 return value==='en'||value==='ja'?value:'zh-CN';
}
export const languageBootstrap="try{const l=localStorage.getItem('"+languageKey+"');if(l==='en'||l==='ja')document.documentElement.lang=l}catch{}";
