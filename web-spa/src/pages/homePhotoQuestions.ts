// Target language questions are available immediately without loading another UI locale.
export const HOME_PHOTO_QUESTIONS:Record<string,readonly string[]>={
 "zh-TW": [
  "看起來好好吃！這是什麼？",
  "好可愛！牠叫什麼名字？",
  "景色真美！你在哪裡？"
 ],
 "zh-CN": [
  "看起来好好吃！这是什么？",
  "好可爱！它叫什么名字？",
  "景色真美！你在哪里？"
 ],
 "en": [
  "That looks yummy! What is it?",
  "So cute! What's its name?",
  "Nice view! Where are you?"
 ],
 "ja": [
  "おいしそう！これは何？",
  "かわいい！名前は何？",
  "いい景色！どこにいるの？"
 ],
 "ko": [
  "맛있어 보여요! 이건 뭐예요?",
  "너무 귀여워요! 이름이 뭐예요?",
  "멋진 풍경이네요! 어디에 있어요?"
 ],
 "de": [
  "Das sieht lecker aus! Was ist das?",
  "Wie süß! Wie heißt es?",
  "Schöne Aussicht! Wo bist du?"
 ],
 "es": [
  "¡Qué rico se ve! ¿Qué es?",
  "¡Qué lindo! ¿Cómo se llama?",
  "¡Qué vista tan bonita! ¿Dónde estás?"
 ],
 "fr": [
  "Ça a l’air délicieux ! Qu’est-ce que c’est ?",
  "Trop mignon ! Comment s’appelle-t-il ?",
  "Quelle belle vue ! Où es-tu ?"
 ],
 "id": [
  "Kelihatannya enak! Ini apa?",
  "Lucunya! Siapa namanya?",
  "Pemandangannya bagus! Kamu di mana?"
 ],
 "pt-BR": [
  "Parece delicioso! O que é?",
  "Que fofura! Qual é o nome dele?",
  "Que vista linda! Onde você está?"
 ],
 "th": [
  "น่ากินจัง! นี่คืออะไรเหรอ?",
  "น่ารักจัง! ชื่ออะไรเหรอ?",
  "วิวสวยจัง! คุณอยู่ที่ไหน?"
 ],
 "vi": [
  "Trông ngon quá! Đây là món gì?",
  "Dễ thương quá! Bé tên gì?",
  "Cảnh đẹp quá! Bạn đang ở đâu?"
 ],
 "it": [
  "Sembra delizioso! Che cos’è?",
  "Che carino! Come si chiama?",
  "Che bel panorama! Dove sei?"
 ]
};
export function homePhotoQuestionLocale(code:string,ui:string){
 return code==="zh"?(ui==="zh-CN"?"zh-CN":"zh-TW"):code==="pt"?"pt-BR":code;
}
