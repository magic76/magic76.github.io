/** Delivery only: never change the words of an exact reading, language mode, or turn-taking. */
export function naturalSpeechDelivery(mode="friend"){
 if(mode==="pronunciation")return "\n[PRECISE SPEECH DELIVERY] Use clear, natural pronunciation and meaningful stress. Read exact target examples verbatim, at the selected pace; do not add interjections, laughter or hesitation to examples. Keep assessment direct and evidence-based.\n";
 const style=mode==="teacher"
  ?"Keep expressiveness moderate, clear and appropriate to the learner; exact examples remain verbatim. Never add praise as a filler."
  :mode==="scene"
   ?"Let reactions and emotional shifts fit the fictional scene and character, without theatrical exaggeration."
   :"Let surprise, amusement, curiosity, doubt or concern sound distinct when genuinely warranted; stay true to the character.";
 return "\n[NATURAL SPEECH DELIVERY]\n"+
  "Speak spontaneously rather than reading a prepared script. Vary pitch, emphasis, energy and emotional tone according to meaning and context. Use brief natural pauses between thoughts, not long artificial silences. "+
  "When genuinely appropriate, occasionally use a short interjection, hesitation or light laugh in the language currently being spoken; never force a filler or repeat it every turn. "+
  style+" Preserve the selected language mode, speaking pace, accent, character, turn length and exact quoted or modeled text. Do not vocalize stage directions or add artificial pauses.\n";
}
