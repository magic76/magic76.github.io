// Exact model-input container, distinct from the original microphone/browser file.
const rate = 16000, headerBytes = 44;
const ascii = (view, offset, text) => {
  for (let i = 0; i < text.length; i++) view.setUint8(offset + i, text.charCodeAt(i));
};
export function encodePcmWav(pcm) {
  if (!(pcm instanceof Int16Array) || pcm.length < 3200 || pcm.length > 64000) throw Error('請使用 0.2 至 4 秒 PCM');
  const buffer = new ArrayBuffer(headerBytes + pcm.byteLength), v = new DataView(buffer);
  ascii(v,0,'RIFF'); v.setUint32(4,buffer.byteLength-8,true); ascii(v,8,'WAVEfmt ');
  v.setUint32(16,16,true); v.setUint16(20,1,true); v.setUint16(22,1,true);
  v.setUint32(24,rate,true); v.setUint32(28,rate*2,true); v.setUint16(32,2,true); v.setUint16(34,16,true);
  ascii(v,36,'data'); v.setUint32(40,pcm.byteLength,true);
  for(let i=0;i<pcm.length;i++) v.setInt16(headerBytes+i*2,pcm[i],true);
  return buffer;
}
// Only our exact 16 kHz mono PCM container bypasses AudioContext resampling.
// Other valid WAV layouts and browser recording formats use the normal decoder.
export function readExactPcmWav(buffer) {
  const v = new DataView(buffer);
  const tag = (at, text) => [...text].every((c,i)=>v.getUint8(at+i)===c.charCodeAt(0));
  if(v.byteLength<headerBytes||!tag(0,'RIFF')||!tag(8,'WAVEfmt ')||!tag(36,'data')||
    v.getUint32(4,true)!==v.byteLength-8||v.getUint32(16,true)!==16||v.getUint16(20,true)!==1||
    v.getUint16(22,true)!==1||v.getUint32(24,true)!==rate||v.getUint32(28,true)!==rate*2||
    v.getUint16(32,true)!==2||v.getUint16(34,true)!==16||v.getUint32(40,true)!==v.byteLength-headerBytes||
    (v.byteLength-headerBytes)%2!==0) return null;
  const n=(v.byteLength-headerBytes)/2;
  if(n<3200||n>64000) throw Error('請使用 0.2 至 4 秒 PCM');
  const pcm=new Int16Array(n);
  for(let i=0;i<n;i++) pcm[i]=v.getInt16(headerBytes+i*2,true);
  return pcm;
}
export async function pcmSha256(pcm) {
  const bytes=encodePcmWav(pcm).slice(headerBytes);
  return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),b=>b.toString(16).padStart(2,'0')).join('');
}
