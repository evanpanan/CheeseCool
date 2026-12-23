export const layoutLabels={
 vertical:['竖线','Vertical line','縦一列'],
 wave:['波浪','Wave','波形'],
 heart:['心形','Heart','ハート'],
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
 const zh=s.replace(/\s/g,'').replace(/^(?:先|再|接着)?(?:可以的话|可不可以|能不能|可以)?(?:请|麻烦)?(?:帮我|给我)?(?:把|让|将)?(?:我的|这些|所有的?|全部的?|当前的?)?(?:芝士星群|星群|节点|芝士|星星|图谱)?(?:都|全部)?(?:先|再)?/u,'').replace(/(?:一下)?(?:吧|好吗|可以吗|吗)?$/u,'');
 if(/^(?:恢复(?:默认|原来|原始|原样|初始)|还原|复原|重置布局|回到默认|回到原来|变回原来)(?:的)?(?:布局|排列|视图|样子)?$/u.test(zh))return 'reset';
 const match=zh.match(/^(?:围成|连成|排列成|排成|摆成|组成|变成|变为|切换到|切换成|换成|换个|改成|切成)(?:一个|一条|一颗|个)?(直线|横线|一排|一行|线|一列|竖线|竖排|波浪线?|波形|爱心|心形|心|银河系?|螺旋星系|圆环?|圆圈|一圈|圈|网格|矩阵)(?:的?(?:布局|形状|排列|模式|样子))?$/u);
 if(match){
  const name=match[1];
  if(/竖|一列/u.test(name))return 'vertical';
  if(/波/u.test(name))return 'wave';
  if(/心/u.test(name))return 'heart';
  if(/银河|星系/u.test(name))return 'galaxy';
  if(/圆|圈/u.test(name))return 'circle';
  if(/网格|矩阵/u.test(name))return 'grid';
  return 'line';
 }
 if(/^(?:reset|restore) (?:the )?(?:layout|view)$|^(?:元に戻して|配置を戻して)$/u.test(s))return 'reset';
 const en=s.match(/^(?:please )?(?:arrange|put|turn|make|switch|change)(?: the)?(?: nodes| stars| graph| them| it)? (?:into |to |in )?(?:a )?(?:straight )?(vertical line|wave|heart|line|galaxy|circle|ring|grid)$/);
 const ja=s.match(/^(?:星群を|ノードを)?(波形|ハート|縦一列|一直線|直線|銀河系?|円|グリッド)に(?:して|並べて)$/u);
 const name=en?.[1]||ja?.[1];
 if(!name)return null;
 if(/vertical|縦/u.test(name))return 'vertical';
 if(/wave|波/u.test(name))return 'wave';
 if(/heart|ハート/u.test(name))return 'heart';
 return /galaxy|銀河/u.test(name)?'galaxy':/circle|ring|円/u.test(name)?'circle':/grid|グリッド/u.test(name)?'grid':'line';
}

export function voiceLayouts(text:string):VoiceLayout[]{
 // Dictation often omits commas between adjacent commands.
 const parts=text.replace(/(直线|横线|一排|一列|圆圈?|一圈|网格|银河系?|心形|爱心|波浪线?)(?=变成|排成|换成|切换到|恢复原样)/gu,'$1，')
  .replace(/^(请|麻烦|帮我|可以的话)[，,]\s*/u,'$1').split(/[，,。；;]|然后|接着|再(?=变|排|换|改|切|恢复|还原|围)|\b(?:and )?then\b/iu).map(s=>s.trim()).filter(Boolean);
 if(!parts.length||parts.length>4)return [];
 const shapes=parts.map(voiceLayout);
 return shapes.every((s):s is VoiceLayout=>!!s)?shapes:[];
}

// Resolve explicit references against this call only. An empty selection must never mean all.
function topicKey(text:string){
 return text.normalize('NFKC').toLowerCase().replace(/[\s，,。?!？！]/gu,'')
  .replace(/^(?:请)?(?:帮我)?(?:找出|找一下|搜索|查找|找)?(?:跟|和|与|关于)?/u,'')
  .replace(/(?:相关|有关)的?(?:资料|芝士|节点|收藏)?$/u,'');
}
export function layoutCommand(text:string,previous?:{question:string;ids:string[]}){
 const raw=text.normalize('NFKC').trim();
 const reference=raw.match(/^(?:请)?(?:帮我)?(?:把|将|让)(它们|他们|这些|这几条|刚才的|刚才找到的|上面这些)(?:节点|资料|芝士|结果)?[,\s]*(.+)$/u);
 const scoped=raw.match(/^(?:请)?(?:帮我)?(?:把|将|让)(.{1,80}?(?:相关|有关)的?)(?:节点|资料|芝士|收藏)?[,\s]*(.+)$/u);
 const layouts=voiceLayouts(reference?.[2]??scoped?.[2]??raw);
 if(reference)return {layouts,reference:true,ids:previous?.ids??[]};
 if(scoped){
  const topic=topicKey(scoped[1]);
  if(!topic)return {layouts,ids:[]};
  if(previous?.ids.length&&topicKey(previous.question)===topic)return {layouts,ids:previous.ids};
  return {layouts,topic};
 }
 return {layouts};
}
