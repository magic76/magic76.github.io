import type {RefObject} from "react";
import {useTranslation} from "react-i18next";

type Props={starting:boolean;auto:boolean;verify:boolean;proof:string;host:RefObject<HTMLDivElement|null>;button:RefObject<HTMLButtonElement|null>;label?:string;start:()=>Promise<void>};

/** Inline controls for the signed-in, free direct teacher path. */
export function FreeDirectVoiceEntry({starting,auto,verify,proof,host,button,label,start}:Props){
 const {t}=useTranslation(["common","voice"]);
 const connecting=<p className="guest-call-connecting" role="status" aria-live="polite">{t("guestTrial.connecting")}</p>;
 if(starting)return connecting;
 return <>
  {verify&&<><div ref={host} aria-label="Turnstile verification"/>
   <p className="guest-call-connecting" role="status">{t(proof?"voice:friendLive.preCallVerified":"voice:friendLive.preCallWaiting")}</p></>}
  {auto?(!verify||proof)&&connecting:
   <button ref={button} type="button" className="btn" disabled={verify&&!proof} onClick={()=>void start()}>{label??t("guestTrial.start")}</button>}
 </>;
}
