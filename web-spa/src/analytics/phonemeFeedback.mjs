// Coaching uses existing acoustic observations; strict whole-word diagnostics remain separate.
import {onset,pairs,practicePairs,pairEndings} from '../../../tools/phoneme-lab/phones.mjs';
import {alignmentThresholds} from '../../../tools/phoneme-lab/alignment.mjs';

const cues={
 'θ':['th 音','舌尖輕放在上下門牙之間，讓氣流通過，不要發出聲帶振動。'],
 s:['s 音','舌尖靠近上門牙後方，留細縫送氣，不要把舌頭伸到牙齒之間。'],
 'ɹ':['r 音','舌尖略抬但不碰上顎，嘴唇稍微收圓。'],
 l:['l 音','舌尖碰上門牙後方的齒齦，讓氣流從兩側通過。'],
 v:['v 音','上門牙輕碰下唇，同時讓聲帶振動送氣。'],
 w:['w 音','先把雙唇收圓，再滑向後面的母音，不要用牙齒碰嘴唇。']
};
const tails={'ɪŋk':'ink','ɪn':'in','ɪk':'ick','aɪt':'ight','ɛst':'est'};

export function describePhonemeResult(row){
 const pair=practicePairs.find(([a,b])=>row.target===a||row.target===b);
 if(!pair)return {tone:'uncertain',title:'尚未支援對比判斷',wordCheck:'此單字無對比規則',expected:'目前只測支援對比詞的開頭音',heard:row.phones.length?'有辨識到音素，詳見下方資料':'沒有辨識到音素',issue:'這個單字或句子沒有設計對比規則，不能判定發音正誤。',practice:'先試 think / sink、right / light 等支援的單字。'};
 const [a,b,left,right,rhyme]=pair, isLeft=row.target===a;
 const intended=isLeft?left:right,alternated=isLeft?right:left,other=isLeft?b:a;
 const [label,tip]=cues[intended], [otherLabel]=cues[alternated];
 const expected=label+'（'+row.target+' 的開頭）';
 const practice=tip+' 放慢速度，先單獨唸開頭音，再唸 '+row.target+'。';
 if(row.decision==='match')return {tone:'match',title:'開頭音接近目標',wordCheck:'符合實驗音素序列',expected,heard:row.target+' 的開頭 '+label,issue:'本次開頭音符合這組實驗規則；不代表整字或口音已完全正確。',practice:'再自然地唸一次 '+row.target+'，確認能穩定發出開頭音。'};
 if(row.decision==='contrast')return {tone:'contrast',title:'開頭音可能不同',wordCheck:'較接近對比詞的音素序列',expected,heard:'較像 '+other+'（'+otherLabel+'）',issue:'模型辨識的開頭音較接近 '+otherLabel+'，不是預期的 '+label+'。',practice};
 // The strict pair decision remains uncertain. Independently report a
 // strong first decoded phone only when it is one of the two tested sounds.
 // Never infer it from the expected spelling, a later token, or a weak peak.
 const confidence=row.confidence;
 const valid=Array.isArray(confidence)&&row.phones.length>0&&row.phones.length===confidence.length&&confidence.every(x=>Number.isFinite(x)&&x>=0&&x<=1);
 if(valid&&onset(row,intended)==='match')return {
  tone:'uncertain',title:'首音接近目標',wordCheck:'尚未確認',expected,
  heard:'模型首個辨識音接近 '+label+'，後段尚未吻合',
  issue:'開頭已有較明確的證據，但後段音素未完整吻合。可以繼續練習，這不是整字通過。',
  practice:'保留剛才的開頭音，再慢慢唸出完整的 '+row.target+'。'
 };
 if(valid&&onset(row,alternated)==='match')return {
  tone:'uncertain',title:'首音可能不同',wordCheck:'尚未確認',expected,
  heard:'模型首個辨識音較像 '+otherLabel+'，後段尚未吻合',
  issue:'開頭可能比較接近 '+otherLabel+'，而非 '+label+'；整字還不能判錯。',
  practice
 };
 const hasTail=row.phones.join('').includes(rhyme);
 return {tone:'uncertain',title:'這次還不能判定',wordCheck:'尚未確認',expected,heard:hasTail?'模型有辨識到像 '+(tails[rhyme]??'/'+rhyme+'/')+' 的尾音，開頭尚未確認':row.phones.length?'有辨識到一些聲音，但無法確認完整單字':'沒有辨識到清楚的音素',issue:'可能是開頭音不明確、其他聲音混入，或模型辨識不穩定。這不代表你唸錯。',practice:'找安靜的地方，按錄音後稍等一下再清楚唸出單字。'+practice};
}

// Guided carrier exercise: forced alignment alone is not a diagnosis.
export function describeCarrierPractice(row){
 const pair=pairs.find(([a,b])=>row.target===a||row.target===b);
 const a=row.alignment;
 const intended=pair?.[row.target===pair?.[0]?2:3];
 const alternate=pair?.[row.target===pair?.[0]?3:2];
 const [label,tip]=cues[intended]??['目標音','先聽示範，再慢慢跟讀。'];
 const verdict=a?.carrier==='say-again'&&a.reason==='evidence'&&(a.decision==='match'||a.decision==='contrast')?a.decision:'uncertain';
 const reasons={
  carrierMissing:'沒有可靠定位完整的 Say … again。請把三個字都念出來。',
  poorFit:'整段音訊與兩個候選詞都不夠吻合。放慢一點，保留完整單字。',
  close:'兩種發音的證據太接近，暫時無法區分。',
  weakPhone:'有部分音聽得不夠清楚。先聽示範，再清楚念一次。',
  noSpeech:'沒有辨識到清楚語音。按錄音後稍等一下再開口。',
  otherWord:'辨識到另一個對比詞。請跟著這一題的完整句子念。',
  invalid:'這次無法完成音素比對，可重試或跳過。',
  unsupported:'此發音尚未支援比對。'
 };
 return {
  tone:verdict,
  title:verdict==='match'?'這次開頭音接近目標':verdict==='contrast'?label+' 聽起來比較像 '+(cues[alternate]?.[0]??'對比音'):'這次還無法確定',
  message:verdict==='match'?'本次對比音有較明確的匹配證據，可以繼續下一題。':verdict==='contrast'?'模型較偏向 '+a.alternate+'，先練習這個開頭音。':reasons[a?.reason]??'沒有足夠的音素證據，不代表你念錯。',
  tip:verdict==='match'?'試著維持剛才的開頭音，接著練另一個單字。':tip,
  phones:verdict==='uncertain'?[]:(a.aligned??[]).map((p,i)=>({
   expected:p.expected,heard:i===0&&verdict==='contrast'?alternate:p.heard,
   tone:i===0&&verdict==='contrast'?'contrast':p.expected===p.heard&&p.peak>=(i===0?alignmentThresholds.onsetPeak:alignmentThresholds.phonePeak)?'match':'uncertain'
  })),
  heard:row.phones.join(' ')||'未辨識到清楚音素'
 };
}
// Guided practice evaluates the sound being taught, not a whole-word
// pronunciation score. Keep the stricter A/B/C diagnostics independent.
const normalizePhone=p=>p.replaceAll('ː','').replace(/^[rɻ]$/,'ɹ').replace(/^ɫ$/,'l').replace(/^s̪$/,'s').replace(/^t[̪ʰ]$/,'t').replace(/^kʰ$/,'k').replace(/^pʰ$/,'p');
export function practiceTarget(word){
 const pair=practicePairs.find(([a,b])=>word===a||word===b);
 const phone=pair?.[word===pair?.[0]?2:3]??'';
 return {phone,label:cues[phone]?.[0]??'目標音',tip:cues[phone]?.[1]??'先聽示範，再慢慢跟讀。'};
}
export function describeTargetPractice(row){
 const {phone:expected,label,tip}=practiceTarget(row.target);
 const pair=practicePairs.find(([a,b])=>row.target===a||row.target===b);
 const confidence=row.confidence,decoded=row.phones.map(normalizePhone);
 const valid=confidence?.length===decoded.length&&confidence.every(x=>Number.isFinite(x)&&x>=0&&x<=1);
 const tail=pair?pairEndings[pair[4]]:[];
 const a=row.alignment;
 const first=a?.aligned?.[0];
 const alignedHeard=first?normalizePhone(first.heard):'';
 // Allow skipping one leading breath/click token when CTC onset alignment
 // directly matches the second decoded phone before the word body.
 const onsetIdx=valid&&first&&first.expected===expected&&decoded.length>=3&&decoded[0]!==alignedHeard&&decoded[1]===alignedHeard&&confidence[1]>=alignmentThresholds.phonePeak?1:0;
 const heard=decoded[onsetIdx]??'';
 const onsetConf=valid?confidence[onsetIdx]:0;
 // Locate a plausible single-word attempt via an ordered partial rhyme.
 // One non-target phone may differ or be missed; multiple unrelated words,
 // silence and unsupported targets cannot be labelled as a successful onset.
 let anchors=0,cursor=onsetIdx+1;
 if(valid)for(const p of tail){
  const i=decoded.findIndex((x,i)=>i>=cursor&&x===p&&confidence[i]>=alignmentThresholds.phonePeak);
  if(i>=0){anchors++;cursor=i+1}
 }
 const bounded=Boolean(expected&&valid&&decoded.length-onsetIdx>=2&&
  !['otherWord','invalid','noSpeech','unsupported'].includes(a?.reason)&&!a?.carrier);
 const eligible=bounded&&decoded.length-onsetIdx<=tail.length+2;
 const plausible=eligible&&anchors>=Math.max(1,tail.length-1);
 const localAgrees=Boolean(first&&first.expected===expected&&alignedHeard===heard);
 const alternate=pair?.[row.target===pair?.[0]?3:2];
 const isPairSound=heard===expected||heard===alternate;
 const strict=plausible&&a?.reason==='evidence'&&
  ((a.decision==='match'&&heard===expected)||(a.decision==='contrast'&&heard===alternate));
 // Local confirmation requires the actual onset decoded phone and its
 // aligned onset to agree, plus the existing onset and contrast-margin
 // thresholds. A weak/wrong rhyme is not grounds to withhold this evidence.
 // No global fit/complete-rhyme requirement is used in this local judgement.
 const localStrong=eligible&&isPairSound&&localAgrees&&onsetConf>=alignmentThresholds.onsetPeak&&(
  heard===expected
   ? first.peak>=alignmentThresholds.onsetPeak&&a.margin>=alignmentThresholds.margin
   : a.winningOnsetPeak>=alignmentThresholds.onsetPeak&&a.margin<=-alignmentThresholds.margin
 );
 const strong=Boolean(localStrong||plausible&&isPairSound&&(!first||localAgrees)&&(strict||onsetIdx===0&&onset(row,heard)==='match'));
 const suggest=bounded&&decoded.length-onsetIdx<=tail.length+3&&(localAgrees||plausible&&!first)&&onsetConf>=alignmentThresholds.phonePeak;
 const tone=strong?(heard===expected?'match':'contrast'):'uncertain';
 const observed=suggest?heard:'';
 let adjustment=tip;
 if(observed==='t'&&expected==='θ')adjustment+=' 不要像 /t/ 一樣先堵住再放開氣流；把 th 的氣持續吹出來。';
 else if(observed==='s'&&expected==='θ')adjustment+=' 不要讓舌尖縮回牙齒後面，先拉長 th 的氣流再接後面的音。';
 else if(observed==='f'&&expected==='v')adjustment+=' 用手輕摸喉嚨：/f/ 只有氣流，/v/ 還要感覺到聲帶振動。先拉長 vvv 再接後面的音。';
 else if((observed==='b'||observed==='m')&&expected==='v')adjustment+=' 不要把雙唇閉起來；改用上門牙輕碰下唇，讓氣流帶著振動送出來。';
 else if(observed==='f'&&expected==='θ')adjustment+=' 不要像 /f/ 一樣用上門牙碰下嘴唇，改用舌尖與門牙送氣。';
 const otherSounds=eligible?(a?.aligned??[]).slice(1).filter(p=>p.expected!==normalizePhone(p.heard)&&
  decoded.some((x,i)=>i>onsetIdx&&x===normalizePhone(p.heard)&&confidence[i]>=alignmentThresholds.phonePeak))
  .map(p=>({expected:p.expected,heard:normalizePhone(p.heard)})):[];
 return {
  tone,
  title:tone==='match'?label+' 接近目標':observed&&observed!==expected?label+' 可能偏向 /'+observed+'/':observed===expected?'已聽到 '+label+' 的部分證據':'這次未能確認 '+label,
  message:tone==='match'?'這題只練習開頭 /'+expected+'/，已有匹配證據；不要求整個單字或口音完全相同。':observed&&observed!==expected?'模型在開頭聽到較像 /'+observed+'/ 的聲音，先調整 /'+expected+'/。這是發音提示，不是整字判錯。':observed===expected?'開頭有目標音的跡象，但尚不足以確認。保留這個嘴型，再自然地念一次。':'這次沒有足夠證據確認目標音，不代表你念錯。先練下面這個發音動作，或跳過稍後再練。',
  tip:tone==='match'?'維持剛才的嘴型與氣流，下一題繼續練。':adjustment+' 先單獨練 /'+expected+'/，再念 '+row.target+'。',
  phones:expected?[{expected,heard:observed||'?',tone}]:[],
  heard:row.phones.join(' ')||'未辨識到清楚音素',
  otherSounds
 };
}
// Coach copy is pedagogical, not another grading layer. Give one physical
// action at a time; the numerical/whole-word observations remain diagnostic.
const shortCues={
 'θ':'舌尖輕放門牙間，慢慢吹氣，再接下個音。',
 s:'舌尖留在門牙後，持續細細地吹氣。',
 'ɹ':'舌尖抬起但不要碰上顎，嘴唇稍收圓。',
 l:'舌尖碰上門牙後方，再把聲音接出去。',
 v:'上門牙輕碰下唇，用手摸喉嚨，感受振動。',
 w:'雙唇先收圓，再慢慢張開接到母音。'
};
export function practiceCoachCopy(word,feedback){
 const {phone}=practiceTarget(word);
 const part=phone==='θ'?'th':word[0]??'';
 const heard=feedback?.phones[0]?.heard;
 const cue=phone==='θ'&&heard==='t'?'不要先堵住氣流；舌尖輕放門牙間，持續吹氣。':
  phone==='θ'&&heard==='s'?'把舌尖往前移到兩排門牙間，拉長氣流。':
  phone==='θ'&&heard==='f'?'不要用下唇碰上門牙，改用舌尖送氣。':
  phone==='s'&&heard==='θ'?'把舌尖縮回上門牙後方，不要伸到牙齒之間。':
  phone==='s'&&heard==='t'?'不要把氣一下子放開，試著持續發出 s 的氣流。':
  phone==='v'&&heard==='f'?'手摸喉嚨，讓聲帶振動，拉長 v 的聲音。':
  phone==='v'&&(heard==='b'||heard==='m')?'不要把雙唇閉起來；改用上門牙輕碰下唇，讓氣流振動出來。':
  phone==='v'&&heard==='w'?'不要只把嘴唇噘圓；上門牙要輕碰下唇並振動聲帶。':
  phone==='w'&&heard==='v'?'牙齒不要碰到嘴唇；先把雙唇收圓，再滑向後面的母音。':
  phone==='ɹ'&&heard==='l'?'舌尖不要碰到牙齒後方；稍微往內抬起，嘴唇微收圓。':
  phone==='l'&&heard==='ɹ'?'舌尖要先確實頂到上門牙後方，再把聲音接出去。':
  shortCues[phone]??'先聽聲音，再跟著念。';
 const heading=feedback?.tone==='match'?'這個開頭音接近了！':
  heard===phone?'有聽到目標音的跡象，保持這個嘴型。':
  heard&&heard!=='?'?'剛剛聽起來較像 /'+heard+'/，試著調整一下。':'這次沒有聽清楚，我們再試一次。';
 return {part,cue,heading};
}
export function createPronunciationRound(queue=practicePairs.flatMap(([a,b])=>[a,b]),review=[]){
 return {queue:[...queue],index:0,review:[...review],attempts:[]};
}
export function addPronunciationAttempt(state,attempt){
 if(state.index>=state.queue.length||state.attempts.some(a=>a.sampleId===attempt.sampleId))return state;
 return {...state,attempts:[...state.attempts,attempt]};
}
export function advancePronunciationRound(state){
 const target=state.queue[state.index];if(!target)return state;
 const matched=state.attempts.at(-1)?.tone==='match';
 const review=state.review.filter(w=>w!==target);
 if(!matched)review.push(target);
 return {...state,index:state.index+1,review,attempts:[]};
}
