type Opening="idle"|"dialing"|"answered"|"active";

// A transport handoff can enter connecting again even without a rejoining flag.
export function nextOpening(previous:Opening,state:string,rejoining:boolean):Opening{
 if(["idle","ending","reporting","ended","error"].includes(state))return "idle";
 if(rejoining||previous==="active")return "active";
 if(state==="connecting"||state==="requesting-mic")return previous==="answered"?"active":"dialing";
 if(state==="listening"||state==="speaking")return previous==="dialing"?"answered":"active";
 return previous==="answered"?"active":previous;
}
