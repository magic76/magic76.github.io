import type {SelfStudyQuestion} from "./selfStudyQuiz";

// Original A1 practice. Each question has a single correct option in its context.
const be:readonly SelfStudyQuestion[]=[
 {id:"be-1",prompt:"I ___ ready for the meeting.",options:["am","is","are"],correctIndex:0,explanationZh:"主詞 I 搭配 am：I am ready.",explanationEn:"Use am with I: I am ready."},
 {id:"be-2",prompt:"My sister ___ at home.",options:["am","are","is"],correctIndex:2,explanationZh:"My sister 是第三人稱單數，搭配 is。",explanationEn:"My sister is third-person singular, so use is."},
 {id:"be-3",prompt:"They ___ not tired.",options:["is","are","am"],correctIndex:1,explanationZh:"They 搭配 are，否定詞 not 放在 are 後。",explanationEn:"Use are with they and put not after are."},
 {id:"be-4",prompt:"___ you a new student?",options:["Is","Am","Are"],correctIndex:2,explanationZh:"You 搭配 are，疑問句把 Are 放在主詞前。",explanationEn:"Use are with you and place it before the subject in a question."},
 {id:"be-5",prompt:"The two books ___ on the desk.",options:["is","are","am"],correctIndex:1,explanationZh:"The two books 是複數主詞，搭配 are。",explanationEn:"The subject refers to two books, so use plural are."}
];
const present:readonly SelfStudyQuestion[]=[
 {id:"present-1",prompt:"He ___ coffee every morning.",options:["drink","drinks","drinking"],correctIndex:1,explanationZh:"Every morning 表示習慣，第三人稱單數 he 的動詞加 -s。",explanationEn:"Every morning signals a routine; add -s with third-person singular he."},
 {id:"present-2",prompt:"We ___ English after dinner every day.",options:["studies","studying","study"],correctIndex:2,explanationZh:"We 在一般現在式使用原形 study。",explanationEn:"Use the base form study with we in the present simple."},
 {id:"present-3",prompt:"Mia ___ TV on Fridays.",options:["watches","watch","watchs"],correctIndex:0,explanationZh:"Mia 是第三人稱單數；watch 以 ch 結尾，加 -es 變成 watches。",explanationEn:"Mia is third-person singular; verbs ending in ch take -es."},
 {id:"present-4",prompt:"My brother ___ math at school.",options:["study","studies","studys"],correctIndex:1,explanationZh:"Study 的子音加 y 結尾，第三人稱單數改 y 為 ies。",explanationEn:"For study, change consonant + y to -ies in the third-person singular."},
 {id:"present-5",prompt:"Water ___ at 100°C at standard atmospheric pressure.",options:["boil","boiling","boils"],correctIndex:2,explanationZh:"一般事實用現在式；water 是不可數名詞，以單數處理，因此用 boils。",explanationEn:"Use present simple for general facts. Water is a mass noun and takes boils."}
];
const articles:readonly SelfStudyQuestion[]=[
 {id:"articles-1",prompt:"She bought ___ umbrella. (First mention.)",options:["a","an","the"],correctIndex:1,explanationZh:"Umbrella 以母音音素開頭，首次提到的單數可數名詞使用 an。",explanationEn:"Umbrella begins with a vowel sound; use an for the first mention."},
 {id:"articles-2",prompt:"He is ___ university student. (Use an indefinite article.)",options:["an","the","a"],correctIndex:2,explanationZh:"University 雖以 u 開頭，但發音先是 /j/ 子音，因此用 a。",explanationEn:"University starts with a /j/ consonant sound, so use a."},
 {id:"articles-3",prompt:"I found a key. ___ key was under the sofa.",options:["The","A","An"],correctIndex:0,explanationZh:"第二次提到前句的同一把鑰匙，使用定冠詞 the。",explanationEn:"The second sentence refers to the same key, so use the."},
 {id:"articles-4",prompt:"Choose the natural phrase: ___ honest person.",options:["a","an","no article"],correctIndex:1,explanationZh:"Honest 的 h 不發音，開頭是母音音素，因此使用 an。",explanationEn:"The h in honest is silent, so the word starts with a vowel sound and takes an."},
 {id:"articles-5",prompt:"___ water is essential for life. (Water in general.)",options:["A","The","No article"],correctIndex:2,explanationZh:"泛指不可數名詞 water 時通常不加冠詞。",explanationEn:"Use no article for the mass noun water when speaking generally."}
];
export const TOPIC_COURSE_QUIZZES:Readonly<Record<string,readonly SelfStudyQuestion[]>>={
 grammar_a1_be:be,
 grammar_a1_present:present,
 grammar_a1_articles:articles
};
export function topicCourseQuiz(id:string):readonly SelfStudyQuestion[]{return Object.hasOwn(TOPIC_COURSE_QUIZZES,id)?TOPIC_COURSE_QUIZZES[id]:[]}
