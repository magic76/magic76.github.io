import {createShareCanvas,drawWrappedText} from "../lib/shareCardCanvas";

/** Share only the opening AI line, before the learner has contributed to the scene. */
export function buildNonsenseShareCard(headline:string,opening:string,zh:boolean){
 const {canvas,ctx}=createShareCanvas("news");
 ctx.fillStyle="#ffba79";ctx.font="800 46px system-ui, sans-serif";
 ctx.fillText(zh?"荒謬新聞 · FICTION":"ABSURD NEWS · FICTION",70,224,940);
 ctx.fillStyle="#ffffff";ctx.font="800 68px system-ui, sans-serif";
 drawWrappedText(ctx,headline,70,330,940,82,4);
 ctx.fillStyle="#ffba79";ctx.fillRect(70,625,940,3);
 ctx.font="600 34px system-ui, sans-serif";ctx.fillText(zh?"主播開場":"AI NEWS ANCHOR",70,685);
 ctx.fillStyle="#fff";ctx.font="500 43px system-ui, sans-serif";
 drawWrappedText(ctx,opening,70,760,940,55,7);
 ctx.fillStyle="#ffba79";ctx.font="600 29px system-ui, sans-serif";
 drawWrappedText(ctx,zh?"AI 即興虛構創作，並非真實新聞。":"AI-generated fiction, not real news.",70,1192,940,36,2);
 return canvas;
}
