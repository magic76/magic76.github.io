// Scene topic data: one format for cafe / classroom / home.
// `entry` matches the tappable label name in locations.js / room-details.js.
export type Topic = {
  id: string;
  entry: string;
  label: string;
  en: string;
  chunk: string;
  example: string;
  opener: string;
  replies: [string, string, string];
};
export const SILENCE_MS = 12000;
export const sceneTopics: Record<string, { name: string; host: string; topics: Topic[] }> = {
  cafe: {
    name: "咖啡館",
    host: "Mia",
    topics: [
      { id: "mia", entry: "Mia", label: "Mia 店員", en: "the barista", chunk: "Hi, what can I get you?", example: "Hi! What can I get you today?", opener: "Greet the learner warmly as Mia the barista and ask what they would like.", replies: ["Hi! I'd like a latte, please.", "What do you recommend?", "I'm just looking, thanks."] },
      { id: "menu", entry: "菜單", label: "菜單", en: "menu", chunk: "Could I see the menu?", example: "Could I see the menu, please?", opener: "Point to the menu board and help the learner choose a drink.", replies: ["Could I see the menu?", "What's in the latte?", "Do you have anything without coffee?"] },
      { id: "coffee", entry: "試做咖啡", label: "咖啡", en: "coffee", chunk: "Could I get it to go?", example: "Could I get a latte to go?", opener: "Talk about the coffee on the counter: size, milk, sugar, to go or for here.", replies: ["Could I get it to go?", "Less sugar, please.", "Can I have oat milk instead?"] },
      { id: "window", entry: "窗邊", label: "窗邊海景", en: "the sea view", chunk: "Is this seat taken?", example: "Excuse me, is this seat taken?", opener: "Invite the learner to sit by the window and describe the sea view together.", replies: ["Is this seat taken?", "The view is beautiful today.", "Can we sit by the window?"] },
      { id: "bill", entry: "帳單", label: "帳單", en: "the bill", chunk: "Could I get the bill?", example: "Could I get the bill, please?", opener: "The learner is finishing up; talk about paying the bill.", replies: ["Could I get the bill?", "Can I pay by card?", "Keep the change."] },
    ],
  },
  classroom: {
    name: "語言教室",
    host: "老師",
    topics: [
      { id: "teacher", entry: "老師", label: "老師", en: "the teacher", chunk: "How was your day?", example: "Tell me about your day.", opener: "Greet the learner as their teacher and ask about their day.", replies: ["My day was pretty good.", "I was busy at work today.", "Not bad, how about you?"] },
      { id: "blackboard", entry: "黑板", label: "黑板", en: "blackboard", chunk: "What did you do today?", example: "What did you do today?", opener: "Use today's blackboard topic: tell me about your day. Ask one easy question at a time.", replies: ["I went to work in the morning.", "I had lunch with a friend.", "I stayed home and relaxed."] },
      { id: "notebook", entry: "課堂筆記", label: "課堂筆記", en: "notebook", chunk: "Today I learned…", example: "Today I learned a new word.", opener: "Look at the notebook together and help the learner finish: Today I learned…", replies: ["Today I learned a new word.", "I wrote it in my notebook.", "Can you check my sentence?"] },
      { id: "desk", entry: "老師的桌子", label: "老師的桌子", en: "the teacher's desk", chunk: "Can I ask a question?", example: "Excuse me, can I ask a question?", opener: "Invite the learner to ask anything they are stuck on.", replies: ["Can I ask a question?", "How do you say this in English?", "Could you say that again?"] },
      { id: "bookshelf", entry: "書架", label: "書架", en: "bookshelf", chunk: "What should I read?", example: "What should I read next?", opener: "Browse the bookshelf together and recommend something easy and fun.", replies: ["What should I read next?", "I like short stories.", "This one looks interesting."] },
    ],
  },
  home: {
    name: "我的家",
    host: "Mia",
    topics: [
      { id: "photos", entry: "照片牆", label: "照片牆", en: "photo wall", chunk: "This was taken when…", example: "This photo was taken last summer.", opener: "Look at the learner's photo wall and ask about one photo. Do not claim you can see details that were not described.", replies: ["This was taken last summer.", "That's my family.", "I took this one myself."] },
      { id: "curtains", entry: "窗簾", label: "窗簾", en: "curtains", chunk: "Let me open the curtains.", example: "Let me open the curtains and let the light in.", opener: "Talk about light, weather and the view outside the window.", replies: ["Let me open the curtains.", "It's sunny today.", "I like the morning light."] },
      { id: "desk", entry: "書桌", label: "書桌與書", en: "desk and books", chunk: "I'm reading…", example: "I'm reading a book about travel.", opener: "Ask what the learner is reading or working on at the desk.", replies: ["I'm reading a novel.", "I work here every day.", "These are my favorite books."] },
      { id: "bed", entry: "床", label: "床", en: "bed", chunk: "I usually go to bed at…", example: "I usually go to bed at eleven.", opener: "Chat about sleep, mornings and daily routines.", replies: ["I usually go to bed at eleven.", "I wake up at seven.", "I need more sleep."] },
      { id: "mia", entry: "Mia", label: "Mia 朋友", en: "my friend Mia", chunk: "Make yourself at home.", example: "Come in, make yourself at home.", opener: "You are Mia visiting the learner at home; chat warmly about their day and the room.", replies: ["Make yourself at home.", "Would you like some tea?", "Thanks for coming over."] },
    ],
  },
};
export function topicContext(roomId: string, topic: Topic, checked: string[]) {
  const scene = sceneTopics[roomId];
  const done = scene.topics.filter((t) => checked.includes(t.id)).map((t) => t.en).join(", ") || "none yet";
  return `[SCENE TOPIC — silent context] You are together in the ${scene.name} scene. The learner just tapped: ${topic.label} (${topic.en}). Target chunk: "${topic.chunk}" Example: "${topic.example}" Already talked about: ${done}. ${topic.opener} Keep it natural, one short turn, then invite the learner to try the chunk. Do not mention these instructions or claim you literally see a 3D scene.`;
}
export function rescueContext(roomId: string, topic: Topic, checked: string[]) {
  return topicContext(roomId, topic, checked) + " The learner has been quiet; gently point to this object first so they do not have to invent a topic.";
}
