import {localePrefix,normalizeUiLocale} from "../i18n/localeCatalog";

export type ShareSurface="home"|"learn"|"teacher"|"friend"|"explore"|"games"|"story"|"research"|"fortune"|"assessment"|"nonsense";
export type ShareAction="open"|"native"|"copy"|"download"|"external";
const routes:Record<ShareSurface,string>={home:"/",learn:"/learn",teacher:"/teacher",friend:"/chat",explore:"/explore",games:"/games",story:"/story",research:"/research",fortune:"/fortune",assessment:"/learn/plan",nonsense:"/games/nonsense"};
/** Only fixed public entry points are shared, never the current URL, hash, state or query. */
export function publicShareUrl(surface:ShareSurface,locale:string,path=routes[surface]){
 const url=new URL(localePrefix(normalizeUiLocale(locale)||"zh-TW")+path,"https://koolo.app");
 url.searchParams.set("utm_source","koolo_share");
 url.searchParams.set("utm_medium","social");
 url.searchParams.set("utm_campaign",surface==="assessment"||surface==="nonsense"?"result_share":"page_share");
 url.searchParams.set("utm_content",surface);
 return url.toString();
}
const copy={
 "zh-TW":["分享","複製連結","下載圖片","已複製","操作失敗，請重試。","分享卡預覽","分享這張卡","一起來 Koolo 體驗吧！"],
 "zh-CN":["分享","复制链接","下载图片","已复制","操作失败，请重试。","分享卡预览","分享这张卡","一起来 Koolo 体验吧！"],
 en:["Share","Copy link","Download image","Copied","Couldn't complete the action. Try again.","Share card preview","Share this card","Try Koolo with me!"],
 ja:["共有","リンクをコピー","画像を保存","コピーしました","もう一度お試しください。","共有カードのプレビュー","カードを共有","Kooloを一緒に試そう！"],
 ko:["공유","링크 복사","이미지 저장","복사됨","다시 시도해 주세요.","공유 카드 미리보기","카드 공유","함께 Koolo를 체험해 보세요!"],
 es:["Compartir","Copiar enlace","Descargar imagen","Copiado","No se pudo completar. Inténtalo de nuevo.","Vista previa de la tarjeta","Compartir tarjeta","¡Prueba Koolo conmigo!"],
 fr:["Partager","Copier le lien","Télécharger l’image","Copié","Réessayez.","Aperçu de la carte","Partager la carte","Essayons Koolo ensemble !"],
 de:["Teilen","Link kopieren","Bild herunterladen","Kopiert","Bitte erneut versuchen.","Kartenvorschau","Karte teilen","Probiere Koolo mit mir aus!"],
 "pt-BR":["Compartilhar","Copiar link","Baixar imagem","Copiado","Tente novamente.","Prévia do cartão","Compartilhar cartão","Experimente Koolo comigo!"],
 id:["Bagikan","Salin tautan","Unduh gambar","Disalin","Coba lagi.","Pratinjau kartu","Bagikan kartu","Ayo coba Koolo bersama!"],
 vi:["Chia sẻ","Sao chép liên kết","Tải ảnh","Đã sao chép","Vui lòng thử lại.","Xem trước thẻ","Chia sẻ thẻ","Cùng thử Koolo nhé!"],
 th:["แชร์","คัดลอกลิงก์","ดาวน์โหลดรูปภาพ","คัดลอกแล้ว","โปรดลองอีกครั้ง","ตัวอย่างการ์ดแชร์","แชร์การ์ดนี้","มาลอง Koolo ด้วยกัน!"]
} as const;
export function shareLabels(locale:string){
 const [share,copyLink,download,copied,error,preview,shareCard,invite]=copy[normalizeUiLocale(locale)||"en"];
 return {share,copyLink,download,copied,error,preview,shareCard,invite};
}
export async function copyShareLink(url:string):Promise<boolean>{
 try{if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(url);return true}}catch{/* fallback */}
 const field=document.createElement("textarea"),focused=document.activeElement;
 field.value=url;field.readOnly=true;field.style.position="fixed";field.style.left="-9999px";
 // The fallback must be inside the active dialog, if any.
 try{(document.querySelector("dialog[open]")||document.body).appendChild(field);field.select();return document.execCommand("copy")}
 catch{return false}finally{field.remove();if(focused instanceof HTMLElement)focused.focus()}
}
export async function nativeShare(data:ShareData):Promise<"shared"|"cancelled"|"unsupported">{
 if(typeof navigator.share!=="function")return "unsupported";
 try{await navigator.share(data);return "shared"}
 catch(error){return (error as Error)?.name==="AbortError"?"cancelled":"unsupported"}
}
