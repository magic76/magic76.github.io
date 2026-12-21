// Keep private route dependencies out of the public app's startup preload map.
import {lazy} from "react";
import {Navigate,Route,Routes} from "react-router-dom";
import {AppChrome} from "../components/AppChrome";

const UsageDashboardPage=lazy(()=>import("./UsageDashboardPage"));
const CharacterVoiceAdminPage=lazy(()=>import("./CharacterVoiceAdminPage"));
const PromptInspectorPage=lazy(()=>import("./PromptInspectorPage"));
const FeedbackInboxPage=lazy(()=>import("./FeedbackInboxPage"));

export default function AdminRoutes(){
 return <AppChrome product="briefing"><Routes>
  <Route index element={<UsageDashboardPage/>}/>
  <Route path="voices" element={<CharacterVoiceAdminPage/>}/>
  <Route path="prompts" element={<PromptInspectorPage/>}/>
  <Route path="feedback" element={<FeedbackInboxPage/>}/>
  <Route path="*" element={<Navigate to="/" replace/>}/>
 </Routes></AppChrome>;
}
