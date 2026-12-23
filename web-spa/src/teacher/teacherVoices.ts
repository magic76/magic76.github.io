import type {TeacherProfileId} from "./teacherProfiles";

// Lightweight voice lookup kept separate from teacherProfiles so the entry
// bundle does not pull all 16 persona prompts and portrait URLs on first load.
export const TEACHER_RECOMMENDED_VOICES:Record<TeacherProfileId,string>={
 emma:"Sulafat",
 alex:"Sadachbia",
 james:"Algieba",
 mia:"Leda",
 sophie:"Gacrux",
 lina:"Callirrhoe",
 oliver:"Orus",
 victor:"Fenrir",
 aria:"Pulcherrima",
 ruby:"Despina",
 leo:"Puck",
 nora:"Erinome",
 kai:"Achird",
 olivia:"Zephyr",
 ethan:"Charon",
 chloe:"Autonoe"
};

export function resolveTeacherVoice(id:string|undefined|null):{id:TeacherProfileId;recommendedVoice:string}{
 const key=id&&Object.prototype.hasOwnProperty.call(TEACHER_RECOMMENDED_VOICES,id)?id as TeacherProfileId:"emma";
 return {id:key,recommendedVoice:TEACHER_RECOMMENDED_VOICES[key]};
}
