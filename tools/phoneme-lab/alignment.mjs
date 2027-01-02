// Experimental CTC contrast alignment. Independent of judge() and the lesson gates.
import {pairs,practicePairs,pairEndings as endings} from './phones.mjs';

const NEG=-Infinity;
export const alignmentThresholds=Object.freeze({margin:Math.log(3),fitGap:5,onsetPeak:0.55,phonePeak:0.25});
function logAdd(a,b){
 if(a===NEG)return b;
 if(b===NEG)return a;
 const max=Math.max(a,b);
 return max+Math.log1p(Math.exp(-Math.abs(a-b)));
}

// Forward sum over all legal CTC paths; Viterbi traceback separately identifies spans.
export function ctcAlign(logs,width,tokens,blank,trace=false){
 const frames=logs.length/width,states=2*tokens.length+1;
 if(!Number.isInteger(frames)||frames<1)return {logLikelihood:NEG,spans:[]};
 const labels=Array.from({length:states},(_,i)=>i%2?tokens[(i-1)/2]:blank);
 let prev=new Float64Array(states).fill(NEG),cur=new Float64Array(states).fill(NEG);
 let best=new Float64Array(states).fill(NEG),nextBest=new Float64Array(states).fill(NEG);
 const back=trace?new Int32Array(frames*states).fill(-1):null;
 prev[0]=best[0]=logs[blank];
 if(states>1)prev[1]=best[1]=logs[labels[1]];
 for(let t=1;t<frames;t++){
  for(let j=0;j<states;j++){
   const token=labels[j],canSkip=j>=2&&token!==blank&&token!==labels[j-2];
   const p0=prev[j],p1=j>=1?prev[j-1]:NEG,p2=canSkip?prev[j-2]:NEG;
   const lp=logs[t*width+token];
   cur[j]=logAdd(logAdd(p0,p1),p2)+lp;
   if(trace){
    let at=j;if(j>=1&&best[j-1]>best[at])at=j-1;
    if(canSkip&&best[j-2]>best[at])at=j-2;
    nextBest[j]=best[at]+lp;back[t*states+j]=at;
   }
  }
  [prev,cur]=[cur,prev];
  if(trace)[best,nextBest]=[nextBest,best];
 }
 const last=states-1,logLikelihood=logAdd(prev[last],last>0?prev[last-1]:NEG);
 if(!trace||!Number.isFinite(logLikelihood))return {logLikelihood,spans:[]};
 const spans=tokens.map(()=>({start:frames,end:-1}));
 let j=last>0&&best[last-1]>best[last]?last-1:last;
 for(let t=frames-1;t>=0;t--){
  if(j%2){
   const span=spans[(j-1)/2];span.start=t;span.end=Math.max(span.end,t+1);
  }
  if(t>0)j=back[t*states+j];
 }
 return {logLikelihood,spans};
}

// Only disregard clearly quiet outer frames, using a 200 ms cushion to preserve
// quiet consonant onsets. The Wav2Vec2 frame-to-sample mapping is approximate;
// if the frame count is unexpected, leave everything untouched.
export function quietFrameWindow(pcm,frames){
 const whole={start:0,end:frames};
 if(!pcm||pcm.length<8000||Math.abs(Math.floor((pcm.length-400)/320)+1-frames)>1)return whole;
 const step=160,powers=[];
 let peak=0;
 for(let pos=0;pos<pcm.length;pos+=step){
  let sum=0;const end=Math.min(pos+step,pcm.length);
  for(let i=pos;i<end;i++)sum+=(pcm[i]/32768)**2;
  const rms=Math.sqrt(sum/(end-pos));powers.push(rms);peak=Math.max(peak,rms);
 }
 const threshold=Math.max(0.0015,peak*0.04);
 const first=powers.findIndex(x=>x>=threshold);
 if(first<0)return whole;
 let last=powers.length-1;while(last>first&&powers[last]<threshold)last--;
 const start=Math.max(0,Math.floor((first*step-3200-200)/320));
 const end=Math.min(frames,Math.ceil(((last+1)*step+3200-200)/320)+1);
 return start<end?{start,end}:whole;
}

function logSoftmax(logits,width,start,end){
 const out=new Float64Array((end-start)*width);
 const greedy=[];
 for(let t=start;t<end;t++){
  let max=NEG,best=0;
  for(let j=0;j<width;j++){
   const x=logits[t*width+j];if(!Number.isFinite(x))return null;
   if(x>max){max=x;best=j;}
  }
  let sum=0;for(let j=0;j<width;j++)sum+=Math.exp(logits[t*width+j]-max);
  const normalizer=max+Math.log(sum);
  for(let j=0;j<width;j++)out[(t-start)*width+j]=logits[t*width+j]-normalizer;
  greedy.push(best);
 }
 return {out,greedy};
}
function summarizePhones(logs,width,tokens,spans,vocab,offset){
 return spans.map(({start,end},i)=>{
  const id=tokens[i],avg=new Float64Array(width);let peak=0,gop=0;
  for(let t=start;t<end;t++){
   let top=NEG;
   for(let j=0;j<width;j++){
    const p=logs[t*width+j];avg[j]+=Math.exp(p);
    if(!vocab[j].startsWith('<'))top=Math.max(top,p);
   }
   const lp=logs[t*width+id];peak=Math.max(peak,Math.exp(lp));gop+=lp-top;
  }
  let heard=id;
  for(let j=0;j<width;j++)if(!vocab[j].startsWith('<')&&avg[j]>avg[heard])heard=j;
  return {expected:vocab[id],heard:vocab[heard],peak,meanPosterior:avg[id]/(end-start),gop:gop/(end-start),startMs:(start+offset)*20,endMs:(end+offset)*20};
 });
}

export function compareAlignedPair(logits,vocab,target,pcm,carrier=false){
 const supported=carrier?pairs:practicePairs;
 const pair=supported.find(([a,b])=>target===a||target===b);
 const undecided=(reason,extra={})=>({decision:'uncertain',reason,...extra});
 if(!pair)return {decision:'unsupported',reason:'unsupported'};
 const width=vocab.length,frames=logits.length/width,blank=vocab.indexOf('<pad>');
 if(blank<0||!Number.isInteger(frames)||frames<1||frames>250)return undecided('invalid');
 const [a,b,left,right,rhyme]=pair,isLeft=target===a,alternate=isLeft?b:a;
 const targetWord=[isLeft?left:right,...endings[rhyme]],otherWord=[isLeft?right:left,...endings[rhyme]];
 const prefix=carrier?['s','eɪ']:[];
 // Common again pronunciations; both hypotheses get the same suffix options.
 const suffixes=carrier?['ə','ɐ'].flatMap(first=>['ɛ','eɪ','e'].map(vowel=>[first,'ɡ',vowel,'n'])):[[]];
 const candidates=word=>suffixes.map(tail=>[...prefix,...word,...tail].map(x=>vocab.indexOf(x)))
  .filter(ids=>ids.every(i=>i>=0&&i!==blank));
 const targetCandidates=candidates(targetWord),otherCandidates=candidates(otherWord);
 if(!targetCandidates.length||!otherCandidates.length)return undecided('invalid');
 const window=quietFrameWindow(pcm,frames),n=window.end-window.start;
 const data=logSoftmax(logits,width,window.start,window.end);
 if(!data)return undecided('invalid');
 const {out,greedy}=data;
 // Free greedy transcript is a competing explanation. It prevents arbitrary
 // forced alignment of an unrelated utterance to either of the two words.
 const free=[];let last=-1;
 for(const id of greedy){if(id!==blank&&id!==last)free.push(id);last=id;}
 if(!free.length)return undecided('noSpeech');
 const bestCandidate=options=>options.map(tokens=>({...ctcAlign(out,width,tokens,blank,true),tokens}))
  .reduce((best,candidate)=>candidate.logLikelihood>best.logLikelihood?candidate:best);
 const t=bestCandidate(targetCandidates),c=bestCandidate(otherCandidates);
 const f=ctcAlign(out,width,free,blank);
 if(![t.logLikelihood,c.logLikelihood,f.logLikelihood].every(Number.isFinite))return undecided('invalid');
 const delta=t.logLikelihood-c.logLikelihood,match=delta>=0;
 const winning=match?t:c;
 const fitGap=Math.max(0,f.logLikelihood-winning.logLikelihood);
 const targetAll=summarizePhones(out,width,t.tokens,t.spans,vocab,window.start);
 const winningAll=match?targetAll:summarizePhones(out,width,winning.tokens,winning.spans,vocab,window.start);
 const wordEnd=prefix.length+targetWord.length;
 const aligned=targetAll.slice(prefix.length,wordEnd),winningPhones=winningAll.slice(prefix.length,wordEnd);
 const contextAligned=carrier?[...winningAll.slice(0,prefix.length),...winningAll.slice(wordEnd)]:[];
 const extra={alternate,targetLogLikelihood:t.logLikelihood,alternateLogLikelihood:c.logLikelihood,margin:delta,fitGap,winningOnsetPeak:winningPhones[0].peak,aligned,frames:n,trimmedStart:window.start,trimmedEnd:frames-window.end,...(carrier?{carrier:'say-again',contextAligned}:{})};
 // An exact free decode of a different supported word is conflicting
 // evidence, not permission to force one of the prompted candidates.
 const otherPair=supported.some(([word1,word2,p1,p2,tail])=>{
  if(word1===target||word2===target)return false;
  return [p1,p2].some(phone=>{
   return candidates([phone,...endings[tail]]).some(ids=>ids.length===free.length&&ids.every((id,i)=>id===free[i]));
  });
 });
 if(otherPair)return undecided('otherWord',extra);
 if(fitGap>alignmentThresholds.fitGap)return undecided('poorFit',extra);
 if(carrier&&contextAligned.some(x=>x.peak<alignmentThresholds.phonePeak))return undecided('carrierMissing',extra);
 if(Math.abs(delta)<alignmentThresholds.margin)return undecided('close',extra);
 if(winningPhones[0].peak<alignmentThresholds.onsetPeak||winningPhones.slice(1).some(x=>x.peak<alignmentThresholds.phonePeak))return undecided('weakPhone',extra);
 return {decision:match?'match':'contrast',reason:'evidence',...extra};
}

// Generic whole-word alignment for arbitrary English IPA words (including
// multi-syllable words). Pools multilingual Wav2Vec2 allophones so split
// probability mass (e.g. ɹ/r, i/iː, k/kh) does not create false errors.
const MULTI_IPA=['tʃ','dʒ','aɪ','aʊ','eɪ','oʊ','ɔɪ','iː','uː','ɑː','ɔː','ɜː'];
const IPA_CANONICAL={'iː':'i','uː':'u','ɑː':'ɑ','ɔː':'ɔ','ɜː':'ɚ','ɝ':'ɚ','ɡ':'ɡ','g':'ɡ','ɫ':'l','r':'ɹ','ɻ':'ɹ','ɐ':'ə'};
const ALLOPHONES={
 'ɹ':['ɹ','r','ɻ'],
 l:['l','ɫ','l̩','əl'],
 i:['i','iː'],
 u:['u','uː'],
 'ɑ':['ɑ','ɑː','a','aː','ɔ','ɔː'],
 'ɔ':['ɔ','ɔː','ɑ','ɑː','a','aː'],
 'ɛ':['ɛ','ɛː','e','eː'],
 s:['s','s̪'],
 t:['t','t̪','tʰ','ɾ'],
 k:['k','kʰ','kh'],
 p:['p','pʰ','ph'],
 'ɚ':['ɚ','ɜ','ɜː'],
 'ə':['ə','ɐ','ᵻ','ʌ'],
 'ʌ':['ʌ','ə','ɐ']
};
export function parseIpaPhones(ipa){
 const clean=String(ipa||'').replace(/[/ˈˌ.\s]/g,'').replaceAll('r̩','ɚ').replaceAll('ɹ̩','ɚ');
 const out=[];
 for(let i=0;i<clean.length;){
  const pair=clean.slice(i,i+2);
  if(MULTI_IPA.includes(pair)){
   out.push(IPA_CANONICAL[pair]??pair);i+=2;continue;
  }
  const ch=clean[i++];
  if(ch==='ː')continue;
  out.push(IPA_CANONICAL[ch]??ch);
 }
 // Collapse word-final syllabic -əl (e.g. hospital, comfortable, available)
 // into dark /l/ so natural American syllabic L does not require a separate schwa.
 if(out.length>=3&&out[out.length-2]==='ə'&&out[out.length-1]==='l'){
  out.splice(out.length-2,1);
 }
 return out;
}
export function alignWord(logits,vocab,expectedPhones,pcm){
 const width=vocab.length,frames=logits.length/width,blank=vocab.indexOf('<pad>');
 if(blank<0||!Number.isInteger(frames)||frames<1||frames>250||!expectedPhones?.length)return {status:'invalid',aligned:[]};
 const families=expectedPhones.map(p=>{
  const list=(ALLOPHONES[p]??[p]).map(sym=>vocab.indexOf(sym)).filter(id=>id>=0&&id!==blank);
  return {phone:p,ids:list};
 });
 if(families.some(f=>!f.ids.length))return {status:'unsupported',aligned:[]};
 const window=quietFrameWindow(pcm,frames),n=window.end-window.start;
 const data=logSoftmax(logits,width,window.start,window.end);
 if(!data)return {status:'invalid',aligned:[]};
 const {out,greedy}=data;
 const free=[];let last=-1;
 for(const id of greedy){if(id!==blank&&id!==last)free.push(id);last=id;}
 if(!free.length)return {status:'noSpeech',aligned:[]};
 // Build compact frame log-probs over [blank, phone_0, ..., phone_{K-1}]
 // with logSumExp across each expected phone's allophone family.
 const k=families.length,cw=k+1;
 const compact=new Float64Array(n*cw);
 for(let t=0;t<n;t++){
  compact[t*cw]=out[t*width+blank];
  for(let i=0;i<k;i++){
   let acc=NEG;
   for(const id of families[i].ids)acc=logAdd(acc,out[t*width+id]);
   compact[t*cw+1+i]=acc;
  }
 }
 const tokens=Array.from({length:k},(_,i)=>i+1);
 const alignedCtc=ctcAlign(compact,cw,tokens,0,true);
 if(!Number.isFinite(alignedCtc.logLikelihood)||alignedCtc.spans.length!==k)return {status:'invalid',aligned:[]};
 const aligned=alignedCtc.spans.map(({start,end},i)=>{
  const {phone,ids}=families[i];
  const spanLen=Math.max(1,end-start);
  const avg=new Float64Array(width);
  let peak=0,familySum=0,gop=0;
  for(let t=start;t<end;t++){
   let top=NEG;
   for(let j=0;j<width;j++){
    const lp=out[t*width+j];avg[j]+=Math.exp(lp);
    if(!vocab[j].startsWith('<'))top=Math.max(top,lp);
   }
   const famLp=compact[t*cw+1+i],famP=Math.exp(famLp);
   peak=Math.max(peak,famP);familySum+=famP;gop+=famLp-top;
  }
  let topId=ids[0];
  for(let j=0;j<width;j++)if(!vocab[j].startsWith('<')&&avg[j]>avg[topId])topId=j;
  const heard=ids.includes(topId)?phone:vocab[topId];
  return {expected:phone,heard,peak,meanPosterior:familySum/spanLen,gop:gop/spanLen,startMs:(start+window.start)*20,endMs:(end+window.start)*20};
 });
 return {status:'ok',aligned,frames:n,trimmedStart:window.start,trimmedEnd:frames-window.end};
}
