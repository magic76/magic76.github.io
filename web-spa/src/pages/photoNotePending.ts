export type Saved={owner:string;id:string;text:string;createdAt:number;photo:boolean};
export const pendingKey="koolo_photo_class_pending_v1";
export function readPendingPhotoNote(){try{return localStorage.getItem(pendingKey)}catch{return null}}
