export type CanvasNode={
 id:string;kind:string;x:number;y:number;size:number;color:string;rotation:number;motion:string;text:string;
 strokes?:{d:string;fill?:string;color?:string;width?:number}[];
 expression?:string;pose?:string;hair?:string;outfit?:string;opacity?:number;
};
export type CanvasCamera={x:number;y:number;zoom:number};
export type CanvasScene={title:string;background:string;nodes:readonly CanvasNode[];camera?:CanvasCamera};
export type CanvasAnimation={effect:string;id?:string;duration:number;from?:CanvasNode;fromCamera?:CanvasCamera};
export type CanvasFrame={scene:CanvasScene;duration:number;animations:readonly CanvasAnimation[]};
export const KINDS:readonly string[];
export const CANVAS_TOOL:string;
export const EMPTY_SCENE:CanvasScene;
export const CANVAS_TOOLS:Array<{functionDeclarations:Array<Record<string,unknown>>}>;
export const CANVAS_POLICY:string;
export function applyCanvasPatch(scene:CanvasScene,args:unknown):CanvasScene|null;
export function compileCanvasCommand(scene:CanvasScene,args:unknown,report?:(issue:string)=>void):CanvasFrame[]|null;

export const CAFE_SCENE:CanvasScene;
export const CAFE_TOOLS:Array<{functionDeclarations:Array<Record<string,unknown>>}>;
export const CAFE_POLICY:string;
export function compileCafeCommand(scene:CanvasScene,args:unknown,report?:(issue:string)=>void):CanvasFrame[]|null;
export function cafeSummary(scene:CanvasScene):{items:string[];mood:string};
