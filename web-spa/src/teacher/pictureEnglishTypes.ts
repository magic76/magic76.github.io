export type PictureEnglishBlock={text:string;cue:string;example:string;swap:string};
export type PictureEnglishDialogueLine={speaker:"A"|"B";text:string};
export type PictureEnglishAnchor={image:string;story:string;storyEn?:string;storyJa?:string;storyKo?:string;markers:readonly[{x:number;y:number},{x:number;y:number},{x:number;y:number}]};
export type PictureEnglishLesson={id:string;anchor?:PictureEnglishAnchor;group:"words"|"prepositions"|"phrasalVerbs"|"understanding";word:string;core:string;firstQuestion:string;starter:string;blocks:PictureEnglishBlock[];dialogue:PictureEnglishDialogueLine[];tip:string;correct:string;incorrect:string|null;nextWord:string;nextHook:string;teacherPoint:string};
