// Whole-word pronunciation coaching for arbitrary English IPA words.
// Uses per-phone CTC alignment evidence; focuses the learner on one concrete
// adjustment at a time while displaying every phoneme's status across the word.
import {practicePairs,pairEndings} from '../../../tools/phoneme-lab/phones.mjs';
import {parseIpaPhones} from '../../../tools/phoneme-lab/alignment.mjs';

const EXTRA_IPA={
 comfortable:'/ˈkʌmfətəbəl/',
 vegetable:'/ˈvɛdʒtəbəl/',
 hospital:'/ˈhɑspɪtəl/',
 pronunciation:'/pɹəˌnʌnsiˈeɪʃən/',
 strawberry:'/ˈstɹɔˌbɛɹi/',
 restaurant:'/ˈɹɛstəˌɹɑnt/',
 chocolate:'/ˈtʃɔklət/',
 temperature:'/ˈtɛmpɹətʃɚ/',
 environment:'/ɪnˈvaɪɹənmənt/',
 schedule:'/ˈskɛdʒuəl/',
 world:'/wɚld/',
 girl:'/ɡɚl/',
 three:'/θɹi/',
 through:'/θɹu/',
 very:'/ˈvɛɹi/',
 water:'/ˈwɑtɚ/'
};

export function lookupWordPhones(word,dictionary){
 const key=String(word||'').trim().toLowerCase();
 if(!key)return null;
 const dictIpa=dictionary?.[key]??EXTRA_IPA[key];
 if(dictIpa){
  const phones=parseIpaPhones(dictIpa);
  if(phones.length)return {word:key,ipa:dictIpa,phones};
 }
 const pair=practicePairs.find(([a,b])=>a===key||b===key);
 if(pair){
  const onset=key===pair[0]?pair[2]:pair[3];
  const phones=[onset,...pairEndings[pair[4]]];
  return {word:key,ipa:'/'+phones.join('')+'/',phones};
 }
 return null;
}

const PHONE_CUES={
 'θ':'舌尖輕放在上下門牙之間，持續送氣不要振動聲帶。',
 'ð':'舌尖輕放在上下門牙之間，同時讓聲帶振動送氣。',
 s:'舌尖留在上門牙後方留細縫送氣，不要伸到牙齒間。',
 z:'舌尖留在上門牙後方送氣，同時讓聲帶振動。',
 'ʃ':'嘴唇稍微往前噘起，舌面抬向硬顎送氣（像「噓」）。',
 'ʒ':'嘴型和 /ʃ/ 相同，但要讓聲帶振動。',
 'tʃ':'舌尖先輕貼上齒齦擋氣，再迅速放開成 /ʃ/ 的氣流。',
 'dʒ':'動作和 /tʃ/ 相同，但放開時要加上聲帶振動。',
 f:'上門牙輕碰下唇送氣，聲帶不振動。',
 v:'上門牙輕碰下唇並讓聲帶振動，不要把雙唇閉起來。',
 w:'雙唇先收圓往前，再滑向後面的母音，牙齒不碰嘴唇。',
 'ɹ':'舌尖稍微往內抬起但不碰上顎，嘴唇微微收圓。',
 l:'舌尖確實頂到上門牙後方的齒齦，讓氣流從兩側出去。',
 p:'雙唇閉緊蓄氣再輕輕爆開，聲帶不振動。',
 b:'雙唇閉緊再放開，同時讓聲帶振動。',
 t:'舌尖輕頂上齒齦再俐落放開，送氣清楚。',
 d:'舌尖輕頂上齒齦並帶聲帶振動再放開。',
 k:'舌根輕頂軟顎再俐落送氣放開。',
 'ɡ':'舌根輕頂軟顎並帶聲帶振動再放開。',
 m:'雙唇閉合，讓聲音從鼻腔共鳴出來。',
 n:'舌尖頂住上齒齦，讓聲音從鼻腔出來。',
 'ŋ':'舌根頂住軟顎（像「昂」的尾音），舌尖不要往上頂。',
 h:'嘴巴微張，直接從喉嚨輕輕呼氣。',
 j:'舌面中段靠近硬顎，快速滑向後面的母音。',
 i:'嘴角往兩側拉開，長而緊的「衣」音。',
 'ɪ':'嘴型比 /i/ 放鬆一點、下巴微降，短促乾淨。',
 e:'嘴微張，舌位在 /ɪ/ 和 /ɛ/ 之間。',
 'ɛ':'嘴巴張開約一指寬，放鬆發出短「耶」音。',
 'æ':'下巴明顯往下拉開、嘴角微張，發出飽滿的「蝴蝶音」。',
 'ɑ':'嘴巴張大、舌頭放平放低，發出開闊的「阿」音。',
 'ɔ':'嘴唇微微收圓、舌根略往後，發出圓潤的「喔」音。',
 'ʊ':'嘴唇微圓但不必太緊，短促放鬆的「屋」音。',
 u:'雙唇確實收圓往前，發出長而集中的「烏」音。',
 'ʌ':'嘴巴自然微張放鬆，短促清楚地從中央發音。',
 'ə':'非重音節，放輕放短自然帶過即可。',
 'ɚ':'舌尖微捲不碰上顎，發出帶捲舌色彩的央母音。',
 'aɪ':'從張大的 /a/ 順暢滑向收緊的 /ɪ/，兩段都要出來。',
 'aʊ':'從張大的 /a/ 順暢滑向收圓的 /ʊ/。',
 'eɪ':'從 /e/ 順暢滑向 /ɪ/，尾端嘴角微收不要唸成單母音。',
 'oʊ':'從 /o/ 順暢滑向收圓的 /ʊ/，結尾記得收唇。',
 'ɔɪ':'從圓唇的 /ɔ/ 順暢滑向 /ɪ/。'
};

const VOWELS=new Set(['i','ɪ','e','ɛ','æ','ɑ','ɔ','ʊ','u','ʌ','ə','ɚ','aɪ','aʊ','eɪ','oʊ','ɔɪ']);
const PAIR_SPECIFIC={
 'θ>s':'把舌尖往前移到兩排門牙間，拉長氣流。',
 'θ>t':'不要先堵住氣流；舌尖輕放門牙間，持續吹氣。',
 'θ>f':'不要用下唇碰上門牙，改用舌尖與門牙送氣。',
 's>θ':'把舌尖縮回上門牙後方，不要伸到牙齒之間。',
 'v>f':'手摸喉嚨，讓聲帶振動，拉長 /v/ 的聲音。',
 'v>b':'不要把雙唇閉起來；改用上門牙輕碰下唇振動送氣。',
 'v>m':'不要閉唇鼻音；改用上門牙輕碰下唇振動送氣。',
 'v>w':'不要只把嘴唇噘圓；上門牙要輕碰下唇並振動聲帶。',
 'w>v':'牙齒不要碰到嘴唇；先把雙唇收圓再滑向母音。',
 'ɹ>l':'舌尖不要碰到牙齒後方；稍微往內抬起，嘴唇微收圓。',
 'l>ɹ':'舌尖要先確實頂到上門牙後方，再把聲音接出去。',
 'æ>ɛ':'把下巴再多拉開一點，嘴型比 /ɛ/ 更開更扁。',
 'ɪ>i':'嘴角不要拉那麼緊，放鬆一點、唸得更短促。',
 'i>ɪ':'嘴角再往兩側拉開一點，把長音拉滿。',
 'n>ŋ':'結尾舌尖要頂到上門牙後方，不要用舌根收尾。',
 'ŋ>n':'結尾舌尖放低，用舌根頂住軟顎共鳴。'
};

export function describeWholeWord(word,wordAlignment){
 if(!wordAlignment||wordAlignment.status!=='ok'||!wordAlignment.aligned?.length){
  return {
   tone:'uncertain',
   headline:'這次沒有聽清楚，再試一次。',
   tip:'找安靜處，按錄音後停半秒再清楚唸出整個單字 '+word+'。',
   tiles:[],
   focus:null,
   goodCount:0,
   totalCount:0
  };
 }
 const tiles=wordAlignment.aligned.map((phone,index,arr)=>{
  const same=phone.expected===phone.heard;
  const isWeakVowel=phone.expected==='ə'||phone.expected==='ɪ';
  const goodPeak=isWeakVowel?0.3:0.45;
  const good=same&&(phone.peak>=goodPeak||(phone.peak>=0.28&&phone.gop>=-1.2));
  const weak=!good&&(same&&phone.peak>=0.15||phone.peak>=0.25);
  const status=good?'good':weak?'weak':'mismatch';
  const isFinal=index===arr.length-1;
  const isMissing=phone.peak<0.12;
  return {
   expected:phone.expected,
   heard:phone.heard,
   peak:phone.peak,
   gop:phone.gop,
   status,
   isFinal,
   isMissing,
   isVowel:VOWELS.has(phone.expected)
  };
 });
 const goodCount=tiles.filter(t=>t.status==='good').length;
 const totalCount=tiles.length;
 const issues=tiles.filter(t=>t.status!=='good');
 if(!issues.length||issues.every(t=>t.expected==='ə')){
  return {
   tone:'match',
   headline:'整字 '+totalCount+' 個音素都滿清楚的！',
   tip:'保持這個節奏和清晰度，可以再自然唸一次 '+word+' 或換下一個字。',
   tiles,
   focus:null,
   goodCount:issues.length?totalCount:goodCount,
   totalCount
  };
 }
 // Pick the single highest-impact phoneme to coach:
 // consonant mismatch > missing final consonant > weak consonant > vowel issue > schwa.
 const priority=tile=>{
  if(tile.expected==='ə')return 0.5;
  if(tile.status==='mismatch'&&!tile.isVowel)return 4;
  if(tile.isFinal&&tile.isMissing)return 3.5;
  if(!tile.isVowel)return 3;
  if(tile.status==='mismatch')return 2;
  return 1;
 };
 const focus=[...issues].sort((a,b)=>priority(b)-priority(a)||a.peak-b.peak)[0];
 const specific=PAIR_SPECIFIC[focus.expected+'>'+focus.heard];
 let tip=specific??PHONE_CUES[focus.expected]??('放慢速度，把 /'+focus.expected+'/ 唸清楚。');
 if(focus.isFinal&&focus.isMissing&&!focus.isVowel){
  tip='字尾的 /'+focus.expected+'/ 有點被吞掉了：'+tip;
 }
 const ratio=goodCount/totalCount;
 const headline=ratio>=0.6
  ?'大部分音素不錯（'+goodCount+'/'+totalCount+'），重點調整 /'+focus.expected+'/ 就更清楚。'
  :focus.heard!==focus.expected&&!focus.isMissing
   ?'/'+focus.expected+'/ 聽起來較像 /'+focus.heard+'/，先從這個音開始調。'
   :'先把 /'+focus.expected+'/ 唸清楚，再連起整個單字。';
 return {
  tone:ratio>=0.6?'partial':'uncertain',
  headline,
  tip,
  tiles,
  focus,
  goodCount,
  totalCount
 };
}
