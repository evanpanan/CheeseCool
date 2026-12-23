export const layoutLabels={
 line:['直线','Line','直線'],
 galaxy:['银河系','Galaxy','銀河'],
 circle:['圆环','Ring','円'],
 grid:['网格','Grid','グリッド'],
 reset:['原始视图','Original view','元の表示']
} as const;
export type VoiceLayout=keyof typeof layoutLabels;

// Match an entire imperative so a question about a galaxy or a dictated note stays intact.
export function voiceLayout(raw:string):VoiceLayout|null{
 const s=raw.normalize('NFKC').trim().toLowerCase().replace(/[。.!！?？]+$/u,'').trim();
 const zh=s.replace(/\s/g,'').replace(/^(?:可不可以|能不能|可以)?(?:请|麻烦)?(?:先|再)?(?:帮我|给我)?(?:把|让|将)?(?:我的|这些|所有|全部|当前的?)?(?:芝士星群|星群|节点|芝士|星星|图谱)?/u,'').replace(/(?:吧|一下|好吗|吗)$/u,'');
 if(/^(?:恢复(?:默认|原来|原始|原样|初始)|还原|回到原来|变回原来)(?:的)?(?:布局|排列|视图|样子)?$/u.test(zh))return 'reset';
 const match=zh.match(/^(?:排列成|排成|排为|围成|摆成|组成|变成|变为|切换到|切换成|换成|换个|改成|切成)(?:一个|一条|个)?(直线|线|横线|一排|银河系?|螺旋星系|圆环?|圆形|圆圈|圈|网格|矩阵)(?:的?(?:布局|形状|排列|模式|样子))?$/u);
 if(match){
  const name=match[1];
  if(/银河|星系/u.test(name))return 'galaxy';
  if(/圆|圈/u.test(name))return 'circle';
  if(/网格|矩阵/u.test(name))return 'grid';
  return 'line';
 }
 if(/^(?:reset|restore) (?:the )?(?:layout|view)$|^(?:元に戻して|配置を戻して)$/u.test(s))return 'reset';
 const en=s.match(/^(?:please )?(?:arrange|put|turn|make|switch|change)(?: the)?(?: nodes| stars| graph| them| it)? (?:into |to |in )?(?:a )?(?:straight )?(line|galaxy|circle|ring|grid)$/);
 const ja=s.match(/^(?:星群を|ノードを)?(一直線|直線|銀河系?|円|グリッド)に(?:して|並べて)$/u);
 const name=en?.[1]||ja?.[1];
 if(!name)return null;
 return /galaxy|銀河/u.test(name)?'galaxy':/circle|ring|円/u.test(name)?'circle':/grid|グリッド/u.test(name)?'grid':'line';
}

export function voiceLayouts(text:string):VoiceLayout[]{
 const parts=text.split(/[，,。；;]|然后|再(?=变|排|换|改|围|恢复)/u).map(s=>s.trim()).filter(Boolean);
 if(!parts.length||parts.length>4)return [];
 const shapes=parts.map(voiceLayout);
 return shapes.every((s):s is VoiceLayout=>!!s)?shapes:[];
}
