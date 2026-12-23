export const platformNames = {
  web: '网页', x: 'X', github: 'GitHub', xiaohongshu: '小红书', douyin: '抖音',
} as const;

export type Platform = keyof typeof platformNames;

export function identify(url: URL): Platform {
  const host = url.hostname;
  const matches = (domain: string) => host === domain || host.endsWith('.' + domain);
  if (matches('github.com')) return 'github';
  if (matches('x.com') || matches('twitter.com') || matches('t.co')) return 'x';
  if (matches('xiaohongshu.com') || matches('rednote.com') || matches('xhslink.com') || matches('xhslink.cn')) return 'xiaohongshu';
  if (matches('douyin.com') || matches('iesdouyin.com')) return 'douyin';
  return 'web';
}

export function webUrl(input: string): URL {
  const url = new URL(input);
  if (!['http:', 'https:'].includes(url.protocol) || url.username || url.password ||
      url.port || url.href.length > 2048) {
    throw new Error('请输入有效的公开网页链接。');
  }
  return url;
}

export function pastedUrl(value: string): URL {
  const match = value.match(/https?:\/\/[^\s<>"，。！？、；【】]+/i);
  if (!match) throw new Error('请粘贴包含 http 或 https 的链接。');
  return webUrl(match[0].replace(/[)\]）】]+$/, ''));
}

export function canonical(url: URL): string {
  const key = new URL(url);
  key.hash = '';
  for (const param of [...key.searchParams.keys()]) {
    if (/^utm_/i.test(param) || ['fbclid', 'gclid', 'igshid'].includes(param)) {
      key.searchParams.delete(param);
    }
  }
  const post = key.pathname.match(/^\/[^/]+\/status\/(\d+)/);
  if (identify(key) === 'x' && post) return 'https://x.com/i/status/' + post[1];
  return key.href;
}

// Parse before the single-line composer drops clipboard line breaks. Keep meaningful
// query values, fragments and balanced parentheses in paths (e.g. Wikipedia).
export function pastedLinks(text:string){
  const links=new Map<string,string>();
  let invalid=0,duplicates=0;
  const cleaned=text.replace(/\\([:._/?&=#-])/g,'$1').replace(/\\(?=\s|$)/g,' ')
    .replace(/[,;](?=https?:\/\/)/gi,' ');
  for(const [raw] of cleaned.matchAll(/https?:\/\/[^\s<>"，。！？、；【】（）「」“”‘’｜]*/gi)){
    let value=raw.replace(/[,;.!?]+$/,'');
    for(const [open,close] of [['(',')'],['[',']']]){
      let extra=value.split(close).length-value.split(open).length;
      while(extra-->0&&value.endsWith(close))value=value.slice(0,-1);
    }
    try{
      const url=webUrl(value);
      // Filter the raw query without re-encoding signed or percent-escaped values.
      const query=url.search.slice(1).split('&').filter(part=>!/^(?:utm_[^=]*|__cf_chl_[^=]*|fbclid|gclid|igshid)(?:=|$)/i.test(part));
      url.search=query.join('&');
      const key=canonical(url);
      if(links.has(key))duplicates++;
      else links.set(key,url.href);
    }catch{invalid++;}
  }
  return {urls:[...links.values()],duplicates,invalid};
}
