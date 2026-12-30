import {startTransition,Suspense,useEffect,useState,type ReactNode} from "react";
import {Navigate} from "react-router-dom";
import {useTeacherStore} from "../store/teacherStore";
import {learningMaterialAvailable,type LearningMaterial} from "./learningLanguages";
export function LearningMaterialGate({material,children}:{material:LearningMaterial;children:ReactNode}){
 const language=useTeacherStore(s=>s.targetLanguage);
 const [ready,setReady]=useState(false);
 useEffect(()=>{startTransition(()=>setReady(true))},[]);
 return <Suspense fallback={null}>{!ready?null:learningMaterialAvailable(material,language)?children:<Navigate to="/learn" replace/>}</Suspense>;
}
