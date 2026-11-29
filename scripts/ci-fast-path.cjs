'use strict';

// First rollout deliberately accepts only regular documentation and literal
// English phrase rows. No PR-supplied code is executed by this classifier.
const {execFileSync}=require('node:child_process');
const PHRASES='web-spa/src/teacher/dailyPhrases.ts';
const OPEN='const CATALOG:Record<string,DailyPhrase[]>={\n en:[\n';
const CLOSE='\n ],\n';
const ROW=/^  \{text:("(?:[^"\\\x00-\x1f]|\\["\\\/bfnrt]|\\u[0-9a-fA-F]{4})*"),translation:("(?:[^"\\\x00-\x1f]|\\["\\\/bfnrt]|\\u[0-9a-fA-F]{4})*")\}(,?)$/;
function parsePhrases(source){
  const start=source.indexOf(OPEN);
  if(start<0||source.indexOf(OPEN,start+1)>=0)return null;
  const from=start+OPEN.length,end=source.indexOf(CLOSE,from);
  if(end<0)return null;
  const rows=source.slice(from,end).split('\n'),seen=new Set();
  if(rows.length<10||rows.length>1000)return null;
  for(let i=0;i<rows.length;i++){
    const m=rows[i].match(ROW);
    if(!m||(i<rows.length-1&&!m[3]))return null;
    const phrase=JSON.parse(m[1]),translation=JSON.parse(m[2]);
    const key=phrase.trim().normalize('NFKC').toLowerCase();
    if(!key||!translation.trim()||phrase.length>250||translation.length>500||
      /[\u0000-\u001f\u007f]/.test(phrase+translation)||seen.has(key))return null;
    seen.add(key);
  }
  return {skeleton:source.slice(0,from)+source.slice(end),count:rows.length};
}
function modeFor(files,read){
  if(!files.length||files.length>200)return 'full';
  if(files.some(f=>!['A','M'].includes(f.status)||f.mode!=='100644'||
    (f.status==='M'&&f.oldMode!=='100644')))return 'full';
  if(files.every(f=>/^docs\/[a-zA-Z0-9_./-]+\.md$/.test(f.path)&&
    !/(?:AGENTS\.md|quality-gates\.md|quality-debt\.md|merge-ready-rollout\.md|test-audit\.md|CLOUDFLARE_KEYS\.md)/i.test(f.path)))return 'docs';
  if(files.length!==1||files[0].path!==PHRASES||files[0].status!=='M')return 'full';
  const old=parsePhrases(read('base',PHRASES)),next=parsePhrases(read('head',PHRASES));
  // No runtime, import, non-English data, row structure, or count change.
  // The current 100-row regression remains authoritative.
  return old&&next&&old.skeleton===next.skeleton&&old.count===next.count?'phrases':'full';
}
function parseRaw(raw){
  const parts=raw.split('\0');
  if(parts.pop()!=='')throw Error('Incomplete raw diff');
  if(parts.length%2)throw Error('Unexpected raw diff');
  const files=[];
  for(let i=0;i<parts.length;i+=2){
    const m=parts[i].match(/^:(\d{6}) (\d{6}) [a-f0-9]+ [a-f0-9]+ ([A-Z])$/);
    if(!m)throw Error('Unexpected raw diff entry');
    files.push({oldMode:m[1],mode:m[2],status:m[3],path:parts[i+1]});
  }
  return files;
}
function git(...args){return execFileSync('git',args,{encoding:'utf8',maxBuffer:8*1024*1024});}
function classify(baseSha,headSha){
  if(!/^[a-f0-9]{40}$/.test(baseSha)||!/^[a-f0-9]{40}$/.test(headSha))throw Error('Expected exact commit SHAs');
  if(git('rev-parse','HEAD').trim()!==headSha)throw Error('PR checkout does not match head');
  const base=git('merge-base',baseSha,headSha).trim();
  const raw=git('diff','--raw','--no-renames','-z',base,headSha);
  return modeFor(raw?parseRaw(raw):[],(which,path)=>git('show',(which==='base'?base:headSha)+':'+path));
}
if(require.main===module)console.log(classify(process.argv[2],process.argv[3]));
module.exports={modeFor,parsePhrases,parseRaw,classify,PHRASES};
