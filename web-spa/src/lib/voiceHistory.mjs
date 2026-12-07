/** Display-only durations for purchased voice time; the server remains authoritative. */
export function formatPaidVoiceTime(seconds,locale="en"){
 const hours=Math.floor(seconds/3600),minutes=Math.floor(seconds%3600/60),tail=seconds%60;
 const parts=[];
 const unit=(value,name)=>new Intl.NumberFormat(locale,{style:"unit",unit:name,unitDisplay:"short"}).format(value);
 if(hours)parts.push(unit(hours,"hour"));
 if(minutes)parts.push(unit(minutes,"minute"));
 if(tail||!parts.length)parts.push(unit(tail,"second"));
 return parts.join(" ");
}
export function visibleVoiceHistory(history){
 return history.filter(row=>["topup","consume","refund","adjustment"].includes(row.type))
  .map(row=>({...row,deltaSeconds:row.deltaAvailableSeconds+row.deltaReservedSeconds}));
}
export function groupVoiceHistory(history,locale){
 const date=new Intl.DateTimeFormat(locale,{dateStyle:"medium"});
 const groups=[];
 for(const row of visibleVoiceHistory(history)){
  const label=date.format(new Date(row.createdAt*1000));
  const last=groups.at(-1);
  if(last?.date===label)last.rows.push(row);
  else groups.push({date:label,rows:[row]});
 }
 return groups;
}
