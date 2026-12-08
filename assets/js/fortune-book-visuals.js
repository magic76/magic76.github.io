/* Render only existing derived chart facts. This module is shared by the lab and paid reader. */
const signs={Aries:"牡羊",Taurus:"金牛",Gemini:"雙子",Cancer:"巨蟹",Leo:"獅子",Virgo:"處女",Libra:"天秤",Scorpio:"天蠍",Sagittarius:"射手",Capricorn:"摩羯",Aquarius:"水瓶",Pisces:"雙魚"};
const planets={Sun:"太陽",Moon:"月亮",Mercury:"水星",Venus:"金星",Mars:"火星",Jupiter:"木星",Saturn:"土星",Rahu:"羅睺",Ketu:"計都"};
const planetShort={Sun:"日",Moon:"月",Mercury:"水",Venus:"金",Mars:"火",Jupiter:"木",Saturn:"土",Rahu:"羅",Ketu:"計"};
const terms={...signs,...planets,Lagna:"上升",Mahadasha:"主運",Antardasha:"次運",Nakshatra:"月宿",Dasha:"大運",Remedies:"生活調整"};
export function localizeVedic(value,bilingual=false){
 let out=String(value??"");
 for(const [en,zh] of Object.entries(terms)){
  out=out.replace(new RegExp("\\b"+en+"\\s+"+zh,"g"),zh);
  out=out.replace(new RegExp(zh+"\\s+"+en+"\\b","g"),zh);
  out=out.replace(new RegExp("\\b"+en+"\\b","g"),bilingual?zh+" "+en:zh);
 }
 return out;
}
function element(doc,tag,cls,value){
 const el=doc.createElement(tag);if(cls)el.className=cls;
 if(value!==undefined)el.textContent=String(value);return el;
}
function svgElement(doc,tag,attrs,value){
 const el=doc.createElementNS("http://www.w3.org/2000/svg",tag);
 Object.entries(attrs).forEach(([k,v])=>el.setAttribute(k,String(v)));
 if(value!==undefined)el.textContent=String(value);return el;
}
function bilingualCell(doc,tag,value){
 const cell=element(doc,tag,"");
 const en=String(value??"").split(" ")[0],zh=terms[en];
 if(zh){cell.append(element(doc,"strong","",zh),element(doc,"small","book-en",en))}
 else cell.textContent=String(value??"—");
 return cell;
}
function polar(radius,angle){
 const rad=angle*Math.PI/180;return [150+radius*Math.cos(rad),150+radius*Math.sin(rad)].map(v=>v.toFixed(3));
}
export function houseWheel(doc,positions,active=0){
 const svg=svgElement(doc,"svg",{viewBox:"0 0 300 300",class:"book-house-wheel"+(active?" is-mini":""),role:"img","aria-label":active?"十二宮位盤，第 "+active+" 宮":"十二宮位盤：依命盤行星落點"});
 for(let house=1;house<=12;house++){
  const a=-105+(house-1)*30,b=a+30,mid=(a+b)/2;
  const outerA=polar(138,a),outerB=polar(138,b),innerA=polar(62,a),innerB=polar(62,b);
  const path="M "+outerA.join(" ")+" A 138 138 0 0 1 "+outerB.join(" ")+" L "+innerB.join(" ")+" A 62 62 0 0 0 "+innerA.join(" ")+" Z";
  svg.appendChild(svgElement(doc,"path",{d:path,fill:house===active?"#b89b61":"#f4efe3",stroke:"#9d8965","stroke-width":1}));
  const [x,y]=polar(111,mid);
  svg.appendChild(svgElement(doc,"text",{x,y,"text-anchor":"middle","font-size":active?17:12,fill:"#26384c","font-weight":700},house));
  if(!active){
   const names=positions.filter(p=>p.house===house).map(p=>planetShort[p.name]).filter(Boolean).join("");
   if(names){
    const [px,py]=polar(89,mid);
    const attrs={x:px,y:py,"text-anchor":"middle","font-size":10,fill:"#374d50"};
    if(names.length>3){attrs.textLength=29;attrs.lengthAdjust="spacingAndGlyphs"}
    svg.appendChild(svgElement(doc,"text",attrs,names));
   }
  }
 }
 svg.appendChild(svgElement(doc,"text",{x:150,y:146,"text-anchor":"middle","font-size":active?22:17,fill:"#26384c","font-weight":700},active?"第 "+active+" 宮":"十二宮"));
 if(!active)svg.appendChild(svgElement(doc,"text",{x:150,y:165,"text-anchor":"middle","font-size":10,fill:"#655e54"},"上升起點 · 1"));
 return svg;
}
export function vedicPlanetChart(doc,facts){
 if(!Array.isArray(facts?.planets)||!facts.planets.length)return null;
 const panel=element(doc,"figure","book-visual book-planet-chart");
 panel.append(element(doc,"figcaption","book-visual-title","九曜與十二宮位"),houseWheel(doc,facts.planets));
 const table=element(doc,"table","book-planet-table"),thead=element(doc,"thead",""),tr=element(doc,"tr","");
 ["行星","星座","宮位","逆行"].forEach(label=>tr.appendChild(element(doc,"th","",label)));
 thead.appendChild(tr);table.appendChild(thead);
 const body=element(doc,"tbody","");
 facts.planets.forEach(p=>{
  const row=element(doc,"tr","");
  row.append(bilingualCell(doc,"td",p.name),bilingualCell(doc,"td",p.sign),element(doc,"td","",p.house),element(doc,"td","",p.retrograde===true?"是":p.retrograde===false?"否":"未提供"));
  body.appendChild(row);
 });table.appendChild(body);panel.appendChild(table);return panel;
}
export function tarotSpread(doc,facts){
 if(!facts)return null;
 const cards=[["人格牌",facts.personalityCardNumber,facts.personalityCardName,"行動事業"],["靈魂牌",facts.soulCardNumber,facts.soulCardName,"關係內在"],["流年牌",facts.personalYear,facts.personalYearCardName,"年度學習"]];
 if(cards.some(c=>!Number.isInteger(c[1])||!c[2]))return null;
 const panel=element(doc,"figure","book-visual");
 panel.appendChild(element(doc,"figcaption","book-visual-title","生活面向象徵牌陣"));
 const grid=element(doc,"div","book-card-spread");
 cards.forEach(c=>{
  const item=element(doc,"div","book-symbol-card");
  item.append(element(doc,"small","",c[0]),element(doc,"span","book-card-glyph","◇"),element(doc,"b","",c[1]),element(doc,"strong","",c[2]),element(doc,"small","",c[3]));
  grid.appendChild(item);
 });panel.appendChild(grid);
 panel.appendChild(element(doc,"p","book-visual-note","依既有靈數對應牌卡，並非另一次抽牌。"));return panel;
}
export function monthProgress(doc,month,months){
 const strip=element(doc,"div","book-month-progress");
 const rolling=Array.isArray(months)&&months.length===12;
 strip.setAttribute("aria-label",rolling?"流月進度："+months[month-1].label:"流月進度：第 "+month+" 月");
 for(let n=1;n<=12;n++){
  const el=element(doc,"span",n===month?"is-current":"",rolling?months[n-1].month:n);
  if(rolling){el.setAttribute("title",months[n-1].label);el.setAttribute("aria-label",months[n-1].label)}
  if(n===month)el.setAttribute("aria-current","step");strip.appendChild(el);
 }
 return strip;
}
// Compact tables are based on saved facts, not inferred scores or today's date.
function factOverview(doc,title,headers,rows,note){
 if(!rows.length)return null;
 const panel=element(doc,"figure","book-visual");
 panel.appendChild(element(doc,"figcaption","book-visual-title",title));
 const table=element(doc,"table","book-planet-table"),head=element(doc,"thead",""),header=element(doc,"tr","");
 headers.forEach(label=>{const th=element(doc,"th","",label);th.setAttribute("scope","col");header.appendChild(th)});
 head.appendChild(header);table.appendChild(head);
 const body=element(doc,"tbody","");
 rows.forEach(values=>{const row=element(doc,"tr","");values.forEach(value=>row.appendChild(element(doc,"td","",value)));body.appendChild(row)});
 table.appendChild(body);panel.appendChild(table);
 if(note)panel.appendChild(element(doc,"p","book-visual-note",note));
 return panel;
}
export function bookChapterOverview(doc,mode,title,facts){
 if(!facts)return null;
 if(mode==="bazi"&&title==="當前十年大運"&&Array.isArray(facts.annual)){
  const rows=facts.annual.filter(v=>Number.isInteger(v?.year)&&typeof v.ganZhi==="string").map(v=>[v.year,v.ganZhi,v.stemTenGod||"未提供"]);
  return factOverview(doc,"命書年度總覽",["年份","干支","十神"],rows,"依本份命書已保存的流年資料；不代表事件或吉凶。");
 }
 if(mode==="tarot"&&title==="人生階段"&&Array.isArray(facts.pinnacles)&&Array.isArray(facts.pinnacleTiming)){
  const rows=facts.pinnacles.flatMap((v,i)=>Number.isInteger(v)&&typeof facts.pinnacleTiming[i]==="string"?[[i+1,facts.pinnacleTiming[i],v]]:[]);
  return factOverview(doc,"人生階段時間軸",["階段","年齡區間","高峰數"],rows,"年齡區間為靈數解讀的象徵框架。");
 }
 if(mode==="tarot"&&title==="個人流年"&&Number.isInteger(facts.personalYearCalendarYear)&&Number.isInteger(facts.personalYear)&&facts.personalYear>=1&&facts.personalYear<=9){
  const months=facts.forecastMonths?.length===12?facts.forecastMonths.map(m=>m.label+" · "+m.personalMonth):Array.from({length:12},(_,i)=>(i+1)+"月 · "+((facts.personalYear+i)%9+1));
  const rows=Array.from({length:4},(_,i)=>months.slice(i*3,i*3+3));
  return factOverview(doc,facts.forecastRange?facts.forecastRange+" 流月一覽":facts.personalYearCalendarYear+" 年流月一覽",["月份／數字","月份／數字","月份／數字"],rows,"依各月份所屬年份的個人流年數計算；數字不代表運勢評分。");
 }
 if(mode==="vedic"&&title==="後續大運與轉換"&&Array.isArray(facts.importantPeriods)){
  const rows=facts.importantPeriods.filter(p=>typeof p?.lord==="string"&&typeof p.startDate==="string"&&typeof p.endDate==="string").map(p=>[localizeVedic(p.lord),p.startDate,p.endDate]);
  return factOverview(doc,"後續大運時間軸",["主題行星","起始日期","結束日期"],rows,"依已保存的大運區間，不推算缺少的流月或行運。");
 }
 return null;
}
export function chapterVisuals(doc,{mode,index,title,body,facts,lead="",group=""}){
 const root=element(doc,"div","book-chapter-visuals");
 if(!["bazi","tarot","vedic"].includes(mode))return root;
 const rolling=mode==="tarot"?facts?.forecastMonths?.find(m=>title===m.label+"流月解析"):null;
 const month=mode==="tarot"?(rolling?.month||Number(/^([0-9]+) 月流月解析/.exec(title)?.[1]||0)):0;
 const house=mode==="vedic"?Number(/^第([0-9]+)宮/.exec(title)?.[1]||0):0;
 const banner=element(doc,"div","book-chapter-banner");
 banner.setAttribute("aria-label","本章重點");
 let mark=mode==="tarot"?(month&&facts?.personalYear?String(rolling?.personalMonth??((facts.personalYear+month-1)%9+1)):String(title==="個人流年"?facts?.personalYear??"◇":index===0?facts?.personalityCardNumber??"◇":facts?.lifePathNumber??"◇")):house?String(house):"✦";
 banner.appendChild(element(doc,"strong","book-chapter-mark",mark));
 const detail=element(doc,"div","book-chapter-detail"),chips=element(doc,"div","book-chapter-chips");
 const topic=title.replace(/^第\d+宮：/,"").replace(/^\d+ 月/,"").trim();
 const keywords=[group||(mode==="tarot"?"生命靈數":mode==="vedic"?"印度星盤":"八字"),topic];
 if(mode==="tarot"&&title==="個人流年"&&facts?.personalYear){
  const years=[...new Map((facts.forecastMonths||[]).map(m=>[m.year,m.personalYear]))];
  keywords.push(years.length?years.map(([year,n])=>year+"年 · "+n).join(" / "):facts.personalYearCalendarYear+"年 · "+facts.personalYear);
 }else if(mode==="tarot"&&facts?.lifePathNumber)keywords.push("生命道路 "+facts.lifePathNumber);
 if(mode==="vedic"&&house){const h=facts?.houses?.find(h=>h.house===house);if(h?.sign)keywords.push(localizeVedic(h.sign))}
 [...new Set(keywords)].slice(0,3).forEach(k=>chips.appendChild(element(doc,"span","",k)));
 detail.appendChild(chips);
 const first=String(body??"").trim().split(/[。！？\n]/)[0];
 if(first)detail.appendChild(element(doc,"p","book-chapter-keypoint",first.length>64?first.slice(0,64)+"…":first+"。"));
 else if(lead)detail.appendChild(element(doc,"p","book-chapter-keypoint",lead));
 banner.appendChild(detail);root.appendChild(banner);
 if(month>=1&&month<=12)root.appendChild(monthProgress(doc,rolling?facts.forecastMonths.indexOf(rolling)+1:month,rolling?facts.forecastMonths:undefined));
 if(mode==="tarot"&&title==="生活面向象徵牌陣"){const spread=tarotSpread(doc,facts);if(spread)root.appendChild(spread)}
 if(mode==="vedic"&&title==="行星與宮位"){const chart=vedicPlanetChart(doc,facts);if(chart)root.appendChild(chart)}
 if(house>=1&&house<=12&&Array.isArray(facts?.planets))root.appendChild(houseWheel(doc,facts.planets,house));
 const overview=bookChapterOverview(doc,mode,title,facts);if(overview)root.appendChild(overview);
 return root;
}
export function demoBookFacts(mode){
 // Values come from the existing hand-authored fictional sample chapters.
 // Retrograde status is not specified in that sample, so leave it unknown.
 if(mode==="tarot")return {lifePathNumber:7,personalityCardNumber:7,personalityCardName:"戰車",soulCardNumber:2,soulCardName:"女祭司",personalYear:5,personalYearCardName:"教皇",personalYearCalendarYear:2026};
 if(mode!=="vedic")return null;
 const names=["Mars","Jupiter","Rahu","Moon","Sun","Mercury","Venus",null,"Ketu","Saturn",null,null];
 const houses=Object.keys(signs).map((sign,i)=>({house:i+1,sign:sign+" "+signs[sign],planets:names[i]?[names[i]]:[]}));
 return {houses,planets:houses.flatMap(h=>h.planets.map(name=>({name,sign:h.sign,house:h.house,retrograde:null})))};
}
