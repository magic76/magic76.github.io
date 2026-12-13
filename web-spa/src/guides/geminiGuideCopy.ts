import localized from "./geminiGuideLocales.json";
import type {GuideContent} from "./catalog";
import {normalizeUiLocale} from "../i18n/localeCatalog";

type Localized = {headline:string;description:string;intro:string;bullets:string[];
 sections:{heading:string;paragraphs:string[];alt?:string}[];
 faq:GuideContent["faq"];ui:typeof localized.ja.ui};
const translations:Readonly<Record<string,Localized>>=localized;

/** Translate content only; reuse the original verified links and image geometry. */
export function localizedGeminiGuide(base:GuideContent,language:string){
 const translation=translations[normalizeUiLocale(language)||"zh-TW"];
 if(!translation)return null;
 const {ui,headline,description,intro,bullets,faq}=translation;
 const sampleCopy:Record<number,[string,string]>={0:[ui.studioLabel,ui.studioNote],5:[ui.pricingLabel,ui.pricingNote],6:[ui.troubleLabel,ui.troubleNote]};
 const guide:GuideContent={...base,title:headline+" | Koolo",label:"Gemini API Key",headline,description,intro,bullets,faq,cta:ui.cta,secondary:ui.secondary,
  sections:base.sections.map((section,index)=>{
   const translated=translation.sections[index],sample=sampleCopy[index];
   return {heading:translated.heading,paragraphs:translated.paragraphs,
    ...(section.image?{image:{...section.image,alt:translated.alt||section.image.alt}}:{}),
    ...(section.sample&&sample?{sample:{...section.sample,label:sample[0],note:sample[1]}}:{})};
  })};
 return {guide,ui};
}
