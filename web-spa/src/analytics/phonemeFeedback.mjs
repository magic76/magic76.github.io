// Presentation only: the acoustic judge and exported observations stay unchanged.
import {onset,pairs} from '../../../tools/phoneme-lab/phones.mjs';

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
 const pair=pairs.find(([a,b])=>row.target===a||row.target===b);
 if(!pair)return {tone:'uncertain',title:'尚未支援對比判斷',wordCheck:'此單字無對比規則',expected:'目前只測五組對比詞的開頭音',heard:row.phones.length?'有辨識到音素，詳見下方資料':'沒有辨識到音素',issue:'這個單字或句子沒有設計對比規則，不能判定發音正誤。',practice:'先試 think / sink、right / light 等支援的單字。'};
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
 return {tone:'uncertain',title:'這次還不能判定',wordCheck:'尚未確認',expected,heard:hasTail?'模型有辨識到像 '+tails[rhyme]+' 的尾音，開頭尚未確認':row.phones.length?'有辨識到一些聲音，但無法確認完整單字':'沒有辨識到清楚的音素',issue:'可能是開頭音不明確、其他聲音混入，或模型辨識不穩定。這不代表你唸錯。',practice:'找安靜的地方，按錄音後稍等一下再清楚唸出單字。'+practice};
}
