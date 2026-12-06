/** Route-local, dependency-free copy. Every public share string and trait has an 11-locale entry.
 * Archetype names for non-zh/en are formed from two sourced, translated traits,
 * never by pretending a machine-translated full chart is authoritative.
 */
const keys=["share","deep","native","copyInvite","copyLink","download","close","shared","downloaded","copied","failed","clipboardError","question","friend","mine","fallback","manual","preview","bazi","tarot","vedic","symbolic","unavailable","details","services","rawChart","voice","free","freeNoLogin","myCharacter","shareShort"] as const;
type Key=typeof keys[number];
const rows:Record<string,string>={
 "zh-TW":"分享我的命格|查看完整命格|分享圖片與連結|複製邀請文字|複製連結|下載 PNG|關閉|已開啟系統分享視窗|已要求下載圖片|已複製到剪貼簿|分享未完成，請使用複製或下載|無法自動複製，請手動選取下方文字|你是哪一型？|朋友分享了一張命格收藏卡|測出我的命格|依傳統命理象徵整理，供自我探索|請選取並複製以下文字|收藏卡預覽|八字|塔羅生命靈數|印度星盤|這是一個探索線索，不代表已知朋友的私人命盤|目前沒有可公開的命格|進一步了解我的命格|深入解析|原始命盤資料|與 AI 命理老師聊聊|免費測算|免費測算・無須登入|你的命格角色|分享",
 en:"Share my archetype|Explore my full reading|Share image and link|Copy invitation|Copy link|Download PNG|Close|System share dialog opened|Image download requested|Copied to clipboard|Sharing did not complete. Copy or download instead|Clipboard unavailable. Select and copy the text below|Which type are you?|A friend shared an archetype card|Discover my archetype|Traditional symbolic reflection, not a verified personality assessment|Select and copy the invitation below|Card preview|BaZi|Tarot numerology|Vedic astrology|A symbolic invitation, not the sender's private chart|No public archetype available|Explore my archetype|In-depth reading|Raw chart data|Talk with an AI fortune teacher|Free reading|Free reading · No sign-in required|Your archetype|Share",
 ja:"私の命格をシェア|詳しい鑑定を見る|画像とリンクを共有|招待文をコピー|リンクをコピー|PNGを保存|閉じる|共有画面を開きました|画像の保存を開始しました|コピーしました|共有できませんでした。コピーか保存をお試しください|コピーできません。下の文を選択してください|あなたはどのタイプ？|友達から命格カードが届きました|自分の命格を調べる|伝統的な象徴による自己探求です|以下の文章を選択してコピー|カードのプレビュー|四柱推命|タロット数秘術|インド占星術|象徴的なヒントであり個人の命盤ではありません|公開カードがありません|自分の命格を詳しく見る|詳しい鑑定|命盤の元データ|AI占い講師と話す|無料鑑定|無料鑑定・ログイン不要|あなたの命格タイプ|シェア",
 es:"Compartir mi arquetipo|Ver mi lectura completa|Compartir imagen y enlace|Copiar invitación|Copiar enlace|Descargar PNG|Cerrar|Se abrió el menú para compartir|Se inició la descarga|Copiado|No se pudo compartir. Copia o descarga|No se pudo copiar. Selecciona el texto de abajo|¿Qué tipo eres?|Alguien compartió una carta de arquetipo|Descubrir mi arquetipo|Simbolismo tradicional para explorar, no un diagnóstico|Selecciona y copia este texto|Vista previa|BaZi|Numerología del tarot|Astrología védica|Es una invitación simbólica, no una carta privada|No hay arquetipo público|Explorar mi arquetipo|Lectura detallada|Datos originales de la carta|Hablar con un guía de IA|Lectura gratis|Lectura gratis · Sin iniciar sesión|Tu arquetipo|Compartir",
 "pt-BR":"Compartilhar meu arquétipo|Ver a leitura completa|Compartilhar imagem e link|Copiar convite|Copiar link|Baixar PNG|Fechar|Menu de compartilhamento aberto|Download iniciado|Copiado|Não foi possível compartilhar. Copie ou baixe|Não foi possível copiar. Selecione o texto abaixo|Qual é o seu tipo?|Um amigo compartilhou uma carta de arquétipo|Descobrir meu arquétipo|Símbolos tradicionais para reflexão, não um diagnóstico|Selecione e copie o texto abaixo|Prévia do cartão|BaZi|Numerologia do tarô|Astrologia védica|Convite simbólico, não um mapa pessoal|Nenhum arquétipo público|Explorar meu arquétipo|Leitura aprofundada|Dados originais do mapa|Conversar com um guia de IA|Leitura grátis|Leitura grátis · Sem login|Seu arquétipo|Compartilhar",
 id:"Bagikan arketipe saya|Lihat bacaan lengkap|Bagikan gambar dan tautan|Salin undangan|Salin tautan|Unduh PNG|Tutup|Menu berbagi terbuka|Pengunduhan dimulai|Disalin|Berbagi gagal. Salin atau unduh|Gagal menyalin. Pilih teks di bawah|Kamu tipe yang mana?|Teman membagikan kartu arketipe|Temukan arketipe saya|Simbol tradisional untuk refleksi, bukan diagnosis|Pilih dan salin teks di bawah|Pratinjau kartu|BaZi|Numerologi tarot|Astrologi Weda|Undangan simbolis, bukan bagan pribadi|Arketipe publik tidak tersedia|Jelajahi arketipe saya|Pembacaan mendalam|Data asli bagan|Bicara dengan guru AI|Bacaan gratis|Bacaan gratis · Tanpa login|Arketipemu|Bagikan",
 fr:"Partager mon archétype|Voir mon analyse complète|Partager image et lien|Copier l'invitation|Copier le lien|Télécharger PNG|Fermer|Fenêtre de partage ouverte|Téléchargement lancé|Copié|Partage impossible. Copiez ou téléchargez|Copie impossible. Sélectionnez le texte ci-dessous|Quel est votre type ?|Un ami a partagé une carte d'archétype|Découvrir mon archétype|Symboles traditionnels pour réfléchir, pas un diagnostic|Sélectionnez et copiez ce texte|Aperçu de la carte|BaZi|Numérologie du tarot|Astrologie védique|Une invitation symbolique, pas une carte personnelle|Aucun archétype public|Explorer mon archétype|Lecture approfondie|Données brutes du thème|Discuter avec un guide IA|Lecture gratuite|Lecture gratuite · Sans connexion|Votre archétype|Partager",
 de:"Meinen Archetyp teilen|Ganze Deutung ansehen|Bild und Link teilen|Einladung kopieren|Link kopieren|PNG herunterladen|Schließen|Teilen-Dialog geöffnet|Download gestartet|Kopiert|Teilen fehlgeschlagen. Bitte kopieren oder speichern|Kopieren fehlgeschlagen. Text unten auswählen|Welcher Typ bist du?|Ein Freund hat eine Archetypenkarte geteilt|Meinen Archetyp entdecken|Traditionelle Symbolik zur Reflexion, keine Diagnose|Diesen Text markieren und kopieren|Kartenvorschau|BaZi|Tarot-Numerologie|Vedische Astrologie|Ein symbolischer Impuls, kein privates Horoskop|Kein öffentlicher Archetyp|Meinen Archetyp erkunden|Vertiefte Deutung|Ursprüngliche Horoskopdaten|Mit einem KI-Guide sprechen|Kostenlose Deutung|Kostenlose Deutung · Ohne Anmeldung|Dein Archetyp|Teilen",
 ko:"내 운명 유형 공유|전체 해석 보기|이미지와 링크 공유|초대 문구 복사|링크 복사|PNG 다운로드|닫기|공유 창을 열었습니다|다운로드를 시작했습니다|복사했습니다|공유하지 못했습니다. 복사 또는 저장하세요|복사할 수 없습니다. 아래 문구를 선택하세요|당신은 어떤 유형인가요?|친구가 운명 카드를 공유했어요|내 운명 유형 알아보기|전통 상징을 통한 자기 탐색이며 진단이 아닙니다|아래 글을 선택하여 복사하세요|카드 미리보기|사주명리|타로 수비학|베다 점성술|개인 사주가 아닌 상징적인 초대입니다|공개 유형 없음|내 유형 더 알아보기|심층 풀이|원본 명반 자료|AI 명리 선생님과 대화|무료 풀이|무료 풀이 · 로그인 필요 없음|나의 운명 유형|공유",
 vi:"Chia sẻ kiểu mệnh của tôi|Xem luận giải đầy đủ|Chia sẻ ảnh và liên kết|Sao chép lời mời|Sao chép liên kết|Tải PNG|Đóng|Đã mở bảng chia sẻ|Đã bắt đầu tải ảnh|Đã sao chép|Không thể chia sẻ. Hãy sao chép hoặc tải ảnh|Không thể sao chép. Hãy chọn đoạn văn bên dưới|Bạn thuộc kiểu nào?|Một người bạn đã chia sẻ thẻ tính cách|Khám phá kiểu mệnh của tôi|Biểu tượng truyền thống để suy ngẫm, không phải chẩn đoán|Chọn và sao chép văn bản dưới đây|Xem trước thẻ|Bát tự|Thần số học Tarot|Chiêm tinh Vệ Đà|Lời mời mang tính biểu tượng, không chứa lá số riêng|Không có kiểu công khai|Khám phá thêm|Phân tích chuyên sâu|Dữ liệu lá số gốc|Trò chuyện với giáo viên AI|Luận giải miễn phí|Miễn phí · Không cần đăng nhập|Kiểu mệnh của bạn|Chia sẻ",
 th:"แชร์ตัวตนตามดวง|ดูคำทำนายฉบับเต็ม|แชร์รูปและลิงก์|คัดลอกคำเชิญ|คัดลอกลิงก์|ดาวน์โหลด PNG|ปิด|เปิดหน้าต่างแชร์แล้ว|เริ่มดาวน์โหลดรูปแล้ว|คัดลอกแล้ว|แชร์ไม่สำเร็จ โปรดคัดลอกหรือดาวน์โหลด|คัดลอกไม่ได้ เลือกข้อความด้านล่าง|คุณเป็นแบบไหน?|เพื่อนแชร์การ์ดตัวตนตามดวง|ค้นหาตัวตนของฉัน|สัญลักษณ์โบราณเพื่อการสำรวจตนเอง ไม่ใช่การวินิจฉัย|เลือกและคัดลอกข้อความด้านล่าง|ตัวอย่างการ์ด|โป๊ยหยี่สี่เถียว|เลขศาสตร์ไพ่ทาโรต์|โหราศาสตร์พระเวท|เป็นคำชวนเชิงสัญลักษณ์ ไม่ใช่ดวงส่วนตัว|ไม่มีตัวตนสาธารณะ|สำรวจตัวตนเพิ่มเติม|การวิเคราะห์เชิงลึก|ข้อมูลดวงชะตาต้นฉบับ|คุยกับครูโหราศาสตร์ AI|ดูดวงฟรี|ดูดวงฟรี · ไม่ต้องเข้าสู่ระบบ|ตัวตนตามดวงของคุณ|แชร์"
};
const traitKeys=["growth","adapt","warmth","insight","stability","care","decisive","detail","explore","observe","create","wisdom","connection","lead","courage","focus","balance","renewal","patience","fairness","intuition","vision","curiosity","freedom"] as const;
export type Trait=typeof traitKeys[number];
const traits:Record<string,string>={
 "zh-TW":"成長|靈活|熱情|洞察|穩定|關懷|果斷|細膩|探索|觀察|創造|智慧|連結|引領|勇氣|專注|平衡|蛻變|耐心|公正|直覺|遠見|好奇|自由",
 en:"Growth|Adaptability|Warmth|Insight|Steadiness|Care|Decisiveness|Detail|Exploration|Observation|Creativity|Wisdom|Connection|Leadership|Courage|Focus|Balance|Renewal|Patience|Fairness|Intuition|Vision|Curiosity|Freedom",
 ja:"成長|柔軟性|情熱|洞察|安定|思いやり|決断力|細やかさ|探求|観察|創造|知恵|つながり|導く力|勇気|集中|調和|再生|忍耐|公平|直感|先見性|好奇心|自由",
 es:"Crecimiento|Adaptación|Calidez|Perspicacia|Estabilidad|Cuidado|Decisión|Detalle|Exploración|Observación|Creatividad|Sabiduría|Conexión|Liderazgo|Valentía|Concentración|Equilibrio|Renovación|Paciencia|Justicia|Intuición|Visión|Curiosidad|Libertad",
 "pt-BR":"Crescimento|Adaptação|Calor|Perspicácia|Estabilidade|Cuidado|Decisão|Detalhes|Exploração|Observação|Criação|Sabedoria|Conexão|Liderança|Coragem|Foco|Equilíbrio|Renovação|Paciência|Justiça|Intuição|Visão|Curiosidade|Liberdade",
 id:"Pertumbuhan|Keluwesan|Kehangatan|Wawasan|Kestabilan|Kepedulian|Ketegasan|Ketelitian|Eksplorasi|Pengamatan|Kreasi|Kebijaksanaan|Koneksi|Kepemimpinan|Keberanian|Fokus|Keseimbangan|Pembaruan|Kesabaran|Keadilan|Intuisi|Visi|Rasa ingin tahu|Kebebasan",
 fr:"Croissance|Adaptation|Chaleur|Perspicacité|Stabilité|Bienveillance|Décision|Précision|Exploration|Observation|Créativité|Sagesse|Lien|Leadership|Courage|Concentration|Équilibre|Renouveau|Patience|Équité|Intuition|Vision|Curiosité|Liberté",
 de:"Wachstum|Anpassung|Wärme|Einsicht|Beständigkeit|Fürsorge|Entschlossenheit|Detailtreue|Entdeckung|Beobachtung|Kreativität|Weisheit|Verbindung|Führung|Mut|Fokus|Balance|Neubeginn|Geduld|Fairness|Intuition|Weitblick|Neugier|Freiheit",
 ko:"성장|유연함|따뜻함|통찰|안정|배려|결단력|섬세함|탐험|관찰|창의성|지혜|연결|리더십|용기|집중|균형|새 출발|인내|공정|직관|비전|호기심|자유",
 vi:"Phát triển|Linh hoạt|Ấm áp|Thấu hiểu|Vững vàng|Quan tâm|Quyết đoán|Tinh tế|Khám phá|Quan sát|Sáng tạo|Trí tuệ|Kết nối|Dẫn dắt|Dũng cảm|Tập trung|Cân bằng|Đổi mới|Kiên nhẫn|Công bằng|Trực giác|Tầm nhìn|Tò mò|Tự do",
 th:"เติบโต|ยืดหยุ่น|อบอุ่น|เข้าใจลึกซึ้ง|มั่นคง|ห่วงใย|เด็ดขาด|ละเอียด|สำรวจ|สังเกต|สร้างสรรค์|ปัญญา|เชื่อมโยง|ผู้นำ|กล้าหาญ|มุ่งมั่น|สมดุล|เริ่มใหม่|อดทน|ยุติธรรม|สัญชาตญาณ|วิสัยทัศน์|อยากรู้|อิสระ"
};
export function fortuneLocale(locale:string):string{
 const code=locale.toLowerCase();
 if(code.startsWith("zh"))return "zh-TW";
 if(code.startsWith("pt"))return "pt-BR";
 const found=Object.keys(rows).find(key=>key.toLowerCase()===code||key.toLowerCase()===code.split("-")[0]);
 return found||"en";
}
export function fortuneCopy(locale:string):Record<Key,string>{
 const parts=rows[fortuneLocale(locale)].split("|");
 return Object.fromEntries(keys.map((key,i)=>[key,parts[i]])) as Record<Key,string>;
}
export function fortuneTrait(locale:string,key:Trait):string{
 const idx=traitKeys.indexOf(key);
 return traits[fortuneLocale(locale)].split("|")[idx]||traits.en.split("|")[idx];
}
export function fortuneModeLabel(locale:string,mode:"bazi"|"tarot"|"vedic"):string{return fortuneCopy(locale)[mode]}
/** Personalization is limited to curated public archetype copy; never include profile or chart details. */
type InviteCopy={lead:string;reveal:string;fallback:string;question:string;action:string};
const inviteCopy:Record<string,InviteCopy>={
 "zh-TW":{
  lead:"我測出的命格角色是「{title}」✨",
  reveal:"有趣的是，它不只說優勢，還提醒了另一面：",
  fallback:"卡片不只整理了特質，還寫到做事方式和成長提醒。",
  question:"你遇到事情是先衝、先觀察，還是先想清楚每一步？",
  action:"換你測測看，回傳結果讓我看看我們是不是同一型 👇"
 },
 en:{
  lead:"My archetype turned out to be “{title}” ✨",
  reveal:"The unexpected part? It also calls out a possible blind spot:",
  fallback:"The card goes beyond a label: it explores habits and room to grow.",
  question:"Do you jump in, observe first, or plan every step?",
  action:"Find your type and show me. I wonder if we'll match 👇"
 },
 ja:{
  lead:"私のタイプは「{title}」だった ✨",
  reveal:"意外だったのは、長所だけでなく気をつけたい一面もあること。",
  fallback:"特徴だけでなく、行動の傾向や成長のヒントも載っているよ。",
  question:"あなたはまず動く？ 観察する？ じっくり計画する？",
  action:"あなたのタイプも調べて、結果を見せてね 👇"
 },
 es:{
  lead:"Mi arquetipo resultó ser «{title}» ✨",
  reveal:"Lo curioso: también señala algo que podría mejorar:",
  fallback:"La carta muestra hábitos y pistas para crecer, no solo una etiqueta.",
  question:"¿Actúas primero, observas o prefieres planificar?",
  action:"Descubre tu tipo y enséñame el resultado 👇"
 },
 "pt-BR":{
  lead:"Meu arquétipo deu «{title}» ✨",
  reveal:"O curioso é que também aponta um ponto de atenção:",
  fallback:"A carta fala de hábitos e possibilidades de evolução, não só de um rótulo.",
  question:"Você age primeiro, observa ou planeja cada passo?",
  action:"Descubra seu tipo e me mostre o resultado 👇"
 },
 id:{
  lead:"Tipe arketipeku ternyata “{title}” ✨",
  reveal:"Menariknya, ada juga sisi yang perlu diperhatikan:",
  fallback:"Kartu ini membahas kebiasaan dan cara berkembang, bukan hanya label.",
  question:"Kamu langsung bertindak, mengamati, atau menyusun rencana?",
  action:"Cari tahu tipemu, lalu tunjukkan hasilnya padaku 👇"
 },
 fr:{
  lead:"Mon archétype est « {title} » ✨",
  reveal:"Surprise : la carte évoque aussi un point à surveiller :",
  fallback:"Elle parle de mes habitudes et de pistes pour évoluer, pas seulement d'une étiquette.",
  question:"Tu fonces, tu observes ou tu planifies chaque étape ?",
  action:"Découvre ton type et montre-moi le résultat 👇"
 },
 de:{
  lead:"Mein Archetyp ist „{title}“ ✨",
  reveal:"Spannend: Die Karte nennt auch eine mögliche Schattenseite:",
  fallback:"Sie zeigt Gewohnheiten und Entwicklungsideen, nicht nur ein Etikett.",
  question:"Legst du sofort los, beobachtest du erst oder planst du genau?",
  action:"Finde deinen Typ heraus und zeig mir dein Ergebnis 👇"
 },
 ko:{
  lead:"내 유형은 ‘{title}’였어 ✨",
  reveal:"재미있는 건 장점뿐 아니라 주의할 점도 알려준다는 거야:",
  fallback:"단순한 이름이 아니라 행동 습관과 성장 힌트도 담겨 있어.",
  question:"넌 먼저 행동해, 관찰해, 아니면 차근차근 계획해?",
  action:"너의 유형도 알아보고 결과를 보여줘 👇"
 },
 vi:{
  lead:"Kiểu của mình là “{title}” ✨",
  reveal:"Thú vị là thẻ còn nhắc đến một điểm cần lưu ý:",
  fallback:"Thẻ nói về thói quen và cách phát triển, không chỉ gắn nhãn.",
  question:"Bạn hành động ngay, quan sát trước hay lên kế hoạch từng bước?",
  action:"Thử xem bạn thuộc kiểu nào rồi gửi kết quả cho mình nhé 👇"
 },
 th:{
  lead:"ประเภทของฉันคือ “{title}” ✨",
  reveal:"น่าสนใจตรงที่มีทั้งจุดเด่นและสิ่งที่ควรระวัง:",
  fallback:"การ์ดพูดถึงนิสัยและแนวทางพัฒนา ไม่ได้มีแค่ชื่อประเภท",
  question:"คุณลุยก่อน สังเกตก่อน หรือวางแผนทีละขั้น?",
  action:"ลองดูว่าคุณเป็นประเภทไหน แล้วส่งผลมาให้ดูกัน 👇"
 }
};
/** Short public challenge that fits the card, with no personal chart facts. */
export function fortuneChallenge(locale:string):{question:string;action:string}{
 const copy=inviteCopy[fortuneLocale(locale)]||inviteCopy.en;
 return {question:copy.question,action:copy.action.replace(/\s*👇\s*$/u,"")};
}
/** Controls for composing a social post with text first, artwork attached by the user. */
type TextShareLabels={postPreview:string;textOnly:string;copyPost:string;downloadCard:string;help:string};
const textShareCopy:Record<string,TextShareLabels>={
 "zh-TW":{postPreview:"查看分享文字",textOnly:"分享文字",copyPost:"複製貼文文字",downloadCard:"下載卡片 PNG",help:"想自己配圖？複製貼文文字、下載卡片，再到社群 App 新增貼文並附圖。"},
 en:{postPreview:"View post text",textOnly:"Share text only",copyPost:"Copy post text",downloadCard:"Download card PNG",help:"Adding your own image? Copy the text and download the card, then create a post and attach it in your social app."},
 ja:{postPreview:"投稿文を見る",textOnly:"文章だけ共有",copyPost:"投稿文をコピー",downloadCard:"カードPNGを保存",help:"画像を自分で添付する場合は、文章をコピーしてカードを保存し、SNSアプリで投稿を作成してください。"},
 es:{postPreview:"Ver texto de la publicación",textOnly:"Compartir solo texto",copyPost:"Copiar texto",downloadCard:"Descargar tarjeta PNG",help:"¿Prefieres añadir la imagen? Copia el texto y descarga la tarjeta; crea una publicación y adjúntala en tu red social."},
 "pt-BR":{postPreview:"Ver texto da publicação",textOnly:"Compartilhar só texto",copyPost:"Copiar texto do post",downloadCard:"Baixar cartão PNG",help:"Quer adicionar a imagem? Copie o texto, baixe o cartão e anexe-o ao criar a publicação no app."},
 id:{postPreview:"Lihat teks postingan",textOnly:"Bagikan teks saja",copyPost:"Salin teks postingan",downloadCard:"Unduh kartu PNG",help:"Mau tambah gambar sendiri? Salin teks dan unduh kartu, lalu buat postingan dan lampirkan gambarnya."},
 fr:{postPreview:"Voir le texte du post",textOnly:"Partager le texte",copyPost:"Copier le texte",downloadCard:"Télécharger la carte PNG",help:"Pour choisir une image vous-même, copiez le texte et téléchargez la carte, puis ajoutez-la dans votre appli sociale."},
 de:{postPreview:"Beitragstext anzeigen",textOnly:"Nur Text teilen",copyPost:"Beitragstext kopieren",downloadCard:"Karte als PNG laden",help:"Bild selbst hinzufügen? Text kopieren, Karte herunterladen und beides im sozialen Netzwerk als Beitrag einfügen."},
 ko:{postPreview:"게시물 글 보기",textOnly:"텍스트만 공유",copyPost:"게시물 글 복사",downloadCard:"카드 PNG 저장",help:"이미지를 직접 넣으려면 글을 복사하고 카드를 저장한 뒤, SNS 앱에서 게시물을 작성해 첨부하세요."},
 vi:{postPreview:"Xem nội dung bài viết",textOnly:"Chỉ chia sẻ văn bản",copyPost:"Sao chép bài viết",downloadCard:"Tải thẻ PNG",help:"Muốn tự chọn ảnh? Sao chép nội dung, tải thẻ rồi tạo bài viết và đính kèm ảnh trong ứng dụng."},
 th:{postPreview:"ดูข้อความโพสต์",textOnly:"แชร์เฉพาะข้อความ",copyPost:"คัดลอกข้อความโพสต์",downloadCard:"ดาวน์โหลดการ์ด PNG",help:"อยากแนบรูปเอง? คัดลอกข้อความ ดาวน์โหลดการ์ด แล้วสร้างโพสต์พร้อมแนบรูปในแอปโซเชียล"}
};
export function fortuneTextShareLabels(locale:string):TextShareLabels{
 return textShareCopy[fortuneLocale(locale)]||textShareCopy.en;
}
export function fortuneInvitation(locale:string,title:string,url:string,tension=""):string{
 const lang=fortuneLocale(locale),copy=inviteCopy[lang]||inviteCopy.en;
 // Identity themes are authored in zh/en. Do not put English archetype prose into
 // unrelated UI languages or republish arbitrary AI summaries in public shares.
 const safeTension=(lang==="zh-TW"||lang==="en")&&tension.length<=160
  && !/[\r\n]|https?:|www\.|@|出生|生日|姓名|birthdate|birthtime|\d{2}[-/:年]\d{1,2}/i.test(tension)
  ?tension.trim():"";
 return [
  copy.lead.replace("{title}",title),
  safeTension?copy.reveal+"\n「"+safeTension+"」":copy.fallback,
  copy.question,copy.action,url
 ].join("\n");
}

// Compact, localized social copy of the existing identity-v1 secondary rules.
// Entries are symbolic tendencies, not personality scores or user-selected answers.
const shareVariantKeys=["bazi-output","bazi-resource","bazi-officer","tarot-1","tarot-2","tarot-3","tarot-4","tarot-5","tarot-6","tarot-7","tarot-8","tarot-9","tarot-11","tarot-22","tarot-33","vedic-Aries","vedic-Taurus","vedic-Gemini","vedic-Cancer","vedic-Leo","vedic-Virgo","vedic-Libra","vedic-Scorpio","vedic-Sagittarius","vedic-Capricorn","vedic-Aquarius","vedic-Pisces"] as const;
const shareVariantTraits:readonly Trait[]=["create","wisdom","focus","lead","connection","create","stability","explore","care","curiosity","decisive","care","intuition","vision","care","decisive","stability","connection","care","warmth","detail","balance","insight","explore","focus","observe","intuition"];
const shareProfileCopy:Record<string,{labels:string;lines:readonly string[]}>={
 "zh-TW":{labels:"我的天賦|我的風格|我的反差",lines:[
  "喜歡提出自己的做法~點子太多，作品容易一改再改",
  "先理解原理，再動手~準備太久，反而晚了行動",
  "責任越清楚，越能專注~容易把責任扛得太滿",
  "自己開路，率先行動~事事親力親為，不容易分工",
  "先照顧合作的氣氛~顧慮太多，決定容易拖延",
  "靠表達與創作整理想法~靈感多，容易分散焦點",
  "喜歡建立可重複的做法~計畫太完整，不易臨時轉彎",
  "先親自體驗，再做判斷~選擇太多，難以長期專注",
  "做決定時顧及重要的人~照顧別人時容易忘記界線",
  "喜歡追查事情背後的原因~蒐集越多，越難快速定案",
  "用實際成果檢視想法~太重視成果，容易給自己壓力",
  "考慮對更多人的影響~想兼顧所有人，不容易取捨",
  "留意情緒與直覺的訊號~想法太多，需要落到具體步驟",
  "把長期構想拆成可行步驟~想一次做好架構，容易拖延開始",
  "把經驗變成對他人的支持~承接太多，需要留意界線",
  "情緒一來，想立即處理~反應太快，容易少了重新確認",
  "壓力下重視熟悉的節奏~節奏被打亂時，需要時間適應",
  "透過交流整理心事~資訊太多，情緒不容易安靜",
  "不安時尋找熟悉的人事物~顧及他人感受，容易忘記自己",
  "得到肯定時更願意展現熱情~在意被理解，也容易受冷淡影響",
  "用整理細節找回掌控感~反覆修正，容易難以放鬆",
  "遇到不安先釐清關係~太想維持和諧，容易忽略自己",
  "需要獨處理解強烈感受~習慣自己承擔，不易開口求助",
  "透過新視角轉換心情~急著往前看，容易跳過當下感受",
  "不安時先安排實際步驟~把情緒變成待辦，容易忘記休息",
  "壓力下習慣拉開距離分析~太快進入分析，容易讓人感到距離",
  "透過創作或獨處整理感受~感受太多，需要清楚的現實界線"
 ]},
 "en":{labels:"My strengths|My style|My contrast",lines:[
  "Prefer finding my own way~Too many ideas can keep me revising",
  "Understand the principles before acting~Preparation can delay taking action",
  "Clear responsibilities help me focus~I can take on too much responsibility",
  "Set my own direction and start~Doing everything myself can hinder delegation",
  "Notice how people feel when collaborating~Considering every view can delay decisions",
  "Organize ideas by expressing or creating~Many ideas can scatter my focus",
  "Build steady, repeatable methods~Detailed plans can make changes harder",
  "Try new things before judging them~Too many choices can make commitment harder",
  "Consider the people close to me~Care for others can blur my boundaries",
  "Dig into the reasons behind things~More research can slow decisions",
  "Judge ideas by real results~Focusing on results can create pressure",
  "Consider the impact on a wider group~Trying to meet every need complicates trade-offs",
  "Notice emotional and intuitive signals~Ideas sometimes need practical grounding",
  "Turn long-term ideas into practical steps~Perfecting the structure can delay the start",
  "Turn experience into support for others~Supporting others calls for boundaries",
  "Address feelings and problems quickly~Quick reactions can leave little time to reconsider",
  "Find comfort in familiar routines~Disrupted routines can take time to adjust to",
  "Sort out feelings through conversation~Too much information can make it hard to settle",
  "Seek familiar people and places when uneasy~Others' feelings can crowd out my own",
  "Feeling appreciated helps me show enthusiasm~Cool responses can feel discouraging",
  "Organize details to regain control~Constant refinement can make rest difficult",
  "Check whether relationships feel balanced~Keeping harmony can put my needs last",
  "Process strong feelings in private~Handling things alone can make help hard to ask for",
  "Seek fresh perspectives under stress~Moving forward can bypass present feelings",
  "Plan practical steps when uneasy~Turning feelings into tasks can crowd out rest",
  "Step back and analyze under pressure~Analysis can feel distant to others",
  "Process feelings through creativity or solitude~Strong feelings can call for practical boundaries"
 ]},
 "ja":{labels:"私の強み|私のスタイル|意外な一面",lines:[
  "自分なりの方法を考える~アイデアが多く、修正を重ねがち",
  "原理を理解してから動く~準備に時間をかけすぎることも",
  "役割が明確だと集中できる~責任を抱え込みがち",
  "自分で方向を決めて動き出す~一人で進めすぎて分担が難しい",
  "協力するときは場の空気を大切に~意見を気にして決断が遅れがち",
  "表現や創作で考えを整理する~発想が多く集中が散りがち",
  "安定した手順を作る~計画が細かいと変更しづらい",
  "実際に試してから判断する~選択肢が多いと継続しにくい",
  "身近な人への影響を考える~人を気遣い自分の境界を忘れがち",
  "物事の原因を深く調べる~調べすぎて決断が遅れることも",
  "実際の成果で判断する~成果を重視しすぎて負担を感じがち",
  "周り全体への影響を考える~全員を考えると取捨選択が難しい",
  "感情や直感の兆しに気づく~考えを具体的な手順に落とす必要も",
  "長期の構想を実行手順に分ける~仕組みを完璧にしようと開始が遅れる",
  "経験を人の支えに変える~支えすぎて自分の境界を忘れがち",
  "気持ちが動くとすぐ対処する~反応が早く再確認の時間が少ない",
  "慣れたリズムで安心する~予定が崩れると適応に時間がかかる",
  "話しながら気持ちを整理する~情報が多いと落ち着きにくい",
  "不安なときは慣れた人や場所へ~周りを気遣い自分を忘れがち",
  "認められると熱意を表しやすい~冷たい反応が気になりやすい",
  "細部を整理して安心する~修正を続けて休みにくい",
  "関係のバランスを確認する~調和を優先し自分を後回しにしがち",
  "強い感情は一人で整理する~抱え込み、助けを求めにくい",
  "新しい視点で気分を変える~先を急いで今の感情を見落としがち",
  "不安なときは手順を考える~感情を課題にして休みを忘れがち",
  "一歩離れて状況を分析する~分析を急ぐと距離を感じさせることも",
  "創作や一人の時間で感情を整理~感受性が強いと現実的な境界も必要"
 ]},
 "es":{labels:"Mis talentos|Mi estilo|Mi contraste",lines:[
  "Prefiero encontrar mi propio método~Muchas ideas me llevan a revisar sin parar",
  "Entiendo los principios antes de actuar~Prepararme demasiado puede retrasarme",
  "Las responsabilidades claras me enfocan~Puedo asumir demasiadas tareas",
  "Marco mi rumbo y doy el primer paso~Hacerlo todo dificulta delegar",
  "Cuido el ambiente al colaborar~Atender cada opinión puede retrasar decisiones",
  "Ordeno ideas al expresarlas o crear~Muchas ideas pueden dispersar mi atención",
  "Creo métodos estables y repetibles~Los planes detallados dificultan los cambios",
  "Pruebo antes de juzgar~Demasiadas opciones dificultan el compromiso",
  "Pienso en las personas cercanas~Cuidar a otros puede difuminar mis límites",
  "Investigo las causas de las cosas~Investigar demasiado puede retrasar decisiones",
  "Evalúo las ideas por resultados reales~Centrarme en resultados puede generar presión",
  "Considero el efecto en el grupo~Atender a todos dificulta elegir",
  "Percibo señales emocionales e intuitivas~Necesito convertir ideas en pasos concretos",
  "Convierto visiones a largo plazo en pasos~Perfeccionar la estructura puede retrasar el inicio",
  "Uso mi experiencia para apoyar a otros~Apoyar a otros requiere límites",
  "Afronto las emociones con rapidez~Reaccionar rápido deja poco tiempo para reconsiderar",
  "Encuentro calma en rutinas conocidas~Los cambios de rutina requieren adaptación",
  "Ordeno mis emociones conversando~Demasiada información dificulta calmarme",
  "Busco personas y lugares conocidos al inquietarme~Las emociones ajenas pueden eclipsar las mías",
  "El reconocimiento me ayuda a mostrar entusiasmo~Las respuestas frías pueden desanimarme",
  "Organizo detalles para recuperar el control~Revisar sin parar dificulta descansar",
  "Compruebo el equilibrio de mis relaciones~Buscar armonía puede dejarme en último lugar",
  "Proceso emociones intensas en privado~Llevarlo todo a solas dificulta pedir ayuda",
  "Busco perspectivas nuevas bajo presión~Avanzar deprisa puede omitir lo que siento",
  "Organizo pasos concretos al inquietarme~Convertir emociones en tareas puede quitar descanso",
  "Tomo distancia y analizo bajo presión~Analizar de inmediato puede parecer distante",
  "Proceso sentimientos creando o en soledad~Las emociones intensas requieren límites"
 ]},
 "pt-BR":{labels:"Meus talentos|Meu estilo|Meu contraste",lines:[
  "Prefiro encontrar meu próprio método~Muitas ideias podem me fazer revisar sem parar",
  "Entendo os princípios antes de agir~Preparar demais pode atrasar a ação",
  "Responsabilidades claras ajudam meu foco~Posso assumir responsabilidades demais",
  "Defino a direção e dou o primeiro passo~Fazer tudo sozinho dificulta delegar",
  "Cuido do ambiente ao colaborar~Considerar todas as opiniões pode atrasar decisões",
  "Organizo ideias ao expressar ou criar~Muitas ideias podem dispersar meu foco",
  "Crio métodos estáveis e repetíveis~Planos detalhados dificultam mudanças",
  "Experimento antes de julgar~Muitas opções dificultam manter o compromisso",
  "Considero as pessoas próximas~Cuidar dos outros pode apagar meus limites",
  "Investigo as causas das coisas~Pesquisar demais pode atrasar decisões",
  "Avalio ideias por resultados reais~Focar nos resultados pode gerar pressão",
  "Considero o impacto no grupo~Atender a todos dificulta as escolhas",
  "Percebo sinais emocionais e intuitivos~Ideias precisam de passos concretos",
  "Transformo visões de longo prazo em etapas~Perfeccionar a estrutura pode atrasar o início",
  "Uso minha experiência para apoiar os outros~Apoiar demais exige limites",
  "Lido com emoções e problemas rapidamente~Reagir rápido deixa pouco tempo para repensar",
  "Encontro calma em rotinas familiares~Mudanças na rotina exigem adaptação",
  "Organizo sentimentos conversando~Informação demais dificulta a calma",
  "Busco pessoas e lugares familiares quando inquieto~Sentimentos alheios podem ofuscar os meus",
  "Reconhecimento me ajuda a mostrar entusiasmo~Respostas frias podem desanimar",
  "Organizo detalhes para recuperar o controle~Revisar sem parar dificulta descansar",
  "Verifico o equilíbrio das relações~Buscar harmonia pode deixar minhas necessidades por último",
  "Processo emoções fortes em particular~Carregar tudo sozinho dificulta pedir ajuda",
  "Busco novas perspectivas sob pressão~Avançar depressa pode ignorar sentimentos atuais",
  "Organizo passos práticos quando inquieto~Transformar sentimentos em tarefas pode tirar o descanso",
  "Tomo distância e analiso sob pressão~Analisar logo pode parecer distante",
  "Processo sentimentos criando ou em solitude~Sentimentos intensos exigem limites práticos"
 ]},
 "id":{labels:"Bakat saya|Gaya saya|Sisi lain saya",lines:[
  "Suka menemukan cara sendiri~Banyak ide membuat saya terus merevisi",
  "Pahami prinsip sebelum bertindak~Persiapan berlebihan bisa menunda tindakan",
  "Tanggung jawab jelas membantu fokus~Mudah memikul tanggung jawab berlebihan",
  "Tentukan arah sendiri dan mulai~Melakukan semuanya sendiri menyulitkan pembagian tugas",
  "Peduli suasana saat bekerja sama~Memikirkan semua pendapat bisa menunda keputusan",
  "Susun ide lewat ekspresi atau karya~Banyak ide bisa memecah fokus",
  "Buat cara yang stabil dan bisa diulang~Rencana rinci bisa sulit diubah",
  "Coba sendiri sebelum menilai~Terlalu banyak pilihan menyulitkan komitmen",
  "Pertimbangkan orang terdekat~Merawat orang lain bisa mengaburkan batas diri",
  "Telusuri alasan di balik sesuatu~Riset berlebihan bisa menunda keputusan",
  "Nilai ide dari hasil nyata~Fokus pada hasil bisa menambah tekanan",
  "Pertimbangkan dampak bagi kelompok~Memenuhi semua kebutuhan menyulitkan pilihan",
  "Peka pada sinyal emosi dan intuisi~Ide perlu diterapkan dalam langkah nyata",
  "Ubah visi jangka panjang menjadi langkah praktis~Menyempurnakan struktur bisa menunda awal",
  "Ubah pengalaman menjadi dukungan bagi orang lain~Mendukung orang lain perlu batas diri",
  "Cepat menangani emosi dan masalah~Reaksi cepat menyisakan sedikit waktu untuk menimbang",
  "Temukan ketenangan dalam rutinitas akrab~Perubahan rutinitas perlu waktu adaptasi",
  "Susun perasaan lewat percakapan~Terlalu banyak informasi membuat sulit tenang",
  "Cari orang atau tempat akrab saat gelisah~Perasaan orang lain bisa menutupi perasaan sendiri",
  "Penghargaan membantu menunjukkan semangat~Tanggapan dingin bisa melemahkan semangat",
  "Rapikan detail agar merasa terkendali~Terus memperbaiki membuat sulit beristirahat",
  "Periksa keseimbangan hubungan~Menjaga harmoni bisa mengabaikan kebutuhan sendiri",
  "Olah emosi kuat secara pribadi~Menanggung sendiri membuat sulit meminta bantuan",
  "Cari sudut pandang baru saat tertekan~Terburu maju bisa melewatkan perasaan saat ini",
  "Atur langkah praktis saat gelisah~Mengubah emosi menjadi tugas bisa mengganggu istirahat",
  "Ambil jarak dan analisis saat tertekan~Terlalu cepat menganalisis bisa terasa menjauh",
  "Olah perasaan lewat karya atau menyendiri~Emosi kuat memerlukan batas yang nyata"
 ]},
 "fr":{labels:"Mes talents|Mon style|Mon contraste",lines:[
  "Je préfère trouver ma propre méthode~Trop d’idées peuvent prolonger les retouches",
  "Je comprends les principes avant d’agir~Trop de préparation peut retarder l’action",
  "Des responsabilités claires m’aident à me concentrer~Je peux assumer trop de responsabilités",
  "Je fixe mon cap et fais le premier pas~Tout faire soi-même complique la délégation",
  "Je veille à l’ambiance en collaborant~Considérer tous les avis peut retarder la décision",
  "J’organise mes idées en créant ou en m’exprimant~Trop d’idées peuvent disperser mon attention",
  "Je crée des méthodes stables et répétables~Des plans détaillés rendent le changement difficile",
  "J’expérimente avant de juger~Trop de choix rendent l’engagement difficile",
  "Je pense aux personnes proches~Prendre soin des autres peut brouiller mes limites",
  "Je recherche les causes des choses~Trop de recherche peut ralentir les décisions",
  "J’évalue les idées par les résultats~Se focaliser sur les résultats peut créer de la pression",
  "Je pense aux effets sur le groupe~Satisfaire tous les besoins complique les choix",
  "Je remarque les signaux émotionnels et intuitifs~Les idées doivent devenir des étapes concrètes",
  "Je transforme les visions en étapes pratiques~Perfectionner la structure peut retarder le départ",
  "Je transforme mon expérience en soutien~Soutenir les autres exige des limites",
  "Je traite rapidement émotions et problèmes~Réagir vite laisse peu de temps pour reconsidérer",
  "Je trouve du réconfort dans les habitudes~Changer de rythme demande de l’adaptation",
  "Je clarifie mes émotions en parlant~Trop d’informations rendent le calme difficile",
  "Je cherche des repères familiers quand je m’inquiète~Les émotions des autres peuvent masquer les miennes",
  "La reconnaissance m’aide à exprimer mon enthousiasme~Les réactions froides peuvent me décourager",
  "J’organise les détails pour retrouver le contrôle~Des retouches constantes gênent le repos",
  "Je vérifie l’équilibre des relations~Préserver l’harmonie peut faire oublier mes besoins",
  "Je digère les émotions fortes en privé~Tout porter seul complique la demande d’aide",
  "Je cherche de nouveaux points de vue sous pression~Avancer vite peut masquer les émotions présentes",
  "Je prévois des étapes concrètes quand je m’inquiète~Transformer les émotions en tâches nuit au repos",
  "Je prends du recul et j’analyse sous pression~Analyser trop vite peut créer de la distance",
  "Je traite mes émotions par la création ou la solitude~Les émotions fortes appellent des limites concrètes"
 ]},
 "de":{labels:"Meine Stärken|Mein Stil|Meine Kehrseite",lines:[
  "Ich finde gern meinen eigenen Weg~Viele Ideen können zu endlosen Änderungen führen",
  "Ich verstehe erst die Grundlagen~Zu viel Vorbereitung kann den Start verzögern",
  "Klare Verantwortung hilft mir, mich zu fokussieren~Ich kann zu viel Verantwortung übernehmen",
  "Ich bestimme die Richtung und beginne~Alles selbst zu tun erschwert das Delegieren",
  "Ich achte bei Zusammenarbeit auf die Stimmung~Alle Meinungen zu berücksichtigen kann Entscheidungen verzögern",
  "Ich ordne Ideen durch Ausdruck und Kreativität~Viele Ideen können meinen Fokus zerstreuen",
  "Ich baue stabile, wiederholbare Abläufe~Detaillierte Pläne erschweren Änderungen",
  "Ich probiere Neues aus, bevor ich urteile~Zu viele Optionen erschweren langfristige Bindung",
  "Ich denke an Menschen, die mir nahestehen~Fürsorge kann meine Grenzen verwischen",
  "Ich erforsche die Ursachen von Dingen~Zu viel Recherche kann Entscheidungen verzögern",
  "Ich beurteile Ideen nach echten Ergebnissen~Ergebnisdruck kann mich belasten",
  "Ich berücksichtige die Wirkung auf die Gruppe~Alle Bedürfnisse zu erfüllen erschwert Abwägungen",
  "Ich bemerke emotionale und intuitive Signale~Ideen brauchen konkrete Schritte",
  "Ich mache aus Visionen praktische Schritte~Perfektion am Aufbau kann den Start verzögern",
  "Ich nutze Erfahrung, um andere zu unterstützen~Unterstützung braucht klare Grenzen",
  "Ich gehe Gefühle und Probleme schnell an~Schnelle Reaktionen lassen wenig Zeit zum Nachdenken",
  "Vertraute Routinen geben mir Ruhe~Ein veränderter Rhythmus braucht Anpassungszeit",
  "Ich ordne Gefühle im Gespräch~Zu viele Informationen erschweren Ruhe",
  "Bei Unruhe suche ich Vertrautes~Gefühle anderer können meine eigenen verdrängen",
  "Anerkennung hilft mir, Begeisterung zu zeigen~Kühle Reaktionen können mich entmutigen",
  "Ich ordne Details, um Kontrolle zurückzugewinnen~Ständiges Verbessern erschwert Erholung",
  "Ich prüfe das Gleichgewicht in Beziehungen~Harmonie kann eigene Bedürfnisse verdrängen",
  "Starke Gefühle verarbeite ich für mich~Allein zu tragen erschwert es, Hilfe zu suchen",
  "Bei Druck suche ich neue Blickwinkel~Zu schnelles Weitergehen kann Gefühle übergehen",
  "Bei Unruhe plane ich konkrete Schritte~Gefühle als Aufgaben zu behandeln kann Ruhe rauben",
  "Bei Druck trete ich zurück und analysiere~Schnelles Analysieren kann distanziert wirken",
  "Ich verarbeite Gefühle kreativ oder allein~Starke Gefühle brauchen praktische Grenzen"
 ]},
 "ko":{labels:"나의 강점|나의 스타일|나의 반전",lines:[
  "나만의 방법을 찾는 편~아이디어가 많아 계속 수정하기 쉬움",
  "원리를 이해한 뒤 행동~준비가 길어져 시작이 늦을 수 있음",
  "책임이 명확할 때 집중~책임을 너무 많이 떠맡기 쉬움",
  "스스로 방향을 정하고 시작~모든 일을 직접 하려다 분담이 어려움",
  "협력할 때 분위기를 살핌~여러 의견을 고려하다 결정이 늦어짐",
  "표현과 창작으로 생각을 정리~아이디어가 많으면 집중이 분산됨",
  "안정적이고 반복 가능한 방법을 만듦~계획이 세밀하면 변경이 어려움",
  "직접 경험한 뒤 판단~선택지가 많으면 꾸준히 하기 어려움",
  "가까운 사람에게 미칠 영향을 고려~타인을 챙기다 자신의 경계를 잊기 쉬움",
  "일의 원인을 깊이 탐구~조사가 많아질수록 결정이 늦어짐",
  "실제 성과로 아이디어를 판단~성과에 집중해 스스로 압박을 받기 쉬움",
  "더 넓은 집단에 미칠 영향을 고려~모두를 배려하다 선택이 어려워짐",
  "감정과 직관의 신호를 알아차림~생각을 구체적인 단계로 옮길 필요",
  "장기 구상을 실행 단계로 나눔~구조를 완벽하게 하려다 시작이 늦어짐",
  "경험을 다른 사람의 도움으로 바꿈~지나친 지원에는 경계가 필요",
  "감정과 문제를 빠르게 해결하려 함~빠른 반응으로 재검토할 시간이 부족",
  "익숙한 일상에서 안정감을 찾음~일상이 바뀌면 적응에 시간이 필요",
  "대화하며 마음을 정리~정보가 많으면 마음이 진정되기 어려움",
  "불안할 때 익숙한 사람이나 장소를 찾음~타인의 감정에 자신의 마음을 잊기 쉬움",
  "인정받을 때 열정을 잘 표현~냉담한 반응에 낙담하기 쉬움",
  "세부 사항을 정리해 통제감을 회복~계속 수정하다 쉬기 어려움",
  "관계의 균형을 먼저 확인~조화를 지키다 자신의 필요를 미룸",
  "강한 감정을 혼자 정리~혼자 감당하다 도움을 청하기 어려움",
  "압박 속에서 새로운 관점을 찾음~앞서가다 현재 감정을 놓치기 쉬움",
  "불안할 때 실질적인 단계를 계획~감정을 할 일로 바꾸다 휴식을 잊음",
  "압박 속에서 거리를 두고 분석~너무 빠른 분석은 거리감을 줄 수 있음",
  "창작이나 혼자만의 시간으로 감정을 정리~강한 감정에는 현실적 경계가 필요"
 ]},
 "vi":{labels:"Thế mạnh của tôi|Phong cách của tôi|Mặt đối lập",lines:[
  "Thích tìm cách làm riêng~Nhiều ý tưởng khiến tôi sửa đi sửa lại",
  "Hiểu nguyên lý trước khi hành động~Chuẩn bị quá lâu có thể chậm bắt đầu",
  "Trách nhiệm rõ ràng giúp tập trung~Dễ ôm đồm quá nhiều trách nhiệm",
  "Tự chọn hướng và bước đi trước~Làm mọi việc một mình khiến khó phân công",
  "Chú ý bầu không khí khi hợp tác~Cân nhắc mọi ý kiến có thể làm chậm quyết định",
  "Sắp xếp ý tưởng qua biểu đạt và sáng tạo~Nhiều ý tưởng có thể làm phân tán tập trung",
  "Xây dựng cách làm ổn định, lặp lại được~Kế hoạch quá chi tiết khó thay đổi",
  "Thử trải nghiệm trước khi đánh giá~Quá nhiều lựa chọn khiến khó gắn bó",
  "Nghĩ đến những người gần gũi~Quan tâm người khác dễ quên ranh giới của mình",
  "Truy tìm nguyên nhân phía sau sự việc~Tìm hiểu quá nhiều có thể chậm quyết định",
  "Đánh giá ý tưởng bằng kết quả thực tế~Tập trung vào kết quả dễ tạo áp lực",
  "Cân nhắc ảnh hưởng đến tập thể~Muốn đáp ứng mọi người khiến khó lựa chọn",
  "Nhạy với tín hiệu cảm xúc và trực giác~Ý tưởng cần được chuyển thành bước cụ thể",
  "Chia tầm nhìn dài hạn thành bước thực tế~Muốn hoàn thiện cấu trúc dễ trì hoãn khởi đầu",
  "Biến kinh nghiệm thành sự hỗ trợ~Hỗ trợ quá nhiều cần có ranh giới",
  "Xử lý cảm xúc và vấn đề nhanh chóng~Phản ứng nhanh ít thời gian cân nhắc lại",
  "Tìm sự an tâm trong nhịp sống quen thuộc~Thay đổi nhịp sống cần thời gian thích nghi",
  "Sắp xếp cảm xúc qua trò chuyện~Quá nhiều thông tin khiến khó bình tâm",
  "Tìm người và nơi quen thuộc khi bất an~Cảm xúc người khác có thể lấn át của mình",
  "Được công nhận giúp bộc lộ nhiệt huyết~Phản hồi lạnh nhạt dễ làm nản lòng",
  "Sắp xếp chi tiết để lấy lại kiểm soát~Liên tục chỉnh sửa khiến khó nghỉ ngơi",
  "Kiểm tra sự cân bằng trong quan hệ~Giữ hòa khí dễ bỏ qua nhu cầu bản thân",
  "Tự xử lý cảm xúc mạnh trong riêng tư~Tự gánh vác khiến khó nhờ giúp đỡ",
  "Tìm góc nhìn mới khi chịu áp lực~Vội tiến tới dễ bỏ qua cảm xúc hiện tại",
  "Lập các bước thực tế khi bất an~Biến cảm xúc thành việc cần làm dễ quên nghỉ ngơi",
  "Lùi lại và phân tích khi chịu áp lực~Phân tích quá nhanh có thể tạo cảm giác xa cách",
  "Sắp xếp cảm xúc qua sáng tạo hay ở một mình~Cảm xúc mạnh cần ranh giới thực tế"
 ]},
 "th":{labels:"จุดแข็งของฉัน|สไตล์ของฉัน|อีกด้านของฉัน",lines:[
  "ชอบหาวิธีของตัวเอง~ไอเดียเยอะจนแก้งานซ้ำได้ง่าย",
  "เข้าใจหลักการก่อนลงมือ~เตรียมตัวนานอาจทำให้เริ่มช้า",
  "หน้าที่ชัดเจนช่วยให้มีสมาธิ~อาจรับผิดชอบมากเกินไป",
  "กำหนดทิศทางและเริ่มด้วยตัวเอง~ทำเองทุกอย่างจนแบ่งงานยาก",
  "ใส่ใจบรรยากาศเวลาร่วมงาน~คำนึงถึงทุกความเห็นจนอาจตัดสินใจช้า",
  "จัดความคิดผ่านการแสดงออกและสร้างสรรค์~ไอเดียมากอาจทำให้เสียสมาธิ",
  "สร้างวิธีที่มั่นคงและทำซ้ำได้~แผนละเอียดอาจเปลี่ยนทิศทางยาก",
  "ลองด้วยตัวเองก่อนตัดสิน~ทางเลือกมากอาจทำให้ทำต่อเนื่องยาก",
  "คำนึงถึงผลต่อคนใกล้ตัว~ดูแลคนอื่นจนอาจลืมขอบเขตตัวเอง",
  "ชอบค้นหาสาเหตุเบื้องหลัง~ค้นคว้ามากอาจตัดสินใจช้า",
  "ตัดสินไอเดียจากผลลัพธ์จริง~เน้นผลลัพธ์มากอาจกดดันตัวเอง",
  "คำนึงถึงผลต่อคนหมู่มาก~อยากตอบโจทย์ทุกคนจนเลือกยาก",
  "สังเกตสัญญาณอารมณ์และสัญชาตญาณ~ความคิดต้องแปลงเป็นขั้นตอนจริง",
  "เปลี่ยนวิสัยทัศน์ระยะยาวเป็นขั้นตอน~อยากให้โครงสร้างสมบูรณ์จนอาจเริ่มช้า",
  "นำประสบการณ์ไปช่วยเหลือคนอื่น~ช่วยคนอื่นมากต้องมีขอบเขต",
  "อยากจัดการอารมณ์และปัญหาทันที~ตอบสนองเร็วอาจมีเวลาทบทวนน้อย",
  "รู้สึกมั่นคงกับกิจวัตรที่คุ้นเคย~จังหวะเปลี่ยนอาจต้องใช้เวลาปรับตัว",
  "จัดความรู้สึกผ่านการพูดคุย~ข้อมูลมากอาจทำให้ใจสงบยาก",
  "มองหาคนหรือสถานที่คุ้นเคยเมื่อไม่สบายใจ~ใส่ใจคนอื่นจนอาจลืมความรู้สึกตัวเอง",
  "ได้รับการยอมรับแล้วแสดงความกระตือรือร้น~การตอบสนองเย็นชาอาจทำให้หมดกำลังใจ",
  "จัดรายละเอียดเพื่อรู้สึกควบคุมได้~แก้ไขตลอดจนอาจพักผ่อนได้ยาก",
  "ตรวจสอบความสมดุลของความสัมพันธ์~รักษาความกลมเกลียวจนอาจลืมความต้องการตัวเอง",
  "จัดการอารมณ์รุนแรงในพื้นที่ส่วนตัว~รับไว้คนเดียวจนอาจขอความช่วยเหลือยาก",
  "มองมุมใหม่เมื่อมีความกดดัน~รีบก้าวต่อจนอาจข้ามความรู้สึกปัจจุบัน",
  "วางขั้นตอนจริงเมื่อรู้สึกไม่สบายใจ~เปลี่ยนอารมณ์เป็นงานจนอาจลืมพัก",
  "ถอยออกมาวิเคราะห์เมื่อกดดัน~วิเคราะห์เร็วไปอาจทำให้คนอื่นรู้สึกห่าง",
  "จัดอารมณ์ผ่านการสร้างสรรค์หรืออยู่ลำพัง~ความรู้สึกรุนแรงต้องมีขอบเขตในชีวิตจริง"
 ]}
};
export function fortuneShareLabels(locale:string){
 const [talent,style,contrast]=shareProfileCopy[fortuneLocale(locale)].labels.split("|");
 return {talent,style,contrast};
}
export function fortuneShareProfile(locale:string,id:string|null,rule:string|undefined){
 if(!id||!rule)return null;
 // Only exact existing archetype-rule combinations can select curated copy.
 const bazi=/^bazi-([甲乙丙丁戊己庚辛壬癸])$/.exec(id);
 const tarot=/^tarot-([1-9]|1[0-9]|2[0-2])$/.exec(id);
 const vedic=/^vedic-(aries|taurus|gemini|cancer|leo|virgo|libra|scorpio|sagittarius|capricorn|aquarius|pisces)$/.exec(id);
 const prefix=bazi?"bazi-master-"+bazi[1]+"-":tarot?"tarot-personality-"+tarot[1]+"-life-":vedic?"vedic-asc-"+vedic[1][0].toUpperCase()+vedic[1].slice(1)+"-moon-":"";
 if(!prefix||!rule.startsWith(prefix))return null;
 const key=(bazi?"bazi-":tarot?"tarot-":"vedic-")+rule.slice(prefix.length);
 const index=shareVariantKeys.findIndex(item=>item===key);
 if(index<0)return null;
 const [style,contrast]=shareProfileCopy[fortuneLocale(locale)].lines[index].split("~");
 return {style,contrast,trait:fortuneTrait(locale,shareVariantTraits[index])};
}

export function assertFortuneCopyComplete():boolean{
 return Object.keys(rows).length===11&&Object.keys(rows).every(code=>
  rows[code].split("|").length===keys.length&&traits[code].split("|").length===traitKeys.length
  &&Boolean(inviteCopy[code]?.lead&&inviteCopy[code]?.question&&inviteCopy[code]?.action)
  &&Boolean(textShareCopy[code]?.textOnly&&textShareCopy[code]?.copyPost&&textShareCopy[code]?.downloadCard&&textShareCopy[code]?.help)
  &&shareProfileCopy[code]?.labels.split("|").length===3&&shareProfileCopy[code]?.lines.length===shareVariantKeys.length
  &&shareProfileCopy[code].lines.every(row=>row.split("~").length===2&&row.split("~").every(Boolean)));
}
