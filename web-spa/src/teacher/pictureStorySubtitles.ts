import {normalizeUiLocale} from "../i18n/localeCatalog";

type Subtitles=Record<string,string[]>;
const loaders:Record<string,()=>Promise<{default:Subtitles}>>={
 "ja":()=>import("./storySubtitles/ja.json"),
 "ko":()=>import("./storySubtitles/ko.json"),
 "vi":()=>import("./storySubtitles/vi.json"),
 "es":()=>import("./storySubtitles/es.json"),
 "pt-BR":()=>import("./storySubtitles/pt-BR.json"),
 "de":()=>import("./storySubtitles/de.json"),
 "fr":()=>import("./storySubtitles/fr.json"),
 "id":()=>import("./storySubtitles/id.json"),
 "th":()=>import("./storySubtitles/th.json"),
 "zh-CN":()=>import("./storySubtitles/zh-CN.json"),
};
const pending=new Map<string,Promise<Subtitles>>();
export function loadStorySubtitles(locale:string):Promise<Subtitles>|null{
 const key=normalizeUiLocale(locale);
 if(!key||!Object.hasOwn(loaders,key))return null;
 const cached=pending.get(key);
 if(cached)return cached;
 const request=loaders[key]().then(module=>module.default).catch(()=>{
  return {};
 });
 pending.set(key,request);
 return request;
}
