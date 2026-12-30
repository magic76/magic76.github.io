export interface SwipeUiCopy{
 phrasesTitle:string;savedTitle:string;exit:string;more:string;undo:string;
 undoChanged:string;saveError:string;back:string;done:string;speakAlong:string;
 roundQuiz:string;backToCard:string;allCaughtUp:string;noSaved:string;
 leveledUp:string;weakCleared:string;dueCleared:string;reviewWeakLeft:string;
 continueDueLeft:string;practiceRegular:string;quizRound:string;completeDialogue:string;
 fillGap:string;ipa:string;sayAloud:string;listenExample:string;example:string;
 holdSlow:string;correctScore:string;reviewRound:string;progress:string;results:string;next:string;
}

const EN:SwipeUiCopy={
 phrasesTitle:"Phrases",savedTitle:"Saved review",exit:"Exit practice",more:"More practice",undo:"Undo",
 undoChanged:"Progress changed. Cannot undo.",saveError:"Could not save progress",back:"Back",done:"Done",
 speakAlong:"Speak along",roundQuiz:"Round quiz",backToCard:"Back to card",allCaughtUp:"All caught up",
 noSaved:"No saved cards yet",leveledUp:"Leveled up to {{band}}!",weakCleared:"All tricky words cleared!",
 dueCleared:"All due reviews cleared!",reviewWeakLeft:"Review tricky words ({{count}} left)",
 continueDueLeft:"Continue due review ({{count}} left)",practiceRegular:"Practice 10 regular words",
 quizRound:"Quiz this round",completeDialogue:"Complete the dialogue",fillGap:"Fill the gap",ipa:"IPA",
 sayAloud:"Say it aloud",listenExample:"Listen to example",example:"Example",holdSlow:"Hold to play slowly",
 correctScore:"Correct",reviewRound:"Review round",progress:"Progress",results:"Results",next:"Next"
};

const CATALOG:Record<string,SwipeUiCopy>={
 en:EN,
 "zh-TW":{
  phrasesTitle:"片語學習",savedTitle:"收藏複習",exit:"離開練習",more:"更多練習",undo:"復原",
  undoChanged:"進度已變更，無法復原",saveError:"無法儲存進度",back:"返回",done:"完成",
  speakAlong:"跟讀",roundQuiz:"本輪測驗",backToCard:"回到卡片",allCaughtUp:"已完成到期複習",
  noSaved:"還沒有收藏",leveledUp:"升級到 {{band}}！",weakCleared:"不熟單字都清完了！",
  dueCleared:"到期複習都完成了！",reviewWeakLeft:"繼續複習不熟單字（剩 {{count}} 題）",
  continueDueLeft:"繼續到期複習（剩 {{count}} 題）",practiceRegular:"練一般 10 題單字",
  quizRound:"測驗這一輪",completeDialogue:"情境接話",fillGap:"情境填空",ipa:"國際音標",
  sayAloud:"試著說一次",listenExample:"聽例句",example:"例句",holdSlow:"長按慢速播放",
  correctScore:"答對",reviewRound:"回到本輪結果",progress:"進度",results:"看結果",next:"下一題"
 },
 "zh-CN":{
  phrasesTitle:"短语学习",savedTitle:"收藏复习",exit:"退出练习",more:"更多练习",undo:"撤销",
  undoChanged:"进度已变更，无法撤销",saveError:"无法保存进度",back:"返回",done:"完成",
  speakAlong:"跟读",roundQuiz:"本轮测验",backToCard:"回到卡片",allCaughtUp:"已完成到期复习",
  noSaved:"还没有收藏",leveledUp:"升级到 {{band}}！",weakCleared:"不熟单词都清完了！",
  dueCleared:"到期复习都完成了！",reviewWeakLeft:"继续复习不熟单词（剩 {{count}} 题）",
  continueDueLeft:"继续到期复习（剩 {{count}} 题）",practiceRegular:"练普通 10 题单词",
  quizRound:"测验这一轮",completeDialogue:"情境接话",fillGap:"情境填空",ipa:"国际音标",
  sayAloud:"试着说一次",listenExample:"听例句",example:"例句",holdSlow:"长按慢速播放",
  correctScore:"答对",reviewRound:"回到本轮结果",progress:"进度",results:"看结果",next:"下一题"
 },
 ja:{
  phrasesTitle:"フレーズ",savedTitle:"保存・復習",exit:"終了",more:"その他",undo:"元に戻す",
  undoChanged:"進捗が変わりました",saveError:"保存できません",back:"戻る",done:"閉じる",
  speakAlong:"音読",roundQuiz:"今回のテスト",backToCard:"カードに戻る",allCaughtUp:"復習完了",
  noSaved:"保存項目なし",leveledUp:"{{band}} にレベルアップ！",weakCleared:"苦手な単語をすべて復習しました！",
  dueCleared:"復習対象をすべて完了しました！",reviewWeakLeft:"苦手な単語を続ける（残り {{count}} 問）",
  continueDueLeft:"復習を続ける（残り {{count}} 問）",practiceRegular:"通常練習（10問）へ",
  quizRound:"今回のテスト",completeDialogue:"会話に挑戦",fillGap:"穴埋め",ipa:"IPA",
  sayAloud:"声に出してみよう",listenExample:"例文を聞く",example:"例文",holdSlow:"長押しでゆっくり再生",
  correctScore:"正解",reviewRound:"結果に戻る",progress:"進捗",results:"結果",next:"次へ"
 },
 ko:{
  phrasesTitle:"표현 학습",savedTitle:"저장 복습",exit:"연습 나가기",more:"더 많은 연습",undo:"실행 취소",
  undoChanged:"진행 상황이 변경되어 취소할 수 없습니다.",saveError:"진행 상황을 저장할 수 없습니다",back:"뒤로",done:"완료",
  speakAlong:"따라 말하기",roundQuiz:"이번 라운드 퀴즈",backToCard:"카드로 돌아가기",allCaughtUp:"예정된 복습 완료",
  noSaved:"저장된 카드가 없습니다",leveledUp:"{{band}} 레벨로 올랐어요!",weakCleared:"어려운 단어를 모두 복습했어요!",
  dueCleared:"예정된 복습을 모두 마쳤어요!",reviewWeakLeft:"어려운 단어 계속 복습 ({{count}}개 남음)",
  continueDueLeft:"예정된 복습 계속하기 ({{count}}개 남음)",practiceRegular:"일반 단어 10개 연습",
  quizRound:"이번 라운드 퀴즈",completeDialogue:"대화 이어가기",fillGap:"빈칸 채우기",ipa:"발음 기호",
  sayAloud:"소리 내어 말해 보세요",listenExample:"예문 듣기",example:"예문",holdSlow:"길게 눌러 천천히 듣기",
  correctScore:"정답",reviewRound:"결과로 돌아가기",progress:"진행률",results:"결과 보기",next:"다음"
 },
 es:{
  phrasesTitle:"Frases",savedTitle:"Repaso guardado",exit:"Salir",more:"Más práctica",undo:"Deshacer",
  undoChanged:"El progreso cambió. No se puede deshacer.",saveError:"No se pudo guardar el progreso",back:"Atrás",done:"Listo",
  speakAlong:"Repite en voz alta",roundQuiz:"Prueba de la ronda",backToCard:"Volver a la tarjeta",allCaughtUp:"Todo al día",
  noSaved:"Aún no hay tarjetas guardadas",leveledUp:"¡Subiste a {{band}}!",weakCleared:"¡Palabras difíciles completadas!",
  dueCleared:"¡Repasos pendientes completados!",reviewWeakLeft:"Repasar difíciles (quedan {{count}})",
  continueDueLeft:"Seguir repaso pendiente (quedan {{count}})",practiceRegular:"Practicar 10 palabras normales",
  quizRound:"Probar esta ronda",completeDialogue:"Completar el diálogo",fillGap:"Completar el espacio",ipa:"AFI",
  sayAloud:"Dilo en voz alta",listenExample:"Escuchar ejemplo",example:"Ejemplo",holdSlow:"Mantén pulsado para ir lento",
  correctScore:"Correctas",reviewRound:"Volver al resultado",progress:"Progreso",results:"Resultados",next:"Siguiente"
 },
 fr:{
  phrasesTitle:"Expressions",savedTitle:"Révision enregistrée",exit:"Quitter",more:"Plus d’exercices",undo:"Annuler",
  undoChanged:"La progression a changé. Annulation impossible.",saveError:"Impossible d’enregistrer la progression",back:"Retour",done:"Terminé",
  speakAlong:"Répéter à voix haute",roundQuiz:"Quiz de la série",backToCard:"Retour à la carte",allCaughtUp:"Tout est à jour",
  noSaved:"Aucune carte enregistrée",leveledUp:"Niveau {{band}} atteint !",weakCleared:"Tous les mots difficiles sont revus !",
  dueCleared:"Toutes les révisions sont terminées !",reviewWeakLeft:"Revoir les mots difficiles ({{count}} restants)",
  continueDueLeft:"Continuer la révision ({{count}} restants)",practiceRegular:"Pratiquer 10 mots habituels",
  quizRound:"Tester cette série",completeDialogue:"Compléter le dialogue",fillGap:"Compléter la phrase",ipa:"API",
  sayAloud:"Dis-le à voix haute",listenExample:"Écouter l’exemple",example:"Exemple",holdSlow:"Maintenir pour écouter lentement",
  correctScore:"Correct",reviewRound:"Retour au bilan",progress:"Progression",results:"Résultats",next:"Suivant"
 },
 de:{
  phrasesTitle:"Redewendungen",savedTitle:"Gespeicherte Wiederholung",exit:"Übung beenden",more:"Mehr Übungen",undo:"Rückgängig",
  undoChanged:"Fortschritt geändert. Rückgängig nicht möglich.",saveError:"Fortschritt konnte nicht gespeichert werden",back:"Zurück",done:"Fertig",
  speakAlong:"Nachsprechen",roundQuiz:"Runden-Quiz",backToCard:"Zurück zur Karte",allCaughtUp:"Alles erledigt",
  noSaved:"Noch keine gespeicherten Karten",leveledUp:"Auf {{band}} aufgestiegen!",weakCleared:"Alle schwierigen Wörter geschafft!",
  dueCleared:"Alle fälligen Wiederholungen erledigt!",reviewWeakLeft:"Schwierige Wörter weiter üben (noch {{count}})",
  continueDueLeft:"Fällige Wiederholung fortsetzen (noch {{count}})",practiceRegular:"10 normale Wörter üben",
  quizRound:"Diese Runde testen",completeDialogue:"Dialog vervollständigen",fillGap:"Lücke füllen",ipa:"IPA",
  sayAloud:"Laut aussprechen",listenExample:"Beispiel anhören",example:"Beispiel",holdSlow:"Gedrückt halten für langsam",
  correctScore:"Richtig",reviewRound:"Zur Übersicht",progress:"Fortschritt",results:"Ergebnisse",next:"Weiter"
 },
 "pt-BR":{
  phrasesTitle:"Frases",savedTitle:"Revisão salva",exit:"Sair da prática",more:"Mais prática",undo:"Desfazer",
  undoChanged:"O progresso mudou. Não é possível desfazer.",saveError:"Não foi possível salvar o progresso",back:"Voltar",done:"Concluir",
  speakAlong:"Falar junto",roundQuiz:"Quiz da rodada",backToCard:"Voltar ao cartão",allCaughtUp:"Tudo em dia",
  noSaved:"Nenhum cartão salvo ainda",leveledUp:"Subiu para {{band}}!",weakCleared:"Todas as palavras difíceis concluídas!",
  dueCleared:"Todas as revisões pendentes concluídas!",reviewWeakLeft:"Revisar palavras difíceis (faltam {{count}})",
  continueDueLeft:"Continuar revisão pendente (faltam {{count}})",practiceRegular:"Praticar 10 palavras normais",
  quizRound:"Testar esta rodada",completeDialogue:"Completar o diálogo",fillGap:"Preencher a lacuna",ipa:"AFI",
  sayAloud:"Diga em voz alta",listenExample:"Ouvir exemplo",example:"Exemplo",holdSlow:"Segure para ouvir devagar",
  correctScore:"Acertos",reviewRound:"Ver resumo",progress:"Progresso",results:"Resultados",next:"Próxima"
 },
 vi:{
  phrasesTitle:"Cụm từ",savedTitle:"Ôn tập đã lưu",exit:"Thoát luyện tập",more:"Thêm bài tập",undo:"Hoàn tác",
  undoChanged:"Tiến độ đã thay đổi, không thể hoàn tác.",saveError:"Không thể lưu tiến độ",back:"Quay lại",done:"Xong",
  speakAlong:"Đọc theo",roundQuiz:"Kiểm tra lượt này",backToCard:"Về thẻ từ",allCaughtUp:"Đã ôn hết thẻ đến hạn",
  noSaved:"Chưa có thẻ đã lưu",leveledUp:"Đã lên trình độ {{band}}!",weakCleared:"Đã ôn xong các từ khó!",
  dueCleared:"Đã hoàn thành toàn bộ ôn tập đến hạn!",reviewWeakLeft:"Ôn tiếp từ khó (còn {{count}})",
  continueDueLeft:"Ôn tiếp đến hạn (còn {{count}})",practiceRegular:"Luyện 10 từ thường",
  quizRound:"Kiểm tra lượt này",completeDialogue:"Hoàn thành hội thoại",fillGap:"Điền vào chỗ trống",ipa:"Phiên âm IPA",
  sayAloud:"Hãy đọc to lên",listenExample:"Nghe câu ví dụ",example:"Ví dụ",holdSlow:"Giữ lâu để nghe chậm",
  correctScore:"Đúng",reviewRound:"Xem kết quả lượt",progress:"Tiến độ",results:"Xem kết quả",next:"Tiếp theo"
 },
 id:{
  phrasesTitle:"Frasa",savedTitle:"Ulasan tersimpan",exit:"Keluar latihan",more:"Latihan lainnya",undo:"Urungkan",
  undoChanged:"Progres berubah. Tidak bisa urungkan.",saveError:"Gagal menyimpan progres",back:"Kembali",done:"Selesai",
  speakAlong:"Ucapkan bersama",roundQuiz:"Kuis putaran ini",backToCard:"Kembali ke kartu",allCaughtUp:"Semua sudah diulas",
  noSaved:"Belum ada kartu tersimpan",leveledUp:"Naik ke level {{band}}!",weakCleared:"Semua kata sulit sudah selesai!",
  dueCleared:"Semua ulasan jatuh tempo selesai!",reviewWeakLeft:"Lanjut kata sulit (sisa {{count}})",
  continueDueLeft:"Lanjut ulasan jatuh tempo (sisa {{count}})",practiceRegular:"Latih 10 kata reguler",
  quizRound:"Uji putaran ini",completeDialogue:"Lengkapi dialog",fillGap:"Isi bagian kosong",ipa:"IPA",
  sayAloud:"Ucapkan dengan lantang",listenExample:"Dengar contoh",example:"Contoh",holdSlow:"Tahan untuk putar lambat",
  correctScore:"Benar",reviewRound:"Kembali ke hasil",progress:"Progres",results:"Hasil",next:"Berikutnya"
 },
 th:{
  phrasesTitle:"วลี",savedTitle:"ทบทวนที่บันทึกไว้",exit:"ออกจากการฝึก",more:"ฝึกเพิ่มเติม",undo:"เลิกทำ",
  undoChanged:"ความคืบหน้าเปลี่ยนไปแล้ว ไม่สามารถเลิกทำได้",saveError:"ไม่สามารถบันทึกความคืบหน้าได้",back:"กลับ",done:"เสร็จสิ้น",
  speakAlong:"พูดตาม",roundQuiz:"แบบทดสอบรอบนี้",backToCard:"กลับไปที่การ์ด",allCaughtUp:"ทบทวนครบหมดแล้ว",
  noSaved:"ยังไม่มีการ์ดที่บันทึกไว้",leveledUp:"เลื่อนระดับเป็น {{band}} แล้ว!",weakCleared:"ทบทวนคำที่ยังไม่แม่นครบแล้ว!",
  dueCleared:"ทบทวนคำที่ครบกำหนดทั้งหมดแล้ว!",reviewWeakLeft:"ทบทวนคำที่ยังไม่แม่นต่อ (เหลือ {{count}} ข้อ)",
  continueDueLeft:"ทบทวนต่อ (เหลือ {{count}} ข้อ)",practiceRegular:"ฝึกคำศัพท์ทั่วไป 10 ข้อ",
  quizRound:"ทดสอบรอบนี้",completeDialogue:"ต่อบทสนทนา",fillGap:"เติมคำในช่องว่าง",ipa:"สัทอักษร IPA",
  sayAloud:"ลองออกเสียงดู",listenExample:"ฟังประโยคตัวอย่าง",example:"ตัวอย่าง",holdSlow:"กดค้างเพื่อฟังช้าๆ",
  correctScore:"ถูกต้อง",reviewRound:"กลับไปดูผลรอบนี้",progress:"ความคืบหน้า",results:"ดูผลลัพธ์",next:"ถัดไป"
 }
};

export function swipeUiCopy(locale:string):SwipeUiCopy{
 if(CATALOG[locale])return CATALOG[locale];
 if(locale.startsWith("zh"))return locale.toLowerCase().includes("cn")||locale.toLowerCase().includes("hans")?CATALOG["zh-CN"]:CATALOG["zh-TW"];
 if(locale.startsWith("pt"))return CATALOG["pt-BR"];
 return CATALOG[locale.split("-")[0]]??EN;
}

export function formatSwipeCopy(template:string,vars:Record<string,string|number>):string{
 return template.replace(/\{\{(\w+)\}\}/g,(_,k)=>String(vars[k]??""));
}
