// Fictional, device-local progress only. Never store dialogue, personal facts or credentials.
export const EMPEROR_STORY_URL="/teacher/scenarios?story=emperor";
const KEY="koolo_emperor_story_v1";
type Copy={zh:string;en:string};
type Decision={line:string;meaning:string;result:Copy};
type Chapter={title:Copy;npc:Copy;intro:Copy;question:string;translation:string;goal:string;decisions:[Decision,Decision]};
export const emperorChapters:Chapter[]=[
 {title:{zh:"第一章・朕竟然是皇帝",en:"Chapter 1 · The unexpected emperor"},npc:{zh:"宰相・李文淵",en:"Chancellor Li"},intro:{zh:"昨晚你還在滑手機，醒來時，耳邊卻響起一聲萬歲。你低頭看見龍袍，眼前是一座陌生的大殿。數十名官員跪在地上，沒有人敢抬頭。你不敢開口，怕他們發現你根本不知道自己是誰。\n\n退朝前，宰相李文淵偷偷遞來一冊帳簿。城外災民已等了三天，糧倉仍未開放。偏偏國庫所剩無幾，軍中卻在催討餉銀。趙將軍要求加稅，宰相似乎另有隱情。\n\n你翻到最後一頁，上面竟有被人刻意刮掉的印章。宰相朝殿外望了一眼，低聲詢問你的決定。",en:"You fall asleep with your phone and wake to a cry of long live the emperor. A dragon robe covers your body, and dozens of officials kneel before a throne you have never seen. You dare not speak too freely, afraid they will discover you have no idea who you are.\n\nBefore court ends, Chancellor Li slips you a ledger. Hungry families have waited three days outside the city, the granaries remain shut, and the army is demanding pay. General Zhao wants higher taxes. Li seems to know more than he can say.\n\nOn the last page, someone has scraped away a seal. Li glances at the door and quietly asks for your decision."},question:"Your Majesty, should we investigate the missing money or buy food for the people?",translation:"陛下，我們應該調查失蹤的錢，還是先為百姓買糧？",goal:"Ask questions, make a suggestion and explain a reason.",decisions:[
 {line:"Let's investigate the missing money.",meaning:"先調查消失的錢。",result:{zh:"你命宰相暗查帳冊。當晚他發現一筆來路不明的軍餉，卻有人先一步撕走了證據。",en:"Li secretly audits the books. He finds a suspicious military payment, but someone tears out the evidence before he can secure it."}},
 {line:"Let's use the royal reserves to buy food.",meaning:"先用皇室儲備買糧。",result:{zh:"糧食送入城中，百姓歡呼。然而國庫更加吃緊，有人趁亂偷走了皇室帳冊。",en:"Food reaches the city and the people cheer. But the reserves shrink, and someone steals the royal ledger in the confusion."}}]},
 {title:{zh:"第二章・深夜密信",en:"Chapter 2 · The midnight letter"},npc:{zh:"侍衛・沈青",en:"Guard Shen"},intro:{zh:"深夜，你獨自在御書房整理白天的線索。窗外忽然傳來三聲輕響，燈火被風吹熄。你正準備喚人，侍衛沈青已從側門閃了進來。\n\n他說，有人趁夜溜進庫房，在地上留下半封被撕破的密信。信紙不新，卻有先帝專用的印記。更奇怪的是，信中提及的日期竟是你穿越前一晚。\n\n沈青把密信交給你，告訴你嫌疑人尚未走遠，但值守的官員也可能知道真相。他等待你的指示。",en:"At midnight you sort the day's clues in your study. Three quiet knocks break the silence, and a gust puts out the lamps. Guard Shen slips in through a side door before you can call for help.\n\nSomeone has entered the treasury and dropped half a torn letter. Its paper is old, but the seal belongs to the former emperor. Stranger still, the date on the letter is the night before you arrived in this world.\n\nShen gives you the letter. The suspect has not gone far, but the officials on duty may also know the truth. He waits for your instructions."},question:"Your Majesty, should I follow the suspect or question the officials?",translation:"陛下，我該跟蹤嫌疑人，還是先詢問官員？",goal:"Ask what happened in the past; compare two actions.",decisions:[
 {line:"Follow them, but stay out of sight.",meaning:"跟蹤他，但別被發現。",result:{zh:"沈青發現密道通往城外糧倉。裡面存著本應分給百姓的糧食，守門人卻拿出一枚皇室令牌。",en:"Shen finds a hidden passage to a granary full of relief food. The gatekeeper carries a royal token."}},
 {line:"Question the officials privately.",meaning:"私下詢問官員。",result:{zh:"一名小官坦承糧倉帳目造假，並交出皇室令牌的拓印。他聲稱自己只是奉命行事。",en:"A junior official admits the granary records were falsified and hands over an imprint of a royal token. He claims he was following orders."}}]},
 {title:{zh:"第三章・朝堂對質",en:"Chapter 3 · The confrontation"},npc:{zh:"將軍・趙烈",en:"General Zhao"},intro:{zh:"天亮後，消息已傳遍京城：糧倉藏有原本應分給災民的糧食。宮門外聚滿百姓，殿內的大臣卻分成兩派，誰也不願先站出來。\n\n你將證物攤在龍案上。趙將軍只看了一眼，便稱令牌是偽造的，甚至要求你追究揭露此事的人。你注意到，平日與他交好的幾名大臣今天全都低著頭。\n\n宰相沉默地望著你。這不是普通的賑災案件，你的決定會改變整個朝廷對你的態度。將軍終於走上前，要求你當眾說明。",en:"At dawn word spreads across the capital: a hidden granary holds food intended for hungry families. Crowds gather outside the palace, while the officials inside split into two camps. Nobody wants to speak first.\n\nYou lay the evidence on your desk. General Zhao glances at the token, calls it a forgery, and demands punishment for whoever exposed the case. Several of his usual allies stare at the floor.\n\nLi watches you in silence. This is no ordinary relief dispute; your decision will change how the court sees you. Zhao steps forward and asks you to explain your decision."},question:"Your Majesty, should we investigate the case or release the grain and tell the people?",translation:"陛下，我們應該調查此案，還是發放糧食並告訴百姓真相？",goal:"Disagree respectfully, give evidence and persuade.",decisions:[
 {line:"We need a fair investigation before deciding.",meaning:"我們應該公正調查後再決定。",result:{zh:"你成立獨立調查，糧倉重新開放。將軍被迫退讓，但密信最後一行仍未解開：皇帝不是真正的皇帝。",en:"You authorize a fair inquiry and reopen the granary. Zhao backs down, but the final line of the letter remains unexplained: the emperor is not the real emperor."}},
 {line:"Release the grain and explain everything to the people.",meaning:"發放糧食，並向百姓解釋一切。",result:{zh:"你公開糧倉真相，民心回升，將軍卻突然請辭。當夜，一封新密信出現在枕邊：有人知道你不是原來的皇帝。",en:"You reveal the truth and public trust rises, but Zhao suddenly resigns. That night a letter appears beside your pillow: someone knows you are not the original emperor."}}]}
];
// Natural, audible commitments distinguish a final decree from an ordinary reply.
const decreeConfirmations=[
 ["I will investigate the missing money, Your Majesty.","I will use the royal reserves to buy food, Your Majesty."],
 ["I will follow the suspect, Your Majesty.","I will question the officials privately, Your Majesty."],
 ["I will accept an independent investigation, Your Majesty.","I will release the grain and inform the people, Your Majesty."]
] as const;
type Exchange={input?:string;output?:string};
const speechKey=(text:string)=>text.toLowerCase().replace(/[^a-z0-9]+/g," ").trim();
export type EmperorProgress={choices:number[];ready:boolean};
export function normalizeEmperorProgress(value:unknown):EmperorProgress{
 if(!value||typeof value!=="object")return {choices:[],ready:false};
 const raw=value as Partial<EmperorProgress>;
 if(!Array.isArray(raw.choices)||raw.choices.length>emperorChapters.length||raw.choices.some(c=>c!==0&&c!==1))return {choices:[],ready:false};
 return {choices:[...raw.choices],ready:raw.choices.length<emperorChapters.length&&raw.ready===true};
}
export function readEmperorProgress():EmperorProgress{
 try{return normalizeEmperorProgress(JSON.parse(localStorage.getItem(KEY)||"null"))}catch{return {choices:[],ready:false}}
}
export function saveEmperorProgress(progress:EmperorProgress):boolean{
 try{localStorage.setItem(KEY,JSON.stringify(normalizeEmperorProgress(progress)));return true}catch{return false}
}
export function advanceEmperor(progress:EmperorProgress,choice:number):EmperorProgress{
 if(!progress.ready||progress.choices.length>=emperorChapters.length||(choice!==0&&choice!==1))return progress;
 return {choices:[...progress.choices,choice],ready:false};
}
export function emperorHasExchange(turns:readonly {input?:string;output?:string}[]){
 return turns.some(turn=>Boolean(turn.input?.trim()&&/[a-z]/i.test(turn.input)&&turn.output?.trim()));
}
export function markEmperorExchange(progress:EmperorProgress,turns:readonly {input?:string;output?:string}[]){
 if(progress.ready||!emperorHasExchange(turns))return;
 const current=readEmperorProgress();
 if(current.choices.join(",")===progress.choices.join(",")&&current.choices.length<emperorChapters.length&&!current.ready)saveEmperorProgress({...current,ready:true});
}
/** Only the latest completed exchange may establish a decree. An opening,
 * partial caption, old chapter, or ambiguous response cannot advance the story. */
export function emperorConfirmedChoice(progress:EmperorProgress,turns:readonly Exchange[]):number|null{
 const confirmations=decreeConfirmations[progress.choices.length];
 const last=turns.at(-1);
 if(!confirmations||!last||!emperorHasExchange([last]))return null;
 const answer=speechKey(last.output||"");
 const matches=confirmations.map((line,index)=>({key:speechKey(line),index})).filter(({key})=>(" "+answer+" ").includes(" "+key+" "));
 if(matches.length!==1)return null;
 const {key,index}=matches[0];
 return answer===key||answer.endsWith(" "+key)?index:null;
}
export function finishEmperorExchange(progress:EmperorProgress,turns:readonly Exchange[]):boolean{
 const current=readEmperorProgress();
 if(current.choices.join(",")!==progress.choices.join(",")||!emperorHasExchange(turns)||current.choices.length>=emperorChapters.length)return false;
 const choice=emperorConfirmedChoice(current,turns);
 const ready={...current,ready:true};
 return saveEmperorProgress(choice===null?ready:advanceEmperor(ready,choice));
}
export function emperorContext(progress:EmperorProgress){
 const chapter=emperorChapters[progress.choices.length];
 if(!chapter)return null;
 const history=progress.choices.map((choice,index)=>emperorChapters[index].decisions[choice].result.en).join(" ");
 return {chapter,history,progress};
}
export function emperorPolicy(context:NonNullable<ReturnType<typeof emperorContext>>,level:string){
 return ["[FICTIONAL EMPEROR STORY — immersive roleplay, not tutoring]", "You are only "+context.chapter.npc.en+", speaking English to the player, a fictional emperor. Stay in character; do not narrate in Chinese or mention learning instructions. Match "+(level==="auto"?"A2":level)+" English. Ask one short question at a time; wait for an actual reply. React to the player's meaning, ask for reasons or clarification, and never fabricate their answer. If they struggle, simplify the question. Do not give unsolicited grammar corrections. Do not choose for the player or invent future chapters. Discuss the dilemma, then obtain an explicit final decision in English. Questions, tentative ideas, sample answers, and requests for hints are not decrees. If unclear, ask whether the player really wants to issue the order. If the player requests a different action, explore it in character but ask which supported order they want to pursue; never falsely claim a choice. Once the player clearly decides, briefly acknowledge the consequence and finish your response with exactly the matching natural English commitment below. Use only one commitment, never quote it as a suggestion, and do not ask another question after it. No real-world claims.", "Previous fictional consequences: "+context.history,"Current setting: "+context.chapter.intro.en,"Private speaking goal: "+context.chapter.goal,"Opening question: "+context.chapter.question,"Supported decrees and exact final spoken commitments: "+context.chapter.decisions.map((d,i)=>d.line+" => "+decreeConfirmations[context.progress.choices.length][i]).join(" | ")].join("\n");
}

/** A novel beat uses the same world, decisions and commitments as the legacy call,
 * but never requests an extended speaking exercise. */
export function emperorBeatPolicy(context:NonNullable<ReturnType<typeof emperorContext>>,level:string){
 return emperorPolicy(context,level)+"\n[ONE-SENTENCE NOVEL BEAT — overrides any prior discussion instructions] Ask the opening question once, exactly as written. One short English answer from the player is enough; accept simple words and imperfect grammar if the intended supported decree is clear. Do not ask for a reason, a repeat, another sentence, or a second confirmation. After the player's one reply, say only the matching exact commitment when clear. If the reply is a question, unclear, or outside the supported decrees, give one short neutral sentence without either commitment. Then stop speaking and wait. The app handles the story result, not the NPC.";
}
