// Authored, fictional conversation invitations based on the existing character Life Book.
export type FriendDailyTopic={friendId:string;en:string;zh:string};
export const FRIEND_DAILY_TOPICS:readonly FriendDailyTopic[]=[
 {friendId:"zoe",en:"My café charged extra for ice. Is that normal now?",zh:"咖啡店連冰塊都要加錢，這合理嗎？"},
 {friendId:"noah",en:"My recorder caught a street musician and a squeaky bicycle together.",zh:"錄音時同時錄到街頭藝人和吱吱叫的腳踏車。"},
 {friendId:"iris",en:"The cinema replaced my carefully designed sign with handwriting.",zh:"電影院把我精心設計的招牌換成手寫版了。"},
 {friendId:"max",en:"I packed three snacks for a hike and forgot my water.",zh:"登山帶了三份零食，居然忘了帶水。"},
 {friendId:"yuna",en:"My ceramic cup turned a completely unexpected shade of blue.",zh:"陶杯燒出了意料之外的藍色，反而有點好看。"},
 {friendId:"felix",en:"An ad says a mug makes coffee taste twice as good. Would you buy it?",zh:"廣告說換個杯子咖啡就好喝兩倍，你信嗎？"},
 {friendId:"luna",en:"Bea's plant cast a shadow shaped like a dragon.",zh:"Bea 的植物投下了像龍一樣的影子。"},
 {friendId:"theo",en:"My new keyboard sounds like a bag of marbles.",zh:"我的新鍵盤敲起來像一袋玻璃彈珠。"},
 {friendId:"isla",en:"Two customers were arguing about whether the villain was right.",zh:"兩位客人在爭論，故事裡的反派到底有沒有道理。"},
 {friendId:"hugo",en:"My croissants puffed up unevenly. What would you call them?",zh:"我的可頌膨脹得歪七扭八，你會幫它取什麼名字？"},
 {friendId:"ada",en:"My reading lamp switches off whenever somebody smiles.",zh:"我做的閱讀燈，只要有人微笑就會熄掉。"},
 {friendId:"finn",en:"My tour route ended at unexpected roadworks.",zh:"精心規劃的路線，最後竟然遇到道路施工。"},
 {friendId:"maya",en:"The studio speaker started playing everything too slowly.",zh:"工作室的喇叭突然把所有音樂都放慢了。"},
 {friendId:"oscar",en:"My compass needle points somewhere impossible.",zh:"我的指南針指向了一個不可能的方向。"},
 {friendId:"bella",en:"Rain canceled my picnic, so I bought a bouquet instead.",zh:"下雨取消了野餐，我乾脆買了一束花。"},
 {friendId:"ryan",en:"Someone moved the basketball hoops before practice.",zh:"練球之前，居然有人把籃球框移走了。"},
];
export function friendDailyTopics(at=Date.now()):FriendDailyTopic[]{
 const day=Math.floor((at+8*3600000)/86400000);
 const n=FRIEND_DAILY_TOPICS.length;
 const start=((day*3)%n+n)%n;
 return Array.from({length:3},(_,i)=>FRIEND_DAILY_TOPICS[(start+i)%n]);
}
export function randomFriendDailyTopic(random=Math.random()):FriendDailyTopic{
 const n=FRIEND_DAILY_TOPICS.length;
 return FRIEND_DAILY_TOPICS[Math.max(0,Math.min(n-1,Math.floor(random*n)))];
}
export function resolveFriendDailyTopic(friendId:string,scene:string|null):FriendDailyTopic|undefined{
 // Accept only the authored scene belonging to the explicitly selected friend.
 return scene==="life-1"?FRIEND_DAILY_TOPICS.find(item=>item.friendId===friendId):undefined;
}
export function friendDailyTopicPath(topic:FriendDailyTopic):string{
 return "/friend/live?id="+encodeURIComponent(topic.friendId)+"&scene=life-1";
}
export function friendDailyTopicPrompt(topic:FriendDailyTopic):string{
 return "[EXPLICIT FRIEND SCENE — FICTIONAL, NOT REAL LIFE] The learner selected this authored opening: "+topic.en+
  " Start directly with this situation in your own voice and the configured spoken language. Do not greet, resume an unrelated topic, or treat this as an event in the learner's life. Keep it short; invite a natural response without interviewing. If the learner changes topic, follow their lead.";
}

/** Resolve an explicit scene only when no higher-priority entry owns the session. */
export function friendDailyScene(friendId:string,params:URLSearchParams,blocked:boolean,zh:boolean){
 const selectedScene=!blocked&&params.get("id")===friendId?resolveFriendDailyTopic(friendId,params.get("scene")):undefined;
 return {
  selectedScene,
  scenePrompt:selectedScene?friendDailyTopicPrompt(selectedScene):"",
  sceneLabel:selectedScene?(zh?selectedScene.zh:selectedScene.en):undefined,
  sceneStarter:selectedScene?(zh?"跟我說說這件事吧。":"Tell me more about this."):undefined,
 };
}
