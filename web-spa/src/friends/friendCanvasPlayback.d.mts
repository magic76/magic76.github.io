import type {CanvasFrame,CanvasScene} from "./friendCanvasProtocol.mjs";
export function createCanvasPlayback(show:(frame:CanvasFrame)=>void):{
 play(frames:readonly CanvasFrame[]):void;
 cancel():void;
};

export type CanvasReviewJob={key:string;settleAt:number;round:number};
export function canvasReviewKey(scene:CanvasScene):string;
export function createCanvasReview():{
 queue(before:CanvasScene,after:CanvasScene,settleAt:number):void;
 completeTurn():CanvasReviewJob|null;
 isCurrent(job:CanvasReviewJob):boolean;
 finish(job:CanvasReviewJob,sent:boolean):boolean;
 cancel():void;
};
