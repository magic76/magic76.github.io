// Deterministic strongly connected components; a cycle is a review candidate.
export function stronglyConnected(graph){
 const indices=new Map(),low=new Map(),active=new Set(),stack=[],components=[];
 let next=0;
 function visit(node){
  indices.set(node,next);low.set(node,next++);stack.push(node);active.add(node);
  for(const child of graph.get(node)||[]){
   if(!graph.has(child))continue;
   if(!indices.has(child)){visit(child);low.set(node,Math.min(low.get(node),low.get(child)));}
   else if(active.has(child))low.set(node,Math.min(low.get(node),indices.get(child)));
  }
  if(low.get(node)===indices.get(node)){
   const members=[];let item;
   do{item=stack.pop();active.delete(item);members.push(item);}while(item!==node);
   if(members.length>1||graph.get(node)?.has(node))components.push(members.sort());
  }
 }
 for(const node of [...graph.keys()].sort())if(!indices.has(node))visit(node);
 return components.sort((a,b)=>a[0].localeCompare(b[0]));
}
export function noInbound(graph,entries=[]){
 const incoming=new Set();
 for(const targets of graph.values())for(const target of targets)incoming.add(target);
 return [...graph.keys()].filter(p=>!incoming.has(p)&&!entries.includes(p)).sort();
}
