import {SOULS_USAGE_EVENTS,SOULS_USAGE_NAMES} from "./SoulsUsagePanel";
export type Category="all"|"guest"|"chat"|"shorts"|"games"|"learning"|"story"|"fortune"|"souls"|"research";

export const names:Record<string,string>={
 commerce_offer_view:"付費商品實際可見",commerce_buy_click:"購買按鈕點擊",commerce_login_click:"購買前登入點擊",commerce_free_exhausted:"免費語音額度用完",voice_paid_purchase_click:"語音建立訂單請求",voice_paid_order_created:"語音訂單建立",voice_paid_checkout_ready:"語音付款表單就緒",voice_paid_payment_success:"語音付款成功",voice_paid_credit_granted:"語音額度入帳",
 ai_voice_exchange:"AI 有效語音互動",
 pronunciation_started:"朗讀開始",pronunciation_exchange:"朗讀雙向回合",pronunciation_failed:"朗讀連線或通話失敗",ai_talk_started:"雙 AI 對談開始",ai_talk_exchange:"雙 AI 完成互答",ai_talk_learner_joined:"雙 AI 使用者加入",text_chat_exchange:"文字有效雙向對話",self_study_started:"自學測驗開始",self_study_completed:"自學測驗完成",self_study_marked:"自學教材手動標記完成",
 app_opened:"開啟網站",visitor_first_seen:"首次造訪瀏覽器",user_returned:"跨日回訪事件",
 retention_cohort_started:"新訪客留存 cohort",retention_d1_returned:"新訪客 D1 回訪",retention_d7_returned:"新訪客 D7 回訪",user_returned_engaged:"有效回訪",
 teacher_conversation:"老師有效雙向對話",friend_conversation:"朋友有效雙向對話",
 timeline_conversation:"Timeline 有效雙向對話",
 teacher_conversation_start:"老師連線成功",friend_conversation_start:"朋友連線成功",
 timeline_conversation_start:"Timeline 連線成功",
 teacher_user_spoke:"老師 · 使用者開口",friend_user_spoke:"朋友 · 使用者開口",timeline_user_spoke:"Timeline · 使用者開口",
 teacher_ai_replied:"老師 · AI 已回覆",friend_ai_replied:"朋友 · AI 已回覆",timeline_ai_replied:"Timeline · AI 已回覆",
 timeline_view:"Timeline 人生探索",
 shorts_view:"Shorts 瀏覽",shorts_chat_click:"Shorts 點擊聊天",shorts_conversation:"Shorts 有效聊天",
 game_open:"遊戲頁面開啟",game_started:"開始遊戲",game_completed:"完成遊戲",
 route_asset_error_context:"資源載入失敗（頁面分類）",
 game_route_loaded:"遊戲頁面載入完成",game_route_stalled:"遊戲載入超過 8 秒",game_route_asset_error:"遊戲資源載入失敗",
 seo_quiz_started:"SEO 教材開始作答",seo_quiz_completed:"SEO 教材完成",seo_quiz_cta_click:"SEO 教材前往練習",guide_cta_click:"指南 CTA 前往練習",start_cta_click:"推廣頁 CTA 點擊",start_quiz_started:"推廣頁問卷開始",start_view:"推廣頁瀏覽",quiz_start:"問卷開始",quiz_complete:"問卷完成",login_complete:"登入完成",first_voice_exchange:"首次有效語音互動",home_stranger_view:"首頁陌生人層曝光",home_stranger_click:"首頁陌生人層點擊",
 vocabulary_practice:"單字作答",textbook_study:"教材語音開始",textbook_open:"教材陪讀開啟",
 story_reading:"故事閱讀",story_narration:"語音說故事",story_created:"故事創作",
 fortune_calculated:"命盤計算",fortune_ai_interpreted:"AI 命理解讀",fortune_price_view:"八字價格曝光",fortune_price_interest:"八字報告意願（含歷史付費調查）",
 fortune_paid_entry_view:"付費命書入口曝光",fortune_paid_purchase_click:"付費命書購買點擊",fortune_paid_order_created:"付費命書訂單建立",fortune_paid_checkout_redirect:"付費命書前往藍新",fortune_paid_payment_success:"付費命書付款成功",fortune_paid_payment_failed:"付費命書付款失敗",fortune_paid_payment_canceled:"付費命書取消付款",fortune_paid_generation_started:"付費命書開始製作",fortune_paid_generation_completed:"付費命書製作完成",fortune_paid_generation_failed:"付費命書製作失敗",fortune_paid_reader_opened:"付費命書閱讀",fortune_paid_pdf_downloaded:"付費命書列印／PDF",
 fortune_identity_shared:"命格卡分享",fortune_identity_feedback:"命格卡回饋",fortune_identity_copy_link:"命格卡邀請連結複製",
 gemini_key_missing:"缺少 Gemini Key",gemini_key_verified:"Gemini Key 驗證成功",
 guest_trial_entry_view:"免費試用入口曝光",guest_trial_unavailable:"免費試用入口不可用",guest_trial_start_click:"點擊開始免費試用",guest_trial_mic_denied:"免費試用麥克風拒絕",guest_trial_setup_failed:"免費試用準備失敗",
 guest_trial_voice_ready:"免費語音已就緒",guest_trial_voice_audio:"免費語音 AI 開始播放",guest_trial_voice_spoke:"免費語音收到使用者語音轉錄",guest_trial_voice_exchange:"免費語音完成雙向回合",
 guest_trial_token_issued:"免費試用取得憑證",guest_trial_token_failed:"免費試用憑證失敗",guest_trial_connected:"免費試用連線成功",guest_trial_connect_failed:"免費試用連線失敗",guest_trial_ended:"免費試用結束",guest_trial_diagnostic:"免費試用階段診斷",
 home_friend_chat:"首頁開聊進度（舊版）",home_friend_journey:"首頁聊天入口進度",home_entry_click:"首頁入口點擊",explore_entry_click:"探索入口點擊",menu_open:"全部功能選單開啟",menu_item_click:"全部功能選單點擊",
 home_live_bubble_view:"Zoe 聊天泡泡曝光",home_live_bubble_click:"Zoe 聊天泡泡點擊",home_live_bubble_connected:"Zoe 泡泡成功連線",home_live_bubble_conversation:"Zoe 泡泡有效對話",
 home_gift_view:"盲盒曝光",home_gift_open:"盲盒開啟",home_gift_result:"盲盒抽中類別",home_gift_go:"盲盒進入體驗",home_gift_minimize:"盲盒縮小",
 ...SOULS_USAGE_NAMES,
 town_enter:"進入 Town 3D",town_interaction:"Town 互動",town_chat_click:"Town 轉入聊天",town_3d_fallback:"Town 3D 降級",
 magic_enter:"進入 Magic",magic_spell:"Magic 施法",magic_challenge_answer:"Magic 解謎",magic_panel_choice:"Magic 互動卡選擇",
 magic_voice_connected:"Magic 語音連線成功",magic_voice_failed:"Magic 語音連線失敗",magic_3d_fallback:"Magic 3D 降級",magic_world_reset:"Magic 世界重置",
 mate_open:"進入 Mate",mate_briefing_ready:"Mate 交代整理成功",mate_handoff_started:"Mate 交接連線成功",mate_handoff_completed:"Mate 完成任務",mate_handoff_failed:"Mate 交接連線失敗",
 research_article_open:"研究文章開啟",research_article_saved:"研究文章收藏",research_article_completed:"研究文章標記已讀",research_source_open:"研究原始來源開啟",
 circle_thread_open:"交流圈留言展開",circle_post_published:"交流圈發布貼文",circle_comment_posted:"交流圈送出留言"
};
export const categories:{id:Category;label:string;events:string[]}[]=[
 {id:"all",label:"所有有效互動",events:["ai_voice_exchange","teacher_conversation","friend_conversation","game_completed","vocabulary_practice","textbook_study","story_reading","story_narration","story_created","fortune_calculated","fortune_ai_interpreted","mate_briefing_ready","mate_handoff_completed","souls_created","souls_conversation","research_article_completed","text_chat_exchange","pronunciation_exchange","ai_talk_exchange","ai_talk_learner_joined","self_study_completed","self_study_marked","seo_quiz_completed","guest_trial_voice_exchange","shorts_conversation"]},
 {id:"guest",label:"免費試用",events:["guest_trial_entry_view","guest_trial_unavailable","guest_trial_start_click","guest_trial_mic_denied","guest_trial_setup_failed","guest_trial_voice_ready","guest_trial_voice_audio","guest_trial_voice_spoke","guest_trial_voice_exchange","guest_trial_token_issued","guest_trial_token_failed","guest_trial_connected","guest_trial_connect_failed","guest_trial_ended","guest_trial_diagnostic"]},
 {id:"chat",label:"AI 語音",events:["ai_voice_exchange"]},
 {id:"shorts",label:"Shorts",events:["shorts_view","shorts_chat_click","shorts_conversation"]},
 {id:"games",label:"遊戲",events:["game_open","game_started","game_completed","game_route_loaded","game_route_stalled","game_route_asset_error"]},
 {id:"learning",label:"學習",events:["vocabulary_practice","textbook_study","seo_quiz_started","seo_quiz_completed","seo_quiz_cta_click","guide_cta_click","start_cta_click","start_quiz_started","start_view","quiz_start","quiz_complete","login_complete","first_voice_exchange","home_stranger_view","home_stranger_click","pronunciation_started","pronunciation_exchange","pronunciation_failed","ai_talk_started","ai_talk_exchange","ai_talk_learner_joined","self_study_started","self_study_completed","self_study_marked"]},
 {id:"story",label:"故事",events:["story_reading","story_narration","story_created"]},
 {id:"fortune",label:"命理",events:["fortune_calculated","fortune_ai_interpreted","fortune_price_view","fortune_price_interest","fortune_paid_entry_view","fortune_paid_purchase_click","fortune_paid_order_created","fortune_paid_checkout_redirect","fortune_paid_payment_success","fortune_paid_payment_failed","fortune_paid_payment_canceled","fortune_paid_generation_started","fortune_paid_generation_completed","fortune_paid_generation_failed","fortune_paid_reader_opened","fortune_paid_pdf_downloaded"]},
 {id:"souls",label:"Souls",events:SOULS_USAGE_EVENTS},
 {id:"research",label:"Briefing",events:["research_article_open","research_article_saved","research_article_completed"]}
];
export const games:{id:string;label:string}[]=[
 {id:"taboo",label:"Taboo 描述猜詞"},{id:"1a2b",label:"1A2B 猜數字"},
 {id:"number-bomb",label:"終極密碼"},{id:"memory",label:"翻牌記憶"},
 {id:"gomoku",label:"五子棋"},{id:"connect4",label:"四子棋"},
 {id:"reversi",label:"黑白棋"},{id:"nonsense",label:"荒謬新聞直播 / 胡說大賽"},{id:"crazy-court",label:"荒謬法庭"},{id:"twenty-questions",label:"20 Questions"},{id:"mystery",label:"海龜湯"}
];
export const eventRatio=(value:number,previous:number)=>previous>0?(value/previous*100).toFixed(1)+"%":"—";
export const chatStart=["teacher_conversation_start","friend_conversation_start","souls_live_connected"];
export const chatSpeech=["teacher_user_spoke","friend_user_spoke","souls_user_input"];
export const chatReply=["teacher_ai_replied","friend_ai_replied","souls_ai_replied"];
export const chatAllEffective=["teacher_conversation","friend_conversation","souls_conversation","text_chat_exchange"];
export const chatEffective=["teacher_conversation","friend_conversation","souls_conversation"];

