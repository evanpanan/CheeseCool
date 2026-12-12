import { forceCollide, forceLink, forceManyBody, forceSimulation, forceX, forceY } from 'd3-force';
import {qualifiesForGalaxy} from './galaxy-policy';

type Node = { group?:string; id: string; groupIndex: number; degree: number; radius: number; x: number; y: number };
type Edge = { source_id: string; target_id: string; score: number; kind?: 'tag'|'semantic'|'manual' };
const goldenAngle = Math.PI * (3 - Math.sqrt(5));

export function layoutNetwork(nodes: Node[], edges: Edge[], portrait = false) {
  const width = portrait ? 760 : 1120;
  const height = portrait ? 1340 : 760;
  if (!nodes.length) return { width, height };

  const counts=new Map<number,number>();
  nodes.forEach(n=>counts.set(n.groupIndex,(counts.get(n.groupIndex)||0)+1));
  if(nodes.length>=150||[...counts.values()].some(count=>qualifiesForGalaxy(nodes.length,count))){
    // Center-filled phyllotaxis and topic-level forces avoid a ring layout.
    const groupNames=new Map(nodes.map(n=>[n.groupIndex,n.group??String(n.groupIndex)]));
    const centers=[...counts].sort(([a],[b])=>groupNames.get(a)!.localeCompare(groupNames.get(b)!)).map(([id,count],i)=>({id,count,x:Math.cos(i*goldenAngle)*Math.sqrt(i)*350,y:Math.sin(i*goldenAngle)*Math.sqrt(i)*350*(portrait?1.3:.85)}));
    const centerById=new Map(centers.map(c=>[c.id,c]));
    const nodeById=new Map(nodes.map(n=>[n.id,n]));
    const pairs=new Map<string,{source:number;target:number;weight:number}>();
    for(const edge of edges){const a=nodeById.get(edge.source_id)?.groupIndex,b=nodeById.get(edge.target_id)?.groupIndex;if(a===undefined||b===undefined||a===b)continue;const key=[a,b].sort((x,y)=>x-y).join(':');const old=pairs.get(key);if(old)old.weight+=edge.score;else pairs.set(key,{source:a,target:b,weight:edge.score});}
    // For very fragmented libraries the spiral already separates the groups.
    // Bound simulation work even when every bookmark has its own category.
    if(centers.length<=100)forceSimulation(centers).stop()
      .force('spacing',forceCollide<typeof centers[number]>().radius(c=>140+Math.sqrt(c.count)*12))
      .force('charge',forceManyBody().strength(-1800))
      .force('x',forceX(0).strength(.018)).force('y',forceY(0).strength(.018))
      .force('relations',forceLink([...pairs.values()]).id((c:any)=>c.id).distance(420).strength((edge:any)=>Math.min(.08,.012*Math.sqrt(edge.weight))))
      .tick(centers.length>40?48:120);
    const seen=new Map<number,number>();
    for(const node of nodes){const center=centerById.get(node.groupIndex)!,i=seen.get(node.groupIndex)||0;seen.set(node.groupIndex,i+1);const radius=Math.sqrt(i)*(counts.get(node.groupIndex)!>=50?14:36);node.x=width/2+center.x+Math.cos(i*goldenAngle)*radius;node.y=height/2+center.y+Math.sin(i*goldenAngle)*radius;}
    return{width,height};
  }

  const groups = [...new Set(nodes.map(node => node.groupIndex))];
  const groupCenters = new Map(groups.map((key, index) => {
    const angle = index * goldenAngle - Math.PI / 2;
    const orbit = index === 0 ? 0 : 190 + Math.sqrt(index) * 42;
    return [key, {
      x: Math.cos(angle) * orbit * (portrait ? .72 : 1.25),
      y: Math.sin(angle) * orbit * (portrait ? 1.7 : .84),
    }];
  }));
  const groupCounts = new Map<number, number>();
  const points = nodes.map(node => {
    const center = groupCenters.get(node.groupIndex)!;
    const index = groupCounts.get(node.groupIndex) ?? 0;
    groupCounts.set(node.groupIndex, index + 1);
    const radius = Math.sqrt(index) * 58;
    return { node, cx: center.x, cy: center.y,
      x: center.x + Math.cos(index * goldenAngle) * radius,
      y: center.y + Math.sin(index * goldenAngle) * radius };
  });
  const byId = new Map(nodes.map(node => [node.id, node]));
  const springs = edges.map(edge => ({
    source: edge.source_id, target: edge.target_id,
    sameTheme: byId.get(edge.source_id)?.groupIndex === byId.get(edge.target_id)?.groupIndex,
    ...edge,
  }));
  type Point = typeof points[number];
  type Spring = typeof springs[number];
  forceSimulation(points).stop()
    .force('charge', forceManyBody<Point>().strength(-235).distanceMax(360))
    .force('spacing', forceCollide<Point>().radius(point => point.node.radius + (portrait ? 31 : 28)))
    .force('themeX', forceX<Point>(point => point.cx).strength(groups.length === 1 ? .035 : .19))
    .force('themeY', forceY<Point>(point => point.cy).strength(groups.length === 1 ? .035 : .19))
    .force('links', forceLink<Point, Spring>(springs).id(point => point.node.id)
      .distance(edge => (edge.sameTheme ? 112 : 230) + (1 - edge.score) * 40)
      .strength(edge => edge.sameTheme ? .18 : .055))
    .tick(250);

  const xs = points.map(point => point.x);
  const ys = points.map(point => point.y);
  const midX = (Math.min(...xs) + Math.max(...xs)) / 2;
  const midY = (Math.min(...ys) + Math.max(...ys)) / 2;
  const scale = Math.min(1.6, (width - 180) / Math.max(1, Math.max(...xs) - Math.min(...xs)),
    (height - 210) / Math.max(1, Math.max(...ys) - Math.min(...ys)));
  for (const { node, x, y } of points) {
    node.x = width / 2 + (x - midX) * scale;
    node.y = height / 2 + (y - midY) * scale;
  }
  return { width, height };
}
