// Match whole words in the full sentence before revealing the first letter.
// Keep particles separate when an object comes between them ("gives the crust back").
export function chalkSpans(text:string,phrases:string[]){
  const words=Array.from(text.toLowerCase().replace(/’/g,"'").matchAll(/[a-z]+(?:'[a-z]+)?/g));
  const forms:Record<string,string>={got:"get",giving:"give",made:"make",meant:"mean",gives:"give",gets:"get",costs:"cost",running:"run",heard:"hear",scored:"score",won:"win",checked:"check",missed:"miss"};
  const colors=["#ffdf75","#82f3da","#ffb9d4"];
  const result:{start:number;end:number;color:string}[]=[];
  const used=new Set<number>();
  const ordered=phrases.map((phrase,index)=>({index,parts:phrase.toLowerCase().match(/[a-z]+(?:'[a-z]+)?/g)??[]}))
    .sort((a,b)=>b.parts.length-a.parts.length);
  for(const {index,parts} of ordered){
    if(!parts.length)continue;
    for(let start=0;start<words.length;start++){
      const hits:number[]=[];
      let cursor=start;
      for(const part of parts){
        const stop=Math.min(words.length,cursor+(hits.length?4:1));
        while(cursor<stop){
          const word=words[cursor][0];
          if(!used.has(cursor)&&(word===part||forms[word]===part||(part==="a"&&word==="our")))break;
          cursor++;
        }
        if(cursor===stop)break;
        hits.push(cursor++);
      }
      if(hits.length!==parts.length)continue;
      for(const i of hits){
        used.add(i);
        const start=words[i].index!,end=start+words[i][0].length;
        const previous=result[result.length-1],color=colors[index%colors.length];
        if(previous&&previous.color===color&&previous.end+1===start)previous.end=end;
        else result.push({start,end,color});
      }
    }
  }
  return result;
}
