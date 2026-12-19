const prompts={
 point:"The learner is pointing to material. Explain only the word or line just beyond the index fingertip at their level, then resume the current exercise. If obscured or ambiguous, ask briefly for clarification instead of guessing."
};
type CameraContext="lesson"|"teacher"|"friend";
export function cameraPrompt(context:CameraContext,kind:"manual"|"point"){
 if(context==="lesson")return kind==="manual"?"請依這張最新教材照片，引導我理解與練習。不要重新打招呼。":prompts[kind];
 const focus=kind==="point"?"Focus on what is just beyond the fingertip. If unsure, ask briefly. ":"";
 return focus+"Continue the current conversation in the same language without greeting again. "+
  (context==="friend"?"Respond naturally as the same friend. Do not turn this into a lesson.":"Use the image in context. Only teach from it if relevant. If the learner's intent is unclear, ask what they want to know.");
}
