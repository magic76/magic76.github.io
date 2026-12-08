import type {NewsLevel,NewsLesson} from "./newsData";
export type SkillCategory="prefix"|"root"|"suffix"|"contrast"|"grammar"|"expression"|"reading";
export type SkillArticle={id:string;category:SkillCategory;level:NewsLevel;title:string;titleZh:string;explanation:string;explanationZh:string;caution:string;cautionZh:string;examples:readonly (readonly [string,string,string,string])[];question:string;answer:string;discussion:string};
const english:readonly SkillArticle[]=[
  {
    "id": "prefix-re",
    "category": "prefix",
    "level": "A2",
    "title": "re-: do it again",
    "titleZh": "re-：再做一次",
    "explanation": "Many words use re- to mean again or back. Start with a familiar verb and add re- to express doing it again. For example, reread means read again, and rebuild means build again.",
    "explanationZh": "re- 常表示「再次」或「回到」。先找到熟悉的動詞，再看加上 re- 後是否表示重新做一次。",
    "caution": "Not every word beginning with re has this prefix; real and ready do not mean doing something again.",
    "cautionZh": "不是每個 re 開頭的字都含有這個字首，例如 real、ready。",
    "examples": [
      [
        "rewrite",
        "重寫",
        "Please rewrite this sentence.",
        "請重寫這個句子。"
      ],
      [
        "reread",
        "再讀一次",
        "I reread the message.",
        "我再讀了一次訊息。"
      ],
      [
        "rebuild",
        "重建",
        "They will rebuild the bridge.",
        "他們將重建這座橋。"
      ],
      [
        "reuse",
        "重複使用",
        "We can reuse this bag.",
        "我們可以重複使用這個袋子。"
      ]
    ],
    "question": "What word means to write again?",
    "answer": "rewrite",
    "discussion": "When do you reread something?"
  },
  {
    "id": "root-port",
    "category": "root",
    "level": "B1",
    "title": "port: carry or bring",
    "titleZh": "port：搬運、攜帶",
    "explanation": "The Latin root port means carry. Transport carries things across places; import brings goods in, and export sends them out. A root is a clue to meaning, not a complete definition.",
    "explanationZh": "拉丁字根 port 有「攜帶、運送」之意。transport 是運輸，import 是輸入，export 是輸出。遇到新字時可先找字根，再用上下文確認。",
    "caution": "The word port can also mean a harbor or a computer connection; do not assume every use means carry.",
    "cautionZh": "port 本身也可能指港口或電腦連接埠，不要只靠字根判斷。",
    "examples": [
      [
        "transport",
        "運輸",
        "Trucks transport food.",
        "卡車運送食物。"
      ],
      [
        "import",
        "進口",
        "They import coffee.",
        "他們進口咖啡。"
      ],
      [
        "export",
        "出口",
        "The company exports tea.",
        "這家公司出口茶葉。"
      ],
      [
        "portable",
        "可攜帶的",
        "This speaker is portable.",
        "這個喇叭方便攜帶。"
      ]
    ],
    "question": "Which word means to bring goods into a country?",
    "answer": "import",
    "discussion": "What portable item do you use every day?"
  },
  {
    "id": "suffix-less",
    "category": "suffix",
    "level": "A2",
    "title": "-less: without something",
    "titleZh": "-less：沒有、缺少",
    "explanation": "Adding -less to some nouns creates an adjective meaning without that thing. A wireless device has no wire connection; a careless person does not take enough care.",
    "explanationZh": "在部分名詞後加上 -less，可形成表示「沒有、缺少」的形容詞。wireless 指無線，careless 指不夠細心。",
    "caution": "A word with -less may be figurative: fearless means not afraid, not literally without the ability to feel fear.",
    "cautionZh": "有些字帶有引申義；fearless 是勇敢、不畏懼，不表示完全沒有感受恐懼的能力。",
    "examples": [
      [
        "wireless",
        "無線的",
        "I use wireless headphones.",
        "我使用無線耳機。"
      ],
      [
        "careless",
        "粗心的",
        "That was a careless mistake.",
        "那是個粗心的錯誤。"
      ],
      [
        "hopeless",
        "無望的",
        "The situation seemed hopeless.",
        "情況似乎毫無希望。"
      ],
      [
        "harmless",
        "無害的",
        "The insect is harmless.",
        "這種昆蟲無害。"
      ]
    ],
    "question": "What adjective describes a mistake caused by a lack of care?",
    "answer": "careless",
    "discussion": "Name something useful that is wireless."
  },
  {
    "id": "confuse-borrow-lend",
    "category": "contrast",
    "level": "A2",
    "title": "Borrow or lend?",
    "titleZh": "borrow 和 lend：借入還是借出？",
    "explanation": "Borrow means receive something temporarily. Lend means give something temporarily. Think about the direction of the object: I borrow from you; you lend to me.",
    "explanationZh": "borrow 是向別人借入，lend 是借出給別人。判斷物品往哪個方向移動，就不容易混淆。",
    "caution": "Use borrow something from someone and lend something to someone, or lend someone something.",
    "cautionZh": "常用搭配是 borrow something from someone，以及 lend something to someone 或 lend someone something。",
    "examples": [
      [
        "borrow",
        "借入",
        "Can I borrow your pen?",
        "我可以借你的筆嗎？"
      ],
      [
        "lend",
        "借出",
        "Can you lend me a pen?",
        "你可以借我一支筆嗎？"
      ],
      [
        "from",
        "從……",
        "I borrowed a book from Mia.",
        "我向 Mia 借了一本書。"
      ],
      [
        "to",
        "給……",
        "I lent my book to Mia.",
        "我把書借給 Mia。"
      ]
    ],
    "question": "Complete: Can you ___ me your charger?",
    "answer": "lend",
    "discussion": "What did you last borrow from someone?"
  },
  {
    "id": "grammar-since-for",
    "category": "grammar",
    "level": "B1",
    "title": "Since or for?",
    "titleZh": "since 和 for：起點與長度",
    "explanation": "Use since for a starting point and for for a duration. With the present perfect, they can describe a situation that began in the past and continues now.",
    "explanationZh": "since 接時間起點，for 接持續的時間長度。搭配現在完成式，可以表達從過去持續到現在的情況。",
    "caution": "For can also describe a finished duration: I lived there for two years. The tense determines whether the situation continues.",
    "cautionZh": "for 也能描述已經結束的期間，例如 I lived there for two years；是否持續要看時態。",
    "examples": [
      [
        "since Monday",
        "從星期一開始",
        "I have been here since Monday.",
        "我從星期一就在這裡。"
      ],
      [
        "for two days",
        "持續兩天",
        "I have been here for two days.",
        "我在這裡已經兩天了。"
      ],
      [
        "since 2020",
        "自 2020 年起",
        "She has worked here since 2020.",
        "她從 2020 年起就在這裡工作。"
      ],
      [
        "for a year",
        "持續一年",
        "We have known him for a year.",
        "我們認識他一年了。"
      ]
    ],
    "question": "Complete: I have studied English ___ six months.",
    "answer": "for",
    "discussion": "How long have you studied English?"
  },
  {
    "id": "expression-take-time",
    "category": "expression",
    "level": "A2",
    "title": "Take your time",
    "titleZh": "Take your time：慢慢來",
    "explanation": "Take your time is a friendly way to tell someone there is no need to hurry. It is useful when someone is reading, choosing, or getting ready.",
    "explanationZh": "Take your time 是自然的「慢慢來、不用急」。對方正在閱讀、選擇或準備時，都可以使用。",
    "caution": "It is not the same as on time, which means punctual. Tone matters if the situation is urgent.",
    "cautionZh": "它不同於 on time（準時）。若情況緊急，語氣與情境需要特別注意。",
    "examples": [
      [
        "take your time",
        "慢慢來",
        "Take your time. I can wait.",
        "慢慢來，我可以等。"
      ],
      [
        "no rush",
        "不急",
        "No rush. Reply tomorrow.",
        "不急，明天回覆就好。"
      ],
      [
        "in a hurry",
        "趕時間",
        "Are you in a hurry?",
        "你趕時間嗎？"
      ],
      [
        "on time",
        "準時",
        "The train arrived on time.",
        "火車準時抵達。"
      ]
    ],
    "question": "What can you say when a friend needs more time to choose?",
    "answer": "Take your time.",
    "discussion": "When would you say no rush?"
  },
  {
    "id": "reading-context",
    "category": "reading",
    "level": "B1",
    "title": "Guess meaning from context",
    "titleZh": "從上下文猜單字",
    "explanation": "You do not need to look up every unfamiliar word. Read the sentences around it, notice contrast words and examples, and make a tentative guess before checking a dictionary.",
    "explanationZh": "閱讀時不必查每個生字。先看前後句、轉折詞及例子，推測意思，再查字典確認。",
    "caution": "A context clue is evidence, not proof; revise your guess if it does not fit.",
    "cautionZh": "上下文只是線索，不一定就是正確解釋，若不符合語意就要修正。",
    "examples": [
      [
        "unfamiliar",
        "不熟悉的",
        "This word is unfamiliar to me.",
        "我不熟悉這個字。"
      ],
      [
        "however",
        "然而",
        "It was cold; however, we went out.",
        "天氣很冷，但我們還是出門了。"
      ],
      [
        "such as",
        "例如",
        "Bring fruit such as apples.",
        "帶些水果，例如蘋果。"
      ],
      [
        "exhausted",
        "筋疲力盡",
        "After running for hours, she was exhausted.",
        "跑了好幾小時後，她筋疲力盡。"
      ]
    ],
    "question": "From the running example, does exhausted mean very tired or very hungry?",
    "answer": "Very tired.",
    "discussion": "How can context help you understand a new word?"
  },
  {
    "id": "prefix-un",
    "category": "prefix",
    "level": "A2",
    "title": "un-: opposite or reversal",
    "titleZh": "un-：相反或解除",
    "explanation": "The prefix un- often makes an adjective negative, as in unfair. With some verbs it describes reversing an action, as in unlock. Learn the two patterns separately.",
    "explanationZh": "un- 常讓形容詞變成相反意思，例如 unfair；加在部分動詞前，則表示解除原本的動作，例如 unlock。",
    "caution": "Not all opposites use un-. We say impossible, not unpossible in standard English.",
    "cautionZh": "不是所有反義詞都用 un-；標準英文說 impossible，而不是 unpossible。",
    "examples": [
      [
        "unfair",
        "不公平的",
        "That rule seems unfair.",
        "那條規則似乎不公平。"
      ],
      [
        "unhappy",
        "不開心的",
        "He looks unhappy.",
        "他看起來不開心。"
      ],
      [
        "unlock",
        "解鎖",
        "Unlock the door, please.",
        "請把門解鎖。"
      ],
      [
        "unpack",
        "打開行李",
        "I need to unpack my bag.",
        "我需要整理打開行李。"
      ]
    ],
    "question": "What verb means to reverse locking?",
    "answer": "unlock",
    "discussion": "Describe a situation that feels unfair."
  },
  {
    "id": "root-spect",
    "category": "root",
    "level": "B1",
    "title": "spect: look or see",
    "titleZh": "spect：看、觀察",
    "explanation": "The Latin root spect relates to looking. Inspect means examine carefully, a spectator watches an event, and perspective is a way of seeing a situation.",
    "explanationZh": "拉丁字根 spect 和「看」有關。inspect 是仔細檢查，spectator 是觀眾，perspective 是看事情的角度。",
    "caution": "Related words can develop figurative meanings, so confirm the full word in context.",
    "cautionZh": "同字根的字可能發展出引申義，仍要在上下文中確認完整詞義。",
    "examples": [
      [
        "inspect",
        "檢查",
        "They inspect the equipment.",
        "他們檢查設備。"
      ],
      [
        "spectator",
        "觀眾",
        "The spectators cheered.",
        "觀眾歡呼。"
      ],
      [
        "perspective",
        "觀點",
        "Try a different perspective.",
        "試著換個角度看。"
      ],
      [
        "respect",
        "尊重",
        "We respect each other.",
        "我們互相尊重。"
      ]
    ],
    "question": "What is a person who watches a match called?",
    "answer": "a spectator",
    "discussion": "How can a different perspective help solve a problem?"
  },
  {
    "id": "suffix-able",
    "category": "suffix",
    "level": "A2",
    "title": "-able: can be done",
    "titleZh": "-able：能夠被……",
    "explanation": "The suffix -able often forms adjectives expressing possibility. Washable means something can be washed, and readable means something can be read easily or clearly.",
    "explanationZh": "-able 常表示某事可以做到，例如 washable 是可清洗的，readable 是可以讀懂或容易閱讀的。",
    "caution": "Spelling may change, and some words use -ible instead, such as visible. Learn the actual word.",
    "cautionZh": "拼字可能改變，也有 -ible，例如 visible；請記住實際用字。",
    "examples": [
      [
        "washable",
        "可清洗的",
        "The cover is washable.",
        "這個套子可以清洗。"
      ],
      [
        "readable",
        "容易閱讀的",
        "Make the text readable.",
        "讓文字容易閱讀。"
      ],
      [
        "reusable",
        "可重複使用的",
        "Bring a reusable bottle.",
        "帶一個可重複使用的水瓶。"
      ],
      [
        "comfortable",
        "舒適的",
        "These shoes are comfortable.",
        "這雙鞋很舒適。"
      ]
    ],
    "question": "What adjective describes a bottle that can be used again?",
    "answer": "reusable",
    "discussion": "What washable or reusable items do you own?"
  },
  {
    "id": "confuse-make-do",
    "category": "contrast",
    "level": "A2",
    "title": "Make or do?",
    "titleZh": "make 和 do：建立搭配語感",
    "explanation": "Make often focuses on a result or creation; do often focuses on an activity or task. These are useful tendencies, but many combinations are fixed expressions.",
    "explanationZh": "make 常偏向產生結果，do 常偏向執行活動或任務。不過很多組合是慣用搭配，最好整組學。",
    "caution": "Do not apply the rule mechanically. We say make a mistake and do business.",
    "cautionZh": "不要機械式套用規則；英文慣用 make a mistake、do business。",
    "examples": [
      [
        "make a plan",
        "制定計畫",
        "Let's make a plan.",
        "我們來制定計畫吧。"
      ],
      [
        "make a mistake",
        "犯錯",
        "Everyone makes mistakes.",
        "每個人都會犯錯。"
      ],
      [
        "do homework",
        "做作業",
        "I do homework after dinner.",
        "我晚餐後做作業。"
      ],
      [
        "do your best",
        "盡力",
        "Just do your best.",
        "盡力就好。"
      ]
    ],
    "question": "Complete: I need to ___ my homework.",
    "answer": "do",
    "discussion": "What plans do you need to make this week?"
  },
  {
    "id": "grammar-used-to",
    "category": "grammar",
    "level": "B1",
    "title": "Used to vs. be used to",
    "titleZh": "used to 和 be used to：過去習慣與習以為常",
    "explanation": "Used to plus a base verb describes a past habit or state. Be used to plus a noun or an -ing form means be accustomed to something.",
    "explanationZh": "used to 加原形動詞，表示過去的習慣或狀態；be used to 接名詞或動名詞，表示已經習慣。",
    "caution": "Get used to describes the process of becoming accustomed, not the past habit.",
    "cautionZh": "get used to 表示逐漸適應的過程，不是過去的習慣。",
    "examples": [
      [
        "used to walk",
        "以前常走路",
        "I used to walk to school.",
        "我以前常走路上學。"
      ],
      [
        "be used to noise",
        "習慣噪音",
        "I am used to the noise.",
        "我已經習慣噪音。"
      ],
      [
        "be used to waking up",
        "習慣起床",
        "She is used to waking up early.",
        "她習慣早起。"
      ],
      [
        "get used to",
        "逐漸習慣",
        "You'll get used to the weather.",
        "你會漸漸習慣這裡的天氣。"
      ]
    ],
    "question": "Complete: I am used to ___ early. (wake / waking)",
    "answer": "waking",
    "discussion": "What did you use to do as a child?"
  },
  {
    "id": "expression-sounds-good",
    "category": "expression",
    "level": "A1",
    "title": "Sounds good!",
    "titleZh": "Sounds good!：自然地表示同意",
    "explanation": "Sounds good is a short, natural response to a suggestion. It tells the other person that their idea or plan is acceptable to you.",
    "explanationZh": "Sounds good 是自然簡短的回應，表示你覺得對方的提議或計畫不錯。",
    "caution": "Use a fuller response in formal situations or when details still need confirmation.",
    "cautionZh": "正式情境或細節還沒確認時，可用完整一點的回覆。",
    "examples": [
      [
        "sounds good",
        "聽起來不錯",
        "Let's meet at six. Sounds good!",
        "六點見吧。好啊！"
      ],
      [
        "works for me",
        "我可以",
        "Friday works for me.",
        "星期五我可以。"
      ],
      [
        "great idea",
        "好主意",
        "That's a great idea.",
        "那是個好主意。"
      ],
      [
        "let me check",
        "我確認一下",
        "Let me check my calendar.",
        "我確認一下行事曆。"
      ]
    ],
    "question": "A friend suggests lunch at noon. What can you say if you agree?",
    "answer": "Sounds good!",
    "discussion": "Suggest a time to meet a friend."
  },
  {
    "id": "reading-signals",
    "category": "reading",
    "level": "B1",
    "title": "Follow signal words",
    "titleZh": "善用連接詞掌握文章脈絡",
    "explanation": "Signal words show how ideas relate. However introduces contrast, therefore introduces a result, and for example introduces an illustration. Read them as signposts to the writer's argument.",
    "explanationZh": "連接詞能提示文章邏輯。however 表示轉折、therefore 表示結果、for example 引出例子。看到這些字就能先掌握句子之間的關係。",
    "caution": "The same connector may have more than one use, so always check the surrounding sentences.",
    "cautionZh": "同一連接詞可能有不同用法，仍需看前後文。",
    "examples": [
      [
        "however",
        "然而",
        "It rained; however, we played.",
        "下雨了，但我們還是玩了。"
      ],
      [
        "therefore",
        "因此",
        "The road was closed; therefore, we turned back.",
        "道路封閉，因此我們折返。"
      ],
      [
        "for example",
        "例如",
        "Try a sport, for example, tennis.",
        "試試一項運動，例如網球。"
      ],
      [
        "in addition",
        "此外",
        "In addition, bring some water.",
        "此外，帶些水。"
      ]
    ],
    "question": "Which connector introduces a result: however or therefore?",
    "answer": "therefore",
    "discussion": "Describe a situation using however."
  }
];
/** Each target language owns its curriculum; do not translate English morphology into another language. */
const catalogs:Partial<Record<string,readonly SkillArticle[]>>={en:english};
export type GeneratedSkill={date:string;article:SkillArticle};
export function skillsFor(language:string,generated:readonly GeneratedSkill[]=[]){
 const original=catalogs[language]??[];
 return language==="en"?[...generated.map(x=>x.article).reverse(),...original]:original;
}
export function dailySkill(language:string,now=Date.now(),generated:readonly GeneratedSkill[]=[]){
 const articles=skillsFor(language);
 if(!articles.length)return null;
 const date=new Intl.DateTimeFormat("en-CA",{timeZone:"Asia/Taipei",year:"numeric",month:"2-digit",day:"2-digit"}).format(new Date(now));
 const fresh=language==="en"?generated.find(x=>x.date===date):undefined;
 if(fresh)return fresh.article;
 const day=Math.floor((Date.parse(date)-Date.parse("2026-12-07"))/86400000);
 return articles[((day%articles.length)+articles.length)%articles.length];
}
export function skillPractice(a:SkillArticle):NewsLesson&{id:string;level:NewsLevel;kind:"skill"}{
 return {kind:"skill",id:a.id,level:a.level,title:a.title,titleZh:a.titleZh,
 text:[a.explanation,...a.examples.map(x=>x[2]),a.caution].join(" "),translation:[a.explanationZh,...a.examples.map(x=>x[3]),a.cautionZh].join("\n"),
 words:a.examples.map(x=>({word:x[0],meaning:x[1]})),questions:[a.question,a.discussion]};
}

const categories:readonly SkillCategory[]=["prefix","root","suffix","contrast","grammar","expression","reading"];
const levels:readonly NewsLevel[]=["A1","A2","B1","B2"];
const bounded=(x:unknown,max:number):x is string=>typeof x==="string"&&x.trim().length>0&&x.length<=max;
export function skillTopicKey(title:string){return title.normalize("NFKC").toLowerCase().replace(/[^\p{L}\p{N}]+/gu,"");}
export function validSkillArticle(value:unknown):value is SkillArticle{
 if(!value||typeof value!=="object")return false;
 const a=value as SkillArticle;
 return bounded(a.id,80)&&/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(a.id)&&categories.includes(a.category)&&levels.includes(a.level)&&
 bounded(a.title,160)&&bounded(a.titleZh,160)&&bounded(a.explanation,500)&&bounded(a.explanationZh,700)&&
 bounded(a.caution,240)&&bounded(a.cautionZh,300)&&bounded(a.question,240)&&bounded(a.answer,240)&&bounded(a.discussion,240)&&
 Array.isArray(a.examples)&&a.examples.length===4&&a.examples.every(x=>Array.isArray(x)&&x.length===4&&bounded(x[0],80)&&bounded(x[1],120)&&bounded(x[2],180)&&bounded(x[3],240))&&
 new Set(a.examples.map(x=>skillTopicKey(x[0]))).size===4;
}
export function validGeneratedSkills(value:unknown):value is GeneratedSkill[]{
 if(!Array.isArray(value))return false;
 const ids=new Set(english.map(a=>a.id)),titles=new Set(english.map(a=>skillTopicKey(a.title)));
 let previous="";
 for(const entry of value){
  if(!entry||typeof entry.date!=="string"||!/^\d{4}-\d{2}-\d{2}$/.test(entry.date)||!Number.isFinite(Date.parse(entry.date))||new Date(entry.date).toISOString().slice(0,10)!==entry.date||entry.date<=previous||!validSkillArticle(entry.article))return false;
  const a=entry.article,title=skillTopicKey(a.title);
  if(!title||ids.has(a.id)||titles.has(title))return false;
  ids.add(a.id);titles.add(title);previous=entry.date;
 }
 return true;
}
export async function loadGeneratedSkills(signal?:AbortSignal):Promise<GeneratedSkill[]>{
 const response=await fetch(import.meta.env.BASE_URL.replace(/\/?$/,"/")+"language-news/daily-skills.json",{signal,cache:"no-cache"});
 if(!response.ok)throw Error("Daily skills unavailable");
 const data:unknown=await response.json();if(!validGeneratedSkills(data))throw Error("Invalid daily skills archive");return data;
}
