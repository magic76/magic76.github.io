import React from "react";
import {prerender} from "react-dom/static";
import {renderToString} from "react-dom/server";
import {StaticRouter} from "react-router-dom";
import i18n,{loadUiLocale,usesSharedBaseCatalogs,type UiLocale} from "./i18n";
import {localePrefix} from "./i18n/localeCatalog";
import {App} from "./App";
import {PublicResearchProvider,type PublicResearchSeed} from "./briefing/PublicResearchContext";

/** Render the actual React Router screen, not a second marketing template. */
export async function renderStaticRoute(path:string,locale:UiLocale,seed:PublicResearchSeed|null=null):Promise<string>{
 await loadUiLocale(locale,usesSharedBaseCatalogs(path));
 await i18n.changeLanguage(locale);
 const prefix=localePrefix(locale);
 const location=prefix+(path==="/"?"/":path);
 const basename=prefix||"/";
 const tree=<StaticRouter basename={basename} location={location}>
   <PublicResearchProvider seed={seed}><App/></PublicResearchProvider>
  </StaticRouter>;
 const {prelude}=await prerender(tree);
 const html=await new Response(prelude).text();
 // prerender resolves the nested lazy modules but can emit a fallback plus
 // hidden segments that need browser scripts to replace them. Render the
 // already-resolved learning route once more as a complete, hydratable string.
 if((path==="/learn"||path==="/teacher")&&html.includes("<!--$?-->")){
  const settled=renderToString(tree);
  if(settled.includes("<!--$!-->")||settled.includes("<!--$?-->"))
   throw Error("Learning route could not be rendered without streamed segments: "+locale+" "+path);
  return settled;
 }
 return html;
}
