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

/** Compact quiz display keeps the three examples and six semantic slots.
 * Pizza has a 12-beat subtitle track; hardly preserves its six quiz slots
 * before the separate 15-beat dialogue track. New scenes append their extra turns. */
export function storyQuickQuizLines(id:string,lines?:string[]):string[]|undefined{
 if(id==="get"&&lines?.length===12)return [0,1,3,6,9,11].map(index=>lines[index]);
 if(id==="wake-up"&&lines)return lines.slice(0,8);
 if(lines&&lines.length>6)return lines.slice(0,6);
 return lines;
}
