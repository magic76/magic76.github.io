export const menu=[
  {food:"apple",verbs:["Eat","Roll","Toss"]},
  {food:"chili",verbs:["Eat","Smell","Taste"]},
  {food:"milk",verbs:["Drink","Spill","Blow bubbles in"]},
  {food:"soda",verbs:["Shake","Open","Drink"]},
  {food:"cake",verbs:["Eat","Cut","Smell"]}
] as const;
export const reactions=[
  ["crunch","talk","Crunch! Just the core is left."],
  ["roll","point","Wait! Come back!"],
  ["toss","aha","Up it goes!"],
  ["fire","aha","Hot! I need some milk!"],
  ["sneeze","blink","Ah... ah... achoo!"],
  ["heat","think","My tongue is tingling!"],
  ["sip","talk","Look at my milk mustache!"],
  ["spill","think","Oops! What a mess!"],
  ["foam","celebrate","A bubble bath!"],
  ["shake","point","Can you hear it fizz?"],
  ["pop","blink","Pop!"],
  ["fizz","talk","Excuse me!"],
  ["cake","celebrate","Mmm... Milk would be perfect!"],
  ["slice","point","Half for you, half for me."],
  ["sniff","blink","It smells like strawberries!"],
  ["spray","aha","I'm soaking wet!"],
  ["rocket","celebrate","I'm flying!"],
  ["cool","blink","Phew! That's better!"],
  ["dream","sleep","Sweet dreams..."]
] as const;

export const freshTable={pressure:0,flavor:"",served:-1,turn:0};
export function serve(table:typeof freshTable,item:number,verb:string){
  const dish=menu[item];
  if(!dish)return table;
  const index=dish.verbs.findIndex(v=>v===verb);
  if(index<0)return table;
  let served=item*3+index;
  let {pressure,flavor}=table;
  if(served===9)pressure=Math.min(5,pressure+1);
  if(served===10||served===11){
    if(pressure)served=pressure===5?16:15;
    pressure=0;
  }
  if(served===6&&flavor)served=flavor==="hot"?17:18;
  if(verb==="Eat"||verb==="Taste"||verb==="Drink"){
    flavor=dish.food==="chili"?"hot":dish.food==="cake"?"sweet":"";
  }
  return {pressure,flavor,served,turn:table.turn+1};
}
