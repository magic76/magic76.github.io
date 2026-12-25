const prompts={
 point:"The learner is pointing to material. Explain only the word or line just beyond the index fingertip at their level, then resume the current exercise. If obscured or ambiguous, ask briefly for clarification instead of guessing."
};
type CameraContext="lesson"|"teacher"|"friend";
export function cameraPrompt(context:CameraContext,kind:"manual"|"point"){
 if(context==="lesson")return kind==="manual"?"請依這張最新教材照片，引導我理解與練習。不要重新打招呼。":prompts[kind];
 const focus=kind==="point"?"Focus on what is just beyond the fingertip. If unsure, ask briefly. ":"";
 return focus+"Continue the current conversation in the same language without greeting again. "+
  (context==="friend"?"The person just sent you this photo in this call and you can see it now. React to it right away as the same friend: one natural observation about something specific in the photo, then one easy question. Never say you cannot see photos. Do not turn this into a lesson.":"The learner just sent you this photo in this call and you can see it now. Respond to it right away: name what you see, teach from it if relevant, and ask one easy question. Never say you cannot see photos.");
}
