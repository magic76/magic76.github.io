import {readFileSync} from "node:fs";
const dir="assets/js/";
const read=(name)=>readFileSync(dir+name,"utf8").replace(/^import .*;\n/gm,"").replace(/^export /gm,"");
export const readFortuneLabDependencies=()=>["fortune-report-lab-bazi-samples.js","fortune-report-lab-tarot-sample.js","fortune-report-lab-vedic-sample.js","fortune-book-visuals.js"].map(read).join("\n");
export const readFortuneLabSource=()=>[readFortuneLabDependencies(),read("fortune-report-lab-reader.js"),read("fortune-report-lab.js")].join("\n");
