import type {SelfStudyQuestion} from "./selfStudyQuiz";

// Original A1 practice. Each question has a single correct option in its context.
const be:readonly SelfStudyQuestion[]=[
 {id:"be-1",prompt:"I ___ ready for the meeting.",options:["am","is","are"],correctIndex:0,explanationZh:"主詞 I 搭配 am：I am ready.",explanationEn:"Use am with I: I am ready."},
 {id:"be-2",prompt:"My sister ___ at home.",options:["am","are","is"],correctIndex:2,explanationZh:"My sister 是第三人稱單數，搭配 is。",explanationEn:"My sister is third-person singular, so use is."},
 {id:"be-3",prompt:"They ___ not tired.",options:["is","are","am"],correctIndex:1,explanationZh:"They 搭配 are，否定詞 not 放在 are 後。",explanationEn:"Use are with they and put not after are."},
 {id:"be-4",prompt:"___ you a new student?",options:["Is","Am","Are"],correctIndex:2,explanationZh:"You 搭配 are，疑問句把 Are 放在主詞前。",explanationEn:"Use are with you and place it before the subject in a question."},
 {id:"be-5",prompt:"The two books ___ on the desk.",options:["is","are","am"],correctIndex:1,explanationZh:"The two books 是複數主詞，搭配 are。",explanationEn:"The subject refers to two books, so use plural are."}
];
const present:readonly SelfStudyQuestion[]=[
 {id:"present-1",prompt:"He ___ coffee every morning.",options:["drink","drinks","drinking"],correctIndex:1,explanationZh:"Every morning 表示習慣，第三人稱單數 he 的動詞加 -s。",explanationEn:"Every morning signals a routine; add -s with third-person singular he."},
 {id:"present-2",prompt:"We ___ English after dinner every day.",options:["studies","studying","study"],correctIndex:2,explanationZh:"We 在一般現在式使用原形 study。",explanationEn:"Use the base form study with we in the present simple."},
 {id:"present-3",prompt:"Mia ___ TV on Fridays.",options:["watches","watch","watchs"],correctIndex:0,explanationZh:"Mia 是第三人稱單數；watch 以 ch 結尾，加 -es 變成 watches。",explanationEn:"Mia is third-person singular; verbs ending in ch take -es."},
 {id:"present-4",prompt:"My brother ___ math at school.",options:["study","studies","studys"],correctIndex:1,explanationZh:"Study 的子音加 y 結尾，第三人稱單數改 y 為 ies。",explanationEn:"For study, change consonant + y to -ies in the third-person singular."},
 {id:"present-5",prompt:"Water ___ at 100°C at standard atmospheric pressure.",options:["boil","boiling","boils"],correctIndex:2,explanationZh:"一般事實用現在式；water 是不可數名詞，以單數處理，因此用 boils。",explanationEn:"Use present simple for general facts. Water is a mass noun and takes boils."}
];
const articles:readonly SelfStudyQuestion[]=[
 {id:"articles-1",prompt:"She bought ___ umbrella. (First mention.)",options:["a","an","the"],correctIndex:1,explanationZh:"Umbrella 以母音音素開頭，首次提到的單數可數名詞使用 an。",explanationEn:"Umbrella begins with a vowel sound; use an for the first mention."},
 {id:"articles-2",prompt:"He is ___ university student. (Use an indefinite article.)",options:["an","the","a"],correctIndex:2,explanationZh:"University 雖以 u 開頭，但發音先是 /j/ 子音，因此用 a。",explanationEn:"University starts with a /j/ consonant sound, so use a."},
 {id:"articles-3",prompt:"I found a key. ___ key was under the sofa.",options:["The","A","An"],correctIndex:0,explanationZh:"第二次提到前句的同一把鑰匙，使用定冠詞 the。",explanationEn:"The second sentence refers to the same key, so use the."},
 {id:"articles-4",prompt:"Choose the natural phrase: ___ honest person.",options:["a","an","no article"],correctIndex:1,explanationZh:"Honest 的 h 不發音，開頭是母音音素，因此使用 an。",explanationEn:"The h in honest is silent, so the word starts with a vowel sound and takes an."},
 {id:"articles-5",prompt:"___ water is essential for life. (Water in general.)",options:["A","The","No article"],correctIndex:2,explanationZh:"泛指不可數名詞 water 時通常不加冠詞。",explanationEn:"Use no article for the mass noun water when speaking generally."}
];
// Original practice aligned with the existing grammar lesson IDs and rules.
type QuestionRow=[prompt:string,options:string[],correctIndex:number,explanationZh:string,explanationEn:string];
const grammarRows:Record<string,QuestionRow[]>={
 "grammar_a1_questions":[
  ["___ your father work here?",["Do","Is","Does"],2,"Your father 是第三人稱單數，問句用 Does + 主詞 + 原形。","Use does with a third-person singular subject, followed by the base verb."],
  ["I ___ eat meat. (Negative)",["don't","doesn't","am not"],0,"I 的一般現在式否定用 don't + 原形。","Use don't plus the base verb with I."],
  ["Does Leo ___ tennis?",["plays","play","playing"],1,"助動詞 does 已標記第三人稱單數，play 用原形。","Does already marks third-person singular; use the base form play."],
  ["They ___ live near the station. (Negative)",["doesn't","isn't","don't"],2,"They 搭配 don't，不用 doesn't。","Use don't with they, not doesn't."],
  ["Choose the correct present-simple question.",["Does she like tea?","Do she likes tea?","Does she likes tea?"],0,"Does 後的實義動詞必須是原形 like。","After does, use the base verb like."]
 ],
 "grammar_a1_nouns":[
  ["We need two ___ for the salad.",["tomatoes","tomato","tomatos"],0,"two 後用複數；tomato 的複數為 tomatoes。","Use a plural after two; the plural of tomato is tomatoes."],
  ["How ___ water do you drink every day?",["many","much","few"],1,"Water 是不可數名詞，詢問數量用 how much。","Water is a mass noun; ask how much."],
  ["There are ___ chairs in the room. (A small number.)",["a little","much","a few"],2,"Chairs 是可數複數，少量用 a few。","Chairs is plural countable; use a few for a small number."],
  ["I need three ___ of milk.",["cups","milks","cup"],0,"Milk 不可數，用 three cups of milk 計算份量。","Count portions of milk using three cups of milk."],
  ["Which phrase is standard English?",["many informations","some information","an information"],1,"Information 一般不可數，可用 some information。","Information is normally uncountable; use some information."]
 ],
 "grammar_a1_prepositions":[
  ["The meeting starts ___ 9:30.",["on","at","in"],1,"9:30 是一天中的具體時刻，時刻前使用 at。","Use at for a clock time."],
  ["My birthday is ___ June 12.",["on","at","in"],0,"June 12 是特定日期，日期與星期前通常使用 on。","Use on for a specific date."],
  ["The course begins ___ September.",["on","at","in"],2,"September 是月份，月份前使用 in，而非 on 或 at。","Use in for a month."],
  ["The keys are ___ the table's surface.",["in","on","at"],1,"鑰匙接觸桌子的表面，因此用 on 表示位於表面上。","Use on for contact with a surface."],
  ["The milk is ___ the closed fridge.",["in","at","on"],0,"位於冰箱內部用 in。","Use in for something inside a space."]
 ],
 "grammar_a2_past":[
  ["Yesterday we ___ our grandparents.",["visit","visits","visited"],2,"Yesterday 是已結束時間，visit 加 -ed。","Yesterday is finished time; use visited."],
  ["She ___ to the library last night.",["go","went","gone"],1,"Go 的不規則過去式是 went。","The irregular past of go is went."],
  ["Did you ___ breakfast this morning?",["eat","ate","eaten"],0,"Did 後用原形 eat。","Use the base form eat after did."],
  ["I ___ the email last Monday. (Negative)",["didn't sent","don't sent","didn't send"],2,"過去否定用 didn't + 原形 send。","Use didn't plus the base verb send."],
  ["They ___ the film two days ago.",["see","saw","seen"],1,"Two days ago 指已結束的過去；see 的過去式為 saw。","Two days ago is finished time; the past of see is saw."]
 ],
 "grammar_a2_continuous":[
  ["Look! The baby ___.",["is sleeping","sleeps","sleep"],0,"Look! 指正在發生的動作，用 is + sleeping。","Look signals an action happening now; use is sleeping."],
  ["I usually walk, but right now I ___ the bus.",["take","takes","am taking"],2,"Right now 強調正在進行，用 am taking。","Right now emphasizes an action in progress; use am taking."],
  ["Choose the standard expression of knowing a fact.",["I am know the answer.","I know the answer.","I am knowing the answer."],1,"Know 是狀態動詞，一般用簡單式表達知道。","Know is stative and normally uses a simple form for knowledge."],
  ["___ the children playing outside now?",["Is","Are","Do"],1,"Children 是複數，現在進行式問句用 Are。","Children is plural; use are in the continuous question."],
  ["Listen! Someone ___ at the door.",["knock","is knock","is knocking"],2,"正在敲門用 is + knocking。","Use is plus knocking for an action in progress."]
 ],
 "grammar_a2_future":[
  ["Choose the correctly formed going-to plan.",["I'm going visit my aunt.","I'm going to visit my aunt.","I going to visit my aunt."],1,"計畫句型為 be going to + 原形。","Form the going-to future with be going to plus the base verb."],
  ["The phone is ringing. Choose a correctly formed spontaneous offer.",["I'll answering it.","I will to answer it.","I'll answer it."],2,"Will 後接原形 answer，可表當下決定。","Will takes the base verb and can express a decision made now."],
  ["We've booked a table. Complete using the present continuous: We ___ at seven.",["are meeting","meeting","are meet"],0,"已安排的未來活動可用 are meeting。","Use are meeting for a future arrangement in the present continuous."],
  ["Look at those dark clouds. Complete the going-to prediction: It ___ rain.",["is going to","going to","is going"],0,"有眼前跡象的預測可用 is going to + 原形。","An evidence-based prediction can use is going to plus a base verb."],
  ["Choose the grammatically correct future question.",["Will you to join us?","Will you joining us?","Will you join us?"],2,"Will + 主詞 + 原形是正確問句結構。","Use will plus subject plus base verb in a future question."]
 ],
 "grammar_a2_compare":[
  ["This bag is ___ than that one.",["more cheap","cheapest","cheaper"],2,"Cheap 為短形容詞，比較級用 cheaper。","Use cheaper as the comparative of cheap."],
  ["Of these three routes, this is the ___ convenient.",["most","more","much"],0,"Convenient 的最高級為 most convenient。","Use most convenient for the superlative."],
  ["Today's results are ___ than yesterday's. (good)",["gooder","best","better"],2,"Good 的不規則比較級為 better。","Better is the irregular comparative of good."],
  ["This room is larger ___ mine.",["as","than","to"],1,"比較級後接 than 引出比較對象。","Use than after a comparative."],
  ["Choose the correctly formed comparative.",["more easier","easier","most easy than"],1,"Easy 的比較級是 easier，不再加 more。","Use easier, without adding more."]
 ],
 "grammar_a2_modals":[
  ["My sister can ___ very well.",["swims","to swim","swim"],2,"Can 後接動詞原形。","Can is followed by the base verb."],
  ["It is forbidden to enter. You ___ enter.",["mustn't","don't have to","should"],0,"Mustn't 表禁止；don't have to 表不必。","Mustn't expresses prohibition; don't have to means no obligation."],
  ["Choose the correctly formed advice.",["You should to rest.","You should rest.","You should resting."],1,"Should 後面接原形 rest。","Use the base form rest after should."],
  ["Attendance is optional. You ___ attend.",["must","mustn't","don't have to"],2,"選擇性出席表示不必，用 don't have to。","Don't have to expresses absence of obligation."],
  ["Everyone is required to wear a badge. Everyone ___ wear a badge.",["must","might","can"],0,"Required 表示義務，must 符合句意。","Must expresses the stated obligation."]
 ],
 "grammar_a2_perfect":[
  ["She has ___ her homework.",["finished","finish","finishing"],0,"現在完成式為 has + 過去分詞 finished。","Use has plus the past participle finished."],
  ["I ___ never tried sushi. (Present perfect)",["did","have","am"],1,"I 的現在完成式使用 have + 過去分詞。","Use have with I in the present perfect."],
  ["We ___ the museum yesterday.",["have visit","have visited","visited"],2,"Yesterday 指已結束時間，通常用過去式。","Use the past simple with a finished time such as yesterday."],
  ["He has ___ to the store.",["gone","went","go"],0,"Go 的過去分詞是 gone。","Gone is the past participle of go."],
  ["___ you ever ridden a horse? (Present perfect)",["Did","Have","Has"],1,"Have + you + 過去分詞形成現在完成式問句。","Form the present perfect question with have plus you plus the past participle."]
 ],
 "grammar_b1_perfect-past":[
  ["I ___ my passport last Tuesday.",["have lost","lost","have lose"],1,"Last Tuesday 是明確已結束時間，用過去式。","Last Tuesday specifies finished time, so use the past simple."],
  ["So far this year, we ___ three projects. (Present perfect)",["have finished","finished","have finish"],0,"So far 表示截至現在，have finished 符合指定時態。","So far connects to the present; have finished is the present perfect."],
  ["A: When did you visit Rome? B: I ___ there in 2023.",["have gone","go","went"],2,"問何時發生並給出年份，使用過去式 went。","A specific finished year calls for the past simple went."],
  ["Choose the sentence describing an experience without a finished date in the present perfect.",["I have been to Paris last week.","I have been to Paris twice.","I was to Paris twice."],1,"未指定已結束時間的經驗可用 have been；last week 不搭配現在完成式。","Have been describes experience without a finished date; last week conflicts with that tense."],
  ["She ___ the company in 2019 and still works here.",["joined","has joined","has join"],0,"加入的時間是 2019 年，用 joined；仍在職不改變該事件的時態。","Joining happened at a specified finished time, so use joined."]
 ],
 "grammar_b1_passive":[
  ["These products ___ in Taiwan every year.",["are make","made","are made"],2,"一般現在式被動用 are + 過去分詞 made。","Use are plus made for present-simple passive."],
  ["The bridge ___ in 2018. (Passive)",["built","was built","is built"],1,"過去被動用 was + 過去分詞 built。","Use was plus built for past-simple passive."],
  ["The invitations will ___ tomorrow.",["be sent","sent","be send"],0,"Will 後的被動結構為 be + 過去分詞。","Future passive uses will be plus the past participle."],
  ["Someone stole my bike. Choose the equivalent passive.",["My bike was stole.","My bike is stealing.","My bike was stolen."],2,"Stolen 為 steal 的過去分詞；was 表過去。","Stolen is the past participle of steal; was marks past tense."],
  ["The windows ___ right now. (Present continuous passive)",["are cleaned","are being cleaned","are cleaning"],1,"現在進行式被動為 are being + 過去分詞。","Use are being plus the past participle for continuous passive."]
 ],
 "grammar_b1_conditionals":[
  ["If it ___ tomorrow, we'll stay home.",["rains","will rain","rained"],0,"第一條件句的 if 子句通常用現在式。","In a first conditional, the if-clause normally uses present simple."],
  ["If I had more free time, I ___ a new language.",["will learn","learned","would learn"],2,"第二條件句表假設，主句用 would + 原形。","Use would plus base verb for the hypothetical result."],
  ["Complete the first conditional: If you study tonight, you ___ ready tomorrow.",["would have been","will be","were"],1,"可能的未來結果用 will + 原形。","Use will plus a base verb for a realistic future result."],
  ["Complete the second conditional: If I ___ a million dollars, I'd start a business.",["will have","had","have"],1,"現在的非真實假設用 if + 過去式 had。","Use past simple had for the hypothetical present situation."],
  ["Choose the conventional second conditional.",["If I knew the answer, I will tell you.","If I will know the answer, I would tell you.","If I knew the answer, I would tell you."],2,"第二條件句的典型結構為 if + 過去式、would + 原形。","The conventional second conditional uses past simple in if and would plus base verb in the result."]
 ],
 "grammar_b1_relative":[
  ["A nurse is someone ___ cares for patients.",["which","who","where"],1,"指人的主詞關係代名詞可用 who。","Who is a subject relative pronoun for people."],
  ["This is the laptop ___ I bought yesterday.",["who","where","that"],2,"指物的限定關係子句可用 that。","That can introduce a defining relative clause referring to a thing."],
  ["My father, ___ is retired, lives in Tainan.",["who","that","which"],0,"非限定關係子句指人用 who，不用 that。","Use who, not that, for a person in a non-defining relative clause."],
  ["Choose the sentence with an omitted object relative pronoun.",["The book I borrowed is on the desk.","The woman works here is my sister.","The bus arrived late was full."],0,"I borrowed 的受詞為 book，受詞關係代名詞可省略；主詞不可。","The object relative in the book I borrowed can be omitted; a subject relative cannot."],
  ["The museum, ___ opened in 2020, is free.",["that","who","which"],2,"非限定關係子句指物用 which。","Use which for a thing in a non-defining relative clause."]
 ],
 "grammar_b1_gerunds":[
  ["I enjoy ___ books on weekends.",["to read","read","reading"],2,"Enjoy 後搭配動名詞 reading。","Enjoy takes a gerund such as reading."],
  ["We decided ___ the meeting.",["to cancel","canceling","cancel"],0,"Decide 後搭配 to + 原形。","Decide takes a to-infinitive."],
  ["He avoids ___ at night.",["to drive","drive","driving"],2,"Avoid 後接 -ing 形式。","Avoid takes the -ing form."],
  ["They plan ___ abroad next year.",["study","to study","studying"],1,"Plan 後接 to-infinitive。","Plan takes a to-infinitive."],
  ["She finished ___ the report.",["to write","writing","write"],1,"Finish 後接動名詞 writing。","Finish takes a gerund such as writing."]
 ],
 "grammar_b1_reported":[
  ["She said, 'I am tired.' Choose conventional backshift.",["She said I am tired.","She said she were tired.","She said she was tired."],2,"轉述人稱改為 she；採時態回移時 am 變 was。","Change the pronoun to she and backshift am to was."],
  ["He asked, 'Where do you live?' Choose the indirect question.",["He asked where I lived.","He asked where did I live.","He asked where do I live."],0,"間接問句使用陳述語序，不保留 do/did 倒裝。","Use statement word order in indirect questions, without do/did inversion."],
  ["She asked, 'Are you ready?' Choose the indirect yes/no question.",["She asked if was I ready.","She asked if I was ready.","She asked was I ready."],1,"間接是否問句用 if/whether + 陳述語序。","Use if or whether with statement word order."],
  ["On Monday he said, 'I'll call tomorrow.' Reporting it a week later:",["He said I will call tomorrow.","He said he would called next day.","He said he would call the next day."],2,"Will 回移為 would，tomorrow 依轉述時間改為 the next day。","Backshift will to would and change tomorrow to the next day."],
  ["The teacher asked, 'What are you doing?' Choose the indirect question.",["The teacher asked what I was doing.","The teacher asked what was I doing.","The teacher asked what did I doing."],0,"間接問句為 what + 主詞 I + was doing。","Use what followed by subject I and was doing."]
 ],
 "grammar_b2_mixed":[
  ["I missed the flight. If I had left earlier, I ___ it.",["would have caught","would catch","will have caught"],0,"第三條件句的過去反事實結果用 would have + 過去分詞。","Use would have plus past participle for an unreal past result."],
  ["I didn't save money then, so I'm broke now. If I had saved, I ___ enough now.",["would have had","would have","will have"],1,"過去原因連到現在狀態，主句用 would + 原形 have。","A past cause with a present result takes would plus base form have."],
  ["If they ___ the warning, they would have avoided the accident.",["followed","have followed","had followed"],2,"第三條件句的 if 子句用 had + 過去分詞。","Use past perfect in the if-clause of a third conditional."],
  ["I didn't take the job. Now I work elsewhere. If I had taken it, I ___ there now.",["would be working","would have worked last year","will be working"],0,"混合條件句以 would be working 表現在的假設結果。","Would be working expresses the hypothetical present consequence of a past decision."],
  ["Choose the conventional third conditional.",["If she had studied, she would pass yesterday.","If she had studied, she would have passed.","If she would have studied, she had passed."],1,"典型結構為 if + had + 過去分詞、would have + 過去分詞。","Use past perfect in if and would have plus past participle for the unreal past outcome."]
 ],
 "grammar_b2_perfect-continuous":[
  ["Emphasize an activity still in progress: I ___ on this report for two hours.",["have been work","have been working","have working"],1,"完成進行式為 have been + -ing，強調持續活動。","Use have been plus -ing to emphasize an ongoing activity."],
  ["Emphasize three completed tasks: She ___ three reports so far.",["has written","has been write","has wrote"],0,"完成量用現在完成式 has written。","The present perfect simple emphasizes completed quantity."],
  ["Choose the standard form for a continuing state of knowledge.",["I've been knowing him for years.","I've knowing him for years.","I've known him for years."],2,"Know 為狀態動詞，通常用完成式而非進行式。","Know is stative and normally uses perfect simple, not continuous."],
  ["They ___ waiting since noon. (Present perfect continuous)",["have","have been","are been"],1,"完成進行式要有 have been + waiting。","Use have been followed by waiting."],
  ["Which sentence explicitly emphasizes ongoing activity rather than a completed quantity?",["I've been practicing since nine.","I've completed five exercises.","I've read three books."],0,"Have been practicing 強調從過去持續的活動。","Have been practicing emphasizes activity continuing over time."]
 ],
 "grammar_b2_participle":[
  ["Choose the sentence with a clear shared subject.",["Walking home, the rain started.","Walking home, my phone rang.","Walking home, I saw a fox."],2,"Walking 的執行者應是主句主詞 I。","The person walking must be the main clause subject, I."],
  ["___ by the news, she called her family. (She experienced the surprise.)",["Surprising","Surprised","Surprise"],1,"她受到消息影響，用過去分詞 surprised 表被動狀態。","Use the past participle surprised to describe her affected state."],
  ["Combine: I opened the door. I saw a cat.",["Opening the door, I saw a cat.","Opening the door, a cat was seen.","Opened the door, I saw a cat."],0,"Opening 的主動作與主句共用主詞 I。","Opening describes an active action with the same subject, I."],
  ["___ in 1900, the building is now a museum.",["Building","Build","Built"],2,"建築物是被建造的，用過去分詞 built。","Use the past participle built because the building received the action."],
  ["Fix the dangling modifier: Driving to work, the traffic light broke.",["Driven to work, the traffic light broke.","While I was driving to work, the traffic light broke.","Driving to work, the traffic light was broken."],1,"兩個動作主詞不同，改用完整 while 子句。","Use a full while-clause when the driver and main subject differ."]
 ],
 "grammar_b2_deduction":[
  ["The lights are on and I hear her voice. Choose a strong positive deduction: She ___ be home.",["must","can't","must have"],0,"Must + 原形可表示對現在情況的高度推測。","Must plus base form expresses a strong present deduction."],
  ["He might ___ the train yesterday.",["missed","have miss","have missed"],2,"過去推測使用 modal + have + 過去分詞。","Use modal plus have plus past participle for past deduction."],
  ["The timestamp proves she was abroad. Choose a negative deduction: She ___ have been at the local meeting.",["must","can't","may"],1,"證據排除該可能性時可用 can't have been。","Use can't have been when the evidence rules out a past possibility."],
  ["Choose the correctly formed present possibility.",["He might to be in a meeting.","He might be in a meeting.","He might being in a meeting."],1,"Might 後直接接原形 be。","Might is followed directly by the base form be."],
  ["The missing key was found in his pocket. Choose a strong past deduction.",["He must left it there.","He must have leave it there.","He must have left it there."],2,"Must have + 過去分詞 left 表對過去的高度推測。","Must have plus left expresses a strong deduction about the past."]
 ],
 "grammar_b2_complex":[
  ["___ the train was late, we arrived on time.",["Because of","Although","Despite of"],1,"Although 可接完整子句，表讓步。","Although introduces a full concessive clause."],
  ["We stayed home ___ it was raining heavily.",["despite","because of","because"],2,"Because 後接主詞及動詞，表原因。","Because introduces a full clause giving a reason."],
  ["Choose the standard sentence without redundant conjunctions.",["Although it was costly, we bought it.","Although it was costly, but we bought it.","Although costly, but we bought it."],0,"Although 已表示讓步，不再用 but 連接同一組子句。","Although already marks concession; do not add a redundant but."],
  ["Choose a conjunction marking contrast: The north is dry, ___ the south gets heavy rain.",["whereas","because of","despite of"],0,"Whereas 連接兩個對比的完整子句。","Whereas links two contrasting clauses."],
  ["Choose the complete causal clause.",["because the delay","because of the train was late","because the train was late"],2,"Because 接完整子句；because of 接名詞或名詞片語。","Because takes a full clause, while because of takes a noun phrase."]
 ],
 "grammar_b2_hedging":[
  ["Only preliminary data is available. Choose a suitably cautious claim.",["This proves the method always works.","The method cannot fail.","The method may help reduce errors."],2,"May 表可能，符合初步證據的強度。","May hedges the claim appropriately for preliminary evidence."],
  ["Choose the correctly formed hedged claim.",["The cost appears to be rising.","The cost appears rise.","The cost appears to rising."],0,"Appears to + 原形 be 可緩和對現象的判斷。","Appear takes a to-infinitive, here to be rising."],
  ["Choose the grammatical cleft emphasizing the date.",["It was on Monday what we met.","It was on Monday who we met.","It was on Monday that we met."],2,"It was + 強調焦點 + that 構成強調句。","Use it was plus the focus plus that in a cleft sentence."],
  ["Choose the grammatical sentence emphasizing reliability.",["What matters are reliability.","What matters is reliability.","What matters reliability."],1,"What matters is... 可用於強調核心重點。","What matters is introduces the key point."],
  ["A small survey cannot justify a universal claim. Choose the most appropriate statement.",["Everyone prefers remote work.","Some respondents appear to prefer remote work.","Remote work is always best."],1,"Some respondents 限定範圍，appear to 保留證據不確定性。","Some respondents limits the claim and appear to acknowledges uncertainty."]
 ]
};
const grammarQuizzes:Record<string,readonly SelfStudyQuestion[]> = Object.fromEntries(Object.entries(grammarRows).map(([topic,items])=>[topic,items.map(([prompt,options,correctIndex,explanationZh,explanationEn],index)=>({id:topic+"-"+(index+1),prompt,options,correctIndex,explanationZh,explanationEn}))]));
export const TOPIC_COURSE_QUIZZES:Readonly<Record<string,readonly SelfStudyQuestion[]>>={
 grammar_a1_be:be,
 grammar_a1_present:present,
 grammar_a1_articles:articles,
 ...grammarQuizzes
};
export function topicCourseQuiz(id:string):readonly SelfStudyQuestion[]{return Object.hasOwn(TOPIC_COURSE_QUIZZES,id)?TOPIC_COURSE_QUIZZES[id]:[]}
