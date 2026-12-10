import {execFileSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';

const root=resolve(fileURLToPath(new URL('..',import.meta.url)));
const git=(...args)=>execFileSync('git',args,{cwd:root,encoding:'utf8',maxBuffer:64*1024*1024});
const source=/\.(?:[cm]?[jt]sx?|css|scss|html|sql)$/i;
export function category(path){
 if(/^(?:crew-app|dist|node_modules|artifacts)\//.test(path))return 'generated';
 if(/^(?:tests|test)\//.test(path)||/\.(?:test|spec)\.[cm]?[jt]sx?$/.test(path))return 'tests';
 if(/(?:^|\/)(?:locales|i18n\/locales|translations)\//.test(path))return 'locales';
 if(/^(?:assets|images|icons)\//.test(path)||/\.(?:png|jpe?g|webp|avif|gif|svg|ico|mp[34]|ogg|woff2?|ttf|pdf)$/i.test(path))return 'assets';
 if(/^(?:scripts|tools|\.github)\//.test(path))return 'tooling';
 if(source.test(path)&&!/\.d\.[cm]?ts$/i.test(path)&&(/^(?:web-spa\/src|features|workers|functions|server)\//.test(path)||!path.includes('/')))return 'production-source';
 return 'other-review';
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const head=git('rev-parse','HEAD').trim();
 if(git('status','--porcelain','--untracked-files=no').trim())throw Error('Tracked checkout must be clean for an exact-head baseline');
 const tracked=git('ls-files','-z').split('\0').filter(Boolean);
 const totals={};
 const largest=[];
 for(const path of tracked){
  const kind=category(path);
  const data=readFileSync(resolve(root,path));
  const item=totals[kind]??={files:0,bytes:0,nonblankLines:0};
  item.files++;item.bytes+=data.length;
  if(source.test(path)&&['production-source','tests','tooling'].includes(kind)){
   const nonblankLines=data.toString('utf8').split(/\r?\n/).filter(line=>line.trim()).length;
   item.nonblankLines+=nonblankLines;
   if(kind==='production-source')largest.push({path,bytes:data.length,nonblankLines});
  }
 }
 largest.sort((a,b)=>b.bytes-a.bytes||a.path.localeCompare(b.path));
 console.log(JSON.stringify({schemaVersion:1,head,node:process.version,categories:totals,largestProductionFiles:largest.slice(0,30),limitations:'Path heuristic; review other-review and embedded/generated data before comparing. Nonblank physical LOC is not semantic complexity.'},null,2));
}
