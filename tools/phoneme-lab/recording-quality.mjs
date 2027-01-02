// Admin-only A/B experiment. Digital levels, not calibrated acoustic SPL.
// Conservative noise estimation from a quiet EDGE block, never from the
// interior of speech. If no usable margin exists, return the original PCM.
const FRAME=320, PAD=4000, N=512, HOP=256;
const db=x=>Math.round(10*Math.log10(Math.max(x,1e-12))*10)/10;
function power(pcm,start,end){
 let sum=0;for(let i=start;i<end;i++)sum+=(pcm[i]/32768)**2;
 return sum/Math.max(1,end-start);
}
export function inspectRecording(pcm){
 if(!(pcm instanceof Int16Array)||pcm.length<3200||pcm.length>64000)throw Error('請使用 0.2 至 4 秒 PCM');
 const framePowers=[];let peak=0,clipped=0;
 for(let i=0;i<pcm.length;i+=FRAME)framePowers.push(power(pcm,i,Math.min(pcm.length,i+FRAME)));
 for(const v of pcm){peak=Math.max(peak,Math.abs(v)/32768);if(Math.abs(v)>=32735)clipped++;}
 const sorted=[...framePowers].sort((a,b)=>a-b),speech=sorted[Math.floor((sorted.length-1)*.95)];
 // Candidate 100 ms contiguous noise block in the two outer 240 ms ranges.
 // Require it to be much quieter than the stronger utterance frames and
 // stable; a quiet vowel or a boundary fricative is not a reliable reference.
 let floor=null,noiseStart=-1,start=0,end=pcm.length;
 for(let i=0;i+5<=framePowers.length;i++){
  if(i+5>12&&i<framePowers.length-12)continue;
  const block=framePowers.slice(i,i+5),avg=block.reduce((a,b)=>a+b,0)/5;
  const max=Math.max(...block),min=Math.min(...block);
  if(avg>speech/16||max>Math.max(1e-10,min*4))continue;
  const threshold=Math.max(1e-9,speech*.0016,avg*4);
  const first=framePowers.findIndex(x=>x>threshold);
  let last=framePowers.length-1;while(last>=0&&framePowers[last]<=threshold)last--;
  if(first<0||last<first)continue;
  const a=Math.max(0,first*FRAME-PAD),b=Math.min(pcm.length,(last+1)*FRAME+PAD);
  // Reject candidates that overlap the protected interval, including quiet
  // consonants; consider the other edge instead of forcing a noise profile.
  if(i*FRAME+5*FRAME>a&&i*FRAME<b)continue;
  if(floor===null||avg<floor){floor=avg;noiseStart=i*FRAME;start=a;end=b;}
 }
 return {durationMs:pcm.length/16,rmsDbfs:db(power(pcm,0,pcm.length)),peakDbfs:db(peak*peak),
  clippingPercent:Math.round(10000*clipped/pcm.length)/100,
  noiseDbfs:floor===null?null:db(floor),estimatedSnrDb:floor===null?null:Math.round((db(speech)-db(floor))*10)/10,
  startSample:start,endSample:end,noiseStart};
}
const window=Float64Array.from({length:N},(_,i)=>.5-.5*Math.cos(2*Math.PI*i/N));
function fft(re,im,inverse=false){
 for(let i=1,j=0;i<N;i++){let bit=N>>1;for(;j&bit;bit>>=1)j^=bit;j^=bit;if(i<j){[re[i],re[j]]=[re[j],re[i]];[im[i],im[j]]=[im[j],im[i]]}}
 for(let len=2;len<=N;len*=2){
  const angle=(inverse?2:-2)*Math.PI/len,wr=Math.cos(angle),wi=Math.sin(angle);
  for(let i=0;i<N;i+=len){let ur=1,ui=0;for(let j=0;j<len/2;j++){
   const a=i+j,b=a+len/2,vr=re[b]*ur-im[b]*ui,vi=re[b]*ui+im[b]*ur;
   re[b]=re[a]-vr;im[b]=im[a]-vi;re[a]+=vr;im[a]+=vi;
   [ur,ui]=[ur*wr-ui*wi,ur*wi+ui*wr];
  }}
 }
 if(inverse)for(let i=0;i<N;i++){re[i]/=N;im[i]/=N;}
}
function frame(pcm,start,re,im){
 im.fill(0);for(let i=0;i<N;i++)re[i]=(pcm[start+i]??0)/32768*window[i];
 fft(re,im);
}
export function prepareRecording(pcm){
 const stats=inspectRecording(pcm);
 const unchanged=reason=>({pcm:pcm.slice(),stats,applied:false,reason,removedLeadingMs:0,removedTrailingMs:0});
 if(stats.clippingPercent>5)return unchanged('clipping');
 if(stats.noiseStart<0)return unchanged('noReliableNoise');
 const region=pcm.subarray(stats.startSample,stats.endSample);
 if(region.length<3200)return unchanged('tooShort');
 // Digital silence needs no spectral suppression. Preserve exact samples.
 let processed=region.slice(),reason='trimOnly';
 if(stats.noiseDbfs>-75){
  const re=new Float64Array(N),im=new Float64Array(N),noise=new Float64Array(N);
  let count=0;
  for(let j=stats.noiseStart;j+N<=stats.noiseStart+5*FRAME;j+=HOP){
   frame(pcm,j,re,im);for(let i=0;i<N;i++)noise[i]+=re[i]**2+im[i]**2;count++;
  }
  for(let i=0;i<N;i++)noise[i]/=count;
  const acc=new Float64Array(region.length),weight=new Float64Array(region.length);
  for(let j=-HOP;j<region.length;j+=HOP){
   frame(region,j,re,im);
   for(let i=0;i<N;i++){
    const energy=re[i]**2+im[i]**2;
    // Suppress estimated features only mildly; at most 6 dB amplitude.
    const gain=Math.sqrt(Math.max(.25,1-.7*noise[i]/Math.max(1e-12,energy)));
    re[i]*=gain;im[i]*=gain;
   }
   fft(re,im,true);
   for(let i=0;i<N;i++){const pos=j+i;if(pos<0||pos>=region.length)continue;acc[pos]+=re[i]*window[i];weight[pos]+=window[i]**2;}
  }
  processed=Int16Array.from(acc,(v,i)=>Math.round(Math.max(-32768,Math.min(32767,v/Math.max(1e-12,weight[i])*32768))));
  reason='softSpectral';
 }
 return {pcm:processed,stats,applied:reason==='softSpectral'||region.length!==pcm.length,reason,
  removedLeadingMs:stats.startSample/16,removedTrailingMs:(pcm.length-stats.endSample)/16};
}
