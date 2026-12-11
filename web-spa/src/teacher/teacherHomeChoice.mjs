/** One ordered recommendation; a deliberate selection may override it until context changes. */
export function teacherHomeChoices(next,startPath,resume){
 const choices=[];
 if(resume)choices.push({id:"resume",href:startPath==="/teacher/live"?startPath:"/teacher/live?intent=continue"});
 if(next)choices.push({id:"course",href:next.href});
 if(!resume||startPath!=="/teacher/live")choices.push({id:"conversation",href:startPath});
 if(!resume&&startPath!=="/teacher/live")choices.push({id:"free",href:"/teacher/live?intent=continue"});
 return choices;
}
export function selectTeacherHomeChoice(choices,id){
 return choices.find(choice=>choice.id===id)||choices[0];
}
