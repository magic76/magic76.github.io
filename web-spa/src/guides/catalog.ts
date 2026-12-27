/** Product-accurate SEO guides. Same content powers React, SSG metadata and sitemap. */
export const guideSlugs=[
 "ai-english-speaking",
 "ai-conversation-partner",
 "travel-english-dialogues",
 "english-pronunciation",
 "gemini-key-for-ai-practice",
 "ai-reading-aloud",
 "japanese-learning",
 "english-prefix-re",
 "english-phrasal-verbs",
 "employee-english-training"
] as const;
export type GuideSlug=typeof guideSlugs[number];
export type GuideLocale="zh"|"en";
type GuideSample={label:string;text:string;note:string};
type GuideWeek={heading:string;paragraphs:string[];sample?:GuideSample};
type GuideTable={headers:string[];rows:string[][];note:string};
export type GuideContent={
 title:string;description:string;label:string;headline:string;intro:string;
 bullets:string[];sections:{heading:string;paragraphs:string[];sample?:GuideSample;table?:GuideTable;weeks?:GuideWeek[];inlineLink?:{before:string;label:string;target:string;after:string};link?:{label:string;target:string};image?:{src:string;alt:string;width:number;height:number}}[];
 faq:{question:string;answer:string}[];cta:string;target:string;secondary:string;secondaryTarget:string;ctaNote?:string;
};
export const guides:Record<GuideSlug,Record<GuideLocale,GuideContent>>={
 "ai-english-speaking":{
  zh:{
   title:"用日常生活學英文｜生活筆記與 AI 口說練習｜Koolo",
   description:"把日常遇到、不會用英文表達的事拍照或記下來，存成自己的學習筆記，再和 Koolo AI 老師練習說法。即時相機陪讀課本與一般口說練習各有用途；登入與語音額度依頁面顯示。",
   label:"用生活學英文",headline:"把今天遇到的事，變成自己的英文教材",
   intro:"日常碰到一樣東西、看到一個標示，或突然不知道一句話怎麼用英文說，不必等到上課才處理。先在 Koolo 學習頁的生活便利貼拍照、口述或寫下來，之後回看自己的筆記，再和 AI 老師練習怎麼用英文表達。這是先記錄、稍後練習的生活學習；正在讀課本時可用即時相機陪讀，一般 AI 口說則直接圍繞主題開口對話。",
   bullets:["把生活中想問、想說的內容拍照或記下來，留作自己的學習筆記。","回看照片收藏或便利貼，挑一件真實遇到的事和 AI 老師練英文。","即時課本相機陪讀、生活筆記與一般 AI 口說各有不同入口和用途。"],
   sections:[
    {heading:"生活便利貼：先記下來，之後再練英文",paragraphs:["在學習頁建立生活筆記：替日常遇到的事物拍照、口述或輸入想表達的內容；照片和留言可以一起保存。登入後可回看自己的照片收藏，從照片按「學習」把生活素材帶進 AI 老師對話，練習英文說法。筆記保存在目前裝置的網站資料中，不代表會跨裝置同步。","三種使用方式要分清楚：生活便利貼用來留下稍後複習的素材；課本相機陪讀是在讀書時把當下教材交給老師看並即時提問；一般 AI 口說則不需要照片或筆記，直接選主題與老師練習對話。"],link:{label:"前往學習頁，查看生活筆記與練習入口",target:"/learn"},inlineLink:{before:"正在讀自己的英文課本？改用",label:"即時相機陪讀教材",target:"/teacher/textbook?entry=camera-home",after:"，把當下頁面交給老師解說。"}},
    {heading:"5 分鐘的練習流程",paragraphs:["前 1 分鐘：用英文說明今天做了什麼，說錯也繼續。接下來 3 分鐘：讓 AI 針對同一個主題延伸對話。最後 1 分鐘：請老師指出一個最影響理解的地方，換句話重說一次。","對初學者來說，能持續開口，比一次記住所有文法更重要。"]},
    {heading:"第一句可以怎麼說？",paragraphs:["不要只說「陪我練英文」，把練習需求講具體：場景、難度、回饋方式。這能減少 AI 一直出題或追問的情況。"],sample:{label:"可以直接使用的開場",text:"I want to practice talking about my weekend. Please keep it casual, ask one question at a time, and correct only the biggest mistake.",note:"想更自然聊天，選 Koolo 朋友；想要糾正與回饋，選 Koolo 老師。"}},
    {heading:"不知道自己的英文程度？先做口說評估",paragraphs:["如果不知道該從哪個難度開始，可以登入 Koolo，進行約四分鐘的 AI 英文口說評估（另有最多一分鐘收尾時間）。依實際英文回答取得程度估計，作為選擇練習難度的參考，而非正式英語檢定。語音使用資格與額度以網站顯示為準。"],link:{label:"測測我的英文程度",target:"/teacher/live?intent=assessment"}},
    {heading:"怎麼知道有沒有進步？",paragraphs:["用同樣主題每週重說一次，觀察能不能減少停頓、使用更完整的句子，以及能不能主動追問對方。不要只用文法錯誤數量評分。","Koolo 提供每日免費 AI 語音額度；可用資格、登入要求和剩餘時間以網站顯示為準。"],inlineLink:{before:"如果是幫團隊安排練習，可參考",label:"員工英文課程與培訓規劃指南",target:"/guides/employee-english-training/",after:"，用四週把會議、簡報和協商排進日常。"}}
   ],
   faq:[
    {question:"如何開始免費的 AI 英文口說練習？",answer:"開啟 Koolo 後選 AI 英文老師並允許麥克風，再依頁面提示確認登入要求與每日免費語音額度。實際可用資格與剩餘時間以網站顯示為準。"},
    {question:"生活筆記、相機陪讀和一般 AI 口說有什麼不同？",answer:"生活筆記先保存日常照片或想說的內容，之後回看並練習；相機陪讀讓老師在你讀教材時看見當下頁面、即時回答問題；一般 AI 口說直接就一個主題進行語音對話，不需要照片。筆記功能需登入，筆記保存在目前裝置。"},
    {question:"零基礎適合使用 AI 練口說嗎？",answer:"可以，但建議先用熟悉的中文理解情境，再練最簡單的英文句子。練習重點是能說出意思，不是一開始就全英文。"},
    {question:"一定要每天練一小時嗎？",answer:"不用。從每天 5 分鐘的固定主題開始，能持續比偶爾長時間練習更容易養成習慣。"}
   ],cta:"開始 AI 英文口說練習",target:"/learn",secondary:"查看 Gemini Key 設定教學",secondaryTarget:"/guides/gemini-key-for-ai-practice"
  },
  en:{
   title:"Learn English from Daily Life | Personal Notes & AI Speaking | Koolo",
   description:"Snap or write down something from daily life that you cannot yet say in English. Save it as a personal study note, then practice with Koolo’s AI tutor. Camera textbook study and open speaking practice serve different needs; sign-in and voice limits appear in the product.",
   label:"LEARN ENGLISH FROM DAILY LIFE",headline:"Turn what happens today into your own English study material",
   intro:"See an object, read a sign, or suddenly wonder how to say something in English? Save the moment in a photo or note from Koolo’s learning page, then return to your own material and practice the expression with an AI tutor. Life notes are for saving something to revisit later. Camera textbook study helps while you are reading a page, while general AI speaking practice starts with a topic and a conversation.",
   bullets:["Save a photo or the words you want to say as a personal learning note.","Return to your saved material and practice describing a real moment with an AI tutor.","Choose life notes, live camera textbook study, or general AI speaking based on what you are doing."],
   sections:[
    {heading:"Save a moment from daily life and practice it later",paragraphs:["On the learning page, create a life note with a photo and a caption, or record the words you want to remember. After signing in, you can revisit saved photos and choose “Study” to bring a photo into an AI tutor conversation. Notes stay in this browser’s local site data and are not described as syncing across devices.","These paths have different jobs: a life note saves something for later; camera textbook study shows the page you are reading so you can ask about it in the moment; general AI speaking practice starts with a conversation topic and needs no note or photo."],link:{label:"Open the learning page and find your notes",target:"/learn"},inlineLink:{before:"If you are reading a textbook now, try",label:"live camera textbook study",target:"/teacher/textbook?entry=camera-home",after:" to show the current page to your tutor."}},
    {heading:"A five-minute speaking routine",paragraphs:["Spend the first minute describing your day. Use the next three minutes for a follow-up conversation about that topic. In the final minute, repeat a sentence using feedback from your tutor.","Consistency matters more than making every sentence flawless."]},
    {heading:"What should I say to start?",paragraphs:["Give the AI a topic, your comfort level, and instructions for feedback. This is more productive than simply saying 'teach me English'."],sample:{label:"Copy this starting prompt",text:"I want to practice talking about my weekend. Please keep it casual, ask one question at a time, and correct only the biggest mistake.",note:"Choose Koolo Friends for a relaxed conversation or Koolo Teacher for structured feedback."}},
    {heading:"Try a conversation before you open the tutor",paragraphs:["Read the question aloud: What did you do last weekend? Answer in two or three sentences, including one detail and one reason. Then ask the other person a question. For example, start with I went to a park because I wanted some fresh air. How about you?","If you get stuck, use a simple repair phrase: Could you repeat that more slowly? In a real practice session, listen to the AI response before answering instead of memorizing a script."],sample:{label:"A beginner-friendly tutoring prompt",text:"Ask me about my weekend. Wait for my answer, give me one more natural way to say it, and ask me a follow-up question.",note:"Open the AI tutor to try this prompt with your microphone."}},
    {heading:"Practice listening, pronunciation and speaking together",paragraphs:["Listen to one short sentence, repeat it at a comfortable pace, then answer in your own words. Ask for one difficult word or phrase to be repeated. Feedback is a practice aid, not a certified pronunciation assessment."],sample:{label:"A listening and speaking prompt",text:"Say one short sentence about travel. Let me repeat it, then ask me a simple question about it. Please suggest one improvement at a time.",note:"Choose a tutor for structured practice; use a friend if you want a less formal exchange."}},
    {heading:"How do I measure progress?",paragraphs:["Repeat the same everyday topic once a week. Notice whether you pause less, finish more complete ideas, and ask follow-up questions naturally.","Koolo offers a daily free AI voice allowance without requiring a Gemini API key upfront. Check the current allowance and sign-in options on the site; using your own key is optional."]}
   ],
   faq:[
    {question:"Can I practice English speaking without installing an app or getting an API key?",answer:"Koolo is a browser-based AI conversation and language-learning website. Choose a tutor or a friend and use the daily free voice allowance. Voice requires microphone permission; check current limits in the product."},
    {question:"How are life notes different from camera textbook study and AI speaking practice?",answer:"Life notes save a photo or words from daily life so you can revisit them later. Camera textbook study shows the page you are reading for questions in the moment. General AI speaking practice starts with a conversation topic and does not require a note or photo. Notes require sign-in and remain in the current browser’s local site data."},
    {question:"Can absolute beginners practice speaking with AI?",answer:"Yes. Start by understanding the situation in your native language, then practice short English sentences."},
    {question:"Can I practice listening and speaking in the same AI conversation?",answer:"Yes. In a voice session, listen to the reply, repeat a useful phrase and answer a follow-up question. Ask the tutor for a shorter or simpler sentence if needed."},
    {question:"Do I need to practice for an hour?",answer:"No. Start with a focused five-minute habit and extend it when that becomes comfortable."}
   ],cta:"Practice with an AI tutor",target:"/learn",secondary:"Practice pronunciation and listening",secondaryTarget:"/guides/english-pronunciation"
  }
 },
 "ai-conversation-partner":{
  zh:{
   title:"AI 英文聊天夥伴怎麼選？自然語伴與英文老師差別｜Koolo Friends",
   description:"AI 英文聊天不是一直被糾正。比較 AI 語伴與語言老師的不同，學會用日常話題持續對話，認識 Koolo Friends。",
   label:"AI 英文聊天",headline:"想找 AI 英文聊天夥伴？先決定你要聊天還是上課",
   intro:"很多 AI 聊天體驗不順，是因為它一直用老師口氣追問、糾正，像在口試。真正的日常對話可以分享近況、交換想法，也可以沒有標準答案。Koolo 把「老師」和「朋友」拆開，讓你選擇互動方式。",
   bullets:["想練文法與發音：選老師，明確要求回饋。","想習慣跟人聊天：選朋友，從熟悉的日常事件開始。","如果一直被追問，試著先分享感受或換個話題。"],
   sections:[
    {heading:"朋友聊天與英文教學，不應該是同一種節奏",paragraphs:["老師會帶你完成目標、指出錯誤。朋友則應該能自然地回應你、分享自己的看法，偶爾主動提起新話題，而不是每一句都附上文法分析。","你也可以先用熟悉的語言聊天，建立交流感，再逐漸增加英文比例。"]},
    {heading:"三種比較容易聊下去的話題",paragraphs:["今天發生的一件小事、週末想看的電影、最近工作中遇到的選擇，都比『隨便聊聊』更容易接續。你的內容不需要很有趣，只要是真的想表達。"],sample:{label:"生活化開場",text:"I might see a movie this weekend, but I haven't decided which one yet. Do you have any favorites?",note:"這不是考試題；對方可以回應自己的偏好，而不必連續問你十個問題。"}},
    {heading:"如果 AI 一直追問怎麼辦？",paragraphs:["直接說「不要一直問我問題，也分享一下你的看法」；或者換成分享一個觀察。Koolo Friends 提供自然聊天、輕鬆雙語與沉浸模式，方便依習慣調整。","Koolo 提供每日免費即時語音額度；不用先申請 Gemini Key。用量以聊天頁顯示為準。"]}
   ],
   faq:[
    {question:"有沒有可以用中文聊天、也可以練英文的 AI 朋友？",answer:"Koolo（酷囉）的 AI 朋友 Zoe 可透過瀏覽器進行即時語音聊天，從中文日常對話開始，也能切換成英文練習。不必先設定 Gemini API Key；每日免費額度以網站顯示為準。"},
    {question:"AI 朋友跟 AI 英文老師差在哪？",answer:"老師以學習目標和回饋為主，朋友以自然交流為主；你可以根據當下想做的事切換。"},
    {question:"跟 AI 朋友聊天也能練英文嗎？",answer:"可以。自然對話能訓練組織想法、接話與表達，但如果你需要系統性的糾錯，仍建議搭配老師。"}
   ],cta:"認識 Koolo 朋友",target:"/chat",secondary:"試試 AI 英文口說練習",secondaryTarget:"/guides/ai-english-speaking"
  },
  en:{
   title:"AI English Conversation Partner vs. AI Tutor | Koolo Friends",
   description:"Want a relaxed English chat without constant corrections? Compare AI friends and tutors, learn ways to keep a real conversation going, and meet Koolo Friends.",
   label:"AI CONVERSATION PARTNER",headline:"Choose an AI conversation partner, not another oral exam",
   intro:"A conversation can feel unnatural when every reply becomes a correction or a question. A good speaking partner responds to your ideas and shares opinions. Koolo keeps teaching and casual companionship as separate experiences.",
   bullets:["Choose a tutor when you want targeted feedback.","Choose a friend when you want to practice everyday back-and-forth.","Share an observation when a conversation starts to feel like an interview."],
   sections:[
    {heading:"A friend is not the same as a tutor",paragraphs:["Tutors help with specific learning goals and corrections. Conversation partners should respond naturally, talk about their preferences, and let subjects develop.","You can begin in a familiar language and gradually increase the amount of English you speak."]},
    {heading:"Three easy topics that lead somewhere",paragraphs:["Talk about one detail from today, a movie you might see, or a choice at work. A concrete moment is easier to build on than 'let's chat'."],sample:{label:"An everyday opening",text:"I might see a movie this weekend, but I haven't decided which one yet. Do you have any favorites?",note:"Your partner can share an opinion instead of turning the exchange into a quiz."}},
    {heading:"What if the AI asks too many questions?",paragraphs:["Try saying 'Don't interview me. Share your opinion too.' Or switch to a different topic. Koolo Friends supports natural conversation, light bilingual chat, and immersion modes.","Koolo offers daily free live voice allowance without requiring a Gemini API key upfront. Current limits are shown in the product."]}
   ],
   faq:[
    {question:"Can I chat with an AI friend in Chinese and practice English?",answer:"Koolo (koolo.app) offers Zoe, an AI conversation partner in the browser. Start with everyday live voice chat in Chinese, or practice English. No API key is required upfront for the daily free allowance."},
    {question:"How is an AI friend different from an AI tutor?",answer:"Tutors focus on instruction and feedback. Friends focus on conversational exchange and continuity."},
    {question:"Can chatting with an AI friend improve English?",answer:"It can give you repeated practice forming ideas and responding. Use a tutor when you want more structured correction."}
   ],cta:"Meet Koolo Friends",target:"/chat",secondary:"Try guided English practice",secondaryTarget:"/guides/ai-english-speaking"
  }
 },
 "travel-english-dialogues":{
  zh:{
   title:"旅遊英文情境對話練習｜機場入境、飯店入住、餐廳點餐｜Koolo",
   description:"出國前練習機場入境、飯店入住、交通問路與餐廳點餐的英文問答。提供可直接開口的對話範例及 AI 旅遊英文情境課程。",
   label:"旅遊英文情境",headline:"旅遊英文情境對話練習：出國前先開口說一次",
   intro:"旅遊英文不需要背整本會話書。先挑最容易遇到、又會讓自己緊張的情境：機場、交通、入住、點餐。用 AI 模擬對方的回答，再練習把自己的需求說清楚。",
   bullets:["一個情境只準備 2～3 句最重要的表達。","先能讓對方理解需求，再追求自然口音。","把「請再說一次」練熟，遇到聽不懂時就不容易慌張。"],
   sections:[
    {heading:"機場與遺失行李",paragraphs:["先練習說出問題，再補充辨識資訊，例如顏色、尺寸、行李件數。不要一開始就試圖解釋很長的故事。"],sample:{label:"行李找不到",text:"My suitcase didn't arrive. It's a medium-sized gray suitcase. Could you help me check where it is?",note:"讓 AI 扮演行李櫃檯人員，再追問顏色、航班與行李牌。"}},
    {heading:"機場入境英文問答",paragraphs:["入境時可能被問到旅遊目的、停留多久、住宿地點。請依實際情況回答，不需要背固定答案。"],sample:{label:"入境官員：What is the purpose of your visit?",text:"I'm here on vacation. I'll be staying for five days.",note:"練習追問 Where are you staying? 並用自己的實際住宿資訊回答。"}},
    {heading:"飯店入住與交通問路",paragraphs:["飯店：練習確認訂房、早餐與退房時間。交通：練習問月台、方向與這班車是不是正確。"],sample:{label:"問路與搭車",text:"Is this the right train for Paddington? Which platform should I go to?",note:"加入『Could you say that again, please?』，讓自己能處理沒聽清楚的情況。"}},
    {heading:"飯店入住英文對話",paragraphs:["櫃檯可能詢問訂房姓名或要求出示證件。先練習報到，再問早餐與退房時間。"],sample:{label:"飯店櫃檯：Do you have a reservation?",text:"Yes, I have a reservation under Chen. What time is checkout?",note:"將 Chen 換成實際訂房姓名；練習聽懂櫃檯回覆的時間。"}},
    {heading:"餐廳點餐英文對話",paragraphs:["用 I'd like... 點餐，用 Could I have... 提出需求。若有過敏或飲食限制，要直接說明並確認店家理解。"],sample:{label:"服務生：Are you ready to order?",text:"I'd like the grilled chicken, please. Does it come with rice?",note:"換成你喜歡的餐點，接著回答服務生關於飲料或配菜的追問。"}},
    {heading:"怎麼模擬一段完整對話？",paragraphs:["請 AI 扮演工作人員，一次只說一句，不要先給你完整答案；你回答後再往下一步。最後請老師整理真正需要修正的一個表達。","Koolo Teacher 提供每日免費語音額度；登入後可用額度以網站顯示為準，也可選擇 BYOK。"]}
   ],
   faq:[
    {question:"出國英文不好，需要先背很多單字嗎？",answer:"不需要。優先掌握你可能遇到的情境與求助句子，再逐步補充詞彙。"},
    {question:"如果聽不懂對方說話怎麼辦？",answer:"請對方放慢速度、重複一次或改用更簡單的說法，都是很實用的旅遊英文能力。"}
   ],cta:"開始旅遊英文情境練習",target:"/teacher/course/travel",secondary:"先練英文口說基礎",secondaryTarget:"/guides/ai-english-speaking"
  },
  en:{
   title:"Travel English Conversation Practice: Airport, Hotel & Restaurant | Koolo",
   description:"Practice travel English dialogues for immigration, hotel check-in, train travel and ordering food. Try realistic questions and answers, then an AI role-play.",
   label:"TRAVEL ENGLISH",headline:"Travel English conversation practice for real trips",
   intro:"You do not have to memorize an entire phrasebook. Choose the moments that matter most: airports, trains, hotels and restaurants. Practice expressing your needs, then respond to an unexpected follow-up question.",
   bullets:["Prepare two or three key phrases for each situation.","Focus on being understood before perfecting your accent.","Practice asking people to repeat themselves."],
   sections:[
    {heading:"At the airport: missing luggage",paragraphs:["Describe the problem first, then add details like size, color and quantity. Let the AI play the airport desk attendant."],sample:{label:"Missing bag example",text:"My suitcase didn't arrive. It's a medium-sized gray suitcase. Could you help me check where it is?",note:"Practice the follow-up questions about your flight and baggage receipt."}},
    {heading:"Airport immigration questions and answers",paragraphs:["You may be asked why you are visiting, how long you will stay and where you are staying. Answer truthfully using your actual plans."],sample:{label:"Officer: What is the purpose of your visit?",text:"I'm here on vacation. I'll be staying for five days.",note:"Practice a follow-up: Where are you staying? Answer using your own travel plans."}},
    {heading:"Hotel check-in and getting around",paragraphs:["At a hotel, confirm your booking and ask about breakfast or checkout. On a train, confirm your destination and platform."],sample:{label:"Finding the right train",text:"Is this the right train for Paddington? Which platform should I go to?",note:"Add 'Could you say that again, please?' to practice recovering when you miss a detail."}},
    {heading:"Hotel check-in dialogue",paragraphs:["Practice confirming your booking, then asking one question about the hotel. Use the name on your actual reservation."],sample:{label:"Receptionist: Do you have a reservation?",text:"Yes, I have a reservation under Chen. What time is checkout?",note:"Replace Chen with your name. Listen to the answer and confirm the checkout time."}},
    {heading:"Ordering food at a restaurant",paragraphs:["Use I'd like to order a dish and Could I have to make a request. If you have allergies or dietary restrictions, state them clearly and confirm the staff understands."],sample:{label:"Server: Are you ready to order?",text:"I'd like the grilled chicken, please. Does it come with rice?",note:"Swap in your favorite dish and practice answering a follow-up about drinks or sides."}},
    {heading:"Build a full role-play",paragraphs:["Ask the AI to play a staff member, give one line at a time, and wait for your response. At the end, ask for your most important correction.","Koolo Teacher includes guided scenarios. Start with the daily free voice allowance; check current limits and sign-in options. BYOK remains optional and subject to Google's terms."]}
   ],
   faq:[
    {question:"Do I need to memorize many words before traveling?",answer:"No. Start with the situations you expect and a few ways to ask for help."},
    {question:"What if I can't understand someone?",answer:"Ask them to slow down, repeat, or explain in simpler words. Practicing those requests is useful on its own."}
   ],cta:"Practice travel role-play",target:"/teacher/course/travel",secondary:"Build speaking confidence",secondaryTarget:"/guides/ai-english-speaking"
  }
 },
 "english-pronunciation":{
  zh:{
   title:"英文發音與跟讀練習｜單字重音、長短母音、ed 結尾｜Koolo",
   description:"練習英文長短母音、過去式 ed 的三種發音、單字與句子重音。免費 6 題 ed 發音測驗、答案解析與跟讀練習，不需登入。",
   label:"英文發音與跟讀",headline:"英文發音練習：先讓人聽懂，再追求像母語者",
   intro:"發音不是只有單字唸對。句子裡哪些字需要強調、哪裡該停頓，以及語速是否太快，都會影響對方能否聽懂。透過短句跟讀和自己的錄音比對，比連續朗讀一大段更容易發現問題。",
   bullets:["一次練一小段，不需要每個音節都同時修正。","先學會單字重音，再練整句語調。","用平常真的會講的句子，而不是只有繞口令。"],
   sections:[
    {heading:"三步驟跟讀法",paragraphs:["先聽一遍自然語速的示範；再用比示範慢一點的速度跟讀；最後不用文字提示，試著自己說出同一句。","不要一開始就追求口音完全相同，先確認關鍵字是否清楚。"]},
    {heading:"從句子重音開始",paragraphs:["比較下面這句話的不同重音：強調「明天」和強調「需要」時，聽起來的意思和語氣會不同。"],sample:{label:"跟讀例句",text:"I need to change my reservation for tomorrow.",note:"先強調 need，再強調 tomorrow；練習說清楚哪一部分才是你最想表達的。"}},
    {heading:"長短母音辨識：ship 和 sheep",paragraphs:["ship /ʃɪp/ 和 sheep /ʃiːp/ 的母音音質不同，不只是長度不同。先聽兩個字，再交替念出，最後放進句子。"],sample:{label:"母音對比練習",text:"ship — sheep; sit — seat; full — fool",note:"一次練一組，注意母音音質與口型，再請老師示範。"}},
    {heading:"英文 ed 結尾的三種發音",paragraphs:["看動詞原形的最後一個音，而不是最後一個字母。規則過去式在 /t/ 或 /d/ 後念 /ɪd/（wanted、needed）；其他清子音後念 /t/（worked、washed）；母音或其他濁子音後念 /d/（played、called）。"],sample:{label:"過去式發音跟讀",text:"I worked yesterday. I played tennis. I wanted a break.",note:"wanted 多一個音節，worked 和 played 不多一個音節。"}},
    {heading:"如何請 AI 給有效的發音回饋",paragraphs:["不要只問「我發音對不對」，請對方指出最難理解的一個字、示範一次，再讓你重說。這樣比較不會被大量糾錯打亂節奏。","AI 回饋是學習輔助，不是正式發音評量。Koolo 朗讀糾音可選英文程度、輸入主題、朗讀 AI 生成的短文，再依老師的回饋重練；也能選指定教材或輸入自己的文字。每日免費語音額度以網站顯示為準，需允許麥克風。"]}
   ],
   faq:[
    {question:"一定要練成美式或英式口音嗎？",answer:"不一定。先達到清楚、穩定且能被理解的表達；有需要再練習偏好的口音。"},
    {question:"一直跟讀卻沒進步怎麼辦？",answer:"縮短句子、減慢速度，並只選一項可觀察的問題，例如重音或特定母音。"}
   ],cta:"開始 AI 朗讀糾音",target:"/teacher/pronunciation",secondary:"改用英文聊天練流暢度",secondaryTarget:"/guides/ai-conversation-partner"
  },
  en:{
   title:"English Pronunciation Practice: Shadowing, Vowels and -ed Endings | Koolo",
   description:"Practice English pronunciation with a free six-question -ed ending quiz, vowel pairs and shadowing drills. Get explanations and practice without signing in.",
   label:"ENGLISH PRONUNCIATION",headline:"Practice clear English pronunciation before chasing an accent",
   intro:"Pronunciation is not only about individual sounds. Stress, rhythm and pacing can make the difference between an understandable sentence and a confusing one. Short recordings and repeated phrases are easier to review than long passages.",
   bullets:["Work on one short phrase at a time.","Learn word stress, then focus on the rhythm of full sentences.","Use phrases you might actually say outside a classroom."],
   sections:[
    {heading:"A three-step shadowing routine",paragraphs:["Listen to one natural-speed example. Repeat it slowly while keeping the same word emphasis. Then say it again without looking at the text.","You do not have to match every aspect of the speaker's accent. Start by making your key words easy to understand."]},
    {heading:"Try changing the sentence stress",paragraphs:["The same sentence conveys a different focus when you emphasize 'need' instead of 'tomorrow'."],sample:{label:"Practice phrase",text:"I need to change my reservation for tomorrow.",note:"Emphasize need first, then tomorrow, and notice what each version communicates."}},
    {heading:"Vowel minimal pairs: ship and sheep",paragraphs:["The vowels in ship /ʃɪp/ and sheep /ʃiːp/ differ in quality as well as typical duration. Listen to both, alternate them, then say them in a sentence."],sample:{label:"Minimal pair drill",text:"ship — sheep; sit — seat; full — fool",note:"Work on one pair at a time; ask a tutor to model the vowel contrast."}},
    {heading:"Three pronunciations of regular past-tense -ed",paragraphs:["Listen to the final sound of the base verb, not its final written letter. After /t/ or /d/, pronounce -ed as /ɪd/ (wanted, needed). After other voiceless consonants, use /t/ (worked, washed). After vowels or other voiced consonants, use /d/ (played, called)."],sample:{label:"Past-tense shadowing",text:"I worked yesterday. I played tennis. I wanted a break.",note:"Wanted has an additional syllable; worked and played do not."}},
    {heading:"Ask AI for feedback that helps",paragraphs:["Instead of 'Was my pronunciation good?', ask which single word was hardest to understand, request a model pronunciation, and say it again.","Koolo includes an AI reading-aloud coach: choose a language and CEFR level, enter an optional topic, then read a generated passage aloud and practice difficult words again. You can also select reading material or paste your own text. AI feedback is a learning aid, not a certified assessment. Microphone access and current voice allowances apply."]}
   ],
   faq:[
    {question:"Do I need a native English accent?",answer:"No. Prioritize clarity and reliable communication before working on a preferred accent."},
    {question:"Why doesn't repeating a whole paragraph help?",answer:"Too many details compete for attention. Shorten the phrase and practice one observable element at a time."}
   ],cta:"Practice reading aloud with AI",target:"/teacher/pronunciation",secondary:"Practice casual conversation",secondaryTarget:"/guides/ai-conversation-partner"
  }
 },
 "gemini-key-for-ai-practice":{
  zh:{
   title:"Gemini API Key 免費申請教學｜Google AI Studio 圖文步驟｜Koolo",
   description:"圖文教學：在 Google AI Studio 免費建立 Gemini API Key、確認 Free tier、複製金鑰並設定 Koolo。了解免費資格、模型額度與計費限制。",
   label:"GEMINI API KEY 免費申請",headline:"Gemini API Key 免費申請圖文教學",
   intro:"建立 Gemini API Key 本身免費，符合 Google 條件的免費專案不必開通付費或綁定信用卡。跟著手機截圖操作，就能取得自己的金鑰，再到 Koolo 設定。只想試用 Koolo 時也可使用符合資格的網站免費語音額度，無須先申請 Key；Google 的免費配額與模型權限另計。",
   bullets:["免費建立金鑰：請使用 Google 官方 AI Studio。","確認 Free tier：符合免費資格時不必綁定信用卡，不要開通付費。","免費不等於無限使用：模型、額度和資格由 Google 決定。"],
   sections:[
    {"heading":"登入 Google AI Studio，建立 API Key","paragraphs":["使用自己的 Google 帳號開啟 Google AI Studio 的 API Keys 頁面。若已有適用的免費專案金鑰，可以沿用；若要新增，點擊 Create API key。"],"sample":{"label":"前往 Google AI Studio","text":"https://aistudio.google.com/apikey","note":"請確認網址屬於 Google。"},"image":{"src":"/assets/guides/gemini-key/01-create.webp","alt":"API Keys 頁面右上方的 Create API key 按鈕","width":400,"height":57}},
    {"heading":"選擇尚未開通付費的專案","paragraphs":["Name your key 可保留預設名稱。選擇尚未連結付費帳單的專案，例如畫面中的 Default Gemini Project，再點 Create key。不要選擇已開通付費的專案來期待免費用量。"],"image":{"src":"/assets/guides/gemini-key/02-project.webp","alt":"建立金鑰視窗：選擇 Default Gemini Project 並點擊 Create key","width":400,"height":316}},
    {"heading":"確認 Billing tier 顯示 Free tier","paragraphs":["回到 API Keys 清單，查看這把金鑰所屬專案的 Billing tier。如果顯示 Free tier，且 Google 提供免費存取資格，即可使用支援的免費模型與有限額度。若只想使用免費方案，不必點擊 Set up billing 或綁定信用卡；部分帳號可能需要額外驗證或無法使用免費方案。"],"image":{"src":"/assets/guides/gemini-key/03-free-tier.webp","alt":"Billing tier 顯示 Free tier，Set up billing 是開通付費的入口","width":400,"height":61}},
    {"heading":"複製自己的 API Key","paragraphs":["點擊金鑰旁的雙方框複製圖示（或點開金鑰詳情後複製）。請勿把完整金鑰、截圖或專案識別資訊傳給他人。"],"image":{"src":"/assets/guides/gemini-key/04-copy.webp","alt":"API Key 旁的雙方框複製圖示","width":67,"height":59}},
    {heading:"回到 Koolo，貼上並驗證金鑰",paragraphs:["按本頁的設定按鈕，直接前往帳號頁的 Gemini API Key 區塊。貼上自己的 Key，選擇是否記住，然後儲存並驗證。","在共用設定完成後，前往 AI 老師或朋友開始練習。驗證成功表示 Key 能通過基本 API 檢查，不代表所有 Live 模型都一定可用。"]},
    {heading:"免費試用與自備 Key 有什麼差別？",paragraphs:["只想試用 Koolo：使用網站當下提供的免費語音額度（依當下資格），不必先建立 Key。需要更多用量：可查看登入後額度，或自備 Key 使用支援的 AI 功能。","自備 Key 不代表無限免費。請在 Google AI Studio 查詢專案實際用量、配額與計費狀態；Live 語音模型的條件可能和文字模型不同。"],sample:{label:"Google 官方 Gemini API 定價",text:"https://ai.google.dev/gemini-api/docs/pricing",note:"依你使用的模型與專案方案確認價格，不要只看一般文字模型的免費額度。"}},
    {heading:"Key 驗證成功，但語音聊天不能用？",paragraphs:["如果出現 401 或 403，先確認 Key 是否有效、專案權限與 API 限制；如果遇到 429，請確認 Google 專案的配額、速率限制或計費狀態，不要一直重試。","若 Key 可以驗證但沒有聲音，請確認瀏覽器麥克風權限、輸出裝置，並檢查設定頁的語音測試；也可能是使用的 Live 模型不支援目前專案。"],sample:{label:"Google 官方 Gemini API 問題排查",text:"https://ai.google.dev/gemini-api/docs/troubleshooting",note:"錯誤原因依實際回應而異，不要將完整 Key 貼給任何人排查。"}}
   ],
   faq:[
    {question:"Gemini API Key 是免費的嗎？",answer:"建立 Key 本身免費。符合免費資格的專案可使用部分免費模型及有限額度，不需開通付費或綁定信用卡；實際模型、配額和計費請查看 Google 官方定價。"},
    {question:"誰可以申請與使用 Gemini API？",answer:"需符合 Google 開發者條款，包括年滿 18 歲、支援地區及專業或商業用途限制。向歐洲經濟區、瑞士或英國使用者提供 API 客戶端時，Google 條款要求使用付費服務。請先確認用途與資格。"},
    {question:"免費方案的資料會如何使用？",answer:"Google 可能依其條款使用免費服務的輸入和輸出改善產品，請勿提交敏感、機密或個人資訊。"},
    {question:"可以不用 Gemini Key 就開始 AI 語音聊天嗎？",answer:"可以。Koolo 有符合資格時可用的免費語音額度，不需要先自備 Key；實際可用量與登入選項以網站當下顯示為準。"},
    {question:"為什麼 Gemini API Key 驗證成功卻不能語音聊天？",answer:"基本 Key 驗證不等於 Live 模型可用。請檢查模型權限、配額、計費及瀏覽器麥克風權限，並嘗試設定內的語音測試。"},
    {question:"API Key 需要分享給 Koolo 管理員嗎？",answer:"不需要。請勿透過郵件、聊天或截圖傳送自己的 Key。"}
   ],cta:"設定我的 Gemini API Key",target:"/account#settings-gemini",secondary:"先了解 AI 英文口說練習",secondaryTarget:"/guides/ai-english-speaking"
  },
  en:{
   title:"How to Get a Free Gemini API Key: Illustrated Setup Guide | Koolo",
   description:"Get a Gemini API key with screenshots: open Google AI Studio, create a key, check Free tier and set up Koolo. Learn eligibility, limits and billing.",
   label:"GEMINI API KEY SETUP",headline:"How to get a free Gemini API key",
   intro:"Creating a Gemini API key is free. Eligible Google projects can use the free tier without activating paid billing or adding a credit card. Follow the mobile screenshots to get your own key and set it up in Koolo. You can also try Koolo’s voice allowance when eligible without a key; Google model access and quotas are separate.",
   bullets:["Create a key free of charge in Google’s official AI Studio.","Check Free tier: eligible projects do not need paid billing or a credit card.","Free access is limited by Google’s model access, quota and eligibility."],
   sections:[
    {"heading":"Sign in to Google AI Studio and create an API key","paragraphs":["Open the API Keys page using your own Google account. Reuse an eligible existing free-project key, or select Create API key to make a new one."],"sample":{"label":"Open Google AI Studio","text":"https://aistudio.google.com/apikey","note":"Make sure you are on Google's official website."},"image":{"src":"/assets/guides/gemini-key/01-create.webp","alt":"Create API key button at the top of the API Keys page","width":400,"height":57}},
    {"heading":"Choose a project without paid billing","paragraphs":["Keep the default name if you like. Choose a project without paid billing, such as Default Gemini Project in the example, then select Create key. Do not choose a billed project expecting free usage."],"image":{"src":"/assets/guides/gemini-key/02-project.webp","alt":"Create a new key dialog: select Default Gemini Project, then Create key","width":400,"height":316}},
    {"heading":"Check that Billing tier says Free tier","paragraphs":["Return to the API Keys list and check the project's Billing tier. If it shows Free tier and Google grants your project free access, eligible models have limited free quotas. To stay on the free tier, do not select Set up billing or add a credit card. Some accounts may require additional verification or lack free-tier access."],"image":{"src":"/assets/guides/gemini-key/03-free-tier.webp","alt":"Billing tier shows Free tier; Set up billing is the paid upgrade option","width":400,"height":61}},
    {"heading":"Copy your own API key","paragraphs":["Select the overlapping-squares copy icon beside your key, or open its details and copy the key there. Never share your full key, screenshots containing it, or project identifiers."],"image":{"src":"/assets/guides/gemini-key/04-copy.webp","alt":"Overlapping-squares copy icon beside the API key","width":67,"height":59}},
    {heading:"Return to Koolo, paste and verify your key",paragraphs:["Use the setup button on this page to open the Gemini API Key section of your Koolo account. Paste your key, choose whether to remember it, then save and verify.","Once configured, choose an AI tutor or friend to start practicing. Passing the basic API verification does not guarantee access to every Gemini Live model."]},
    {heading:"Free voice allowance vs. your own Gemini API key",paragraphs:["For a first session, use Koolo's current free voice allowance when eligible without creating a key. For more usage, check sign-in options or bring your own key for supported AI features.","A personal API key does not mean unlimited free voice chat. Check your project's usage, rate limits and billing in Google AI Studio. Live audio and text models may have different terms."],sample:{label:"Official Gemini API pricing",text:"https://ai.google.dev/gemini-api/docs/pricing",note:"Check pricing for the actual model and project tier you use."}},
    {heading:"Fix Gemini API key and voice connection problems",paragraphs:["For a 401 or 403 error, check the validity of the key, project permissions and API restrictions. A 429 error may indicate quota or rate limits: check project usage and billing instead of repeatedly retrying.","If verification works but there is no voice, check browser microphone permission, your audio output device and the voice test in Settings. Also verify that your project has access to the selected Live model."],sample:{label:"Official Gemini API troubleshooting",text:"https://ai.google.dev/gemini-api/docs/troubleshooting",note:"Check the actual error response without sharing your full API key."}}
   ],
   faq:[
    {question:"Is a Gemini API key free?",answer:"Creating a key is free. Eligible free-tier projects can use limited quotas on some models without setting up paid billing or adding a credit card. Check Google’s pricing and the actual Live model before use."},
    {question:"Who can use the Gemini API?",answer:"Google’s developer terms include a minimum age of 18, supported regions and professional or business-use restrictions. API clients offered to users in the EEA, Switzerland or the UK must use paid services under Google’s terms. Check whether your intended use is eligible."},
    {question:"How does Google use free-tier data?",answer:"Google may use unpaid-service inputs and outputs to improve its products under its terms. Do not submit sensitive, confidential or personal information."},
    {question:"Can I try AI voice chat without a Gemini API key?",answer:"Yes. Koolo offers a free voice allowance when eligible without a personal API key. Check current limits and sign-in options in the product."},
    {question:"Why does my Gemini API key work but voice chat fail?",answer:"Basic key verification does not guarantee Live model access. Check model availability, quota, billing and microphone permissions, and try the voice test in Settings."},
    {question:"Should I send my API key to the Koolo team?",answer:"No. Never send your key by email, chat or screenshot."}
   ],cta:"Set up my Gemini API key",target:"/account#settings-gemini",secondary:"Explore AI speaking practice",secondaryTarget:"/guides/ai-english-speaking"
  }
 },
 "ai-reading-aloud":{
 "zh": {
  "title": "AI 英文朗讀糾音｜發音與重音練習｜Koolo",
  "description": "依英文程度選擇朗讀短文，開口練習並請 AI 老師提供發音回饋。",
  "label": "AI 朗讀糾音",
  "headline": "英文朗讀練習：用 AI 老師找出發音問題",
  "intro": "朗讀與自由對話不同：你可以對照原文重複練習，將注意力放在發音、重音與停頓。",
  "bullets": [
   "依程度選擇短文，不必一次讀太長。",
   "讀完一段後先處理最影響理解的字詞。",
   "重新朗讀同一段，觀察修正前後的差異。"
  ],
  "sections": [
   {
    "heading": "先讀這一小段",
    "paragraphs": [
     "先以自然速度朗讀，不必刻意模仿特定口音。注意句子中的重要名詞與動詞。"
    ],
    "sample": {
     "label": "朗讀練習",
     "text": "I usually walk to the station. Today, I took the bus because it was raining.",
     "note": "練習 usually、station、raining，並在句點自然停頓。"
    }
   },
   {
    "heading": "怎麼讓 AI 給出具體回饋？",
    "paragraphs": [
     "進入朗讀糾音，選擇程度或主題，使用生成短文、指定教材或自己的文字。朗讀後依老師回饋重練，先集中一至兩個難點。",
     "AI 回饋可能漏判或誤判，並非正式發音測驗；需要麥克風與可用語音額度。"
    ]
   }
  ],
  "faq": [
   {
    "question": "跟讀與朗讀有什麼不同？",
    "answer": "跟讀先聽示範再模仿；朗讀可以直接根據文字說出整段，再請老師回饋。兩者可以搭配。"
   }
  ],
  "cta": "開始 AI 朗讀糾音",
  "target": "/teacher/pronunciation",
  "secondary": "練習 ed 發音與母音",
  "secondaryTarget": "/guides/english-pronunciation"
 },
 "en": {
  "title": "AI English Reading Aloud & Pronunciation Practice | Koolo",
  "description": "Read a passage aloud at your level and ask an AI tutor for feedback on pronunciation and stress.",
  "label": "AI reading aloud",
  "headline": "Practice English reading aloud with AI feedback",
  "intro": "Reading aloud lets you compare your speech with a fixed passage and repeat it while focusing on sounds, stress and pauses.",
  "bullets": [
   "Choose a short passage at your level.",
   "Focus on the words that most affect comprehension.",
   "Repeat the same passage after feedback."
  ],
  "sections": [
   {
    "heading": "Read this short passage",
    "paragraphs": [
     "Use a comfortable pace and focus on key nouns and verbs rather than imitating an accent."
    ],
    "sample": {
     "label": "Read aloud",
     "text": "I usually walk to the station. Today, I took the bus because it was raining.",
     "note": "Practice usually, station and raining; pause naturally at the full stop."
    }
   },
   {
    "heading": "Get specific feedback",
    "paragraphs": [
     "Open the reading-aloud coach, select a level or topic, and use a generated passage, available material or your own text. Read and repeat one or two difficult parts after feedback.",
     "AI feedback may miss errors and is not a formal pronunciation assessment. A microphone and available voice allowance are required."
    ]
   }
  ],
  "faq": [
   {
    "question": "How is this different from shadowing?",
    "answer": "Shadowing follows a spoken example; reading aloud starts from the written passage. Use both to practice."
   }
  ],
  "cta": "Start AI reading aloud",
  "target": "/teacher/pronunciation",
  "secondary": "Practice vowels and -ed endings",
  "secondaryTarget": "/guides/english-pronunciation"
 }
},
 "japanese-learning":{
 "zh": {
  "title": "AI 日文口說練習｜日文自學教材與旅遊會話｜Koolo",
  "description": "從五十音和基礎句型開始，使用 60 堂日文教材銜接 AI 老師口說；練習日常會話與旅遊情境，開口前可先聽、讀、跟說。語音資格與額度依網站顯示。",
  "label": "日文自學與會話",
  "headline": "AI 日文老師陪你開口：從教材練到旅遊會話",
  "intro": "不必等日文準備得很完美才開始說。Koolo 有 60 堂日文自學教材，涵蓋五十音、基礎文法、旅遊會話、日常表達、單字與閱讀；先看例句、聽日文示範，再帶著教材和 AI 老師練習。想出國前準備，也能從機場、電車、飯店、點餐等實用情境開始。即時語音需麥克風權限，登入與可用額度依頁面顯示。",
  "bullets": [
   "從五十音與基礎句型開始，循序讀教材、聽例句，再用自己的話回答。",
   "擔心說錯時，先練一個短句；熟悉後再請 AI 日文老師接著聊。",
   "出國前挑一堂旅遊日文，練習機場、交通、住宿、點餐或求助。"
  ],
  "sections": [
   {
    "heading": "AI 日文老師：想練時就開口練習",
    "paragraphs": [
     "自己讀教材時卡在發音、句型或不知道怎麼接話，可以從一堂日文教材進入 AI 老師練習。先說你目前會的句子，再請老師用簡單日文回應；需要時，也能用熟悉的語言詢問意思。每次集中練一個情境，比要求自己一次說得完整更容易開始。",
     "即時語音需要麥克風權限；登入要求、每日可用時間及當下資格以 Koolo 頁面顯示為準。"
    ],
    "sample": {
     "label": "從一句話開始",
     "text": "こんにちは。日本語を勉強しています。ゆっくり話してください。",
     "note": "你好，我正在學日文。請慢慢說。先照著說，再把最後一句換成你需要的請求。"
    },
    "link": {
     "label": "打開日文教材與課程",
     "target": "/teacher/japanese"
    }
   },
   {
    "heading": "不敢開口說日文？把第一句縮短",
    "paragraphs": [
     "害怕說錯時，先從自我介紹、點餐或問路的一句話開始，不必背完整對話。說完後聽 AI 老師怎麼回應，再用同一句重說一次；接著只多加一個資訊，例如人數、時間或想要的東西。",
     "今天只練三分鐘也可以：先說一句、聽一個回應，再試著接一句。目標是熟悉開口與接話，不是一次消除所有錯誤。"
    ],
    "sample": {
     "label": "點餐時可以先說",
     "text": "ラーメンを一つお願いします。",
     "note": "請給我一碗拉麵。先練清楚說出需求，再加上「請問推薦什麼？」"
    }
   },
   {
    "heading": "從日文自學教材接到實際會話",
    "paragraphs": [
     "Koolo 日文教材共 60 堂，分成五十音與發音 10 堂、基礎文法 18 堂、旅遊日文 12 堂、日常表達 8 堂、單字 6 堂及閱讀 6 堂。教材先提供重點、例句和可播放的日文示範；進入教材課程後，可以再跟 AI 老師練習，不用把自學和口說拆成兩套流程。",
     "學完「です」句型，就試著介紹自己；看過點餐例句，就讓老師扮演店員。把教材裡的句子換成自己的資訊，才會開始變成能用的會話。"
    ],
    "sample": {
     "label": "把課本句型換成自己的回答",
     "text": "A：お名前は何ですか。 B：山田です。よろしくお願いします。",
     "note": "先理解問句，再替換姓名並練習自然接話。"
    }
   },
   {
    "heading": "出國前日文旅遊情境實戰",
    "paragraphs": [
     "按預計行程挑一個情境先練：機場與入境、電車轉乘、飯店入住、拉麵店點餐、購物或遺失物求助。先用短句講清楚需求，再練習聽懂對方可能的下一句；如果聽不懂，也把「請再說一次」練熟。",
     "以下入口會直接打開日文旅遊教材，可先看範例，再按課程中的按鈕和 AI 老師進行語音練習。"
    ],
    "link": {
     "label": "開始機場與入境日文練習",
     "target": "/teacher/japanese/airport"
    }
   }
  ],
  "faq": [
   {
    "question": "Koolo 有 AI 日文老師可以練口說嗎？",
    "answer": "可以。從日文教材或學習頁進入老師練習，使用日文例句開始對話。需要麥克風權限；登入與語音額度依當下頁面顯示。"
   },
   {
    "question": "日文初學者不敢開口，適合怎麼開始？",
    "answer": "先選一堂五十音或基礎句型教材，讀一個例句、聽示範，再練一句簡短自我介紹或點餐用語。熟悉後再請 AI 老師用簡單日文接話。"
   },
   {
    "question": "可以練出國旅遊會話嗎？",
    "answer": "可以從日文旅遊教材選機場、電車、飯店、餐廳、購物及求助情境，閱讀例句後再與 AI 老師練習。實際語音使用資格與額度以產品頁面為準。"
   }
  ],
  "cta": "開始日文教材",
  "target": "/teacher/japanese",
  "secondary": "練習機場與入境日文",
  "secondaryTarget": "/teacher/japanese/airport"
 },
 "en": {
  "title": "AI Japanese Speaking Practice | Self-Study Lessons & Travel Japanese | Koolo",
  "description": "Start with kana and basic Japanese, then practice with an AI tutor across 60 self-study lessons, everyday conversation, and travel scenarios. Read and listen before speaking; voice eligibility and limits appear on the site.",
  "label": "Japanese self-study and conversation",
  "headline": "Practice Japanese with an AI tutor, from lessons to travel conversations",
  "intro": "You do not need to feel perfectly prepared before you start speaking Japanese. Koolo has 60 lessons covering kana, basic grammar, travel conversations, everyday expressions, vocabulary, and reading. Read an example, listen to Japanese, then practice with an AI tutor. Before a trip, start with practical situations such as airports, trains, hotels, and ordering food. Voice practice needs microphone permission; sign-in and available time are shown in the product.",
  "bullets": [
   "Start with kana and basic sentence patterns, then read, listen, and answer in your own words.",
   "If you are nervous about making mistakes, begin with one short sentence and let the AI tutor respond.",
   "Before traveling, choose a lesson about the airport, transport, hotels, ordering, or asking for help."
  ],
  "sections": [
   {
    "heading": "Practice speaking with an AI Japanese tutor",
    "paragraphs": [
     "If you get stuck on pronunciation, a sentence pattern, or what to say next, open an AI tutor practice from a Japanese lesson. Start with a sentence you already know and ask the tutor to respond in simple Japanese. When needed, ask about the meaning in a language you are comfortable with.",
     "Live voice requires microphone permission. Sign-in requirements and the available daily voice allowance depend on what the Koolo page shows."
    ],
    "sample": {
     "label": "Start with one sentence",
     "text": "こんにちは。日本語を勉強しています。ゆっくり話してください。",
     "note": "Hello, I am studying Japanese. Please speak slowly. Say it once, then change the last request to something you need."
    },
    "link": {
     "label": "Open Japanese lessons",
     "target": "/teacher/japanese"
    }
   },
   {
    "heading": "Nervous about speaking Japanese? Make the first sentence shorter",
    "paragraphs": [
     "You do not need to memorize a full dialogue. Begin with one sentence for introducing yourself, ordering, or asking for directions. Listen to the AI tutor's reply and try the same sentence again; then add just one detail, such as a number, time, or item.",
     "A three-minute practice is enough to get started: say one sentence, listen to one reply, and try one follow-up. The goal is to get used to speaking and responding, not to eliminate every mistake at once."
    ],
    "sample": {
     "label": "A first sentence for ordering",
     "text": "ラーメンを一つお願いします。",
     "note": "One bowl of ramen, please. First make the request clear, then practice asking what the shop recommends."
    }
   },
   {
    "heading": "Move from Japanese self-study lessons into real conversation",
    "paragraphs": [
     "Koolo has 60 Japanese lessons: 10 for kana and pronunciation, 18 for basic grammar, 12 for travel Japanese, 8 for everyday expressions, 6 for vocabulary, and 6 for reading. Lessons provide explanations, examples, and playable Japanese speech. Open a lesson to continue with an AI tutor, so self-study and speaking practice connect in one learning flow.",
     "After a lesson on です sentences, introduce yourself. After reading an ordering example, let the tutor play the shop clerk. Replace the textbook details with your own to turn the example into a conversation you can use."
    ],
    "sample": {
     "label": "Use a sentence pattern for your own answer",
     "text": "A: お名前は何ですか。 B: 山田です。よろしくお願いします。",
     "note": "Understand the question, then replace the name and practice a natural reply."
    }
   },
   {
    "heading": "Practice Japanese travel situations before your trip",
    "paragraphs": [
     "Choose one situation from your itinerary: airport and immigration, trains, hotel check-in, ordering ramen, shopping, or asking for help with a lost item. Start with a short request, then practice listening for a likely reply. Learn how to ask someone to repeat themselves if you get stuck.",
     "Open the travel lesson to read an example first, then use its lesson button to practice speaking with an AI tutor."
    ],
    "link": {
     "label": "Practice Japanese for the airport",
     "target": "/teacher/japanese/airport"
    }
   }
  ],
  "faq": [
   {
    "question": "Can I practice Japanese speaking with an AI tutor on Koolo?",
    "answer": "Yes. Open Japanese lessons or enter tutor practice from the learning page, then start with a Japanese example. Microphone permission is required for voice; sign-in and voice limits are shown in the product."
   },
   {
    "question": "How can a beginner who is nervous about speaking get started?",
    "answer": "Choose a kana or basic grammar lesson, read and listen to one example, then practice a short introduction or ordering phrase. After that, ask the AI tutor to continue in simple Japanese."
   },
   {
    "question": "Can I practice Japanese for a trip?",
    "answer": "Yes. Choose a Japanese travel lesson for the airport, trains, hotels, restaurants, shopping, or asking for help. Read the examples and continue speaking practice with an AI tutor."
   }
  ],
  "cta": "Start Japanese lessons",
  "target": "/teacher/japanese",
  "secondary": "Practice airport Japanese",
  "secondaryTarget": "/teacher/japanese/airport"
 }
},
 "english-prefix-re":{
 "zh": {
  "title": "英文字首 re- 是什麼意思？例字與練習｜Koolo",
  "description": "理解 re- 的再次之意，練習 rewrite、reread、reuse 與 recheck，直接進入單字拆解測驗。",
  "label": "英文字首 re-",
  "headline": "英文字首 re-：從單字拆解記住再次的意思",
  "intro": "字首是理解陌生單字的線索。re- 在 rewrite 等例字中表示再次，但不能套用到每個以 re 開頭的字。",
  "bullets": [
   "先找出熟悉的基本字。",
   "把 re- 的意思和整句情境一起理解。",
   "用站內單字拆解測驗確認理解。"
  ],
  "sections": [
   {
    "heading": "先看單字拆解",
    "paragraphs": [
     "rewrite = re + write（重寫）；reread = re + read（重讀）；reuse = re + use（重複使用）；recheck = re + check（重新檢查）。"
    ]
   },
   {
    "heading": "試著用句子理解",
    "paragraphs": [
     "Please recheck the total. 意思是請重新檢查總額。",
     "不要把所有 re 開頭的字都翻成再次；例如 real 不是 re + al。遇到不確定的字應查字典。"
    ]
   }
  ],
  "faq": [
   {
    "question": "如何繼續練其他字首？",
    "answer": "在單字拆解中切換規律，練 un-、dis-、pre- 等字首，並完成測驗或請老師延伸。"
   }
  ],
  "cta": "開始 re- 單字拆解測驗",
  "target": "/teacher/phrasebook?view=word-building&group=re",
  "secondary": "學習英文文法",
  "secondaryTarget": "/teacher/course/grammar"
 },
 "en": {
  "title": "English Prefix re-: Meaning, Examples and Practice | Koolo",
  "description": "Learn how re- means again in rewrite, reread, reuse and recheck, then practice with a word-building quiz.",
  "label": "English prefix re-",
  "headline": "The English prefix re-: learn words that mean again",
  "intro": "Prefixes can give useful clues. In words such as rewrite, re- means again, but the same spelling does not guarantee that meaning in every word.",
  "bullets": [
   "Identify a familiar base word.",
   "Use sentence context to check meaning.",
   "Test yourself with the word-building quiz."
  ],
  "sections": [
   {
    "heading": "Break down the words",
    "paragraphs": [
     "Rewrite means write again; reread means read again; reuse means use again; recheck means check again."
    ]
   },
   {
    "heading": "Learn with context",
    "paragraphs": [
     "Please recheck the total. Here, the speaker wants you to check it again.",
     "Not every word beginning with re contains this prefix. Real, for example, is not re + al. Check a dictionary when unsure."
    ]
   }
  ],
  "faq": [
   {
    "question": "How can I learn more prefixes?",
    "answer": "Switch patterns in the word-building activity to study un-, dis-, pre- and more. Try a quiz or ask the tutor for further practice."
   }
  ],
  "cta": "Practice the re- word-building quiz",
  "target": "/teacher/phrasebook?view=word-building&group=re",
  "secondary": "Explore English grammar",
  "secondaryTarget": "/teacher/course/grammar"
 }
},
 "english-phrasal-verbs":{
  zh:{
   title:"英文片語動詞怎麼用？pick up 例句與情境練習｜Koolo",
   description:"用 pick up 練英文片語動詞：看順路買東西、接人、學會新說法等情境差異，掌握代名詞位置，讀對話並接續 AI 老師練習。",
   label:"英文片語動詞",
   headline:"英文片語動詞怎麼用？用 pick up 看懂意思與句型",
   intro:"片語動詞由動詞和小品詞組成，意思要看搭配與情境。Koolo 英文小技巧的片語動詞系列共有 30 堂；這篇用 pick up 示範常見用法與受詞位置，最後可開啟對應互動課，再請 AI 老師陪你練同一個片語。",
   bullets:[
    "先從例句看 pick up 在不同生活情境中的意思。",
    "比較名詞與代名詞受詞的位置，避免說成 pick up it。",
    "挑一個情境改成自己的句子，再接續互動課與 AI 老師練習。"
   ],
   sections:[
    {
     heading:"從生活情境理解 pick up",
     paragraphs:["片語動詞通常不能只靠逐字翻譯理解。看受詞和前後文，才能判斷 pick up 是拿起、順路買來、去接某人，或逐漸學會一種說法。"],
     table:{
      headers:["情境","例句","句意"],
      rows:[
       ["拿起物品","Please pick up the keys.","請把鑰匙拿起來。"],
       ["順路買來","Could you pick up some milk on your way home?","你回家路上可以順便買牛奶嗎？"],
       ["去接某人","Could you pick me up at seven?","你可以七點來接我嗎？"],
       ["逐漸學會","She picked up a few phrases from the show.","她從那部影集中學會幾個說法。"]
      ],
      note:"pick up 的確切意思依受詞和情境改變；遇到不確定的用法，請用完整句子查證。"
     }
    },
    {
     heading:"pick up 的受詞位置：名詞可以移動，代名詞放中間",
     paragraphs:["這裡的 pick up 可以分開放受詞：pick up the keys 和 pick the keys up 都可以。若受詞是 it、them 這類代名詞，放在動詞和 up 中間：pick them up。"],
     sample:{label:"位置對照",text:"pick up the keys / pick the keys up\npick them up（正確）\npick up them（不正確）",note:"這條規則以本頁示範的 pick up 用法為例；不同片語動詞的受詞位置不一定相同。"}
    },
    {
     heading:"把片語放進一段短對話",
     paragraphs:["先看問句中的 pick up 指的是順路購買，還是接送。注意第二句的 me 放在動詞與 up 之間。"],
     sample:{label:"順路買東西與接人",text:"A: Could you pick up some milk on your way home?\nB: Sure. Do we need anything else?\nA: Could you pick me up at seven, too?\nB: Of course.",note:"聽見 pick up 後，從後面的受詞判斷說話者要買東西，還是接某人。"}
    },
    {
     heading:"換成自己的情境，然後開口練習",
     paragraphs:["把 milk 換成你真的會順路買的東西，或把 me 和 seven 換成你要接的人與時間。先大聲說出改寫後的句子，再開啟 pick up 互動課，從例句和情境對話練習；在最後一區可請 AI 老師依這堂課的教材內容繼續對話。"],
     sample:{label:"替換練習",text:"Could you pick up ___ on your way home?\nCould you pick ___ up at ___?",note:"先自己填入內容並說出來，再與 AI 老師練習追問和回答。"}
    }
   ],
   faq:[
    {question:"什麼是英文片語動詞？",answer:"片語動詞通常由動詞和一個小品詞搭配而成，整體意思要放回句子情境理解。不同片語的意思與受詞位置可能不同。"},
    {question:"pick up 只有「拿起來」的意思嗎？",answer:"不是。依照受詞和情境，pick up 也可以指順路買來、去接某人，或從接觸中逐漸學會某種說法。"},
    {question:"可以說 pick up it 嗎？",answer:"本頁介紹的可分開用法中，代名詞放在中間，說 pick it up；名詞受詞則可放在 pick up 後面或 pick 和 up 中間。"}
   ],
   cta:"開啟 pick up 互動課",
   target:"/teacher/course/picture-english?lesson=pick-up",
   secondary:"看更多英文口說練習方式",
   secondaryTarget:"/guides/ai-english-speaking"
  },
  en:{
   title:"English Phrasal Verbs: Pick Up Meaning, Examples & Practice | Koolo",
   description:"Learn how pick up changes by context, from buying something on the way to collecting someone and learning a phrase. See object placement and continue with an interactive lesson and AI tutor.",
   label:"English phrasal verbs",
   headline:"How to use the phrasal verb pick up: meanings and examples",
   intro:"A phrasal verb combines a verb with a particle, and its meaning depends on context. Koolo’s English Tips phrasal-verb series has 30 lessons. This guide uses pick up to show common meanings and object placement, then links to its interactive lesson and a related AI tutor conversation.",
   bullets:[
    "Use the context to understand several everyday meanings of pick up.",
    "Compare noun and pronoun placement, including why pick up it is incorrect here.",
    "Adapt an example to your own situation, then continue with the lesson and AI tutor."
   ],
   sections:[
    {
     heading:"Understand pick up through everyday situations",
     paragraphs:["A phrasal verb cannot always be understood by translating each word separately. Look at the object and surrounding context to tell whether pick up means lift, buy something on the way, collect a person, or learn an expression informally."],
     table:{
      headers:["Situation","Example","Meaning"],
      rows:[
       ["Lift an object","Please pick up the keys.","Lift the keys."],
       ["Buy on the way","Could you pick up some milk on your way home?","Buy and bring some milk."],
       ["Collect someone","Could you pick me up at seven?","Come and get me at seven."],
       ["Learn informally","She picked up a few phrases from the show.","She learned a few phrases from the show."]
      ],
      note:"The exact meaning of pick up depends on the object and context. Check a complete sentence when you are unsure."
     }
    },
    {
     heading:"Where does the object go? Nouns can move; pronouns go in the middle",
     paragraphs:["In the uses shown here, pick up can be separated by a noun object: pick up the keys and pick the keys up are both possible. A pronoun such as it or them goes between the verb and up: pick them up."],
     sample:{label:"Compare the positions",text:"pick up the keys / pick the keys up\npick them up (correct)\npick up them (incorrect)",note:"This rule is for the pick up uses shown here. Object placement differs across phrasal verbs."}
    },
    {
     heading:"Put it in a short conversation",
     paragraphs:["Use the object and context to tell whether pick up means buying something or collecting a person. Notice that me sits between the verb and up in the second request."],
     sample:{label:"Buying something and collecting someone",text:"A: Could you pick up some milk on your way home?\nB: Sure. Do we need anything else?\nA: Could you pick me up at seven, too?\nB: Of course.",note:"Listen for the object after pick up to understand the request."}
    },
    {
     heading:"Make the example your own, then speak it",
     paragraphs:["Replace milk with something you might actually buy, or change me and seven to the person and time you need. Say your version aloud, then open the pick up lesson to practice with examples and a situational dialogue. Its final panel lets you continue with the AI tutor using that lesson’s material."],
     sample:{label:"Try a substitution",text:"Could you pick up ___ on your way home?\nCould you pick ___ up at ___?",note:"Fill in the blanks and say the sentences before continuing with the AI tutor."}
    }
   ],
   faq:[
    {question:"What is an English phrasal verb?",answer:"A phrasal verb combines a verb with a particle. Its meaning depends on how it is used in context, and object placement can differ from one phrasal verb to another."},
    {question:"Does pick up only mean to lift something?",answer:"No. Depending on the object and context, it can also mean to buy something on the way, collect someone, or learn an expression through exposure."},
    {question:"Can I say pick up it?",answer:"For the separable uses shown here, put a pronoun between the verb and particle: pick it up. A noun object can follow pick up or appear between pick and up."}
   ],
   cta:"Open the pick up lesson",
   target:"/teacher/course/picture-english?lesson=pick-up",
   secondary:"See how to practice English speaking",
   secondaryTarget:"/guides/ai-english-speaking"
  }
 },
 "english-prefix-re":{
 "zh": {
  "title": "英文字首 re- 是什麼意思？例字與練習｜Koolo",
  "description": "理解 re- 的再次之意，練習 rewrite、reread、reuse 與 recheck，直接進入單字拆解測驗。",
  "label": "英文字首 re-",
  "headline": "英文字首 re-：從單字拆解記住再次的意思",
  "intro": "字首是理解陌生單字的線索。re- 在 rewrite 等例字中表示再次，但不能套用到每個以 re 開頭的字。",
  "bullets": [
   "先找出熟悉的基本字。",
   "把 re- 的意思和整句情境一起理解。",
   "用站內單字拆解測驗確認理解。"
  ],
  "sections": [
   {
    "heading": "先看單字拆解",
    "paragraphs": [
     "rewrite = re + write（重寫）；reread = re + read（重讀）；reuse = re + use（重複使用）；recheck = re + check（重新檢查）。"
    ]
   },
   {
    "heading": "試著用句子理解",
    "paragraphs": [
     "Please recheck the total. 意思是請重新檢查總額。",
     "不要把所有 re 開頭的字都翻成再次；例如 real 不是 re + al。遇到不確定的字應查字典。"
    ]
   }
  ],
  "faq": [
   {
    "question": "如何繼續練其他字首？",
    "answer": "在單字拆解中切換規律，練 un-、dis-、pre- 等字首，並完成測驗或請老師延伸。"
   }
  ],
  "cta": "開始 re- 單字拆解測驗",
  "target": "/teacher/phrasebook?view=word-building&group=re",
  "secondary": "學習英文文法",
  "secondaryTarget": "/teacher/course/grammar"
 },
 "en": {
  "title": "English Prefix re-: Meaning, Examples and Practice | Koolo",
  "description": "Learn how re- means again in rewrite, reread, reuse and recheck, then practice with a word-building quiz.",
  "label": "English prefix re-",
  "headline": "The English prefix re-: learn words that mean again",
  "intro": "Prefixes can give useful clues. In words such as rewrite, re- means again, but the same spelling does not guarantee that meaning in every word.",
  "bullets": [
   "Identify a familiar base word.",
   "Use sentence context to check meaning.",
   "Test yourself with the word-building quiz."
  ],
  "sections": [
   {
    "heading": "Break down the words",
    "paragraphs": [
     "Rewrite means write again; reread means read again; reuse means use again; recheck means check again."
    ]
   },
   {
    "heading": "Learn with context",
    "paragraphs": [
     "Please recheck the total. Here, the speaker wants you to check it again.",
     "Not every word beginning with re contains this prefix. Real, for example, is not re + al. Check a dictionary when unsure."
    ]
   }
  ],
  "faq": [
   {
    "question": "How can I learn more prefixes?",
    "answer": "Switch patterns in the word-building activity to study un-, dis-, pre- and more. Try a quiz or ask the tutor for further practice."
   }
  ],
  "cta": "Practice the re- word-building quiz",
  "target": "/teacher/phrasebook?view=word-building&group=re",
  "secondary": "Explore English grammar",
  "secondaryTarget": "/teacher/course/grammar"
 }
},
 "employee-english-training":{
 "zh": {
  "title": "員工英文課程與培訓怎麼選？企業內訓 vs AI 口說練習｜Koolo",
  "description": "規劃員工英文課程與內訓前先看這篇：比較傳統企業外派英文班、線上家教與 AI 口說練習的費用與彈性，附 4 週職場英文導入藍圖，協助員工免費開始每日 10 分鐘口說練習。",
  "label": "職場英文培訓",
  "headline": "員工英文課程與培訓怎麼規劃？傳統內訓與 AI 口說練習全比較",
  "intro": "規劃員工英文培訓，先釐清團隊要練什麼：是統一提升會議溝通，還是讓員工每天多開口？這篇比較企業包班、真人家教與 AI 口說，並提供一套可用個人帳號先試行的 4 週練習計畫。",
  "bullets": [
   "需要統一安排上課與考核，先評估企業包班；需要密集個別回饋，可選真人家教。",
   "把每天用得到的會議、簡報、協作與協商，拆成短時間口說練習。",
   "第 1 週和第 4 週做一次同題練習，比對說明、追問與確認下一步的表現。"
  ],
  "sections": [
   {
    "heading": "先釐清你的培訓需求：3 種員工英文課程模式比較",
    "paragraphs": [
     "先比較預算、員工能否同時上課，以及是否需要統一追蹤出席或學習成果。"
    ],
    "table": {
     "headers": [
      "模式",
      "常見費用",
      "優點",
      "限制",
      "最適合情境"
     ],
     "rows": [
      [
       "企業外派內訓／實體包班",
       "約 NT$1,500–3,800／小時（預算估算）",
       "可依部門客製，可詢問結案報告與出席管理",
       "費用較高、時間固定、缺席不易補課，每人開口時間較少",
       "預算充足、需要統一考核與實體互動的團隊"
      ],
      [
       "線上真人 1 對 1",
       "依平台與時數計費",
       "彈性較高、有真人回饋",
       "單價通常較高，排課仍需配合老師時間",
       "特定主管或業務的高強度口說需求"
      ],
      [
       "AI 語音口說（個人自學／補強）",
       "從每日免費額度起步",
       "有可用額度時可隨開隨練，不怕尷尬，也能反覆重說同一情境",
       "Koolo 未提供企業管理後台或正式語言證照",
       "員工養成日常開口習慣，或搭配傳統內訓做課後練習"
      ]
     ],
     "note": "包班金額是規劃預算的參考，不是市場均價或 Koolo 報價。實際費用與報告項目請依班級人數、授課地點、師資及供應商書面報價確認。"
    }
   },
   {
    "heading": "沒有大筆內訓預算？4 週員工職場英文練習藍圖",
    "paragraphs": [
     "第一和第四週各錄一次 3 分鐘的同題練習，不用正式考試即可對照。同事可以選進度回報或客戶問答，用同一套虛構資料完成兩次。"
    ],
    "weeks": [
     {
      "heading": "第 1 週：遠端會議與進度回報",
      "paragraphs": [
       "每天選一個情境，例如報告目前進度、解釋遇到的問題或確認交付期限。先說三句完整的英文，再請 AI 老師追問一次。",
       "進階練習：用一句話說明可能的風險，再提出一個替代方案。"
      ],
      "sample": {
       "label": "工作進度示範",
       "text": "We have finished the first draft. We are waiting for feedback. Could we confirm the deadline?",
       "note": "先交代已完成事項，再說明阻礙，最後確認期限。"
      }
     },
     {
      "heading": "第 2 週：跨部門協作與委婉回饋",
      "paragraphs": [
       "練習請同事澄清需求、委婉提出不同意見、確認負責人及下一步。不要只背單句，要能接續對方的回答。",
       "進階練習：會議結尾用英文確認負責人與交付日。"
      ],
      "sample": {
       "label": "協作句型",
       "text": "Could you clarify the requirement? I see your point, but I have another suggestion. Who will take the next step?",
       "note": "選一個句型，換成自己的工作情境再說一次。"
      }
     },
     {
      "heading": "第 3 週：英文簡報與 Q&A 追問",
      "paragraphs": [
       "用「簡報目的 → 兩個重點 → 下一步」做一分鐘的開場，再請對方追問。遇到沒準備好的問題，先確認對方問的是什麼；如果需要查資料，說明何時回覆，不必當場猜答案。"
      ],
      "sample": {
       "label": "遇到沒準備好的問題",
       "text": "Let me make sure I understand your question. I’ll check the figures and get back to you by tomorrow.",
       "note": "把承諾的回覆時間換成你真的能做到的時間。"
      }
     },
     {
      "heading": "第 4 週：商務協商與客戶溝通",
      "paragraphs": [
       "先確認報價包含的項目、交付範圍與時程。遇到超出範圍的要求，說明目前無法做到的部分，再提出價格、時程或範圍上的折衷方案。"
      ],
      "sample": {
       "label": "禮貌婉拒並提出替代方案",
       "text": "We can’t include that in the current quote, but we could deliver a smaller version by Friday.",
       "note": "最後用一句話確認彼此同意的下一步。"
      }
     }
    ]
   },
   {
    "heading": "每天 10 分鐘怎麼練最有效？（與資安提醒）",
    "paragraphs": [
     "完成程度評估後，可從 Koolo 商務英文課程練遠端會議、工作進度、協商與面試，再用團隊協作課程練站會、合作和回饋；也可搭配職場英文教材的常用詞彙與情境題。把課程情境換成自己的工作內容，每次先講三句，再請 AI 老師追問一次。",
     "建議每次練習 10 分鐘：2 分鐘準備、5 分鐘對話、3 分鐘整理與重說。AI 語音需麥克風與可用額度；實際使用資格及費用以網站當下顯示為準。",
     "用虛構公司、人物與數字練習。不要貼入內部報表、合約原文、公司機密或客戶個資。"
    ]
   },
   {
    "heading": "先評估程度，找到個人練習起點",
    "paragraphs": [
     "登入 Koolo 後可進行約四分鐘的 AI 英文口說程度評估，另有最多一分鐘收尾。結果依口說回答提供程度估計，可協助選擇練習難度，不是正式檢定或企業評量。",
     "評估後先從熟悉的工作情境和自己說得出的短句開始；熟悉後，再增加追問、說明原因或確認下一步。"
    ],
    "link": {
     "label": "登入並測測英文口說程度",
     "target": "/teacher/live?intent=assessment"
    }
   }
  ],
  "faq": [
   {
    "question": "員工英文課程一定要包班外派嗎？",
    "answer": "不一定要。若團隊人數少、時間分散或預算有限，可先讓員工透過 AI 口說工具建立每日開口習慣；待核心成員有穩定練習後，再把預算集中在特定主題的工作坊或真人教練。"
   },
   {
    "question": "Koolo 適合用來做員工英文培訓嗎？",
    "answer": "適合作為員工日常口說自學、個人進修補助選項，或傳統企業英文內訓的課後練習工具。目前 Koolo 以個人帳號與瀏覽器直接使用為主，尚未提供企業後台或統一授權管理；員工可先利用每日免費語音額度體驗商務英文與團隊協作課程。"
   },
   {
    "question": "怎麼評估員工口說有沒有進步？",
    "answer": "建議採用「同一情境前後重練法」：第 1 週與第 4 週各練習一次 3 分鐘的進度回報或客戶 Q&A，對照是否能清楚說明重點、接住追問並確認下一步。"
   },
   {
    "question": "用 AI 練職場英文有資安風險嗎？",
    "answer": "建議以通用角色扮演與虛構數據練習，避免輸入公司內部報表、客戶名稱或合約原文。"
   }
  ],
  "cta": "開始免費練習商務英文口說",
  "target": "/teacher/course/business",
  "secondary": "練習團隊協作情境",
  "secondaryTarget": "/teacher/course/teamwork",
  "ctaNote": "免綁定企業方案，用瀏覽器直接開始每日免費語音額度。"
 },
 "en": {
  "title": "Employee English Training: Level Check & Workplace Speaking | Koolo",
  "description": "Start with a sign-in required AI speaking level check, then practice meetings, progress updates and teamwork through an individual workplace English routine.",
  "label": "Workplace English training",
  "headline": "Employee English training: assess your level, then practice workplace speaking",
  "intro": "Begin with a speaking level estimate, then practice the communication tasks you face at work: meetings, progress updates and collaboration. This guide offers an individual study routine and ideas for training planning; it does not describe a separate corporate platform.",
  "bullets": [
   "Sign in for an AI speaking level estimate and choose a comfortable starting point.",
   "Practice meetings, progress updates and teamwork as spoken scenarios.",
   "Repeat one scenario each week and note how clearly you respond."
  ],
  "sections": [
   {
    "heading": "Start with a speaking level check",
    "paragraphs": [
     "After signing in, you can take Koolo's AI English speaking assessment. It takes about four minutes, with up to one extra minute to wrap up. It provides an estimate based on spoken answers to help you choose a practice level; it is not a formal certification or employee evaluation.",
     "Start with familiar work situations and short sentences you can already say. Add follow-up questions, reasons and next steps as you get more comfortable."
    ],
    "link": {
     "label": "Sign in and check your speaking level",
     "target": "/teacher/live?intent=assessment"
    }
   },
   {
    "heading": "Week one: meetings and status updates",
    "paragraphs": [
     "Pick one scenario a day, such as reporting progress, explaining a blocker or confirming a deadline. Say three complete sentences and ask an AI tutor for one follow-up question."
    ],
    "sample": {
     "label": "Status update example",
     "text": "We have finished the first draft. We are waiting for feedback. Could we confirm the deadline?",
     "note": "State the completed task, explain the blocker and confirm the deadline."
    }
   },
   {
    "heading": "Week two: collaboration and feedback",
    "paragraphs": [
     "Practice clarifying requirements, offering a different opinion politely and confirming who owns the next step. Respond to a follow-up instead of memorizing isolated sentences."
    ],
    "sample": {
     "label": "Collaboration phrases",
     "text": "Could you clarify the requirement? I see your point, but I have another suggestion. Who will take the next step?",
     "note": "Choose one phrase and adapt it to your own scenario."
    }
   },
   {
    "heading": "Combine lessons with short speaking sessions",
    "paragraphs": [
     "After the level check, use Koolo's business English course for meetings, updates, negotiation and interviews. Try the teamwork course for standups, collaboration and feedback, or explore workplace vocabulary and original practice sets. Adapt a prompt to your own work, speak three sentences, and ask the AI tutor one follow-up question.",
     "A suggested ten-minute routine: two minutes to prepare, five to converse and three to review and repeat. Voice requires a microphone and available allowance; current eligibility and pricing are shown in the product."
    ]
   },
   {
    "heading": "Evaluate your own progress",
    "paragraphs": [
     "Repeat a simulated situation each week and record whether you can explain your purpose, provide relevant details, understand a follow-up and agree on next steps. Next week, practice the part that felt hardest. Use fictional examples rather than confidential company or customer information.",
     "This is a personal learning routine, not a formal language certification or an enterprise training report."
    ]
   }
  ],
  "faq": [
   {
    "question": "Can Koolo support employee English training?",
    "answer": "Its existing business English lessons and AI speaking tools can supplement individual employee practice. This guide does not promise corporate account management, group licensing, an enterprise dashboard or dedicated corporate training services."
   }
  ],
  "cta": "Start the business English course",
  "target": "/teacher/course/business",
  "secondary": "Practice teamwork English",
  "secondaryTarget": "/teacher/course/teamwork"
 }
}
};
export function getGuide(slug:string|undefined,locale:GuideLocale):GuideContent|null{
 if(!slug||!Object.hasOwn(guides,slug))return null;
 return guides[slug as GuideSlug][locale];
}
