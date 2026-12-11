// Admin-only pilot copy: Traditional/Simplified Chinese and English fallback.
export const LEARNING_GOALS={
 daily:"Improve everyday conversation",
 work:"Improve speaking for work and business",
 travel:"Practice speaking for travel",
 fluency:"Improve speaking fluency",
 grammar:"Improve grammar and vocabulary in conversation"
} as const;
export type LearningGoal=keyof typeof LEARNING_GOALS;
const en={
 entry:"Learning preferences (admin test)",intro:"Try the optional first-use setup. Preferences are stored in this browser only.",
 titles:["How much can you speak?","What would you like to improve?","How should your teacher correct you?","How fast should your teacher speak?"],
 levels:{auto:"Let the teacher adapt",A1:"I am just starting",A2:"I can use simple sentences",B1:"I can have everyday conversations",B2:"I can discuss more complex topics"},
 goals:{daily:"Everyday conversation",work:"Work and business",travel:"Travel",fluency:"Speaking fluency",grammar:"Grammar and vocabulary"},
 corrections:{natural:"Keep the conversation natural; show feedback quietly",practice:"Actively explain important corrections aloud"},
 noGoal:"Keep my existing goal",memoryOff:"Personal memory is off or unavailable. Your goal will not be saved.",
 skip:"Skip setup",back:"Back",next:"Continue",apply:"Save preferences",checking:"Checking access…",
 denied:"Administrator access is required.",error:"Could not save preferences. Please try again.",saved:"Preferences saved. Try speaking with your teacher.",
 local:"Self-reported level is not an AI assessment. Changes apply to the next conversation; no account sync."
};
const tw:typeof en={
 entry:"學習偏好測試（管理員）",intro:"體驗可跳過的首次設定。偏好只儲存在目前瀏覽器。",
 titles:["你目前的口說程度？","你想加強什麼？","你希望老師怎麼糾正你？","你希望老師說話的速度？"],
 levels:{auto:"讓老師依我的程度調整",A1:"完全初學",A2:"會一些簡單句子",B1:"可以日常對話",B2:"可以深入討論"},
 goals:{daily:"日常生活",work:"工作商務",travel:"出國旅遊",fluency:"口說流暢度",grammar:"文法與單字"},
 corrections:{natural:"自然對話，透過畫面安靜提示錯誤",practice:"主動口頭解說重要錯誤"},
 noGoal:"保留目前的學習目標",memoryOff:"個人化記憶已關閉或無法使用，不會儲存學習目標。",
 skip:"跳過設定",back:"返回",next:"繼續",apply:"儲存偏好",checking:"確認管理員權限中…",
 denied:"需要管理員權限。",error:"無法儲存偏好，請重試。",saved:"偏好已儲存，可以開始與老師練習。",
 local:"自評程度不等於 AI 評估。設定於下次通話生效，暫不跨裝置同步。"
};
const cn:typeof en={
 entry:"学习偏好测试（管理员）",intro:"体验可跳过的首次设置。偏好只保存在当前浏览器。",
 titles:["你目前的口语程度？","你想加强什么？","你希望老师怎么纠正你？","你希望老师说话的速度？"],
 levels:{auto:"让老师根据我的程度调整",A1:"完全初学",A2:"会一些简单句子",B1:"可以日常对话",B2:"可以深入讨论"},
 goals:{daily:"日常生活",work:"工作商务",travel:"出国旅游",fluency:"口语流利度",grammar:"语法与词汇"},
 corrections:{natural:"自然对话，通过画面安静提示错误",practice:"主动口头讲解重要错误"},
 noGoal:"保留当前学习目标",memoryOff:"个性化记忆已关闭或无法使用，不会保存学习目标。",
 skip:"跳过设置",back:"返回",next:"继续",apply:"保存偏好",checking:"正在确认管理员权限…",
 denied:"需要管理员权限。",error:"无法保存偏好，请重试。",saved:"偏好已保存，可以开始与老师练习。",
 local:"自评程度不等于 AI 评估。设置在下次通话生效，暂不跨设备同步。"
};
export const learningPreferencePilotCopy=(locale:string)=>/^zh-(CN|Hans)/i.test(locale)?cn:/^zh(?:-|$)/i.test(locale)?tw:en;
