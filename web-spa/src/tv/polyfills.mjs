// TV-only fallbacks for APIs used by the shared app but absent in Chromium 79.
// Do not replace an available native implementation.
function install(target,name,value){
 if(typeof target[name]!=="function"){
  Object.defineProperty(target,name,{value,writable:true,configurable:true});
 }
}
install(Object,"hasOwn",function(object,key){
 return Object.prototype.hasOwnProperty.call(object,key);
});
install(Array.prototype,"at",function(index){
 if(this===null||this===undefined)throw new TypeError("Array.at receiver");
 const object=Object(this);
 const length=Math.min(Math.max(Math.trunc(Number(object.length)||0),0),Number.MAX_SAFE_INTEGER);
 const offset=Math.trunc(Number(index)||0);
 const position=offset<0?length+offset:offset;
 return position<0||position>=length?undefined:object[position];
});
install(String.prototype,"replaceAll",function(search,replacement){
 if(this===null||this===undefined)throw new TypeError("String.replaceAll receiver");
 if(search!==null&&search!==undefined&&typeof search[Symbol.replace]==="function"){
  if(Object.prototype.toString.call(search)==="[object RegExp]"&&!search.global){
   throw new TypeError("String.replaceAll requires a global RegExp");
  }
  return search[Symbol.replace](String(this),replacement);
 }
 // Use the native replacement algorithm so dollar substitutions and callbacks
 // work even when a literal search contains regular-expression metacharacters.
 const pattern=new RegExp(String(search).replace(/[.*+?^${}()|[\]\\]/g,"\\$&"),"g");
 return String(this).replace(pattern,replacement);
});
if(typeof crypto!=="undefined"&&typeof crypto.getRandomValues==="function"){
 install(crypto,"randomUUID",function(){
  const bytes=crypto.getRandomValues(new Uint8Array(16));
  bytes[6]=(bytes[6]&15)|64;
  bytes[8]=(bytes[8]&63)|128;
  const hex=Array.from(bytes,value=>value.toString(16).padStart(2,"0")).join("");
  return hex.slice(0,8)+"-"+hex.slice(8,12)+"-"+hex.slice(12,16)+"-"+hex.slice(16,20)+"-"+hex.slice(20);
 });
}
