// Fictional, device-local progress only. Never store dialogue, personal facts or credentials.
export const EMPEROR_STORY_URL="/teacher/scenarios?story=emperor";
const KEY="koolo_emperor_story_v1";
type Copy={zh:string;en:string};
type Decision={line:string;meaning:string;result:Copy};
type Chapter={title:Copy;npc:Copy;intro:Copy;question:string;translation:string;goal:string;decisions:[Decision,Decision]};
export const emperorChapters:Chapter[]=[
 {title:{zh:"第一章・朕竟然是皇帝",en:"Chapter 1 · The unexpected emperor"},npc:{zh:"宰相・李文淵",en:"Chancellor Li"},intro:{zh:"昨晚你還在滑手機，醒來卻坐在龍椅上。大臣們跪了一地。宰相偷偷遞上一份空蕩蕩的國庫帳冊：城外正有數千人挨餓。將軍堅持加稅，宰相卻欲言又止。",en:"You fall asleep with your phone and wake on a throne. The chancellor shows you an almost empty treasury ledger. Thousands are hungry outside the city. The general demands higher taxes, but Li seems afraid to speak."},question:"Your Majesty, the treasury is almost empty. The people are starving. What should we do?",translation:"陛下，國庫幾乎空了，百姓正在挨餓。我們該怎麼辦？",goal:"Ask questions, make a suggestion and explain a reason.",decisions:[
 {line:"Let's investigate the missing money.",meaning:"先調查消失的錢。",result:{zh:"你命宰相暗查帳冊。當晚他發現一筆來路不明的軍餉，卻有人先一步撕走了證據。",en:"Li secretly audits the books. He finds a suspicious military payment, but someone tears out the evidence before he can secure it."}},
 {line:"Let's use the royal reserves to buy food.",meaning:"先用皇室儲備買糧。",result:{zh:"糧食送入城中，百姓歡呼。然而國庫更加吃緊，有人趁亂偷走了皇室帳冊。",en:"Food reaches the city and the people cheer. But the reserves shrink, and someone steals the royal ledger in the confusion."}}]},
 {title:{zh:"第二章・深夜密信",en:"Chapter 2 · The midnight letter"},npc:{zh:"侍衛・沈青",en:"Guard Shen"},intro:{zh:"深夜，御書房的燈被風吹熄。侍衛沈青悄悄來報：他看見一名蒙面人在庫房附近，還撿到半封密信。信上竟有前朝皇帝的印記。",en:"At midnight the study goes dark. Guard Shen reports a masked figure near the treasury and produces half a letter bearing the former emperor's seal."},question:"I saw someone near the treasury last night. Should I follow them, or should we question the officials first?",translation:"昨晚我看見有人在庫房附近。我該跟蹤他，還是先詢問官員？",goal:"Ask what happened in the past; compare two actions.",decisions:[
 {line:"Follow them, but stay out of sight.",meaning:"跟蹤他，但別被發現。",result:{zh:"沈青發現密道通往城外糧倉。裡面存著本應分給百姓的糧食，守門人卻拿出一枚皇室令牌。",en:"Shen finds a hidden passage to a granary full of relief food. The gatekeeper carries a royal token."}},
 {line:"Question the officials privately.",meaning:"私下詢問官員。",result:{zh:"一名小官坦承糧倉帳目造假，並交出皇室令牌的拓印。他聲稱自己只是奉命行事。",en:"A junior official admits the granary records were falsified and hands over an imprint of a royal token. He claims he was following orders."}}]},
 {title:{zh:"第三章・朝堂對質",en:"Chapter 3 · The confrontation"},npc:{zh:"將軍・趙烈",en:"General Zhao"},intro:{zh:"天亮後，你在朝堂攤開證物。趙將軍卻聲稱那枚令牌是偽造的，並要求你立刻結案。宰相沉默地望著你，整座大殿安靜得可怕。",en:"At dawn you present the evidence. General Zhao claims the token is forged and demands that you close the case. Li watches in silence; the court is painfully quiet."},question:"Your Majesty, this token proves nothing. Why should I accept an independent investigation?",translation:"陛下，這枚令牌證明不了什麼。我為何要接受獨立調查？",goal:"Disagree respectfully, give evidence and persuade.",decisions:[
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
