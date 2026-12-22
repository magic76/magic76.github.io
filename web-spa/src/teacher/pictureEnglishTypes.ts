export type PictureEnglishBlock={text:string;cue:string;example:string;swap:string};
export type PictureEnglishDialogueLine={speaker:"A"|"B";text:string};
export type PictureEnglishLesson={id:string;group:"words"|"prepositions"|"phrasalVerbs"|"understanding";word:string;core:string;firstQuestion:string;starter:string;blocks:PictureEnglishBlock[];dialogue:PictureEnglishDialogueLine[];tip:string;correct:string;incorrect:string|null;nextWord:string;nextHook:string;teacherPoint:string};
