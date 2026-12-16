// Coordinates use the image's own viewBox; new scenes can provide their own regions.
export const pictureLesson={id:"picture-room", regions:[
 {name:"window",x:110,y:35,w:110,h:100},
 {name:"lamp",x:293,y:78,w:60,h:115},
 {name:"book",x:340,y:190,w:75,h:30},
 {name:"cup",x:428,y:175,w:42,h:42},
 {name:"cat",x:180,y:248,w:105,h:65}
] as const};

export const picturePolicy="\n[PICTURE LESSON] The learner sees a room illustration. Visible regions in focus order are: 0 window, 1 lamp, 2 book on the table, 3 cup on the table, 4 cat under the table. Use focus_teaching_board with cardId 'picture-room' and the corresponding zero-based index to highlight a region before asking about it. Ask one short question at a time, adapt to the learner's level and wait for their answer. Do not reveal the answer in the question. If the tool is unavailable, describe the region in words; never claim the highlight appeared.";

export function pictureFocus(args:unknown):number|null{
 if(!args||typeof args!=="object")return null;
 const {cardId,index}=args as {cardId?:unknown;index?:unknown};
 return cardId===pictureLesson.id&&typeof index==="number"&&Number.isInteger(index)&&index>=0&&index<pictureLesson.regions.length?index:null;
}
