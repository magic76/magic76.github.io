import path from 'node:path';
export default async function* (events){
 for await(const {type,data} of events){
  if(type==='test:fail'){
   const file=data.file?path.relative(process.cwd(),data.file).split(path.sep).join('/'):'';
   yield JSON.stringify({type,file,name:data.name,nesting:data.nesting,errorType:data.details?.error?.failureType||''})+'\n';
  }else if(type==='test:summary'&&!data.file){
   yield JSON.stringify({type,counts:data.counts,durationMs:data.duration_ms,success:data.success})+'\n';
  }
 }
}
