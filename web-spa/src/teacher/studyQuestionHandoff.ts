import type {Location} from "react-router-dom";
import {stageHomePhoto,readHomePhoto,clearHomePhoto} from "../pages/homePhotoHandoff";

export const STUDY_QUESTION_ROUTE="/teacher/live?intent=review&material=study";
export function isStudyQuestionSource(path:string){
 return /^\/teacher\/(?:course(?:\/[a-z0-9_-]+)?|(?:scenarios|japanese|chinese)\/[a-z0-9_-]+)\/?$/.test(path)||/^\/news\/?$/.test(path);
}
type Question={id:string;origin:Location;scroll:number;text:string;file:File};
let pending:Question|null=null;
export function stageStudyQuestion(file:File,text:string,origin:Location,scroll:number){
 if(!isStudyQuestionSource(origin.pathname)||!text.trim()||text.length>1400||!file.type.startsWith("image/")||!Number.isFinite(scroll))return null;
 clearStudyQuestion();
 const id=stageHomePhoto(file,"study");
 pending={id,origin,scroll:Math.max(0,scroll),text,file};
 return id;
}
export function readStudyQuestion(location:Pick<Location,"pathname"|"search"|"state">){
 if(location.pathname!=="/teacher/live"||location.search!=="?intent=review&material=study"||!pending||location.state?.studyPhotoId!==pending.id)return null;
 return readHomePhoto(pending.id,true,"study")===pending.file?pending:null;
}
export function clearStudyQuestion(){
 if(pending)clearHomePhoto(pending.id,"study");
 pending=null;
}
export function studyReturnState(question:Question){
 return {...(question.origin.state&&typeof question.origin.state==="object"?question.origin.state:{}),grammarScroll:question.scroll,studyReturnScroll:question.scroll};
}
