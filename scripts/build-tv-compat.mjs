import {existsSync,mkdtempSync,readFileSync,cpSync,rmSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {build} from "vite";
import react from "@vitejs/plugin-react";

/** Build the same React source for Chromium 79 without modifying the normal
 * Vite configuration, root HTML, main manifest or modern hashed assets. */
export async function buildTvCompat(root,out){
 const temporary=mkdtempSync(join(tmpdir(),"koolo-tv-"));
 try{
  const webRoot=join(root,"web-spa");
  const info=JSON.parse(readFileSync(join(out,"version.json"),"utf8"));
  await build({
   configFile:false,
   root:webRoot,
   // Shared root URLs (API, images, research feeds and version.json) remain unchanged.
   base:"/",
   mode:"tv-compat",
   publicDir:false,
   plugins:[react()],
   define:{__CREW_BUILD_INFO__:JSON.stringify(info)},
   build:{
    target:"chrome79",
    cssTarget:"chrome79",
    outDir:temporary,
    emptyOutDir:true,
    assetsDir:"tv/app/assets",
    rolldownOptions:{input:join(webRoot,"tv/app/index.html")}
   }
  });
  const source=join(temporary,"tv/app");
  const destination=join(out,"tv/app");
  if(!existsSync(join(source,"index.html"))||!existsSync(join(source,"assets"))||existsSync(destination)){
   throw Error("Unexpected isolated TV build output");
  }
  // A removed TV chunk must not return the root app HTML as a JavaScript module.
  writeFileSync(join(source,"assets/404.html"),'<!doctype html><title>404</title><p>Not Found</p>\n',{flag:"wx"});
  cpSync(source,destination,{recursive:true,force:false,errorOnExist:true});
  console.log("Prepared isolated Chromium 79 TV application");
 }finally{
  rmSync(temporary,{recursive:true,force:true});
 }
}
