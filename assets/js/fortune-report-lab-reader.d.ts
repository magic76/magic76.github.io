export function createReader(options:{
 node:(id:string)=>HTMLElement;
 text:(id:string,value:string)=>void;
 reportEl:HTMLElement;
 chooser:HTMLElement;
 ELS:string[];
 COLORS:string[];
 say:(message:string)=>void;
}):{readerGo(index:number):void;readerStep(delta:number):void;readerResize():void;showPersonalBook(book:{facts:Record<string,unknown>;chapters:Record<string,string>;titles?:string[];missingChartFacts?:boolean},customer?:boolean):void;jumpExtendedPage():void};
