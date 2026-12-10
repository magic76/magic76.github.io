import {fetchDay,fetchIndex,isDate} from "./data";
import {getStatus,readReviews,updateReview} from "./storage";
import type {BriefingItem,LocalReview,ReviewMap} from "./types";
export type Entry={date:string;item:BriefingItem};
export type Tab="saved"|"reading"|"finished";
export function datesToLoad(days:string[],reviews:ReviewMap){
 return [...new Set([...days.slice(0,35),...Object.values(reviews).map(review=>review?.date).filter(isDate)])].sort().reverse();
}
export async function loadBoard(reviews:ReviewMap){
 const index=await fetchIndex();
 const results=await Promise.allSettled(datesToLoad(index.days,reviews).map(fetchDay));
 return {entries:results.flatMap(result=>result.status==="fulfilled"?result.value.items.map(item=>({date:result.value.date,item})):[]),failedDays:results.filter(result=>result.status==="rejected").length};
}
export function backfillSavedDates(entries:Entry[]){
 let reviews=readReviews();
 for(const {date,item} of entries){
  if(reviews[item.id]?.saved&&!isDate(reviews[item.id]?.date))reviews=updateReview(item.id,{date});
 }
 return reviews;
}
function matches(review:LocalReview|undefined,tab:Tab){
 const status=getStatus(review);
 return tab==="saved"?!!review?.saved:tab==="reading"?["reading","researching","delegated"].includes(status):["finished","adopted"].includes(status);
}
export function boardView(entries:Entry[],reviews:ReviewMap,tab:Tab,failedDays:number){
 const items=entries.filter(entry=>matches(reviews[entry.item.id],tab));
 const ids=new Set(items.map(entry=>entry.item.id));
 const expected=Object.keys(reviews).filter(id=>matches(reviews[id],tab));
 return {items,empty:expected.length===0,incomplete:failedDays>0||expected.some(id=>!ids.has(id))};
}
