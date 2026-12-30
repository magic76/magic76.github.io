import {isPhotoNoteId} from "../pages/photoNoteMedia";
import {readNotes} from "../pages/voiceNoteStore";
import {dueDeckItems,learningDeck} from "./learningDeck";
import {learningLanguageCode,learningMaterialAvailable} from "./learningLanguages";
import {matchesVocabularyReview,vocabProgressSnapshot} from "./vocabularyProgress";

export type PracticeResume={
 kind:"weak"|"due"|"saved"|"photo";
 count:number;
 to:string;
 state?:{previewPhotoId:string};
};

/** Read progress once without importing the vocabulary bank, lesson content or photos. */
export function practiceResume(target:string,owner:string|null):PracticeResume[]{
 const code=learningLanguageCode(target),items:PracticeResume[]=[];
 if(!code)return items;
 if(learningMaterialAvailable("vocabulary",code)){
  const now=Date.now();
  let weak=0,due=0;
  for(const progress of Object.values(vocabProgressSnapshot(code))){
   if(matchesVocabularyReview(progress,"weak",now))weak++;
   if(matchesVocabularyReview(progress,"due",now))due++;
  }
  // A missed card can also be due. Offer a single, focused round.
  const kind=weak?"weak":"due";
  if(weak||due)items.push({kind,count:weak||due,to:"/teacher/vocabulary?review="+kind});
 }
 if(learningMaterialAvailable("phrasebook",code)){
  const due=dueDeckItems(learningDeck().filter(item=>
   typeof (item.language||"en")==="string"&&learningLanguageCode(item.language||"en")===code
  ));
  if(due.length)items.push({kind:"saved",count:due.length,to:"/teacher/phrasebook?view=review&due=1"});
 }
 if(owner){
  try{
   if(localStorage.getItem("crew_home_hide_message_preview_v1")!=="1"){
    const photos=readNotes(owner).filter(note=>isPhotoNoteId(owner,note.id)&&note.target.split("-")[0]===code&&note.text.trim());
    if(photos.length)items.push({kind:"photo",count:photos.length,to:"/notes",state:{previewPhotoId:photos[0].id}});
   }
  }catch{/* A damaged or unavailable note store must not block other practice. */}
 }
 return items;
}
