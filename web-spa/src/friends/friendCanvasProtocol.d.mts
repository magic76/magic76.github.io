export type CanvasNode={id:string;kind:string;x:number;y:number;size:number;color:string;rotation:number;motion:string;text:string};
export type CanvasScene={title:string;background:string;nodes:readonly CanvasNode[]};
export const CANVAS_TOOL:string;
export const EMPTY_SCENE:CanvasScene;
export const CANVAS_TOOLS:Array<{functionDeclarations:Array<Record<string,unknown>>}>;
export const CANVAS_POLICY:string;
export function applyCanvasPatch(scene:CanvasScene,args:unknown):CanvasScene|null;
