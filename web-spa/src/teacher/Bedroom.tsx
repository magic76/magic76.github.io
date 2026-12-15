import type {RoomProps} from "./Room";
import {useEffect, useState} from "react";
import BedroomScene from "./BedroomScene";
import {bedroomCommand} from "./bedroomCommand";

export default function Bedroom({turns,compact,draft}: RoomProps) {
  const [room,setRoom] = useState({open:false, light:true, noun:""});
  const [collapsed,setCollapsed] = useState(false);
  const last = turns.at(-1);
  const input = draft || last?.input;
  useEffect(() => {
    const action = bedroomCommand(input);
    if (!action) return;
    const apply = () => setRoom(previous => ({...previous,noun:"",...action}));
    if (!draft) { apply(); return; }
    const timer = window.setTimeout(apply,300);
    return () => window.clearTimeout(timer);
  }, [input,draft,turns.length]);
  const hint = room.noun || (!room.open && room.light ? "Open the window" :
    room.open && room.light ? "Turn off the lamp" : room.open ? "Close the window" : "Turn on the lamp");
  return <div className="br-practice" hidden={compact}>
    <button type="button" aria-expanded={!collapsed} onClick={()=>setCollapsed(!collapsed)}>
      <span aria-live="polite">{hint}</span><span aria-hidden="true">{collapsed ? "+" : "−"}</span>
    </button>
    {!collapsed && <BedroomScene open={room.open} light={room.light} onPick={item=>{
      setRoom(prev => ({...prev, noun:item==="book"||item==="pillow"?item:"",
        open:item==="window"?!prev.open:prev.open, light:item==="lamp"?!prev.light:prev.light}));
    }}/>}
  </div>;
}
