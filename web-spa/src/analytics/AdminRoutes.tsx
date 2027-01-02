// Keep private route dependencies out of the public app's startup preload map.
import {lazy} from "react";
import {AppChrome} from "../components/AppChrome";

const UsageDashboardPage=lazy(()=>import("./UsageDashboardPage"));
const CharacterVoiceAdminPage=lazy(()=>import("./CharacterVoiceAdminPage"));
const PromptInspectorPage=lazy(()=>import("./PromptInspectorPage"));
const FeedbackInboxPage=lazy(()=>import("./FeedbackInboxPage"));
const PhonemeLabPage=lazy(()=>import("./PhonemeLabPage"));
const pages={
 dashboard:UsageDashboardPage,voices:CharacterVoiceAdminPage,
 prompts:PromptInspectorPage,feedback:FeedbackInboxPage,phonemes:PhonemeLabPage
};

export default function AdminRoutes({page}:{page:keyof typeof pages}){
 const Page=pages[page];
 return <AppChrome product="briefing"><Page/></AppChrome>;
}
