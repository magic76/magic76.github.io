const playerPaths={
 previous:"M5 5v14 M19 5 8 12l11 7z",
 next:"M19 5v14 M5 5l11 7-11 7z",
 replay:"M4 10a8 8 0 1 1 1 7 M4 4v6h6",
 play:"M7 4l12 8-12 8z",
 pause:"M8 5v14 M16 5v14",
 expand:"M4 9V4h5 M15 4h5v5 M20 15v5h-5 M9 20H4v-5",
 shrink:"M9 4v5H4 M20 9h-5V4 M15 20v-5h5 M4 15h5v5",
 more:"M5 12h.1 M12 12h.1 M19 12h.1"
};

export type DuckPlayerIconName=keyof typeof playerPaths;

export function DuckPlayerIcon({name}:{name:DuckPlayerIconName}){
 return <svg aria-hidden="true" width="22" height="22" viewBox="0 0 24 24" fill={name==="play"?"currentColor":"none"} stroke="currentColor" strokeWidth={name==="more"||name==="pause"?3.5:2} strokeLinecap="round" strokeLinejoin="round"><path d={playerPaths[name]}/></svg>;
}

export function DuckReadingIcon(){
 return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" aria-hidden="true"><path d="M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1Zm0 0v15"/></svg>;
}
