function vibrate(duration:number){
 try{if(typeof navigator!="undefined"&&typeof navigator.vibrate==="function")navigator.vibrate(duration)}catch{/* Haptics are optional and may be blocked by the browser. */}
}

export const haptics={tap:()=>vibrate(5),success:()=>vibrate(12)};
