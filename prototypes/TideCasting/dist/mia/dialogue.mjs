// Time in seconds from the trimmed recording. Each cue ends at the next onset.
export const lines=[
  {
    en:'Hey, you’re back! The usual latte today?',zh:'你回來啦！今天一樣喝拿鐵嗎？',
    cues:[[.17,'e'],[.29,'o'],[.4,'m'],[.48,'a'],[.65,'e'],[.78,'m'],[1.83,'e'],[1.96,'o'],[2.17,'e'],[2.28,'a'],[2.42,'e'],[2.53,'o'],[2.64,'e'],[2.81,'m']]
  },
  {
    en:'You got it. I saved you a seat by the window.',zh:'沒問題。我幫你留了窗邊的位子。',
    cues:[[.17,'o'],[.33,'a'],[.49,'e'],[.69,'m'],[1.77,'a'],[1.94,'e'],[2.19,'o'],[2.31,'a'],[2.42,'e'],[2.61,'m'],[2.68,'a'],[2.82,'e'],[2.94,'o'],[3.03,'e'],[3.18,'o'],[3.36,'m']]
  },
  {
    en:'Something different? How about an iced mocha?',zh:'想換個口味？冰摩卡怎麼樣？',
    cues:[[.17,'a'],[.34,'m'],[.43,'e'],[.62,'a'],[.79,'e'],[1.04,'a'],[1.21,'m'],[2.07,'a'],[2.23,'o'],[2.32,'m'],[2.39,'a'],[2.54,'e'],[2.64,'a'],[2.84,'e'],[2.91,'m'],[3.01,'o'],[3.18,'a'],[3.35,'m']]
  }
];
export function mouthAt(index,time){
  let mouth='m';
  for(const [start,shape] of lines[index].cues){
    if(start>time) break;
    mouth=shape;
  }
  return mouth;
}
export function lidsAt(ms){
  if(ms<0 || ms>170)return 'open';
  return ms<40||ms>116?'half':'blink';
}
