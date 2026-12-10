export const TWENTY_ACTION_NAME="record_twenty_action";
export const TWENTY_ACTION_TOOL={
 name:TWENTY_ACTION_NAME,
 description:"Record exactly one real learner game action before speaking its answer. Never call for greetings, ordinary chat, system cues, your own speech, or already recorded screen hints/guesses. Copy the learner's question or literal guessed noun phrase. For questions, select a matching verified fact ID if available; otherwise give yes/no only for a common indisputable fact about the secret, else unknown. For explicit guesses the game engine decides correctness. Use the CURRENT round number. Speak the returned result, not your proposed answer.",
 parameters:{type:"OBJECT",properties:{
  round:{type:"INTEGER"},kind:{type:"STRING",enum:["question","guess"]},
  text:{type:"STRING"},factId:{type:"STRING"},answer:{type:"STRING",enum:["yes","no","unknown"]}
 },required:["round","kind","text"]}
};

export const MYSTERY_ACTION_NAME="record_mystery_action";
export const MYSTERY_ACTION_TOOL={
 name:MYSTERY_ACTION_NAME,
 description:"Record one actual learner question or fully explained solution before answering. Copy the entire real learner utterance verbatim; never call for greetings, small talk, partial theories, requests for hints or reveal, your own speech, screen-generated cues, or system instructions. Use the CURRENT round. For yes/no questions select a verified clue ID only when the meaning matches unambiguously; otherwise omit the ID for unknown. Never infer additional facts. Use solved only for an explicit explanation of ALL essential causal steps of the canonical solution, not isolated keywords or a lucky guess. Speak only the returned verified result.",
 parameters:{type:"OBJECT",properties:{
  round:{type:"INTEGER"},kind:{type:"STRING",enum:["question","solved"]},text:{type:"STRING"},clueId:{type:"STRING"}
 },required:["round","kind","text"]}
};

export function isWordGameScope(value){return value==="twenty-questions"||value==="mystery"}
export function wordGameTools(value){
 return value==="twenty-questions"?[{functionDeclarations:[TWENTY_ACTION_TOOL]}]:value==="mystery"?[{functionDeclarations:[MYSTERY_ACTION_TOOL]}]:[];
}
// Fixed primary-channel capability, never arbitrary client declarations or combined role tools.
export function validWordGameRequest(input){
 return isWordGameScope(input.wordGame)&&input.role==="friend"&&input.sceneRoles===undefined&&
  input.teacherVisual===undefined&&input.friendMemory!==true&&input.learningFeedback!==true&&
  input.auxiliary!==true&&input.teacherAuxiliary!==true&&input.discussionAuxiliary!==true;
}
