/** A transfer question: all three commands are grammatical; only one meets the goal. */
type LocalLines = readonly [question: string, carry: string, hold: string, bite: string];
const text: Record<string, LocalLines> = {
 "zh-TW": ["我需要雙手綁鞋帶。蛋糕要留在這裡，而且不能被吃掉。我該怎麼跟 Max 說？","好啊！我把它拿上樓囉！","沒問題，我會在這裡幫你拿著。","嗯！就咬一口！"],
 "zh-CN": ["我需要双手系鞋带。蛋糕要留在这里，而且不能被吃掉。我该怎么跟 Max 说？","好啊！我把它拿上楼啦！","没问题，我会在这里帮你拿着。","嗯！就咬一口！"],
 ja: ["靴ひもを結ぶために両手を使いたい。ケーキはここに置いて、食べられないようにしたい。マックスに何と言う？","いいよ！二階に持っていくね！","もちろん。ここで持っているよ。","うーん！一口だけ！"],
 ko: ["신발 끈을 묶으려면 두 손이 필요해. 케이크는 여기 그대로, 먹지 않은 채로 있어야 해. 맥스에게 뭐라고 할까?","좋아! 위층으로 가져갈게!","물론이지. 여기서 들고 있을게.","음! 딱 한 입만!"],
 es: ["Necesito las dos manos para atarme los cordones. El pastel debe quedarse aquí e intacto. ¿Qué le digo a Max?","¡Claro! ¡Lo llevo arriba!","Claro. Lo sostendré aquí.","¡Mmm! ¡Solo un bocado!"],
 fr: ["J'ai besoin de mes deux mains pour nouer mes lacets. Le gâteau doit rester ici, intact. Que dire à Max ?","Bien sûr ! Je le monte à l’étage !","D’accord. Je le garde ici dans mes mains.","Mmm ! Juste une bouchée !"],
 de: ["Ich brauche beide Hände, um meine Schnürsenkel zu binden. Der Kuchen soll hier und unversehrt bleiben. Was soll ich Max sagen?","Klar! Ich bringe ihn nach oben!","Klar. Ich halte ihn hier fest.","Mmm! Nur ein Bissen!"],
 id: ["Aku butuh kedua tangan untuk mengikat tali sepatu. Kuenya harus tetap di sini dan utuh. Apa yang harus kukatakan kepada Max?","Tentu! Aku bawa ke atas!","Tentu. Aku pegang di sini.","Mmm! Cuma satu gigitan!"],
 "pt-BR": ["Preciso das duas mãos para amarrar o cadarço. O bolo deve ficar aqui, intacto. O que digo ao Max?","Claro! Vou levá-lo lá para cima!","Claro. Vou segurá-lo aqui mesmo.","Mmm! Só uma mordida!"],
 th: ["ฉันต้องใช้สองมือผูกเชือกรองเท้า เค้กต้องอยู่ตรงนี้และไม่ถูกกิน ฉันควรพูดอะไรกับแม็กซ์?","ได้เลย! ฉันจะเอาขึ้นไปชั้นบน!","ได้สิ ฉันจะถือไว้ตรงนี้","อืม! แค่กัดคำเดียว!"],
 vi: ["Tôi cần cả hai tay để buộc dây giày. Bánh phải ở ngay đây và còn nguyên. Tôi nên nói gì với Max?","Được! Tớ mang lên tầng trên nhé!","Được. Tớ sẽ cầm nó ngay đây.","Mmm! Chỉ một miếng thôi!"],
 en: ["","","",""],
};
export const TAKE_QUESTION = "I need both hands to tie my shoe. My cake must stay right here, untouched. What should I say to Max?";
export type TakeConsequence = { id: "take-carry" | "take-hold" | "take-bite"; en: string; translation: string };
export function takeChoiceLesson(locale: string) {
 const copy = text[locale] ?? text[locale.split("-")[0]] ?? (locale.startsWith("zh")?text["zh-TW"]:text.en);
 return {
  question: TAKE_QUESTION,
  translation: copy[0],
  choices: [
   {label:"Could you take this upstairs?",correct:false,consequence:{id:"take-carry",en:"Sure! Upstairs we go!",translation:copy[1]} as TakeConsequence},
   {label:"Could you hold this for me?",correct:true,consequence:{id:"take-hold",en:"Sure. I'll hold it right here.",translation:copy[2]} as TakeConsequence},
   {label:"Could you take a bite?",correct:false,consequence:{id:"take-bite",en:"Mmm! Just one bite!",translation:copy[3]} as TakeConsequence},
  ],
 };
}
