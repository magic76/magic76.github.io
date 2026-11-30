// Original practice text; broad General American IPA, not a voice-specific transcription.
export type PronunciationGroup="ipa"|"pair"|"stress"|"shadow";
export type PronunciationDrill={group:PronunciationGroup;id:string;focus:string;firstLabel:string;firstText:string;secondLabel:string;secondText:string;tipZh:string;tipEn:string};
export const PRONUNCIATION_GROUPS=["ipa","pair","stress","shadow"] as const;
const rows:readonly (readonly [PronunciationGroup,string,string,string,string,string,string,string,string])[]=[
 [
  "ipa",
  "vowel-i",
  "/i/",
  "/i/ · see",
  "see",
  "/i/ · green",
  "green",
  "舌位高且靠前，嘴角略向兩側。",
  "Keep the tongue high and forward, with lips slightly spread."
 ],
 [
  "ipa",
  "vowel-ae",
  "/æ/",
  "/æ/ · cat",
  "cat",
  "/æ/ · map",
  "map",
  "嘴張較大，舌頭靠前。",
  "Open the jaw and keep the tongue forward."
 ],
 [
  "ipa",
  "th-voiceless",
  "/θ/",
  "/θ/ · think",
  "think",
  "/θ/ · bath",
  "bath",
  "舌尖輕靠上下齒之間，送氣不振動聲帶。",
  "Let air pass between the tongue tip and teeth without voicing."
 ],
 [
  "ipa",
  "th-voiced",
  "/ð/",
  "/ð/ · this",
  "this",
  "/ð/ · they",
  "they",
  "舌尖位置類似 /θ/，但聲帶振動。",
  "Use the same tongue position as /θ/ with voicing."
 ],
 [
  "ipa",
  "schwa",
  "/ə/",
  "/ə/ · about",
  "about",
  "/ə/ · banana",
  "banana",
  "注意 about 第一音節和 banana 首尾的弱讀。",
  "Notice the weak first syllable of about and the first and last syllables of banana."
 ],
 [
  "ipa",
  "ng",
  "/ŋ/",
  "/ŋ/ · sing",
  "sing",
  "/ŋ/ · long",
  "long",
  "舌後部接觸軟顎，氣流經鼻；詞尾不用加 /g/。",
  "Raise the back of the tongue and let air through the nose; do not add /g/."
 ],
 [
  "pair",
  "ship-sheep",
  "/ɪ/ — /i/",
  "ship /ʃɪp/",
  "ship",
  "sheep /ʃip/",
  "sheep",
  "比較舌位與母音音質，不只比較長短。",
  "Compare vowel quality and tongue position, not just duration."
 ],
 [
  "pair",
  "full-fool",
  "/ʊ/ — /u/",
  "full /fʊl/",
  "full",
  "fool /ful/",
  "fool",
  "兩者皆為後母音，注意舌位和唇形差異。",
  "Listen for the difference in tongue position and lip shape."
 ],
 [
  "pair",
  "bed-bad",
  "/ɛ/ — /æ/",
  "bed /bɛd/",
  "bed",
  "bad /bæd/",
  "bad",
  "bad 的下顎通常比 bed 張得更開。",
  "Open the jaw more for bad than bed."
 ],
 [
  "pair",
  "rice-lice",
  "/ɹ/ — /l/",
  "rice /ɹaɪs/",
  "rice",
  "lice /laɪs/",
  "lice",
  "/l/ 舌尖接觸齒齦；/ɹ/ 不必接觸。",
  "For /l/ touch the alveolar ridge; for /ɹ/ avoid that contact."
 ],
 [
  "pair",
  "fan-van",
  "/f/ — /v/",
  "fan /fæn/",
  "fan",
  "van /væn/",
  "van",
  "上齒輕靠下唇，/v/ 加入聲帶振動。",
  "Touch upper teeth to lower lip; add voicing for /v/."
 ],
 [
  "pair",
  "thin-sin",
  "/θ/ — /s/",
  "thin /θɪn/",
  "thin",
  "sin /sɪn/",
  "sin",
  "/θ/ 舌尖靠齒，/s/ 舌尖靠近齒齦。",
  "Contrast the dental /θ/ with the alveolar /s/."
 ],
 [
  "stress",
  "table",
  "第一音節 · First syllable",
  "TA-ble /ˈteɪbəl/",
  "table",
  "The table is ready.",
  "The table is ready.",
  "把第一音節念得較突出，第二音節放輕。",
  "Make the first syllable prominent and the second weaker."
 ],
 [
  "stress",
  "hotel",
  "第二音節 · Second syllable",
  "ho-TEL /hoʊˈtɛl/",
  "hotel",
  "Our hotel is nearby.",
  "Our hotel is nearby.",
  "重音在第二音節，不是第一音節。",
  "Stress the second syllable, not the first."
 ],
 [
  "stress",
  "computer",
  "第二音節 · Second syllable",
  "com-PU-ter /kəmˈpjutɚ/",
  "computer",
  "My computer is new.",
  "My computer is new.",
  "第一音節弱讀，第二音節突出。",
  "Reduce the first syllable and emphasize the second."
 ],
 [
  "stress",
  "important",
  "第二音節 · Second syllable",
  "im-POR-tant /ɪmˈpɔɹtənt/",
  "important",
  "This is important.",
  "This is important.",
  "第二音節突出，末尾不必逐字母念。",
  "Stress the second syllable and keep the ending weak."
 ],
 [
  "stress",
  "beautiful",
  "第一音節 · First syllable",
  "BEAU-ti-ful /ˈbjutəfəl/",
  "beautiful",
  "It is a beautiful day.",
  "It is a beautiful day.",
  "首音節突出，其餘音節保持自然弱讀。",
  "Stress the first syllable and reduce the others naturally."
 ],
 [
  "stress",
  "information",
  "第三音節 · Third syllable",
  "in-for-MA-tion /ˌɪnfɚˈmeɪʃən/",
  "information",
  "I need more information.",
  "I need more information.",
  "主要重音落在 MA，末尾 tion 較弱。",
  "Place primary stress on MA and reduce the final syllable."
 ],
 [
  "shadow",
  "coffee",
  "節奏 · Rhythm",
  "Could I have some coffee?",
  "Could I have some coffee?",
  "could I HAVE some COFfee?",
  "Could I have some coffee?",
  "先聽完整句，再跟讀；HAVE、COF 可作為自然節奏提示。",
  "Listen, then repeat; HAVE and COF are possible prominence cues."
 ],
 [
  "shadow",
  "station",
  "分組 · Phrasing",
  "Where is the nearest station?",
  "Where is the nearest station?",
  "Where is / the nearest station?",
  "Where is the nearest station?",
  "斜線是意群提示，不必刻意停頓。",
  "The slash marks a practice chunk, not a required pause."
 ],
 [
  "shadow",
  "weekend",
  "連音 · Linking",
  "What are you doing this weekend?",
  "What are you doing this weekend?",
  "What are you doing / this WEEKend?",
  "What are you doing this weekend?",
  "先慢速跟讀，再試著連續自然地念。",
  "Repeat slowly, then try the whole sentence smoothly."
 ],
 [
  "shadow",
  "meeting",
  "重音 · Prominence",
  "Let's move the meeting to Friday.",
  "Let's move the meeting to Friday.",
  "Let's move the MEETing / to FRIday.",
  "Let's move the meeting to Friday.",
  "把 meeting 和 Friday 當作示範重音，語境不同可改變。",
  "Meeting and Friday are example focus words; context can change prominence."
 ],
 [
  "shadow",
  "help",
  "弱讀 · Reduction",
  "I can help you with that.",
  "I can help you with that.",
  "I can HELP you / with THAT.",
  "I can help you with that.",
  "非強調的 can 可弱讀；不要強迫每個字等長。",
  "Unstressed can may be reduced; avoid equal stress on every word."
 ],
 [
  "shadow",
  "clarify",
  "意群 · Thought groups",
  "Could you explain what you mean?",
  "Could you explain what you mean?",
  "Could you explain / what you MEAN?",
  "Could you explain what you mean?",
  "先分意群練習，再完整跟讀；語調可依語境調整。",
  "Practice in chunks, then repeat the full sentence; intonation depends on context."
 ]
];
export const PRONUNCIATION_DRILLS:readonly PronunciationDrill[]=rows.map(([group,id,focus,firstLabel,firstText,secondLabel,secondText,tipZh,tipEn])=>({group,id,focus,firstLabel,firstText,secondLabel,secondText,tipZh,tipEn}));
export function pronunciationDrills(group:PronunciationGroup){return PRONUNCIATION_DRILLS.filter(drill=>drill.group===group)}
