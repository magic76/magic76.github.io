export function spokenInterpreterPrompt(target:string,source?:string):string;
export function rollingTranslationSystem(target:string):string;
export function rollingAudioInterpreterPrompt(target:string):string;
export function translationDirection<T extends string>(listening:boolean,mine:T,other:T):{source:T;target:T};
export function shouldRestartInterpreter(state:string):boolean;
export function liveCaptionInterpreterPrompt(source:string,target:string):string;
