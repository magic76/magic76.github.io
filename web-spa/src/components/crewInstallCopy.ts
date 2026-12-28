import {normalizeUiLocale} from "../i18n";

type InstallCopy={
 install:string;add:string;menuDesc:string;inviteTitle:string;inviteDesc:string;
 play:string;orAdd:string;playTitle:string;playDesc:string;
 ios:string;external:string;android:string;desktop:string;
 close:string;later:string;never:string;
};
// On-demand with the install UI, not the first-paint locale catalogs.
const copies:Record<string,InstallCopy>={
 "zh-TW":{
  install:"安裝 Koolo",add:"加入主畫面",menuDesc:"下次直接開啟 Koolo",
  inviteTitle:"安裝 Koolo",inviteDesc:"下次直接開聊、學習或玩遊戲，不用再找網址。",
  play:"到 Google Play 下載",orAdd:"或加入主畫面",playTitle:"下載 Koolo App",playDesc:"裝好 App，明天直接打開接著練。第一句不用等裝好，現在就能試。",
  ios:"在 Safari 點選「分享」，再選「加入主畫面」。",
  external:"請先用瀏覽器開啟這個網頁（例如 Safari 或 Chrome），再從瀏覽器選單加入主畫面。",
  android:"在 Chrome 的選單選擇「安裝應用程式」或「加入主畫面」。如果沒看到，請確認瀏覽器支援安裝。",
  desktop:"在 Chrome 或 Edge 的網址列或瀏覽器選單尋找「安裝」；若沒有此選項，目前無法從這裡直接安裝。",
  close:"關閉說明",later:"稍後再說",never:"不再提示"
 },
 "zh-CN":{
  install:"安装 Koolo",add:"添加到主屏幕",menuDesc:"下次直接打开 Koolo",
  inviteTitle:"安装 Koolo",inviteDesc:"下次直接聊天、学习或玩游戏，无需再找网址。",
  play:"到 Google Play 下载",orAdd:"或添加到主屏幕",playTitle:"下载 Koolo App",playDesc:"装好 App，明天直接打开接着练。第一句不用等装好，现在就能试。",
  ios:"在 Safari 中点击“分享”，再选择“添加到主屏幕”。",
  external:"请先使用浏览器打开此网页（例如 Safari 或 Chrome），再从浏览器菜单添加到主屏幕。",
  android:"在 Chrome 菜单中选择“安装应用”或“添加到主屏幕”。如果没有看到，请确认浏览器支持安装。",
  desktop:"在 Chrome 或 Edge 的地址栏或浏览器菜单中查找“安装”；若没有此选项，目前无法直接安装。",
  close:"关闭说明",later:"稍后再说",never:"不再提示"
 },
 en:{
  install:"Install Koolo",add:"Add to Home Screen",menuDesc:"Open Koolo directly next time",
  inviteTitle:"Install Koolo",inviteDesc:"Jump straight into chats, learning and games next time.",
  play:"Get it on Google Play",orAdd:"or add to Home Screen",playTitle:"Get the Koolo app",playDesc:"Install the app and pick up right where you left off tomorrow. Your first line doesn’t wait for this.",
  ios:"In Safari, tap Share, then Add to Home Screen.",
  external:"Open this page in Safari or Chrome first, then use the browser's Add to Home Screen option.",
  android:"In Chrome's menu, choose Install app or Add to Home screen. If missing, your browser may not support installation.",
  desktop:"Look for Install in Chrome or Edge's address bar or menu. If absent, direct installation may be unavailable.",
  close:"Close guide",later:"Maybe later",never:"Don't ask again"
 },
 ja:{
  install:"Koolo をインストール",add:"ホーム画面に追加",menuDesc:"次回から Koolo をすぐに開く",
  inviteTitle:"Koolo をインストール",inviteDesc:"次回はチャットや学習、ゲームにすぐアクセス。",
  play:"Google Play で入手",orAdd:"またはホーム画面に追加",playTitle:"Koolo アプリを入手",playDesc:"アプリを入れれば、明日もすぐ続きから練習できます。最初の一文は今すぐ試せます。",
  ios:"Safari で共有をタップし、「ホーム画面に追加」を選択してください。",
  external:"Safari または Chrome でこのページを開き、ブラウザーのメニューからホーム画面に追加してください。",
  android:"Chrome のメニューから「アプリをインストール」または「ホーム画面に追加」を選んでください。",
  desktop:"Chrome または Edge のアドレスバーやメニューで「インストール」を探してください。",
  close:"閉じる",later:"あとで",never:"今後表示しない"
 },
 ko:{
  install:"Koolo 설치",add:"홈 화면에 추가",menuDesc:"다음부터 Koolo 바로 실행",
  inviteTitle:"Koolo 설치",inviteDesc:"다음에는 채팅, 학습, 게임을 바로 시작하세요.",
  play:"Google Play에서 받기",orAdd:"또는 홈 화면에 추가",playTitle:"Koolo 앱 받기",playDesc:"앱을 설치하면 내일도 바로 이어서 연습할 수 있어요. 첫 문장은 지금 바로 시도해 보세요.",
  ios:"Safari에서 공유를 누른 다음 홈 화면에 추가를 선택하세요.",
  external:"Safari 또는 Chrome에서 이 페이지를 열고 브라우저 메뉴에서 홈 화면에 추가하세요.",
  android:"Chrome 메뉴에서 앱 설치 또는 홈 화면에 추가를 선택하세요.",
  desktop:"Chrome 또는 Edge 주소창이나 메뉴에서 설치를 찾아보세요.",
  close:"안내 닫기",later:"나중에",never:"다시 표시하지 않기"
 },
 de:{
  install:"Koolo installieren",add:"Zum Startbildschirm",menuDesc:"Koolo beim nächsten Mal direkt öffnen",
  inviteTitle:"Koolo installieren",inviteDesc:"Chats, Lernen und Spiele beim nächsten Mal direkt öffnen.",
  play:"Bei Google Play laden",orAdd:"oder zum Startbildschirm",playTitle:"Koolo-App laden",playDesc:"Mit der App morgen direkt weitermachen. Dein erster Satz wartet nicht darauf.",
  ios:"Tippe in Safari auf Teilen und dann auf Zum Home-Bildschirm.",
  external:"Öffne die Seite in Safari oder Chrome und wähle im Browsermenü Zum Startbildschirm.",
  android:"Wähle in Chrome App installieren oder Zum Startbildschirm hinzufügen.",
  desktop:"Suche in Chrome oder Edge in der Adressleiste oder im Menü nach Installieren.",
  close:"Hilfe schließen",later:"Später",never:"Nicht mehr fragen"
 },
 fr:{
  install:"Installer Koolo",add:"Ajouter à l’accueil",menuDesc:"Ouvrez Koolo directement la prochaine fois",
  inviteTitle:"Installer Koolo",inviteDesc:"Retrouvez directement chats, cours et jeux.",
  play:"Obtenir sur Google Play",orAdd:"ou ajouter à l’accueil",playTitle:"Obtenir l’app Koolo",playDesc:"Installez l’app et reprenez demain là où vous étiez. Votre première phrase n’attend pas.",
  ios:"Dans Safari, touchez Partager puis Sur l’écran d’accueil.",
  external:"Ouvrez cette page dans Safari ou Chrome, puis ajoutez-la à l’écran d’accueil depuis le navigateur.",
  android:"Dans Chrome, choisissez Installer l’application ou Ajouter à l’écran d’accueil.",
  desktop:"Dans Chrome ou Edge, recherchez Installer dans la barre d’adresse ou le menu.",
  close:"Fermer l’aide",later:"Plus tard",never:"Ne plus demander"
 },
 es:{
  install:"Instalar Koolo",add:"Añadir a inicio",menuDesc:"Abre Koolo directamente la próxima vez",
  inviteTitle:"Instalar Koolo",inviteDesc:"Accede directamente a chats, lecciones y juegos.",
  play:"Descargar en Google Play",orAdd:"o añadir a inicio",playTitle:"Descarga la app Koolo",playDesc:"Instala la app y mañana sigue donde ibas. Tu primera frase no espera.",
  ios:"En Safari, toca Compartir y luego Añadir a pantalla de inicio.",
  external:"Abre esta página en Safari o Chrome y usa la opción Añadir a inicio del navegador.",
  android:"En Chrome, elige Instalar aplicación o Añadir a pantalla de inicio.",
  desktop:"Busca Instalar en la barra de direcciones o el menú de Chrome o Edge.",
  close:"Cerrar guía",later:"Más tarde",never:"No volver a preguntar"
 },
 id:{
  install:"Instal Koolo",add:"Tambahkan ke Beranda",menuDesc:"Buka Koolo langsung lain kali",
  inviteTitle:"Instal Koolo",inviteDesc:"Langsung buka obrolan, belajar, dan game lain kali.",
  play:"Dapatkan di Google Play",orAdd:"atau tambahkan ke Beranda",playTitle:"Dapatkan aplikasi Koolo",playDesc:"Pasang aplikasinya dan lanjutkan besok dari tempat terakhir. Kalimat pertamamu tidak perlu menunggu.",
  ios:"Di Safari, ketuk Bagikan lalu Tambahkan ke Layar Utama.",
  external:"Buka halaman ini di Safari atau Chrome, lalu pilih Tambahkan ke Layar Utama di menu browser.",
  android:"Di menu Chrome, pilih Instal aplikasi atau Tambahkan ke Layar Utama.",
  desktop:"Cari Instal di bilah alamat atau menu Chrome atau Edge.",
  close:"Tutup petunjuk",later:"Nanti",never:"Jangan tampilkan lagi"
 },
 "pt-BR":{
  install:"Instalar Koolo",add:"Adicionar à Tela Inicial",menuDesc:"Abra Koolo diretamente da próxima vez",
  inviteTitle:"Instalar Koolo",inviteDesc:"Volte direto para conversas, aulas e jogos.",
  play:"Baixar no Google Play",orAdd:"ou adicionar à Tela Inicial",playTitle:"Baixe o app Koolo",playDesc:"Instale o app e amanhã continue de onde parou. Sua primeira frase não espera.",
  ios:"No Safari, toque em Compartilhar e depois Adicionar à Tela de Início.",
  external:"Abra esta página no Safari ou Chrome e use Adicionar à Tela Inicial no menu do navegador.",
  android:"No menu do Chrome, escolha Instalar app ou Adicionar à Tela Inicial.",
  desktop:"Procure Instalar na barra de endereço ou no menu do Chrome ou Edge.",
  close:"Fechar ajuda",later:"Mais tarde",never:"Não perguntar novamente"
 },
 th:{
  install:"ติดตั้ง Koolo",add:"เพิ่มไปยังหน้าจอหลัก",menuDesc:"เปิด Koolo ได้ทันทีในครั้งถัดไป",
  inviteTitle:"ติดตั้ง Koolo",inviteDesc:"กลับมาแชต เรียน และเล่นเกมได้ทันที",
  play:"ดาวน์โหลดบน Google Play",orAdd:"หรือเพิ่มไปยังหน้าจอหลัก",playTitle:"ดาวน์โหลดแอป Koolo",playDesc:"ติดตั้งแอปแล้วพรุ่งนี้เปิดฝึกต่อได้ทันที ประโยคแรกไม่ต้องรอ ลองได้เลยตอนนี้",
  ios:"ใน Safari แตะแชร์ แล้วเลือกเพิ่มไปยังหน้าจอโฮม",
  external:"เปิดหน้านี้ใน Safari หรือ Chrome แล้วเลือกเพิ่มไปยังหน้าจอหลักจากเมนูเบราว์เซอร์",
  android:"ในเมนู Chrome เลือกติดตั้งแอปหรือเพิ่มไปยังหน้าจอหลัก",
  desktop:"ค้นหาติดตั้งในแถบที่อยู่หรือเมนู Chrome หรือ Edge",
  close:"ปิดคำแนะนำ",later:"ไว้ทีหลัง",never:"ไม่ต้องแจ้งอีก"
 },
 vi:{
  install:"Cài đặt Koolo",add:"Thêm vào màn hình chính",menuDesc:"Mở Koolo trực tiếp vào lần sau",
  inviteTitle:"Cài đặt Koolo",inviteDesc:"Lần sau mở ngay trò chuyện, học tập và trò chơi.",
  play:"Tải trên Google Play",orAdd:"hoặc thêm vào màn hình chính",playTitle:"Tải ứng dụng Koolo",playDesc:"Cài ứng dụng để mai mở ra luyện tiếp ngay. Câu đầu tiên không cần chờ, thử ngay bây giờ.",
  ios:"Trong Safari, chọn Chia sẻ rồi Thêm vào màn hình chính.",
  external:"Mở trang này trong Safari hoặc Chrome, rồi thêm vào màn hình chính bằng menu trình duyệt.",
  android:"Trong menu Chrome, chọn Cài đặt ứng dụng hoặc Thêm vào màn hình chính.",
  desktop:"Tìm Cài đặt trong thanh địa chỉ hoặc menu Chrome hay Edge.",
  close:"Đóng hướng dẫn",later:"Để sau",never:"Đừng hỏi lại"
 }
};
export function getCrewInstallCopy(language:string):InstallCopy{
 return copies[normalizeUiLocale(language)||"en"]||copies.en;
}
