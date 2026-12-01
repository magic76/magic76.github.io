// Keep language selection independent of UI locale and fixed English material.
export function readingSourceLanguage(source:string,globalLanguage:string,phraseLanguage?:string):string{
 if(source==="phrasebook")return phraseLanguage||"en";
 if(source==="auto"||source==="custom")return globalLanguage;
 return "en";
}

const focus:Record<string,string>={
 ja:"mora timing, long vowels, geminate consonants, moraic nasal, devoicing and regional pitch accent",
 ko:"vowel and consonant contrasts, plain/aspirated/tense consonants, batchim, liaison and contextual sound changes",
 es:"vowel clarity, tap/trill, stress, syllable timing and dialect-appropriate consonants",
 fr:"nasal vowels, vowel contrasts, liaison, enchainement and phrase-final prominence",
 de:"vowel length and quality, umlauts, consonant contrasts, final devoicing and word stress",
 it:"vowel quality, gemination, stress and syllable rhythm",
 vi:"lexical tones, vowel and final-consonant contrasts and dialect-appropriate tone realization",
 th:"lexical tones, vowel length, aspiration and final consonants",
 zh:"lexical tones, tone sandhi, neutral tone, initials, finals and region-appropriate pronunciation",
 pt:"oral and nasal vowels, stress, vowel reduction and dialect-appropriate consonants",
 id:"vowel and consonant contrasts, natural syllable timing and phrase intonation; avoid imposing English stress"
};

export function readingLanguagePolicy(code:string,spoken:string):string{
 const base="All new reading assignments must be written entirely in "+spoken+", in its natural script. The explanation language is separate. Preserve supplied reading text exactly.";
 if(code==="en")return base;
 const length=["ja","zh","th"].includes(code)
  ?"For scripts without reliable spaces, interpret word ranges as approximate lexical units, not whitespace tokens or characters; use short natural clauses and equivalent reading effort."
  :"Use the selected word and sentence range as a guide to comparable reading effort.";
 return base+" [TARGET-LANGUAGE PRONUNCIATION — overrides English-specific examples, terminology and difficulty criteria] Apply CEFR-equivalent vocabulary, syntax and reading effort in "+spoken+". "+length+" Assess all applicable audible contrasts, especially "+(focus[code]||"the target language's phonemic contrasts and prosody")+". Never impose English phonology, stress, linking or IPA examples where they do not apply. Use natural target-language notation where useful and explain every supported finding in the configured explanation language. Use a compact ordinary feedback list or table rather than the English stress-card format. Maintain the same evidence standard and never invent an error.";
}
