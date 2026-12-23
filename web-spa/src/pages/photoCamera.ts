export async function requestPhotoCamera(facing:"environment"|"user"){
 return navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:facing},width:{ideal:1280},height:{ideal:960}},audio:false});
}

// Only the press owns the request until the preview takes it. Cancellation
// also covers permission prompts which resolve after the gesture has ended.
export function startPhotoPress(pointerId:number){
 const result=requestPhotoCamera("environment").catch(()=>null);
 return {pointerId,result,cancel:()=>{void result.then(stream=>stream?.getTracks().forEach(track=>track.stop()))}};
}
