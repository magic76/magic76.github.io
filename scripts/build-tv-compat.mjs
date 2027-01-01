import {existsSync,mkdtempSync,readFileSync,cpSync,rmSync,writeFileSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {build,transformWithOxc} from "vite";
import {Script} from "node:vm";
import {createHash} from "node:crypto";
// esbuild is already pinned in the existing Vite peer dependency lockfile.
import {build as buildClassic} from "esbuild";
import react from "@vitejs/plugin-react";

/** Build the same React source for Chromium 79 without modifying the normal
 * Vite configuration, root HTML, main manifest or modern hashed assets. */
export async function buildTvCompat(root,out,lessons=[]){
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
   define:{__LESSON_SLUGS__:JSON.stringify(lessons.map(l=>l.slug)),__LESSON_LANDINGS__:JSON.stringify(lessons),__CREW_BUILD_INFO__:JSON.stringify(info)},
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
  // Rocket Loader is enabled on the production zone. Keep only the TV
  // document's scripts in their original execution order, including the
  // classic error reporter. Vite generates the module tag after HTML input.
  const htmlFile=join(source,"index.html");
  const tvHtml=readFileSync(htmlFile,"utf8").replace(/<script(?=\s|>)(?![^>]*\bdata-cfasync=)/gi,'<script data-cfasync="false"');
  // The packaged LG web app uses Chromium 53, even when the TV browser is
  // Chromium 79. Generate a small standalone classic-script teacher fallback.
  // A blocking nomodule tag installs the shared bridge before iframe load.
  const classic=await buildClassic({
   entryPoints:[join(webRoot,"src/tv/legacy53.ts")],
   bundle:true,format:"iife",platform:"browser",target:"chrome53",
   write:false,minify:true,legalComments:"inline"
  });
  if(classic.outputFiles.length!==1)throw Error("Unexpected Chromium 53 output");
  const legacyCode=classic.outputFiles[0].text;
  new Script(legacyCode,{filename:"legacy53.js"});
  const legacyName="legacy53-"+createHash("sha256").update(legacyCode).digest("hex").slice(0,12)+".js";
  writeFileSync(join(source,"assets",legacyName),legacyCode,{flag:"wx"});
  if(!tvHtml.includes("</body>"))throw Error("Missing TV HTML body");
  writeFileSync(htmlFile,tvHtml.replace("</body>",'<script data-cfasync="false" nomodule src="/tv/app/assets/'+legacyName+'"></script>\n</body>'));
  // The legacy globals are loaded as classic scripts, outside the React module
  // graph. Compile isolated copies too; relative AudioWorklet URLs then resolve
  // beside the TV document without changing the original site's runtime.
  for(const filename of ["crew.js","crew-live.js","crew-live-ui.js","crew-live-input-worklet.js","crew-live-output-worklet.js"]){
   const original=readFileSync(join(root,filename),"utf8");
   const {code}=await transformWithOxc(original,filename,{target:"chrome79"});
   // Fail the build if a transform introduces module-only syntax into a classic script.
   new Script(code,{filename});
   writeFileSync(join(source,filename),code,{flag:"wx"});
  }
  // A removed TV chunk must not return the root app HTML as a JavaScript module.
  writeFileSync(join(source,"assets/404.html"),'<!doctype html><title>404</title><p>Not Found</p>\n',{flag:"wx"});
  cpSync(source,destination,{recursive:true,force:false,errorOnExist:true});
  console.log("Prepared isolated Chromium 79 TV application");
 }finally{
  rmSync(temporary,{recursive:true,force:true});
 }
}
