// Original bilingual fictional case library; the Live roles own the improvised dialogue.
export type CourtLanguage="zh"|"en";
export type CourtText={zh:string;en:string};
export type CourtEvidence={id:string;icon:string;title:CourtText;detail:CourtText};
export type CourtCase={id:string;title:CourtText;description:CourtText;defendant:CourtText;evidence:CourtEvidence[]};

export const courtCases:CourtCase[]=[
 {
  id:"pizza",title:{"zh":"消失的最後一塊披薩","en":"The Last Slice of Pizza"},
  description:{"zh":"室友指控有人偷吃冰箱裡最後一片披薩，被告卻說自己只是避免浪費。","en":"A roommate accuses someone of taking the last slice; the defendant claims to have prevented food waste."},
  defendant:{"zh":"偷吃披薩的室友","en":"The pizza-eating roommate"},
  evidence:[
   {"id":"note","icon":"📝","title":{"zh":"冰箱便條","en":"Fridge note"},"detail":{"zh":"紙條寫著「這是我的披薩，請留到明天」。","en":"The note says: 'My pizza. Please save it for tomorrow.'"}},
   {"id":"expiry","icon":"🕒","title":{"zh":"存放紀錄","en":"Storage record"},"detail":{"zh":"披薩已放在冰箱兩天，但沒有證明已經變質。","en":"The pizza was refrigerated for two days, with no proof it had spoiled."}},
   {"id":"chat","icon":"💬","title":{"zh":"聊天截圖","en":"Chat screenshot"},"detail":{"zh":"室友前一天傳訊：「明天早餐留給我」。","en":"The roommate wrote: 'Save it for my breakfast tomorrow.'"}}
  ]
 },
 {
  id:"alarm",title:{"zh":"每天叫不醒的鬧鐘","en":"The Alarm Clock on Trial"},
  description:{"zh":"被告連續三天睡過頭，宣稱鬧鐘沒有盡責，要求鬧鐘道歉。","en":"After oversleeping three days in a row, someone demands an apology from their alarm clock."},
  defendant:{"zh":"無辜的鬧鐘","en":"The innocent alarm clock"},
  evidence:[
   {"id":"log","icon":"⏰","title":{"zh":"響鈴紀錄","en":"Alarm log"},"detail":{"zh":"手機紀錄顯示鬧鐘每日上午七點有正常響鈴。","en":"The device log shows the alarm sounded at 7am each morning."}},
   {"id":"silent","icon":"🔕","title":{"zh":"靜音設定","en":"Silent mode"},"detail":{"zh":"手機曾啟用勿擾模式，但鬧鐘理應仍能響鈴。","en":"Do Not Disturb was on, though alarms should still sound."}},
   {"id":"witness","icon":"👂","title":{"zh":"鄰居證詞","en":"Neighbor's testimony"},"detail":{"zh":"鄰居表示有聽見鈴聲持續響了十分鐘。","en":"A neighbor heard the alarm for ten minutes."}}
  ]
 },
 {
  id:"cat",title:{"zh":"占領鍵盤的貓咪","en":"The Cat Who Took Over the Keyboard"},
  description:{"zh":"一隻貓占住鍵盤，主人因此錯過視訊會議，決定告上法庭。","en":"A cat sat on a keyboard, causing its owner to miss a video call."},
  defendant:{"zh":"被控占領鍵盤的貓","en":"The accused cat"},
  evidence:[
   {"id":"video","icon":"📷","title":{"zh":"監視影片","en":"Security video"},"detail":{"zh":"影片顯示貓在會議前十分鐘躺上鍵盤。","en":"The cat lay on the keyboard ten minutes before the meeting."}},
   {"id":"bed","icon":"🛏️","title":{"zh":"備用睡墊","en":"Spare pet bed"},"detail":{"zh":"旁邊放著軟墊，主人也可以抱貓去睡墊。","en":"A pet bed was nearby; the owner could have moved the cat."}},
   {"id":"calendar","icon":"📆","title":{"zh":"行事曆","en":"Calendar"},"detail":{"zh":"主人事先知道會議時間，卻沒有提前準備電腦。","en":"The owner knew the meeting time but did not prepare the computer."}}
  ]
 },
 {
  id:"remote",title:{"zh":"遙控器獨裁者","en":"The Remote Control Dictator"},
  description:{"zh":"室友連續三晚霸占客廳遙控器，堅稱自己是家庭娛樂總監。","en":"A roommate monopolized the living-room remote for three nights, calling themselves the entertainment director."},
  defendant:{"zh":"霸占遙控器的室友","en":"The remote-hogging roommate"},
  evidence:[
   {"id":"schedule","icon":"📅","title":{"zh":"輪流觀看表","en":"Viewing schedule"},"detail":{"zh":"冰箱貼著每人輪流選節目的時段表。","en":"A posted schedule gives everyone a turn to pick a show."}},
   {"id":"poll","icon":"📊","title":{"zh":"投票結果","en":"TV poll"},"detail":{"zh":"三位室友中，有兩位同意昨晚看的節目。","en":"Two of three roommates approved last night's show."}},
   {"id":"battery","icon":"🔋","title":{"zh":"電池紀錄","en":"Battery receipt"},"detail":{"zh":"遙控器的新電池由被告購買。","en":"The defendant paid for replacement remote batteries."}}
  ]
 },
 {
  id:"umbrella",title:{"zh":"借走不還的晴天雨傘","en":"The Never-Returned Umbrella"},
  description:{"zh":"朋友借走一把雨傘，一週後還說「反正最近都是晴天」，拒絕歸還。","en":"A friend borrowed an umbrella and still hasn't returned it a week later, saying the weather has been sunny."},
  defendant:{"zh":"拖著不還雨傘的朋友","en":"The umbrella borrower"},
  evidence:[
   {"id":"message","icon":"💬","title":{"zh":"借用訊息","en":"Borrowing message"},"detail":{"zh":"被告明確說「借兩天就還」。","en":"The borrower said: 'I'll return it in two days.'"}},
   {"id":"photo","icon":"📷","title":{"zh":"雨傘照片","en":"Umbrella photo"},"detail":{"zh":"照片顯示雨傘完好，沒有受損。","en":"A photo shows the umbrella is undamaged."}},
   {"id":"weather","icon":"☀️","title":{"zh":"天氣紀錄","en":"Weather report"},"detail":{"zh":"這週確實連續五天沒下雨。","en":"It has been dry for five consecutive days."}}
  ]
 },
 {
  id:"bubble-tea",title:{"zh":"珍奶無糖風波","en":"The Bubble Tea Sugar Scandal"},
  description:{"zh":"朋友代買珍珠奶茶，卻把半糖買成無糖；被指控毀掉整個下午的幸福感。","en":"A friend bought bubble tea with no sugar instead of half sugar and is accused of ruining an afternoon."},
  defendant:{"zh":"買錯甜度的朋友","en":"The friend who ordered the wrong sweetness"},
  evidence:[
   {"id":"order","icon":"🧾","title":{"zh":"訂購訊息","en":"Order text"},"detail":{"zh":"代買訊息明確寫著「半糖去冰」。","en":"The order text clearly said 'half sugar, no ice'."}},
   {"id":"receipt","icon":"🥤","title":{"zh":"飲料收據","en":"Tea receipt"},"detail":{"zh":"收據寫著「無糖去冰」，但杯子還是完整送到。","en":"The receipt says 'no sugar, no ice'; the drink arrived intact."}},
   {"id":"refund","icon":"💰","title":{"zh":"退款紀錄","en":"Refund offer"},"detail":{"zh":"被告主動提出補買一杯新的。","en":"The friend offered to buy a replacement."}}
  ]
 },
 {
  id:"karaoke",title:{"zh":"卡拉 OK 高音災難","en":"The Karaoke High-Note Disaster"},
  description:{"zh":"朋友在包廂連唱七首歌，又在最後一首挑戰超高音，被控霸占麥克風。","en":"A friend sang seven karaoke songs and attempted a dramatic high note, accused of hogging the microphone."},
  defendant:{"zh":"連唱七首的麥霸","en":"The seven-song karaoke hog"},
  evidence:[
   {"id":"queue","icon":"🎵","title":{"zh":"點歌清單","en":"Song queue"},"detail":{"zh":"清單顯示被告連續唱了七首。","en":"The queue shows seven consecutive songs from the defendant."}},
   {"id":"cheers","icon":"👏","title":{"zh":"現場掌聲","en":"Audience applause"},"detail":{"zh":"有兩位朋友在歌曲結束時鼓掌。","en":"Two friends applauded after one song."}},
   {"id":"mic","icon":"🎤","title":{"zh":"麥克風數量","en":"Microphone count"},"detail":{"zh":"包廂有兩支麥克風，一支當時沒人拿。","en":"The room had two microphones; one was unused."}}
  ]
 },
 {
  id:"elevator",title:{"zh":"電梯門的最後守護者","en":"The Elevator Door Guardian"},
  description:{"zh":"被告為等遲到的朋友，連續按住電梯開門鍵四十秒，其他乘客開始不滿。","en":"Someone held an elevator door for forty seconds waiting for a late friend, irritating other passengers."},
  defendant:{"zh":"按住開門鍵的乘客","en":"The passenger holding the door"},
  evidence:[
   {"id":"camera","icon":"📹","title":{"zh":"電梯監視器","en":"Elevator camera"},"detail":{"zh":"錄影顯示電梯門被按住約四十秒。","en":"Camera footage shows the door held for about forty seconds."}},
   {"id":"call","icon":"📱","title":{"zh":"朋友來電","en":"Friend's call"},"detail":{"zh":"朋友表示自己就在同一樓層走廊。","en":"The late friend said they were in the same-floor hallway."}},
   {"id":"sign","icon":"🪧","title":{"zh":"電梯告示","en":"Elevator notice"},"detail":{"zh":"告示提醒乘客避免長時間擋門。","en":"A sign asks riders not to hold the door for long."}}
  ]
 },
 {
  id:"charger",title:{"zh":"失蹤的手機充電線","en":"The Vanishing Charging Cable"},
  description:{"zh":"同事借了一條充電線兩週都沒還，還說它已經和自己的手機建立深厚感情。","en":"A coworker borrowed a charging cable for two weeks and claims it has bonded emotionally with their phone."},
  defendant:{"zh":"遲遲不還線的同事","en":"The cable borrower"},
  evidence:[
   {"id":"chat","icon":"📩","title":{"zh":"借線對話","en":"Borrowing chat"},"detail":{"zh":"訊息顯示只約好借用一個下午。","en":"The message specified borrowing for one afternoon."}},
   {"id":"condition","icon":"🔌","title":{"zh":"線材狀態","en":"Cable condition"},"detail":{"zh":"充電線目前仍能正常使用。","en":"The cable still functions."}},
   {"id":"loaner","icon":"🔋","title":{"zh":"替代充電器","en":"Spare adapter"},"detail":{"zh":"公司公共區域有可借用的充電器。","en":"A shared charger is available at work."}}
  ]
 },
 {
  id:"laundry",title:{"zh":"洗衣機霸佔事件","en":"The Laundry Machine Sit-In"},
  description:{"zh":"住戶洗完衣服後，整整兩小時沒把衣服拿走，讓其他人無法使用共用洗衣機。","en":"A resident left finished laundry in the shared washer for two hours, blocking everyone else."},
  defendant:{"zh":"忘記取衣服的住戶","en":"The forgetful resident"},
  evidence:[
   {"id":"timer","icon":"⏲️","title":{"zh":"機器紀錄","en":"Machine log"},"detail":{"zh":"洗衣程序在下午三點就結束。","en":"The washer cycle finished at 3 p.m."}},
   {"id":"call","icon":"📞","title":{"zh":"漏接電話","en":"Missed call"},"detail":{"zh":"被告正在工作，漏接了管理員的提醒電話。","en":"The resident missed a reminder call while working."}},
   {"id":"rules","icon":"📋","title":{"zh":"使用守則","en":"Laundry room rules"},"detail":{"zh":"守則要求完成後三十分鐘內取走衣物。","en":"The rules require pickup within thirty minutes."}}
  ]
 },
 {
  id:"plant",title:{"zh":"辦公桌上的盆栽侵略","en":"The Office Plant Invasion"},
  description:{"zh":"同事的盆栽越長越大，葉子伸到隔壁座位，讓另一位同事抱怨工作空間被侵佔。","en":"A coworker's ever-growing plant extended onto a neighboring desk, causing a workspace dispute."},
  defendant:{"zh":"種植巨大盆栽的同事","en":"The plant-owning coworker"},
  evidence:[
   {"id":"photo","icon":"🌿","title":{"zh":"桌面照片","en":"Desk photo"},"detail":{"zh":"葉片確實越過兩個座位之間的隔板。","en":"Leaves extend past the divider between desks."}},
   {"id":"air","icon":"🌤️","title":{"zh":"照明位置","en":"Sunlight location"},"detail":{"zh":"盆栽放在唯一接近窗戶的位置。","en":"The plant sits in the only spot near sunlight."}},
   {"id":"measure","icon":"📏","title":{"zh":"桌面測量","en":"Desk measurement"},"detail":{"zh":"葉子占據隔壁桌面約十五公分。","en":"Leaves overlap about fifteen centimeters of the other desk."}}
  ]
 },
 {
  id:"meeting",title:{"zh":"會議中的兔耳濾鏡","en":"The Bunny-Ear Meeting Filter"},
  description:{"zh":"線上工作會議中，被告忘記關掉兔耳朵濾鏡，還以為大家只是格外專注地看自己。","en":"An employee forgot to disable a bunny-ear filter during a work call and thought everyone was simply attentive."},
  defendant:{"zh":"忘記關濾鏡的同事","en":"The filtered coworker"},
  evidence:[
   {"id":"screen","icon":"🖥️","title":{"zh":"畫面截圖","en":"Screen capture"},"detail":{"zh":"畫面清楚顯示被告頭上有兔耳朵。","en":"The screenshot shows bunny ears on the speaker."}},
   {"id":"minutes","icon":"📒","title":{"zh":"會議紀錄","en":"Meeting notes"},"detail":{"zh":"會議仍完成了預定議程。","en":"The meeting finished its agenda."}},
   {"id":"notice","icon":"🔔","title":{"zh":"設定提醒","en":"App notice"},"detail":{"zh":"程式介面有濾鏡啟用提示，但不太明顯。","en":"The app showed a small filter-enabled indicator."}}
  ]
 },
 {
  id:"robot",title:{"zh":"掃地機器人的襪子收藏","en":"The Robot Vacuum Sock Collection"},
  description:{"zh":"掃地機器人連續捲走三隻襪子，主人怒控它蓄意建立自己的襪子博物館。","en":"A robot vacuum swallowed three socks and is accused of building a secret sock museum."},
  defendant:{"zh":"捲走襪子的掃地機器人","en":"The sock-swallowing robot"},
  evidence:[
   {"id":"log","icon":"🤖","title":{"zh":"清掃紀錄","en":"Cleaning log"},"detail":{"zh":"機器人三次都依排程啟動清掃。","en":"The robot started each cleaning session as scheduled."}},
   {"id":"photo","icon":"🧦","title":{"zh":"失蹤襪子","en":"Recovered socks"},"detail":{"zh":"三隻襪子都在機器集塵盒旁找到。","en":"Three socks were found near the robot's dust compartment."}},
   {"id":"manual","icon":"📖","title":{"zh":"使用說明","en":"User manual"},"detail":{"zh":"說明書要求掃地前清除地上的小物件。","en":"The manual says small objects should be removed before cleaning."}}
  ]
 },
 {
  id:"queue",title:{"zh":"排隊位置保衛戰","en":"The Queue Spot Dispute"},
  description:{"zh":"有人在排隊時用購物籃佔位離開十分鐘，回來後堅持自己仍是隊伍中的一員。","en":"A shopper left a basket to hold a queue spot for ten minutes, then insisted it was still their place."},
  defendant:{"zh":"用購物籃佔位的顧客","en":"The queue-holding shopper"},
  evidence:[
   {"id":"camera","icon":"🎥","title":{"zh":"現場影像","en":"Queue footage"},"detail":{"zh":"影像顯示顧客離開隊伍十分鐘。","en":"Footage shows the shopper gone for ten minutes."}},
   {"id":"basket","icon":"🧺","title":{"zh":"購物籃內容","en":"Basket contents"},"detail":{"zh":"購物籃一直留在原地，商品沒有被移動。","en":"The basket stayed in place and its items were untouched."}},
   {"id":"policy","icon":"🪧","title":{"zh":"店內公告","en":"Store notice"},"detail":{"zh":"店家沒有明文規定離隊後是否可保留位置。","en":"No posted policy specifies whether leaving forfeits a spot."}}
  ]
 },
 {
  id:"thermostat",title:{"zh":"冷氣遙控器溫度戰爭","en":"The Air-Con Temperature War"},
  description:{"zh":"共用辦公室有人把冷氣調到十九度，其他同事穿著外套開會，雙方互控不尊重彼此。","en":"Someone set the office AC to nineteen degrees; coworkers wore jackets to meetings and argued over comfort."},
  defendant:{"zh":"把冷氣調到十九度的同事","en":"The nineteen-degree AC operator"},
  evidence:[
   {"id":"screen","icon":"❄️","title":{"zh":"溫控顯示","en":"Thermostat display"},"detail":{"zh":"面板顯示溫度設定為十九度。","en":"The thermostat shows nineteen degrees."}},
   {"id":"report","icon":"🌡️","title":{"zh":"室內測量","en":"Room measurement"},"detail":{"zh":"靠近窗邊的座位日照較強，體感較熱。","en":"Window-side seats receive more sun and feel warmer."}},
   {"id":"survey","icon":"🗳️","title":{"zh":"同事投票","en":"Office vote"},"detail":{"zh":"六名同事中，四位希望調高溫度。","en":"Four of six coworkers want a warmer setting."}}
  ]
 }
];
