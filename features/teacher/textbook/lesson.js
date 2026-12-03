(function(global){
  "use strict";
  function pagePrompt(session,index){
    var plan=session.plan||{},page=(plan.pages||[])[index];
    var notes=page?"備課重點："+(page.summary||"請觀察圖片重點")+"。"+
      "關鍵詞："+(page.keywords||[]).join("、")+"。"+
      "這一頁練習目標："+(page.practice||"讓學生用自己的話表達")+"。":"直接依收到的教材圖片教學，不要假設已有備課計畫。";
    return "現在進入教材第 "+(index+1)+" 頁，共 "+session.images.length+" 頁。"+notes+
      "請先看我剛傳的這一頁圖片，再用 "+(session.targetLanguage||"英文")+" 帶我學。"+
      "不要一次講完；一次 1-3 句，先問一個和這一頁直接相關的問題。";
  }
  global.CrewTextbookLesson={pagePrompt:pagePrompt};
})(window);
