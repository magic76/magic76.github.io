// Only the no-module LG fallback imports these missing web platform methods.
import "./polyfills.mjs";
if(typeof Promise.prototype.finally!=="function"){
 Object.defineProperty(Promise.prototype,"finally",{configurable:true,writable:true,value:function(callback){
  if(typeof callback!=="function")return this.then(callback,callback);
  return this.then(value=>Promise.resolve(callback()).then(()=>value),error=>Promise.resolve(callback()).then(()=>{throw error}));
 }});
}
if(typeof Array.prototype.flatMap!=="function"){
 Object.defineProperty(Array.prototype,"flatMap",{configurable:true,writable:true,value:function(callback,thisArg){
  const result=[];
  Array.prototype.forEach.call(this,(value,index,array)=>{
   const mapped=callback.call(thisArg,value,index,array);
   if(Array.isArray(mapped))mapped.forEach(item=>result.push(item));else result.push(mapped);
  });
  return result;
 }});
}
if(typeof Blob!=="undefined"&&typeof Blob.prototype.text!=="function"&&typeof FileReader==="function"){
 Object.defineProperty(Blob.prototype,"text",{configurable:true,writable:true,value:function(){
  const blob=this;
  return new Promise((resolve,reject)=>{
   const reader=new FileReader();
   reader.onload=()=>resolve(String(reader.result||""));
   reader.onerror=()=>reject(reader.error||new Error("Blob read failed"));
   reader.onabort=()=>reject(new Error("Blob read aborted"));
   reader.readAsText(blob,"UTF-8");
  });
 }});
}
