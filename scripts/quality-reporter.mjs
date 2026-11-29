import path from 'node:path';
export default async function* (events) {
  for await (const {type,data} of events) {
    if (type === 'test:pass' || type === 'test:fail') {
      const file = data.file ? path.relative(process.cwd(), data.file).split(path.sep).join('/') : '';
      const errorType = data.details?.error?.failureType || '';
      yield JSON.stringify({type,file,name:data.name,nesting:data.nesting,errorType})+'\n';
    }
  }
}
