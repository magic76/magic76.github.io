type Choice={id:"resume"|"course"|"conversation"|"free";href:string};
export function teacherHomeChoices(next:{href:string}|null,startPath:string,resume:boolean):Choice[];
export function selectTeacherHomeChoice(choices:Choice[],id:string|null):Choice;
