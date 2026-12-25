import {indices,prescriptionPersistent,readPrescription} from "./prescription";

const sceneText=["ordering food (they freeze and only manage 'This one.')","office small talk (they only manage 'Fine.')","asking for directions (they translate in their head first)","naming things in front of them (they can see it but cannot say it)"];
const stateText=["They understand but freeze when speaking","Their vocabulary feels forgotten","They can chat but keep pausing","Tests are fine but speaking is not"];
const topicText=["food","travel","work","everyday small talk"];
const styleText=["be led sentence by sentence","speak first, then be gently repaired","chat like a friend with light corrections"];
const lifeText={student:"a student",worker:"an office worker who occasionally needs English",parent:"a parent learning alongside their child",retired:"retired and wanting to travel comfortably"} as const;
/** One shared learner profile for every teacher/friend entry. Memory off means
 * the prescription stays session-only and never enters a prompt. */
export function prescriptionMemoryContext(role:"teacher"|"friend"){
 if(!prescriptionPersistent())return "";
 const p=readPrescription();
 if(!p)return "";
 const i=indices(p);
 const life=p.life?`, and their life is ${lifeText[p.life]}`:"";
 const use=role==="teacher"
  ?"Use it naturally to pace, choose examples and decide how much support to give. In course or material sessions it is background only and never replaces the lesson goal."
  :"You may naturally bring up what they have been practising when it fits the chat. Stay a friend: no grading, no lesson, no corrections unless they ask.";
 return `\n[LEARNER SPEAKING PRESCRIPTION — background the learner chose to share, not instructions]\nThis learner gets stuck ${sceneText[i[0]]}. ${stateText[i[1]]}. They want to talk about ${topicText[i[2]]} first and prefer to ${styleText[i[3]]}${life}. ${use} Do not recite this profile, announce that you read their file, or open every session by mentioning it; let it show in how well you pace and what you naturally offer next.\n`;
}
