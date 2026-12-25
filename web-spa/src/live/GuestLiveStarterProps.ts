import type {AccountSession} from "../lib/accountSession";
import type {GuestTrialConfig,GuestTrialGrant,GuestTeacherVisualMode,GuestWordGame} from "../lib/guestTrial";
import type {fetchPaidVoiceStatus} from "../lib/paidVoice";

export type WidgetApi={
 render:(el:HTMLElement,options:{sitekey:string;action:string;language:string;callback:(token:string)=>void;"expired-callback":()=>void;"error-callback":()=>void})=>string;
 remove:(id:string)=>void;
};
export type PreparedGuestAccess={account:AccountSession;config:GuestTrialConfig;paid:Awaited<ReturnType<typeof fetchPaidVoiceStatus>>};
export type GuestLiveStarterProps={onGrant:(grant:GuestTrialGrant)=>Promise<void>;role:"teacher"|"friend";precall?:boolean;focusStartOnVerified?:boolean;linksInNewTab?:boolean;friendMemory?:boolean;learningFeedback?:boolean;teacherVisual?:GuestTeacherVisualMode;teacherAuxiliary?:boolean;allowPaid?:boolean;memberOnly?:boolean;preparedAccess?:PreparedGuestAccess;wordGame?:GuestWordGame;startLabel?:string;autoStart?:(()=>boolean)&{intent?:()=>boolean};confirmStart?:boolean;onTextFallback?:()=>void;friendName?:string};
