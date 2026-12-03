import type {CanvasFrame} from "./friendCanvasProtocol.mjs";
export function createCanvasPlayback(show:(frame:CanvasFrame)=>void):{
 play(frames:readonly CanvasFrame[]):void;
 cancel():void;
};
