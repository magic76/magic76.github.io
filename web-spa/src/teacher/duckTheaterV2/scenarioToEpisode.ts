import type { EnglishScenario } from "../englishScenarios";
import { resolveLineChoreography, resolveLineReactions, resolveScenarioStageTheme, type ScenarioPropKey } from "../scenarioTheaterScenes";
import type { CatV2Pose, DuckV2Pose, TheaterBeat, TheaterEpisode, TheaterSceneId, TheaterSfxId } from "./types";

// The first quiz asks about a detail in the dialogue. A mix-up cuts back to that
// exact line, in the original voice. The options themselves are not spoken replies.
type Reaction = [pose: Extract<DuckV2Pose, `shared_${string}`>, en: string, zh: string];
type Callback = [evidenceIndex: number | string, understood: Reaction, mixUp: Reaction, propOverride?: ScenarioPropKey | null];

const callbacks: Partial<Record<string, Callback>> = {
  "cafe-order": ["small-latte",
    ["shared_point", "One small latte. Just my size!", "一杯小拿鐵，跟我一樣小巧！"],
    ["shared_surprised", "A large latte? I'd be up all night!", "大杯拿鐵？我會整晚睡不著！"]],
  "airport-check-in": ["london",
    ["shared_wave", "London, here I come!", "倫敦，我來了！"],
    ["shared_point", "Paris? Am I at the wrong gate?", "巴黎？我走錯登機門了嗎？"]],
  "hotel-check-in": ["two-nights",
    ["shared_celebrate", "Two nights! I'll have breakfast here twice!", "住兩晚！可以在這裡吃兩次早餐！"],
    ["shared_shrug", "One night? But I packed two pairs of pajamas!", "一晚？可是我帶了兩套睡衣耶！"]],
  "asking-directions": ["turn-left",
    ["shared_point", "Two blocks, then left. I see the station!", "走兩個街區再左轉。我看到車站了！"],
    ["shared_point", "I turned right. Why am I back here?", "我右轉了。怎麼又回到原地？"]],
  "shopping-clothes": ["medium",
    ["shared_celebrate", "A medium! I can flap my wings!", "中號！翅膀可以揮了！"],
    ["shared_surprised", "Small? My wings are stuck!", "小號？我的翅膀卡住了！"]],
  "weekend-plans": ["after-lunch",
    ["shared_wave", "See you after lunch. I'll buy the popcorn!", "午餐後見。我來買爆米花！"],
    ["shared_shrug", "This morning? I watched the movie alone!", "早上？難怪只有我一個人看電影！"]],
  "rescheduling": ["work_late",
    ["shared_aha", "Right, I have to work late tonight.", "沒錯，我今晚得加班到很晚。"],
    ["shared_shrug", "Traveling? I wish!", "旅行？我倒希望是！"], "laptop"],
  "project-update": ["design-done",
    ["shared_point", "Design done. Now we need access to the test server!", "設計完成，接著就需要測試伺服器的使用權限！"],
    ["shared_surprised", "Deployed already? We just started testing!", "已經部署了？我們才剛開始測試！"]],
  "online-meeting": ["screen",
    ["shared_aha", "Sharing my screen now. Can you see it?", "我現在分享螢幕。看得到了嗎？"],
    ["shared_think", "I sent the agenda twice. You still can't see my screen?", "議程寄了兩遍。你還是看不到我的螢幕嗎？"]],
  "job-interview": ["three-years",
    ["shared_point", "Three years of coding! Tell me about your first project.", "寫了三年程式！說說你的第一個專案吧。"],
    ["shared_surprised", "One year? I missed two whole years!", "一年？我漏聽了整整兩年！"], "laptop"],
  "restaurant-booking": ["table-two",
    ["shared_wave", "A table for two. I'll save you a seat!", "兩人桌。我幫你留個位置！"],
    ["shared_point", "Three seats? Is my bag a guest now?", "三個位子？我的包包也算一位嗎？"], "menu_board"],
  "train-tickets": ["return-ticket",
    ["shared_aha", "A return ticket. Back on the six o'clock train!", "來回票，搭六點的火車回來！"],
    ["shared_shrug", "A weekly pass? I'm coming back tonight!", "週票？我今晚就回來啦！"], "suitcase"],
  "lost-suitcase": ["carousel",
    ["shared_point", "I'll check the carousel for that green ribbon.", "我再去行李轉盤找找那條綠絲帶。"],
    ["shared_surprised", "My bag got to the hotel before me?", "我的行李比我先到飯店？"]],
  "pharmacy-sunscreen": ["sunscreen",
    ["shared_aha", "Travel-size sunscreen. It fits in my pocket!", "旅行裝防曬乳，放得進口袋！"],
    ["shared_shrug", "Shampoo? I'm going to the beach!", "洗髮精？我要去海邊耶！"], null],
  "hotel-checkout": ["room-305",
    ["shared_wave", "Goodbye, room three oh five!", "再見啦，305 房！"],
    ["shared_think", "Five oh three? I got the numbers backwards!", "503？我把數字念反了！"], "key"],
  "museum-visit": ["ten-am",
    ["shared_point", "It's ten. The doors are open!", "十點了，開門了！"],
    ["shared_think", "It's eight. Two hours to go?", "才八點，還要再等兩小時？"]],
  "grocery-shopping": ["aisle-three",
    ["shared_aha", "Aisle three! The tomatoes are by the carrots.", "第三走道！番茄就在紅蘿蔔旁邊。"],
    ["shared_point", "The exit? I haven't even found the tomatoes!", "出口？我連番茄都還沒找到！"], null],
  "booking-haircut": ["tuesday",
    ["shared_wave", "Tuesday at three. Just a trim, please!", "星期二三點。稍微修一下就好！"],
    ["shared_surprised", "Thursday? I'm two days late!", "星期四？我晚了兩天！"], null],
  "apartment-maintenance": ["kitchen-tap",
    ["shared_point", "Hear that drip? It's the kitchen tap.", "聽到滴水聲嗎？是廚房水龍頭。"],
    ["shared_shrug", "I checked the shower. My kitchen's still wet!", "我檢查了蓮蓬頭，廚房還是濕的！"]],
  "fitness-class": ["beginner-yoga",
    ["shared_dance", "Beginner yoga! I can stand on one foot!", "初級瑜伽！我會單腳站！"],
    ["shared_surprised", "Swimming? Why did I bring goggles to yoga?", "游泳？我怎麼帶著泳鏡來上瑜伽？"], null],
  "school-open-day": ["saturday",
    ["shared_wave", "Saturday at nine. Meet you at the entrance!", "星期六九點，入口見！"],
    ["shared_surprised", "Sunday? We missed the tour!", "星期日？我們錯過導覽了！"], "chalkboard"],
  "parcel-delivery": ["tomorrow",
    ["shared_point", "Tomorrow afternoon. I'll let reception know!", "明天下午。我去通知櫃檯！"],
    ["shared_shrug", "This evening? I've been waiting in the lobby!", "今晚？我已經在大廳等半天了！"]],
  "neighbor-noise": ["loud-music",
    ["shared_aha", "The music stopped. I can finally sleep!", "音樂停了。終於能睡了！"],
    ["shared_think", "A dog? Since when do dogs play drums?", "狗？狗什麼時候學會打鼓了？"], null],
  "library-renewal": ["renew",
    ["shared_celebrate", "Renewed! Now I can finish the last chapter.", "續借成功！可以把最後一章看完了。"],
    ["shared_shrug", "Buy it? I brought my library card!", "買下來？我帶的是借書證！"]],
  "meeting-feedback": ["clear-agenda",
    ["shared_point", "A clear agenda! Let's keep that format.", "議程很清楚！我們保留這個格式吧。"],
    ["shared_think", "A long lunch? We barely had time for the meeting!", "悠閒的午餐？我們連開會的時間都不夠！"]],
  "product-demo": ["dashboard",
    ["shared_aha", "Let's see those reports on the dashboard!", "來看看儀表板上的報表吧！"],
    ["shared_surprised", "A payment terminal? I haven't decided to buy yet!", "刷卡機？我還沒決定要買耶！"], "laptop"],
  "support-followup": ["ticket-248",
    ["shared_point", "Ticket two four eight. I'll watch for your email!", "客服單 248，我會留意你的信！"],
    ["shared_point", "Four two eight? That's someone else's ticket!", "428？那是別人的客服單！"]],
  "deadline-discussion": ["review",
    ["shared_aha", "Two more days for the accessibility review!", "多兩天做無障礙檢查！"],
    ["shared_shrug", "The logo? I was checking keyboard controls!", "標誌？我在檢查鍵盤操作耶！"]],
  "remote-onboarding": ["start-monday",
    ["shared_wave", "See you online next Monday!", "下星期一線上見！"],
    ["shared_think", "Friday? My laptop starts before I do!", "星期五？我的筆電比我早報到！"]],
  "invoice-correction": ["wrong-address",
    ["shared_point", "The company address! I'll send the right one.", "公司地址！我把正確的寄過去。"],
    ["shared_surprised", "The amount? I almost paid twice!", "金額？我差點付了兩次！"]],
};

function mapDuckActionToV2Pose(action: string, listening: boolean): DuckV2Pose {
  if (action === "wave") return "shared_wave";
  if (action === "point" || action === "write") return "shared_point";
  if (action === "aha") return "shared_aha";
  if (action === "celebrate") return "shared_celebrate";
  if (action === "think") return "shared_think";
  if (action === "dance") return "shared_dance";
  if (action === "surprised") return "shared_surprised";
  if (action === "shrug") return "shared_shrug";
  // The original stage also emits idle and blink. Never borrow the talk loop for a listener.
  return listening ? "shared_think" : "shared_talk";
}

function mapCatReactionToV2Pose(speaker: number, catFrame: number): CatV2Pose {
  if (speaker === 1) return "shared_talk";
  if (catFrame === 2) return "shared_think";
  if (catFrame === 1) return "shared_shock";
  return "shared_happy";
}

function mapSfx(sfx: string | null): TheaterSfxId {
  if (sfx === "aha" || sfx === "ding" || sfx === "hmm" || sfx === "whoa") return sfx;
  if (sfx === "dance") return "ding";
  return "none";
}

function toBeat(
  scenario: EnglishScenario,
  scene: TheaterSceneId,
  centerProp: ScenarioPropKey | undefined,
  idx: number,
): TheaterBeat {
  const [speaker, lineEn, lineZh, beatId, stagePhase] = scenario.lines[idx];
  const reactions = resolveLineReactions(lineEn, speaker, idx, scenario.lines.length);
  // Authored phase metadata decouples longer scripts from the original six-position
  // choreography. Keep the earlier pilot mappings for existing stage cue IDs.
  const authoredPhases: Record<string, number> = {
    check_in: 0, dinner_plan: 1, cancel_tonight: 2, concern: 1,
    work_late: 2, empathy: 1, ask_reschedule: 2, suggest_friday: 3,
    suggest_six: 4, confirm_place: 3, book_table: 4, farewell: 5,
    "cafe-order:small-latte": 0, "cafe-order:hot-iced": 1, "cafe-order:oat-milk": 2, "cafe-order:extra-cost": 1, "cafe-order:long-day": 2, "cafe-order:here-to-go": 3, "cafe-order:to-go": 4, "cafe-order:price": 4, "cafe-order:card": 4, "cafe-order:tap": 5,
    "weekend-plans:free-saturday": 0, "weekend-plans:after-lunch": 1, "weekend-plans:movie": 2, "weekend-plans:meet-time": 3, "weekend-plans:sold-out": 2, "weekend-plans:later-show": 3, "weekend-plans:two-oclock": 4, "weekend-plans:see-you": 4, "weekend-plans:popcorn": 4, "weekend-plans:tickets": 5,
    "restaurant-booking:table-two": 0, "restaurant-booking:time": 1, "restaurant-booking:window": 2, "restaurant-booking:preference": 3, "restaurant-booking:birthday": 2, "restaurant-booking:dessert": 3, "restaurant-booking:surprise": 4, "restaurant-booking:name": 3, "restaurant-booking:under-lin": 4, "restaurant-booking:thank-you": 5,
  };
  const choreographyIndex = stagePhase ?? (beatId
    ? authoredPhases[scenario.slug === "rescheduling" ? beatId : scenario.slug + ":" + beatId] ?? idx : idx);
  const choreo = resolveLineChoreography(scenario, choreographyIndex);
  // The linear player dances on the last line. This player still has a question to ask.
  const last = idx === scenario.lines.length - 1;
  const listening = speaker === 1;
  const action = choreo.duckActionOverride || reactions.duckAction;
  const basePose = listening ? "shared_think" : "shared_talk";
  const gesture = last ? basePose : mapDuckActionToV2Pose(
    action === "idle" && choreo.emotiveFx === "aha" ? "aha" : action, listening,
  );
  const durationMs = Math.max(2100, Math.min(3600, 1400 + lineEn.length * 36));
  // Speakers gesture then talk. Listeners wait for the clue before reacting.
  return {
    id: `${scenario.slug}_line_${beatId ?? idx}`,
    scene,
    durationMs,
    duckPose: listening ? basePose : gesture,
    cues: gesture === basePose ? undefined : [
      { ms: listening ? Math.round(durationMs / 2) : 800, duck: listening ? gesture : basePose },
    ],
    catPose: mapCatReactionToV2Pose(speaker, reactions.catFrame),
    duckX: Math.max(0.28, Math.min(0.44, choreo.duckX)),
    catX: Math.max(0.64, Math.min(0.8, choreo.catX)),
    catVisible: true,
    camZoom: Math.min(1.12, choreo.camZoom),
    camX: choreo.camFocusX,
    camY: 0.5,
    speaker: speaker === 0 ? "duck" : "cat",
    lineEn,
    lineZh,
    sfx: last ? "none" : idx === 3 ? "whoosh" : mapSfx(reactions.sfx),
    fx: last ? "none" : choreo.emotiveFx === "sweat" ? "sweat"
      : choreo.emotiveFx === "star" || choreo.emotiveFx === "aha" ? "sparkle" : "none",
    props: {
      centerProp: choreo.propVisible ? centerProp : undefined,
      centerPropX: choreo.propX,
    },
  };
}

/** Preserve the comprehension question and let the actors play out both interpretations. */
export function scenarioToTheaterEpisode(scenario: EnglishScenario, locale = "zh-TW"): TheaterEpisode {
  const zh = locale.startsWith("zh");
  const theme = resolveScenarioStageTheme(scenario);
  // Custom sets stay scoped to V2; legacy scenario pages keep their own mappings.
  const specializedScenes: Partial<Record<string, TheaterSceneId>> = {
    "hotel-check-in": "hotel", "hotel-checkout": "hotel",
    "shopping-clothes": "clothes", "grocery-shopping": "grocery",
    "library-renewal": "library",
  };
  const scene = specializedScenes[scenario.slug] ?? theme.backdrop;
  const q = scenario.questions[0];
  const callback = q && callbacks[scenario.slug];
  const override = callback?.[3];
  const centerProp = override === null || scene === "clothes" ? undefined : override ?? theme.centerProp;
  const lines = scenario.lines.map((_, idx) => toBeat(scenario, scene, centerProp, idx));
  const evidenceKey = callback?.[0];
  const evidence = (typeof evidenceKey === "string"
    ? lines.find((line) => line.id === `${scenario.slug}_line_${evidenceKey}`)
    : lines[evidenceKey ?? lines.length - 1]) ?? lines[lines.length - 1];
  const lastLine = scenario.lines[scenario.lines.length - 1];
  const correctOpt = q?.options[q.correctIndex] ?? lastLine[1];
  const altOpt = q?.options.find((_, i) => i !== q.correctIndex) ?? "Wait... let me check again.";
  const [gesture, goodEn, goodZh]: Reaction = callback?.[1] ?? [
    "shared_aha", q?.explanationEn ?? lastLine[1], q?.explanationZh ?? lastLine[2],
  ];
  const [mixUpPose, mixUpEn, mixUpZh]: Reaction = callback?.[2] ?? [
    "shared_surprised", "Wait, did I hear that right?", "等等，我聽對了嗎？",
  ];
  const startled = mixUpPose === "shared_surprised";
  const endingIdGood = `${scenario.slug}_smooth`;
  const endingIdFunny = `${scenario.slug}_oops`;
  const choices = [
    { id: "opt_natural", labelEn: correctOpt, labelZh: q?.explanationZh ?? lastLine[2], nextNodeId: "ending_smooth" },
    { id: "opt_funny", labelEn: altOpt, labelZh: "小鴨聽成了……", nextNodeId: "ending_oops" },
  ];
  // Vary the answer position across lessons without reordering on replay or hydration.
  if (scenario.slug.length % 2 === 0) choices.reverse();

  const reaction = {
    scene, duckX: 0.36, catX: 0.72, catVisible: true,
    camX: 0.43, camY: 0.49, props: { centerProp, centerPropX: 0.5 },
  };
  const rescheduling = scenario.slug === "rescheduling";
  type BranchLines = { confirm: [string, string]; payoff: [string, string]; clarify: [string, string] };
  const expandedBranches: Partial<Record<string, BranchLines>> = {
    "cafe-order": {
      confirm: ["Here is your small iced latte.", "這是你的小杯冰拿鐵。"],
      payoff: ["Thanks! Just what I needed.", "謝謝！正是我需要的。"],
      clarify: ["Let's check your order one more time.", "我們再確認一次你的餐點吧。"],
    },
    "weekend-plans": {
      confirm: ["I'll book the tickets for two.", "我來訂兩張票。"],
      payoff: ["Great. See you at the cinema!", "太棒了。電影院見！"],
      clarify: ["Think back. When am I free?", "回想一下。我什麼時候有空？"],
    },
    "airport-check-in": {
      confirm: ["That's right. Your flight is to London.", "沒錯。你的航班是飛往倫敦。"],
      payoff: ["Thanks! I'd better head to gate B12.", "謝謝！我得去 B12 登機門了。"],
      clarify: ["Let's check the destination on your booking.", "我們再確認一下你訂位的目的地。"],
    },
    "hotel-check-in": {
      confirm: ["Your room key will work for both nights.", "你的房卡這兩晚都能用。"],
      payoff: ["Perfect. I can finally unpack!", "太好了。我終於可以整理行李了！"],
      clarify: ["Let's confirm how many nights you're staying.", "我們再確認一下你要住幾晚。"],
    },
    "asking-directions": {
      confirm: ["That's it. Turn left after two blocks.", "就是這樣。走兩個街區後左轉。"],
      payoff: ["Thanks! I should arrive on time.", "謝謝！我應該能準時抵達。"],
      clarify: ["Let's go over the directions again.", "我們把方向再確認一次。"],
    },
    "shopping-clothes": {
      confirm: ["The medium is a good fit on you.", "中號很適合你。"],
      payoff: ["I'll take it. The pockets sold me!", "我買了。口袋讓我下定決心！"],
      clarify: ["Which size did you ask me for?", "你剛才問的是哪個尺寸？"],
    },
    "train-tickets": {
      confirm: ["Your return journey is included.", "回程已經包含在車票裡。"],
      payoff: ["Great. I'll keep the ticket safe.", "太好了。我會把票收好。"],
      clarify: ["Let's check the kind of ticket you need.", "我們再確認一下你需要哪種車票。"],
    },
    "lost-suitcase": {
      confirm: ["We'll check our baggage records as well.", "我們也會檢查行李紀錄。"],
      payoff: ["Thank you. I hope it turns up soon.", "謝謝。希望行李很快就出現。"],
      clarify: ["Where did you expect your suitcase to arrive?", "你原本預期在哪裡拿到行李箱？"],
    },
    "pharmacy-sunscreen": {
      confirm: ["Enjoy the beach! Don't forget to reapply.", "祝你在海邊玩得開心！別忘了補擦。"],
      payoff: ["I won't. I'm ready for the sun!", "不會忘記。我準備好享受陽光了！"],
      clarify: ["What product did you come in for?", "你今天是來買什麼產品呢？"],
    },
    "hotel-checkout": {
      confirm: ["Your receipt will show room three oh five.", "你的收據會標示 305 房。"],
      payoff: ["Excellent. I'll check my inbox.", "太好了。我會查看收件匣。"],
      clarify: ["Could we confirm your room number?", "我們可以再確認一下房號嗎？"],
    },
    "museum-visit": {
      confirm: ["Yes, the doors open at ten on Monday.", "沒錯，星期一十點開門。"],
      payoff: ["Great. We'll be there when it opens.", "太好了。我們會在開門時抵達。"],
      clarify: ["Let's check Monday's opening time again.", "我們再確認一下星期一的開門時間。"],
    },
    "project-update": {
      confirm: ["The design is complete; access is the next priority.", "設計已經完成，下一個重點是取得權限。"],
      payoff: ["Great. I'll keep the team updated.", "很好。我會持續讓團隊知道進度。"],
      clarify: ["Let's separate what's finished from what's blocked.", "我們把已完成與受阻的事項分開確認。"],
    },
    "online-meeting": {
      confirm: ["The shared screen is visible now.", "現在已經看得到分享的螢幕了。"],
      payoff: ["Great, let's get to the deadline first.", "很好，我們先討論期限。"],
      clarify: ["Let's check what I couldn't see at the start.", "我們確認一下我一開始看不到什麼。"],
    },
    "job-interview": {
      confirm: ["That's right: three years of experience.", "沒錯：有三年工作經驗。"],
      payoff: ["Thanks. I'd love to hear more about those tools.", "謝謝。我很想進一步了解那些工具。"],
      clarify: ["Could you repeat how long you've been a developer?", "可以再說一次你擔任開發人員多久了嗎？"],
    },
    "meeting-feedback": {
      confirm: ["Exactly. The agenda was helpful.", "沒錯。議程很有幫助。"],
      payoff: ["Let's keep it and make time for the risks.", "我們保留它，也留時間討論風險。"],
      clarify: ["Let's start with what actually worked well.", "我們先確認哪個部分做得好。"],
    },
    "product-demo": {
      confirm: ["The dashboard is first; exports come next.", "先展示儀表板，接著展示匯出功能。"],
      payoff: ["Excellent. I'll invite the team.", "太好了。我會邀請團隊參加。"],
      clarify: ["Let's confirm which feature comes first.", "我們確認一下會先展示哪個功能。"],
    },
    "support-followup": {
      confirm: ["Yes, ticket two four eight is the one.", "沒錯，就是 248 號客服單。"],
      payoff: ["Thanks. I'll wait for the release email.", "謝謝。我會等發布通知信。"],
      clarify: ["Could we confirm the ticket number again?", "可以再確認一次客服單編號嗎？"],
    },
    "deadline-discussion": {
      confirm: ["Yes, the accessibility review needs two more days.", "沒錯，無障礙審查還需要兩天。"],
      payoff: ["We'll deliver the reviewed screens first.", "我們會先交付已審查的畫面。"],
      clarify: ["Let's check which task needs more time.", "我們確認一下哪項工作需要更多時間。"],
    },
    "remote-onboarding": {
      confirm: ["Your first day is next Monday.", "你的第一天是下星期一。"],
      payoff: ["Perfect. I'll read the guide before then.", "太好了。我會在那之前閱讀指南。"],
      clarify: ["Let's confirm your start date.", "我們確認一下你的到職日。"],
    },
    "invoice-correction": {
      confirm: ["We'll update the address and keep the same number.", "我們會更新地址，並保留原編號。"],
      payoff: ["That's exactly what I need. Thanks.", "這正是我需要的。謝謝。"],
      clarify: ["Could you repeat which detail is incorrect?", "可以再說一次哪項資料有誤嗎？"],
    },
    "grocery-shopping": {
      confirm: ["Exactly. Aisle three is in that direction.", "沒錯。第三走道往那邊走。"],
      payoff: ["Thanks! I'll get the tomatoes first.", "謝謝！我先去拿番茄。"],
      clarify: ["Let's check which aisle the tomatoes are in.", "我們確認一下番茄在哪個走道。"],
    },
    "booking-haircut": {
      confirm: ["Tuesday at three is reserved for you.", "星期二下午三點幫你預約好了。"],
      payoff: ["Great. See you for my trim!", "太好了。我到時會來修剪頭髮！"],
      clarify: ["Let's confirm the day of your appointment.", "我們再確認一下預約日期。"],
    },
    "apartment-maintenance": {
      confirm: ["The plumber will check the kitchen tap.", "水電師傅會檢查廚房水龍頭。"],
      payoff: ["Thanks. I'll keep the cabinet clear.", "謝謝。我會先把櫥櫃清空。"],
      clarify: ["Which part of the apartment is leaking?", "公寓裡哪個地方在漏水？"],
    },
    "fitness-class": {
      confirm: ["Yes, it's a class for beginners.", "沒錯，是給初學者上的課。"],
      payoff: ["Perfect. I'll arrive ten minutes early.", "太好了。我會提早十分鐘到。"],
      clarify: ["Let's check which class you're booking.", "我們確認一下你要預約哪種課程。"],
    },
    "school-open-day": {
      confirm: ["Saturday at nine at the main entrance.", "星期六九點，在大門口見。"],
      payoff: ["Thanks! We'll come as a family.", "謝謝！我們會全家一起來。"],
      clarify: ["Could we check the day of the tour again?", "可以再確認一下導覽日期嗎？"],
    },
    "parcel-delivery": {
      confirm: ["Yes, we'll try again tomorrow afternoon.", "是的，我們會在明天下午再次配送。"],
      payoff: ["Excellent. Reception will be ready.", "太好了。櫃檯會準備好簽收。"],
      clarify: ["Let's confirm when the next attempt will be.", "我們確認一下下次配送的時間。"],
    },
    "neighbor-noise": {
      confirm: ["I'll keep the music down at night.", "晚上我會把音樂聲音放小。"],
      payoff: ["Thank you. That really helps.", "謝謝。這真的很有幫助。"],
      clarify: ["Could you repeat what's keeping you awake?", "可以再說一次是什麼讓你睡不著嗎？"],
    },
    "library-renewal": {
      confirm: ["Yes, your renewal is complete.", "是的，你的續借已完成。"],
      payoff: ["Wonderful. I'll finish it before Friday.", "太好了。我會在星期五之前讀完。"],
      clarify: ["Let's check what you want to do with the book.", "我們確認一下你想怎麼處理這本書。"],
    },
    "restaurant-booking": {
      confirm: ["I'll note the birthday on your booking.", "我會在你的訂位上註記生日。"],
      payoff: ["Thanks! It'll be a lovely surprise.", "謝謝！一定會是個很棒的驚喜。"],
      clarify: ["One more time. How many guests?", "再確認一次。有幾位客人？"],
    },
  };
  const branchLines = expandedBranches[scenario.slug];
  const branchBeat = (id: string, speaker: "duck" | "cat", lineEn: string, lineZh: string): TheaterBeat => ({
    ...reaction, id: `${scenario.slug}_${id}`, durationMs: 2300, camZoom: 1.06,
    duckPose: speaker === "duck" ? "shared_talk" : "shared_think",
    catPose: speaker === "cat" ? "shared_talk" : "shared_happy",
    speaker, lineEn, lineZh,
  });
  const review = {
    closingLineEn: evidence.lineEn ?? lastLine[1],
    closingLineZh: evidence.lineZh ?? lastLine[2],
    highlightNoteZh: q?.explanationZh ?? lastLine[2],
  };
  return {
    id: `scenario-${scenario.slug}`,
    titleZh: scenario.titleZh,
    titleEn: scenario.titleEn,
    startNodeId: "scene_act",
    firstChoiceNodeId: "scene_act",
    endingIds: [endingIdGood, endingIdFunny],
    endingSlots: [
      { id: endingIdGood, code: "A1", titleZh: "聽出重點" },
      { id: endingIdFunny, code: "B1", titleZh: "會錯意" },
    ],
    speakerNames: {
      duck: zh ? `${scenario.rolesZh[0]} 小鴨` : `${scenario.roles[0]} Duck`,
      cat: zh ? `${scenario.rolesZh[1]} 小貓` : `${scenario.roles[1]} Cat`,
    },
    phraseComparisons: scenario.phrases.slice(0, 4).map(([en, meaning]) => ({
      en,
      zh: meaning,
      nuanceZh: `${scenario.titleZh}（${scenario.level}）高頻實用口語`,
    })),
    nodes: {
      scene_act: {
        id: "scene_act",
        kind: "intro",
        choiceDelayMs: 420,
        choicePrompt: q?.prompt,
        beats: [
          {
            id: `${scenario.slug}_enter`,
            scene, durationMs: 900,
            duckPose: "shared_wave", catPose: "walk_in",
            duckX: 0.32, catX: 0.76, catVisible: true,
            camZoom: 1.0, camX: 0.5, camY: 0.5,
            speaker: "none", sfx: scene === "cafe" ? "bell" : "ding", fx: "none",
            props: lines[0].props,
          },
          ...lines,
        ],
        choices,
      },
      ending_smooth: {
        id: "ending_smooth",
        kind: "ending",
        parentChoiceNodeId: "scene_act",
        beats: [
          {
            ...reaction,
            id: `${scenario.slug}_good_cheer`, durationMs: 750,
            duckPose: gesture, catPose: "shared_happy",
            camZoom: 1.12, speaker: "none", sfx: "aha", fx: "sparkle",
          },
          {
            ...reaction,
            id: `${scenario.slug}_good_line`, durationMs: 2300,
            duckPose: "shared_talk", catPose: "shared_think",
            camZoom: 1.06, speaker: "duck", lineEn: goodEn, lineZh: goodZh,
            cues: [{ ms: 850, cat: "shared_happy", zoom: 1.1, focus: 0.59 }],
          },
          ...(rescheduling ? [
            branchBeat("good_confirm", "cat", "Friday at six it is. Don't forget the table!", "就星期五六點。別忘了訂位喔！"),
            branchBeat("good_promise", "duck", "I won't. Dinner's on me this time!", "不會忘記啦。這次晚餐我請客！"),
          ] : branchLines ? [
            branchBeat("good_confirm", "cat", ...branchLines.confirm),
            { ...branchBeat("good_payoff", "duck", ...branchLines.payoff),
              ...(scene === "grocery" ? { props: { centerProp: "grocery_basket", centerPropX: 0.5 } } : {}) },
          ] : []),
        ],
        ending: {
          ...review,
          id: endingIdGood, code: "A1", titleZh: "聽出重點！", titleEn: "You caught it!",
          taglineZh: goodZh,
          chosenPath: [{ en: correctOpt, zh: "對話中的答案" }],
        },
      },
      ending_oops: {
        id: "ending_oops",
        kind: "ending",
        parentChoiceNodeId: "scene_act",
        beats: [
          {
            ...reaction,
            id: `${scenario.slug}_oops_shock`, durationMs: startled ? 600 : 900,
            duckPose: mixUpPose, catPose: startled ? "shared_shock" : "shared_think",
            camZoom: 1.12, camShake: startled ? 4 : 0, speaker: "none",
            sfx: startled ? "whoa" : "hmm", fx: startled ? "shock" : "silence",
          },
          {
            ...reaction,
            id: `${scenario.slug}_oops_mixup`, durationMs: 2300,
            duckPose: "shared_talk", catPose: "shared_think",
            camZoom: 1.08, speaker: "duck", lineEn: mixUpEn, lineZh: mixUpZh, fx: "sweat",
            cues: [{ ms: 950, cat: "shared_shock", zoom: 1.15, focus: 0.66 }],
          },
          ...(rescheduling ? [
            branchBeat("oops_clarify", "cat", "Oops, I got that wrong. Why can't you come?", "哎呀，我聽錯了。你為什麼不能來？"),
          ] : branchLines ? [
            branchBeat("oops_clarify", "cat", ...branchLines.clarify),
          ] : []),
          {
            ...evidence,
            id: `${scenario.slug}_oops_replay`, sfx: "whoosh", fx: "none",
            duckPose: evidence.speaker === "cat" ? "shared_think" : "shared_talk",
            cues: evidence.speaker === "cat"
              ? [{ ms: 1200, duck: "shared_aha" }] : [{ ms: 1200, cat: "shared_happy" }],
            camZoom: 1.12, camX: evidence.speaker === "cat" ? 0.68 : 0.36,
          },
        ],
        ending: {
          ...review,
          id: endingIdFunny, code: "B1", titleZh: "小鴨會錯意了！", titleEn: "A little mix-up!",
          taglineZh: mixUpZh,
          chosenPath: [
            { en: altOpt, zh: "小鴨聽成了這個" },
            { en: correctOpt, zh: "對話中的答案" },
          ],
        },
      },
    },
  };
}
