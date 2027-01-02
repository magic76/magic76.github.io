export interface WordCoachCopy{
 eyebrow:string;coachLabel:string;close:string;listen:string;slow:string;
 you:string;ownAudio:string;playing:string;clearCount:string;
 phoneCol:string;feedbackCol:string;breakdownLabel:string;
 excellent:string;good:string;weak:string;missing:string;finalMissing:string;soundedLike:string;
 focusTitle:string;keepGoingTitle:string;
 tapToRecord:string;tapToEnable:string;preparingCompact:string;preparingLarge:string;
 downloading:string;initializing:string;readyToSpeak:string;recordingHint:string;
 analyzing:string;micDenied:string;speechFailed:string;loadFailed:string;analyzeFailed:string;
 tooLarge:string;durationRange:string;tooLoud:string;tooQuiet:string;
 startRecord:string;stopRecord:string;modelLabel:string;compactModel:string;largeModel:string;
 practiceBtn:string;
}

const EN:WordCoachCopy={
 eyebrow:"PRACTICE",coachLabel:"Word pronunciation coach",close:"Close pronunciation coach",
 listen:"Listen",slow:"Slow",you:"You",ownAudio:"My voice",playing:"Playing…",
 clearCount:"{{good}}/{{total}} clear",phoneCol:"Phone",feedbackCol:"Feedback",breakdownLabel:"Phoneme breakdown",
 excellent:"Excellent!",good:"Very Good",weak:"Soft",missing:"Missed",finalMissing:"Final sound missed",
 soundedLike:"Sounded like /{{heard}}/",focusTitle:"Focus on /{{phone}}/",keepGoingTitle:"Pronunciation",
 tapToRecord:"Hold the mic to speak, release to finish",
 tapToEnable:"Tap the mic to start pronunciation practice",
 preparingCompact:"Loading…",preparingLarge:"Loading…",
 downloading:"Loading…",initializing:"Loading…",
 readyToSpeak:"Ready — hold the mic and say {{word}}",recordingHint:"Listening… release to finish",
 analyzing:"Analyzing pronunciation…",micDenied:"Microphone unavailable. Check permissions.",
 speechFailed:"Playback unavailable — you can still record",loadFailed:"Could not load model",
 analyzeFailed:"Could not analyze — please retry",tooLarge:"Audio must be under 5 MB",
 durationRange:"Please record between 0.2 and 4 seconds",
 tooLoud:"Audio is very loud — hold the phone slightly farther away.",
 tooQuiet:"Audio is quiet — speak a little closer to the mic.",
 startRecord:"Start recording",stopRecord:"Stop recording",
 modelLabel:"Local model",compactModel:"Compact 123MB",largeModel:"Large 318MB",
 practiceBtn:"🎙 Practice"
};

const CATALOG:Record<string,WordCoachCopy>={
 en:EN,
 "zh-TW":{
  eyebrow:"發音練習",coachLabel:"單字發音教練",close:"關閉發音教練",
  listen:"聽標準發音",slow:"慢速播放",you:"你",ownAudio:"聽自己",playing:"播放中…",
  clearCount:"{{good}}/{{total}} 音素清楚",phoneCol:"音素",feedbackCol:"回饋",breakdownLabel:"整字逐音明細",
  excellent:"很清楚！",good:"不錯",weak:"偏弱",missing:"漏音",finalMissing:"尾音漏掉",
  soundedLike:"聽起來像 /{{heard}}/",focusTitle:"建議先調 /{{phone}}/",keepGoingTitle:"發音表現",
  tapToRecord:"按住麥克風說話，放開即結束",
  tapToEnable:"點擊麥克風開始發音練習",
  preparingCompact:"載入中…",preparingLarge:"載入中…",
  downloading:"載入中…",initializing:"載入中…",
  readyToSpeak:"就緒了，按住麥克風唸出 {{word}}",recordingHint:"錄音中，放開即結束",
  analyzing:"正在分析發音…",micDenied:"無法使用麥克風，請確認權限",
  speechFailed:"示範語音播放失敗，可直接錄音練習",loadFailed:"模型載入失敗",
  analyzeFailed:"辨音失敗，請重試",tooLarge:"音檔請小於 5 MB",
  durationRange:"請錄製 0.2 至 4 秒",
  tooLoud:"收音有點太近或偏大聲，手機稍微拿遠一點再唸。",
  tooQuiet:"聲音有點小，可以稍微靠近一點再唸。",
  startRecord:"開始錄音跟念",stopRecord:"停止錄音",
  modelLabel:"本機模型",compactModel:"精簡 123MB",largeModel:"大型 318MB",
  practiceBtn:"🎙 練發音"
 },
 "zh-CN":{
  eyebrow:"发音练习",coachLabel:"单词发音教练",close:"关闭发音教练",
  listen:"听标准发音",slow:"慢速播放",you:"你",ownAudio:"听自己",playing:"播放中…",
  clearCount:"{{good}}/{{total}} 音素清楚",phoneCol:"音素",feedbackCol:"反馈",breakdownLabel:"整词逐音明细",
  excellent:"很清楚！",good:"不错",weak:"偏弱",missing:"漏音",finalMissing:"尾音漏掉",
  soundedLike:"听起来像 /{{heard}}/",focusTitle:"建议先调 /{{phone}}/",keepGoingTitle:"发音表现",
  tapToRecord:"按住麦克风说话，松开即结束",
  tapToEnable:"点击麦克风开始发音练习",
  preparingCompact:"加载中…",preparingLarge:"加载中…",
  downloading:"加载中…",initializing:"加载中…",
  readyToSpeak:"就绪了，按住麦克风读出 {{word}}",recordingHint:"录音中，松开即结束",
  analyzing:"正在分析发音…",micDenied:"无法使用麦克风，请检查权限",
  speechFailed:"示范语音播放失败，可直接录音练习",loadFailed:"模型加载失败",
  analyzeFailed:"辨音失败，请重试",tooLarge:"音频请小于 5 MB",
  durationRange:"请录制 0.2 至 4 秒",
  tooLoud:"收音有点太近或偏大声，手机稍微拿远一点再读。",
  tooQuiet:"声音有点小，可以稍微靠近一点再读。",
  startRecord:"开始录音跟读",stopRecord:"停止录音",
  modelLabel:"本地模型",compactModel:"精简 123MB",largeModel:"大型 318MB",
  practiceBtn:"🎙 练发音"
 },
 ja:{
  eyebrow:"発音練習",coachLabel:"単語発音コーチ",close:"発音コーチを閉じる",
  listen:"お手本を聞く",slow:"ゆっくり再生",you:"自分",ownAudio:"録音再生",playing:"再生中…",
  clearCount:"{{good}}/{{total}} 音素クリア",phoneCol:"音素",feedbackCol:"フィードバック",breakdownLabel:"音素ごとの結果",
  excellent:"とても明瞭！",good:"良い",weak:"やや弱い",missing:"抜け",finalMissing:"語尾が抜けました",
  soundedLike:"/{{heard}}/ に聞こえました",focusTitle:"/{{phone}}/ を意識",keepGoingTitle:"発音",
  tapToRecord:"マイクを押しながら話し、離すと終了",
  tapToEnable:"マイクを押して発音練習を始める",
  preparingCompact:"読み込み中…",preparingLarge:"読み込み中…",
  downloading:"読み込み中…",initializing:"読み込み中…",
  readyToSpeak:"準備完了 — 押しながら {{word}} と発音",recordingHint:"録音中…離すと終了",
  analyzing:"発音を分析中…",micDenied:"マイクを使用できません。権限を確認してください。",
  speechFailed:"再生できませんでした。そのまま録音できます。",loadFailed:"モデルの読み込みに失敗しました",
  analyzeFailed:"分析できませんでした。もう一度お試しください",tooLarge:"音声は 5 MB 未満にしてください",
  durationRange:"0.2〜4 秒で録音してください",
  tooLoud:"音が大きすぎます。スマホを少し離して話してください。",
  tooQuiet:"音が小さいです。もう少し近づけて話してください。",
  startRecord:"録音開始",stopRecord:"録音停止",
  modelLabel:"端末モデル",compactModel:"軽量 123MB",largeModel:"大型 318MB",
  practiceBtn:"🎙 発音練習"
 },
 ko:{
  eyebrow:"발음 연습",coachLabel:"단어 발음 코치",close:"발음 코치 닫기",
  listen:"듣기",slow:"천천히 듣기",you:"나",ownAudio:"내 발음",playing:"재생 중…",
  clearCount:"{{good}}/{{total}} 음소 또렷함",phoneCol:"음소",feedbackCol:"피드백",breakdownLabel:"음소별 상세 결과",
  excellent:"아주 좋아요!",good:"좋아요",weak:"약함",missing:"누락",finalMissing:"끝소리 누락",
  soundedLike:"/{{heard}}/ 처럼 들렸어요",focusTitle:"/{{phone}}/ 집중 연습",keepGoingTitle:"발음",
  tapToRecord:"마이크를 누른 채 말하고 떼면 종료",
  tapToEnable:"마이크를 눌러 발음 연습 시작하기",
  preparingCompact:"불러오는 중…",preparingLarge:"불러오는 중…",
  downloading:"불러오는 중…",initializing:"불러오는 중…",
  readyToSpeak:"준비 완료 — 누른 채 {{word}} 말하기",recordingHint:"녹음 중… 떼면 종료",
  analyzing:"발음 분석 중…",micDenied:"마이크를 사용할 수 없습니다. 권한을 확인하세요.",
  speechFailed:"재생에 실패했습니다. 바로 녹음할 수 있어요.",loadFailed:"모델을 불러오지 못했습니다",
  analyzeFailed:"분석하지 못했습니다. 다시 시도해 주세요",tooLarge:"오디오는 5 MB 미만이어야 합니다",
  durationRange:"0.2~4초 사이로 녹음해 주세요",
  tooLoud:"소리가 너무 큽니다. 휴대폰을 조금 떼고 말해 보세요.",
  tooQuiet:"소리가 작습니다. 마이크에 조금 더 가까이 말해 보세요.",
  startRecord:"녹음 시작",stopRecord:"녹음 중지",
  modelLabel:"로컬 모델",compactModel:"경량 123MB",largeModel:"대형 318MB",
  practiceBtn:"🎙 발음 연습"
 },
 es:{
  eyebrow:"PRÁCTICA",coachLabel:"Entrenador de pronunciación",close:"Cerrar",
  listen:"Escuchar",slow:"Lento",you:"Tú",ownAudio:"Mi voz",playing:"Reproduciendo…",
  clearCount:"{{good}}/{{total}} claros",phoneCol:"Sonido",feedbackCol:"Resultado",breakdownLabel:"Detalle por sonido",
  excellent:"¡Excelente!",good:"Muy bien",weak:"Suave",missing:"Faltó",finalMissing:"Faltó el sonido final",
  soundedLike:"Sonó como /{{heard}}/",focusTitle:"Ajusta /{{phone}}/",keepGoingTitle:"Pronunciación",
  tapToRecord:"Mantén pulsado para hablar y suelta al terminar",
  tapToEnable:"Toca el micrófono para practicar pronunciación",
  preparingCompact:"Cargando…",preparingLarge:"Cargando…",
  downloading:"Cargando…",initializing:"Cargando…",
  readyToSpeak:"Listo — mantén pulsado y di {{word}}",recordingHint:"Grabando… suelta para terminar",
  analyzing:"Analizando pronunciación…",micDenied:"Micrófono no disponible. Revisa los permisos.",
  speechFailed:"No se pudo reproducir; puedes grabar igual",loadFailed:"No se pudo cargar el modelo",
  analyzeFailed:"No se pudo analizar; inténtalo de nuevo",tooLarge:"El audio debe pesar menos de 5 MB",
  durationRange:"Graba entre 0,2 y 4 segundos",
  tooLoud:"El audio está muy fuerte; aleja un poco el teléfono.",
  tooQuiet:"El audio está bajo; acércate un poco más al micrófono.",
  startRecord:"Empezar a grabar",stopRecord:"Detener grabación",
  modelLabel:"Modelo local",compactModel:"Ligero 123MB",largeModel:"Grande 318MB",
  practiceBtn:"🎙 Pronunciar"
 },
 fr:{
  eyebrow:"PRATIQUE",coachLabel:"Coach de prononciation",close:"Fermer",
  listen:"Écouter",slow:"Lent",you:"Vous",ownAudio:"Ma voix",playing:"Lecture…",
  clearCount:"{{good}}/{{total}} clairs",phoneCol:"Son",feedbackCol:"Retour",breakdownLabel:"Détail par son",
  excellent:"Excellent !",good:"Très bien",weak:"Faible",missing:"Manquant",finalMissing:"Son final manquant",
  soundedLike:"Ressemble à /{{heard}}/",focusTitle:"Travailler /{{phone}}/",keepGoingTitle:"Prononciation",
  tapToRecord:"Maintenez le micro pour parler, relâchez pour arrêter",
  tapToEnable:"Appuyez sur le micro pour pratiquer la prononciation",
  preparingCompact:"Chargement…",preparingLarge:"Chargement…",
  downloading:"Chargement…",initializing:"Chargement…",
  readyToSpeak:"Prêt — maintenez et dites {{word}}",recordingHint:"Enregistrement… relâchez pour arrêter",
  analyzing:"Analyse en cours…",micDenied:"Micro indisponible. Vérifiez les autorisations.",
  speechFailed:"Lecture impossible ; vous pouvez quand même enregistrer",loadFailed:"Échec du chargement du modèle",
  analyzeFailed:"Analyse impossible, réessayez",tooLarge:"L’audio doit faire moins de 5 Mo",
  durationRange:"Enregistrez entre 0,2 et 4 secondes",
  tooLoud:"Le son est trop fort ; éloignez légèrement le téléphone.",
  tooQuiet:"Le son est faible ; rapprochez-vous un peu du micro.",
  startRecord:"Démarrer l’enregistrement",stopRecord:"Arrêter l’enregistrement",
  modelLabel:"Modèle local",compactModel:"Léger 123Mo",largeModel:"Grand 318Mo",
  practiceBtn:"🎙 Prononcer"
 },
 de:{
  eyebrow:"ÜBUNG",coachLabel:"Aussprache-Coach",close:"Schließen",
  listen:"Anhören",slow:"Langsam",you:"Du",ownAudio:"Meine Aufnahme",playing:"Spielt…",
  clearCount:"{{good}}/{{total}} klar",phoneCol:"Laut",feedbackCol:"Feedback",breakdownLabel:"Laut-Übersicht",
  excellent:"Ausgezeichnet!",good:"Sehr gut",weak:"Schwach",missing:"Fehlt",finalMissing:"Endlaut fehlt",
  soundedLike:"Klang wie /{{heard}}/",focusTitle:"Fokus auf /{{phone}}/",keepGoingTitle:"Aussprache",
  tapToRecord:"Mikrofon gedrückt halten zum Sprechen, loslassen zum Beenden",
  tapToEnable:"Mikrofon tippen, um Aussprache zu üben",
  preparingCompact:"Wird geladen…",preparingLarge:"Wird geladen…",
  downloading:"Wird geladen…",initializing:"Wird geladen…",
  readyToSpeak:"Bereit — gedrückt halten und {{word}} sprechen",recordingHint:"Aufnahme… loslassen zum Beenden",
  analyzing:"Aussprache wird analysiert…",micDenied:"Mikrofon nicht verfügbar. Berechtigung prüfen.",
  speechFailed:"Wiedergabe fehlgeschlagen – Aufnahme funktioniert trotzdem",loadFailed:"Modell konnte nicht geladen werden",
  analyzeFailed:"Analyse fehlgeschlagen – bitte erneut versuchen",tooLarge:"Audio muss kleiner als 5 MB sein",
  durationRange:"Bitte 0,2 bis 4 Sekunden aufnehmen",
  tooLoud:"Sehr laut – halte das Handy etwas weiter weg.",
  tooQuiet:"Sehr leise – sprich etwas näher am Mikrofon.",
  startRecord:"Aufnahme starten",stopRecord:"Aufnahme stoppen",
  modelLabel:"Lokales Modell",compactModel:"Kompakt 123MB",largeModel:"Groß 318MB",
  practiceBtn:"🎙 Üben"
 },
 "pt-BR":{
  eyebrow:"PRÁTICA",coachLabel:"Treinador de pronúncia",close:"Fechar",
  listen:"Ouvir",slow:"Devagar",you:"Você",ownAudio:"Minha voz",playing:"Tocando…",
  clearCount:"{{good}}/{{total}} claros",phoneCol:"Som",feedbackCol:"Retorno",breakdownLabel:"Detalhes por som",
  excellent:"Excelente!",good:"Muito bom",weak:"Fraco",missing:"Faltou",finalMissing:"Som final faltou",
  soundedLike:"Soou como /{{heard}}/",focusTitle:"Ajuste /{{phone}}/",keepGoingTitle:"Pronúncia",
  tapToRecord:"Segure o microfone para falar e solte ao terminar",
  tapToEnable:"Toque no microfone para praticar a pronúncia",
  preparingCompact:"Carregando…",preparingLarge:"Carregando…",
  downloading:"Carregando…",initializing:"Carregando…",
  readyToSpeak:"Pronto — segure e diga {{word}}",recordingHint:"Gravando… solte para terminar",
  analyzing:"Analisando pronúncia…",micDenied:"Microfone indisponível. Verifique as permissões.",
  speechFailed:"Falha ao reproduzir; você ainda pode gravar",loadFailed:"Não foi possível carregar o modelo",
  analyzeFailed:"Não foi possível analisar; tente novamente",tooLarge:"O áudio deve ter menos de 5 MB",
  durationRange:"Grave entre 0,2 e 4 segundos",
  tooLoud:"Áudio muito alto — afaste um pouco o celular.",
  tooQuiet:"Áudio baixo — aproxime um pouco do microfone.",
  startRecord:"Iniciar gravação",stopRecord:"Parar gravação",
  modelLabel:"Modelo local",compactModel:"Leve 123MB",largeModel:"Grande 318MB",
  practiceBtn:"🎙 Praticar"
 },
 th:{
  eyebrow:"ฝึกออกเสียง",coachLabel:"โค้ชฝึกออกเสียงคำศัพท์",close:"ปิด",
  listen:"ฟังเสียง",slow:"ฟังช้าๆ",you:"คุณ",ownAudio:"ฟังเสียงตัวเอง",playing:"กำลังเล่น…",
  clearCount:"ชัด {{good}}/{{total}} เสียง",phoneCol:"เสียง",feedbackCol:"ผลตรวจ",breakdownLabel:"รายละเอียดแต่ละเสียง",
  excellent:"ชัดมาก!",good:"ดีมาก",weak:"เบาไปนิด",missing:"ขาดหาย",finalMissing:"เสียงท้ายหายไป",
  soundedLike:"ฟังคล้าย /{{heard}}/",focusTitle:"ลองปรับเสียง /{{phone}}/",keepGoingTitle:"การออกเสียง",
  tapToRecord:"กดค้างที่ไมค์เพื่อพูด แล้วปล่อยเมื่อจบ",
  tapToEnable:"แตะไมโครโฟนเพื่อเริ่มฝึกออกเสียง",
  preparingCompact:"กำลังโหลด…",preparingLarge:"กำลังโหลด…",
  downloading:"กำลังโหลด…",initializing:"กำลังโหลด…",
  readyToSpeak:"พร้อมแล้ว — กดค้างแล้วพูด {{word}}",recordingHint:"กำลังอัดเสียง… ปล่อยเพื่อหยุด",
  analyzing:"กำลังวิเคราะห์เสียง…",micDenied:"ใช้ไมโครโฟนไม่ได้ กรุณาตรวจสิทธิ์",
  speechFailed:"เล่นเสียงไม่ได้ แต่ยังอัดเสียงฝึกได้",loadFailed:"โหลดโมเดลไม่สำเร็จ",
  analyzeFailed:"วิเคราะห์ไม่สำเร็จ ลองใหม่อีกครั้ง",tooLarge:"ไฟล์เสียงต้องไม่เกิน 5 MB",
  durationRange:"กรุณาอัดเสียงระหว่าง 0.2 ถึง 4 วินาที",
  tooLoud:"เสียงดังเกินไป ลองถือโทรศัพท์ห่างออกอีกนิด",
  tooQuiet:"เสียงเบาไปนิด ลองพูดใกล้ไมค์อีกหน่อย",
  startRecord:"เริ่มอัดเสียง",stopRecord:"หยุดอัดเสียง",
  modelLabel:"โมเดลบนเครื่อง",compactModel:"เล็ก 123MB",largeModel:"ใหญ่ 318MB",
  practiceBtn:"🎙 ฝึกออกเสียง"
 },
 vi:{
  eyebrow:"LUYỆN PHÁT ÂM",coachLabel:"Trợ lý phát âm từ vựng",close:"Đóng",
  listen:"Nghe mẫu",slow:"Nghe chậm",you:"Bạn",ownAudio:"Nghe lại",playing:"Đang phát…",
  clearCount:"Rõ {{good}}/{{total}} âm",phoneCol:"Âm",feedbackCol:"Nhận xét",breakdownLabel:"Chi tiết từng âm",
  excellent:"Rất rõ!",good:"Tốt",weak:"Hơi nhẹ",missing:"Thiếu âm",finalMissing:"Thiếu âm cuối",
  soundedLike:"Nghe giống /{{heard}}/",focusTitle:"Chỉnh âm /{{phone}}/",keepGoingTitle:"Phát âm",
  tapToRecord:"Nhấn giữ micro để nói, thả ra để kết thúc",
  tapToEnable:"Chạm micro để bắt đầu luyện phát âm",
  preparingCompact:"Đang tải…",preparingLarge:"Đang tải…",
  downloading:"Đang tải…",initializing:"Đang tải…",
  readyToSpeak:"Sẵn sàng — nhấn giữ và đọc {{word}}",recordingHint:"Đang ghi âm… thả ra để dừng",
  analyzing:"Đang phân tích phát âm…",micDenied:"Không dùng được micro. Hãy kiểm tra quyền.",
  speechFailed:"Không phát được âm mẫu, bạn vẫn có thể ghi âm",loadFailed:"Không tải được mô hình",
  analyzeFailed:"Không phân tích được, hãy thử lại",tooLarge:"Âm thanh phải nhỏ hơn 5 MB",
  durationRange:"Hãy ghi âm từ 0,2 đến 4 giây",
  tooLoud:"Âm lượng hơi lớn — đưa điện thoại ra xa một chút.",
  tooQuiet:"Âm lượng hơi nhỏ — nói gần micro hơn một chút.",
  startRecord:"Bắt đầu ghi âm",stopRecord:"Dừng ghi âm",
  modelLabel:"Mô hình cục bộ",compactModel:"Gọn 123MB",largeModel:"Lớn 318MB",
  practiceBtn:"🎙 Luyện phát âm"
 },
 id:{
  eyebrow:"LATIHAN",coachLabel:"Pelatih pelafalan kata",close:"Tutup",
  listen:"Dengar",slow:"Pelan",you:"Kamu",ownAudio:"Suaraku",playing:"Memutar…",
  clearCount:"{{good}}/{{total}} jelas",phoneCol:"Bunyi",feedbackCol:"Umpan balik",breakdownLabel:"Rincian bunyi",
  excellent:"Sangat jelas!",good:"Bagus",weak:"Pelan",missing:"Terlewat",finalMissing:"Bunyi akhir terlewat",
  soundedLike:"Terdengar seperti /{{heard}}/",focusTitle:"Fokus pada /{{phone}}/",keepGoingTitle:"Pelafalan",
  tapToRecord:"Tahan mikrofon untuk berbicara, lepas untuk selesai",
  tapToEnable:"Ketuk mikrofon untuk mulai latihan pelafalan",
  preparingCompact:"Memuat…",preparingLarge:"Memuat…",
  downloading:"Memuat…",initializing:"Memuat…",
  readyToSpeak:"Siap — tahan dan ucapkan {{word}}",recordingHint:"Merekam… lepas untuk berhenti",
  analyzing:"Menganalisis pelafalan…",micDenied:"Mikrofon tidak tersedia. Periksa izin.",
  speechFailed:"Gagal memutar contoh; kamu tetap bisa merekam",loadFailed:"Gagal memuat model",
  analyzeFailed:"Gagal menganalisis, silakan coba lagi",tooLarge:"Audio harus kurang dari 5 MB",
  durationRange:"Rekam antara 0,2 hingga 4 detik",
  tooLoud:"Suara terlalu keras — jauhkan ponsel sedikit.",
  tooQuiet:"Suara terlalu pelan — bicara sedikit lebih dekat ke mikrofon.",
  startRecord:"Mulai merekam",stopRecord:"Hentikan rekaman",
  modelLabel:"Model lokal",compactModel:"Ringkas 123MB",largeModel:"Besar 318MB",
  practiceBtn:"🎙 Latih"
 }
};

export function wordCoachCopy(locale:string):WordCoachCopy{
 if(CATALOG[locale])return CATALOG[locale];
 const lower=locale.toLowerCase();
 if(lower.startsWith("zh-cn")||lower.startsWith("zh-hans"))return CATALOG["zh-CN"];
 if(lower.startsWith("zh"))return CATALOG["zh-TW"];
 if(lower.startsWith("pt"))return CATALOG["pt-BR"];
 return CATALOG[lower.split("-")[0]]||EN;
}

export function formatWordCoachCopy(template:string,values:Record<string,string|number>):string{
 return template.replace(/\{\{(\w+)\}\}/g,(_,key)=>String(values[key]??""));
}
