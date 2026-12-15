import {isLearningLanguageEntry} from "./onboarding/learningLanguagePreference";
import{Navigate,Route,Routes,useLocation,useParams}from"react-router-dom";
import {useAndroidBackNavigation} from "./runtime/androidBack";
import{isFortuneDomain}from"./lib/fortuneDomain";
import{useFortuneDomainRedirect}from"./lib/useFortuneDomainRedirect";
import{Activity,useEffect,useLayoutEffect,use,lazy as reactLazy,Suspense,type ReactNode}from"react";
import{clearStudyQuestion,isStudyQuestionSource,readStudyQuestion}from"./teacher/studyQuestionHandoff";
import{useTranslation}from"react-i18next";
import{uiLocaleFailedToLoad,loadUiNamespace,pendingProductCatalogs,warmProductCatalogs,usesSharedBaseCatalogs,type RouteNamespace}from"./i18n";
import{routePrefetchPlan,scheduleRoutePrefetch}from"./runtime/routePrefetch";
// The same lazy loader serves navigation and speculation. A background failure
// must not poison the loader before the user actually visits the page.
type LazyComponent=Awaited<ReturnType<Parameters<typeof reactLazy>[0]>>["default"];
function lazy<T extends LazyComponent>(load:()=>Promise<{default:T}>){
 let pending:Promise<{default:T}>|undefined;
 const preload=()=>pending??=(load().catch(error=>{pending=undefined;throw error}));
 return Object.assign(reactLazy(preload),{preload});
}
// Route catalogs load with the route chunk so the page never renders raw keys.
const withNamespace=<T,>(namespaces:RouteNamespace|RouteNamespace[],module:Promise<T>)=>Promise.all([module,...[namespaces].flat().map(loadUiNamespace)]).then(([m])=>m as T);
import{trackAppOpen,trackPageView}from"./analytics/usage";
import{GlobalNav}from"./components/AppChrome";
import{KooloLoader}from"./components/KooloLoader";
import{portalSectionForRoute}from"./pages/crewNavigation";
import{RouteErrorBoundary}from"./components/RouteErrorBoundary";
import{OptionalWidgetBoundary}from"./components/OptionalWidgetBoundary";
import{GameRouteMonitor,GameRouteReady,VoiceRouteReady}from"./analytics/gameRouteDiagnostics";
import{AppChrome}from"./components/AppChrome";


const CrewUpdateNotice=lazy(()=>import("./components/CrewUpdateNotice").then(m=>({default:m.CrewUpdateNotice})));
const CrewInstallNudge=lazy(()=>import("./components/CrewInstallEntry").then(m=>({default:m.CrewInstallNudge})));
const CyberOrbPage=lazy(()=>import("./pages/CyberOrbPage").then(m=>({default:m.CyberOrbPage})));

const FeedbackPage=lazy(()=>withNamespace("feedback",import("./pages/FeedbackPage")).then(m=>({default:m.FeedbackPage})));
const PurchaseInfoPage=lazy(()=>import("./pages/PurchaseSupportPage").then(m=>({default:m.PurchaseInfoPage})));const PurchaseOrdersPage=lazy(()=>import("./pages/PurchaseSupportPage").then(m=>({default:m.PurchaseOrdersPage})));
const PrivacyPage=lazy(()=>withNamespace("feedback",import("./pages/PrivacyPage")).then(m=>({default:m.PrivacyPage})));const SettingsPage=lazy(()=>import("./pages/SettingsPage").then(m=>({default:m.SettingsPage})));
const TeacherFortunePage=lazy(()=>import("./teacher/TeacherFortunePage").then(m=>({default:m.TeacherFortunePage})));const TeacherLayout=lazy(()=>import("./teacher/TeacherLayout").then(m=>({default:m.TeacherLayout})));const PracticePage=lazy(()=>withNamespace("lesson",import("./teacher/PracticePage")).then(m=>({default:m.PracticePage})));const VocabularyPage=lazy(()=>import("./teacher/VocabularyPage").then(m=>({default:m.VocabularyPage})));const CoursePage=lazy(()=>withNamespace("lesson",import("./teacher/CoursePage")).then(m=>({default:m.CoursePage})));const PronunciationPage=lazy(()=>withNamespace(["lesson","voice"],import("./teacher/PronunciationPage")).then(m=>({default:m.PronunciationPage})));const TextbookPage=lazy(()=>withNamespace(["lesson","voice"],import("./teacher/TextbookPage")).then(m=>({default:m.TextbookPage})));const PhrasebookPage=lazy(()=>import("./teacher/PhrasebookPage").then(m=>({default:m.PhrasebookPage})));const ReportsPage=lazy(()=>import("./teacher/ReportsPage").then(m=>({default:m.ReportsPage})));const ReadingLibraryPage=lazy(()=>import("./teacher/ReadingLibraryPage").then(m=>({default:m.ReadingLibraryPage})));const TeacherLivePage=lazy(()=>withNamespace(["lesson","voice"],import("./teacher/TeacherLiveEntry")).then(m=>({default:m.TeacherLivePage})));
const EnglishAssessmentPage=lazy(()=>withNamespace("voice",import("./teacher/EnglishAssessmentPage")));
const SyncTeacherPage=lazy(()=>withNamespace("voice",import("./teacher/SyncTeacherPage")).then(m=>({default:m.SyncTeacherPage})));
const TeacherBoardPage=lazy(()=>withNamespace("voice",import("./teacher/TeacherBoardPage")).then(m=>({default:m.TeacherBoardPage})));
const StudentMemoryPage=lazy(()=>import("./teacher/StudentMemoryPage").then(m=>({default:m.StudentMemoryPage})));
const StoryLayout=lazy(()=>import("./story/StoryLayout").then(m=>({default:m.StoryLayout})));const StoryShelfPage=lazy(()=>import("./story/ShelfPage").then(m=>({default:m.StoryShelfPage})));const StoryMyPage=lazy(()=>import("./story/MyPage").then(m=>({default:m.StoryMyPage})));const StoryCreatePage=lazy(()=>import("./story/CreatePage").then(m=>({default:m.StoryCreatePage})));const StoryReaderPage=lazy(()=>import("./story/ReaderPage").then(m=>({default:m.StoryReaderPage})));const StoryEditorPage=lazy(()=>import("./story/EditorPage").then(m=>({default:m.StoryEditorPage})));const PhysicalBookPage=lazy(()=>import("./story/PhysicalBookPage").then(m=>({default:m.PhysicalBookPage})));const StoryLivePage=lazy(()=>withNamespace("voice",import("./story/LivePage")).then(m=>({default:m.StoryLivePage})));
const FortuneLayout=lazy(()=>import("./fortune/FortuneLayout").then(m=>({default:m.FortuneLayout})));const FortuneHomePage=lazy(()=>import("./fortune/HomePage").then(m=>({default:m.FortuneHomePage})));const FortuneHistoryPage=lazy(()=>import("./fortune/HistoryPage").then(m=>({default:m.FortuneHistoryPage})));const FortunePurchasedReportsPage=lazy(()=>import("./fortune/PurchasedReportsPage").then(m=>({default:m.FortunePurchasedReportsPage})));const FortunePurchasedReportDetailPage=lazy(()=>import("./fortune/PurchasedReportsPage").then(m=>({default:m.FortunePurchasedReportDetailPage})));const FortunePremiumPage=lazy(()=>import("./fortune/FortunePremiumPage").then(m=>({default:m.FortunePremiumPage})));const FortuneReadingPage=lazy(()=>import("./fortune/ReadingPage").then(m=>({default:m.FortuneReadingPage})));const FortuneLivePage=lazy(()=>withNamespace("voice",import("./fortune/LivePage")).then(m=>({default:m.FortuneLivePage})));
const PromptInspectorPage=lazy(()=>import("./analytics/PromptInspectorPage").then(m=>({default:m.PromptInspectorPage})));
const CharacterVoiceAdminPage=lazy(()=>import("./analytics/CharacterVoiceAdminPage").then(m=>({default:m.CharacterVoiceAdminPage})));
const UsageDashboardPage=lazy(()=>import("./analytics/UsageDashboardPage").then(m=>({default:m.UsageDashboardPage})));
const FeedbackInboxPage=lazy(()=>import("./analytics/FeedbackInboxPage").then(m=>({default:m.FeedbackInboxPage})));
const AccountPage=lazy(()=>withNamespace("voice",import("./pages/AccountPage")).then(m=>({default:m.AccountPage})));const VoiceCreditsPage=lazy(()=>import("./pages/VoiceCreditsPage").then(m=>({default:m.VoiceCreditsPage})));


const FriendsPage=lazy(()=>import("./friends/FriendsPage").then(m=>({default:m.FriendsPage})));const FriendLivePage=lazy(()=>withNamespace(["voice","homePhoto"],import("./friends/FriendLivePage")).then(m=>({default:m.FriendLivePage})));const FriendGomokuPage=lazy(()=>withNamespace("games",import("./games/FriendGomokuPage")).then(m=>({default:m.FriendGomokuPage})));
const CrewPlayHubPage=lazy(()=>import("./games/CrewPlayHubPage").then(m=>({default:m.CrewPlayHubPage})));
const CrewPlayGamePage=lazy(()=>withNamespace("games",import("./games/CrewPlayGamePage")).then(m=>({default:m.CrewPlayGamePage})));
const NumberGamePage=lazy(()=>withNamespace("games",import("./games/NumberGamePage")).then(m=>({default:m.NumberGamePage})));
const CrazyCourtPage=lazy(()=>import("./games/CrazyCourtPage").then(m=>({default:m.CrazyCourtPage})));
const NonsenseLiveNewsPage=lazy(()=>import("./games/NonsenseLiveNewsPage").then(m=>({default:m.NonsenseLiveNewsPage})));
const NewsPage=lazy(()=>import("./news/NewsPage"));
const BriefingPage=lazy(()=>import("./briefing/BriefingPage").then(m=>({default:m.BriefingPage})));
const BriefingDetailPage=lazy(()=>import("./briefing/BriefingDetailPage").then(m=>({default:m.BriefingDetailPage})));
const BriefingBoardPage=lazy(()=>import("./briefing/BriefingBoardPage").then(m=>({default:m.BriefingBoardPage})));
const ShortsProfilePage=lazy(()=>import("./teacher/ShortsProfilePage").then(m=>({default:m.ShortsProfilePage})));
const ShortsPage=lazy(()=>import("./teacher/ShortsPage").then(m=>({default:m.ShortsPage})));
const MatePage=lazy(()=>withNamespace("mate",import("./mate/MatePage")).then(m=>({default:m.MatePage})));

const LiveTranslationPage=lazy(()=>withNamespace("voice",import("./translation/LiveTranslationPage")).then(m=>({default:m.LiveTranslationPage})));
const AiTalkLab=lazy(()=>withNamespace("lesson",import("./labs/AiTalkLab")).then(m=>({default:m.AiTalkLab})));
const SandboxLab=lazy(()=>import("./sandbox/SandboxLab").then(m=>({default:m.SandboxLab})));
const BooksPage=lazy(()=>import("./books/BooksPage"));
const OnboardingGate=lazy(()=>import("./onboarding/OnboardingGate").then(m=>({default:m.OnboardingGate})));
const EnglishPronunciationPracticePage=lazy(()=>import("./teacher/EnglishPronunciationPracticePage").then(m=>({default:m.EnglishPronunciationPracticePage})));
const EnglishLookupToolsPage=lazy(()=>import("./teacher/EnglishLookupToolsPage").then(m=>({default:m.EnglishLookupToolsPage})));
const WorkplaceEnglishPage=lazy(()=>import("./teacher/WorkplaceEnglishPage").then(m=>({default:m.WorkplaceEnglishPage})));
const EnglishLevelCheckPage=lazy(()=>import("./teacher/EnglishLevelCheckPage").then(m=>({default:m.EnglishLevelCheckPage})));
const MixedQuizPage=lazy(()=>import("./teacher/MixedQuizPage").then(m=>({default:m.MixedQuizPage})));
const IrregularVerbsPage=lazy(()=>import("./teacher/IrregularVerbsPage").then(m=>({default:m.IrregularVerbsPage})));
const ChineseLessonsPage=lazy(()=>import("./teacher/ChineseLessonsPage").then(m=>({default:m.ChineseLessonsPage})));
const JapaneseLessonsPage=lazy(()=>import("./teacher/JapaneseLessonsPage").then(m=>({default:m.JapaneseLessonsPage})));
const EnglishScenariosPage=lazy(()=>import("./teacher/EnglishScenariosPage").then(m=>({default:m.EnglishScenariosPage})));
const ConfusingWordsPage=lazy(()=>import("./teacher/ConfusingWordsPage").then(m=>({default:m.ConfusingWordsPage})));
const LearningMaterialGate=lazy(()=>import("./teacher/LearningMaterialGate").then(m=>({default:m.LearningMaterialGate})));
const LearningLanguageGate=lazy(()=>import("./onboarding/LearningLanguageGate").then(m=>({default:m.LearningLanguageGate})));
const AdventurePage=lazy(()=>import("./pages/AdventurePage"));
const ChatSectionPage=lazy(()=>import("./pages/ChatSectionPage"));
const CustomFriendsPage=lazy(()=>withNamespace("voice",import("./souls/CustomFriendsPage")));
const LearnSectionPage=lazy(()=>withNamespace("lesson",import("./pages/LearnSectionPage")));
const LearningPlanPage=lazy(()=>import("./pages/LearningPlanPage"));
const ExploreSectionPage=lazy(()=>import("./pages/ExploreSectionPage"));
const FeaturesLandingPage=lazy(()=>import("./pages/FeaturesLandingPage"));
const VoicePortalPage=lazy(()=>withNamespace("homePhoto",import("./pages/VoicePortalPage")));
const MeSectionPage=lazy(()=>import("./pages/MeSectionPage"));
const GuidePage=lazy(()=>import("./guides/GuidePage").then(m=>({default:m.GuidePage})));
export const preloadInitialHome=VoicePortalPage.preload;

// Only public entry routes are eligible. Keep the current route's existing
// catalog gate and lazy chunk as the single source of loading truth.
const routeWarmers:Record<string,()=>Promise<unknown>>={
 "/":preloadInitialHome,
 "/portal":VoicePortalPage.preload,
 "/learn":LearnSectionPage.preload,
 "/chat":ChatSectionPage.preload,
 "/adventure":AdventurePage.preload,
 "/explore":ExploreSectionPage.preload,
 "/me":MeSectionPage.preload,
 "/teacher/live":TeacherLivePage.preload,
 "/teacher/pronunciation":()=>Promise.all([TeacherLayout.preload(),PronunciationPage.preload()]),
 "/friend/live":()=>Promise.all([warmProductCatalogs(),FriendLivePage.preload()]),
 "/lab/ai-talk":()=>Promise.all([warmProductCatalogs(),AiTalkLab.preload()]),
 "/games":()=>Promise.all([warmProductCatalogs(),CrewPlayHubPage.preload()]),
 "/explore/translate":()=>Promise.all([warmProductCatalogs(),LiveTranslationPage.preload()]),
 "/fortune":()=>Promise.all([warmProductCatalogs(),FortuneLayout.preload(),FortuneHomePage.preload()])
};
function RoutePrefetch({pathname}:{pathname:string}){
 // This component is inside the route Suspense boundary; its layout effect
 // starts only when the route is committed and is cleaned up when hidden.
 useLayoutEffect(()=>scheduleRoutePrefetch(routePrefetchPlan(pathname).map(route=>routeWarmers[route])),[pathname]);
 return null;
}
// zh-TW is the canonical *unprefixed* locale; old prefixed bookmarks still work.
function ZhTwCanonicalRedirect(){
 const {pathname,search,hash,state}=useLocation();
 const canonical=pathname.replace(/^\/zh-TW(?=\/|$)/,"")||"/";
 return <Navigate to={{pathname:canonical==="/play"?"/games":canonical,search,hash}} replace state={state}/>;
}
// Keep old bookmarks working without mounting the retired role page.
function LegacyRoleRedirect({destination}:{destination?:"/learn"|"/chat"}){
 const location=useLocation();
 const target=destination??(new URLSearchParams(location.search).get("mode")==="friends"?"/chat":"/learn");
 return <Navigate to={target} replace state={location.state}/>;
}
function ChatPage(){
 const location=useLocation();
 const directory=Boolean((location.state as {openFriendDirectory?:boolean}|null)?.openFriendDirectory);
 const custom=new URLSearchParams(location.search).get("custom")==="1";
 useEffect(()=>{if(directory||custom)window.scrollTo(0,0)},[directory,custom]);
 return custom?<CustomFriendsPage/>:directory?<FriendsPage/>:<ChatSectionPage/>;
}
function BriefingLegacyRedirect(){const {date="",id=""}=useParams();return <Navigate to={"/research/"+encodeURIComponent(date)+"/"+encodeURIComponent(id)} replace/>}
// Home/shared catalogs are ready before mount; other product catalogs are
// guaranteed before a non-home route renders, including deep links and SSG.
function ProductCatalogGate({children}:{children:ReactNode}){
 const pending=pendingProductCatalogs();
 if(pending)use(pending);
 return children;
}
function ProductCatalogGateForPath({pathname,children}:{pathname:string;children:ReactNode}){
 return usesSharedBaseCatalogs(pathname) ? children : <ProductCatalogGate>{children}</ProductCatalogGate>;
}
export function App(){const {t}=useTranslation("common");useEffect(()=>{trackAppOpen()},[]);const location=useLocation(),{pathname,search}=location;useEffect(()=>{trackPageView(pathname)},[pathname]);useAndroidBackNavigation();
 const study=readStudyQuestion(location),sourcePath=study?.origin.pathname??pathname,sourceLocation=study?.origin??(isStudyQuestionSource(pathname)?location:undefined);
 useEffect(()=>{if(!study)clearStudyQuestion()},[location.key,study]);
 const portalPreview=true;
 const fortuneDestination=useFortuneDomainRedirect(pathname);
 useEffect(()=>{
  // Remember the last opened play/friend destination locally; never persist speech or messages.
  const game=/^\/games\/(friend-gomoku|connect4|reversi|1a2b|number-bomb|memory|taboo|crazy-court)$/.test(pathname);
  const friendId=pathname==="/friend/live"?new URLSearchParams(search).get("id"):null;
  if(!game&&!(friendId&&/^[a-z0-9-]{1,32}$/.test(friendId)))return;
  try{localStorage.setItem("crew_home_last_activity_v1",JSON.stringify({path:pathname,friendId:friendId||undefined,at:Date.now()}))}catch{/* Optional navigation history. */}
 },[pathname,search]);if(fortuneDestination)return null;const active=portalSectionForRoute(pathname,search);const privateBoardRoute=pathname.startsWith("/circle");return <>{uiLocaleFailedToLoad&&<div className="crew-locale-error" role="alert">{t("language.loadError")}</div>}<Activity mode={study?"hidden":"visible"}><RouteErrorBoundary key={sourcePath}><GameRouteMonitor pathname={sourcePath}><Suspense fallback={<KooloLoader label={t("loading")}/>}><ProductCatalogGateForPath pathname={sourcePath}><Routes location={sourceLocation}>
<Route path="/" element={<VoicePortalPage/>}/>
<Route path="/adventure" element={<AppChrome product="home"><AdventurePage/></AppChrome>}/>
 <Route path="/chat" element={<AppChrome product="home"><ChatPage/></AppChrome>}/>
<Route path="/explore" element={<AppChrome product="home"><ExploreSectionPage/></AppChrome>}/>
<Route path="/features" element={<FeaturesLandingPage/>}/>
<Route path="/portal" element={<VoicePortalPage/>}/>
<Route path="/explore/translate" element={<LiveTranslationPage/>}/>
<Route path="/discover" element={<Navigate to="/explore" replace/>}/>
 <Route path="/mate" element={<AppChrome product="home"><MatePage/></AppChrome>}/>
<Route path="/town" element={<Navigate to="/explore" replace/>}/>
<Route path="/magic" element={<Navigate to="/explore" replace/>}/>
 <Route path="/souls" element={<Navigate to="/" replace/>}/>
<Route path="/learn" element={<AppChrome product="teacher"><LearnSectionPage/></AppChrome>}/>
<Route path="/learn/plan" element={<AppChrome product="teacher"><LearningPlanPage/></AppChrome>}/>
<Route path="/me" element={<AppChrome product="settings"><MeSectionPage/></AppChrome>}/>
<Route path="/news" element={<AppChrome product="teacher"><NewsPage/></AppChrome>}/>
<Route path="/research" element={<AppChrome product="briefing"><BriefingPage/></AppChrome>}/>
<Route path="/research/board" element={<AppChrome product="briefing"><BriefingBoardPage/></AppChrome>}/>
<Route path="/research/:date/:id" element={<AppChrome product="briefing"><BriefingDetailPage/></AppChrome>}/>
{/* Keep old research bookmarks alive during the switch. */}
<Route path="/briefing" element={<Navigate to="/research" replace/>}/>
<Route path="/briefing/board" element={<Navigate to="/research/board" replace/>}/>
<Route path="/briefing/:date/:id" element={<BriefingLegacyRedirect/>}/>
<Route path="/orb" element={<AppChrome product="home"><CyberOrbPage/></AppChrome>}/>
<Route path="/try" element={<LegacyRoleRedirect destination="/learn"/>}/>
<Route path="/teacher/roles" element={<LegacyRoleRedirect/>}/>
<Route path="/settings" element={<AppChrome product="settings"><SettingsPage/></AppChrome>}/>
<Route path="/account" element={<AppChrome product="settings"><AccountPage/></AppChrome>}/>
<Route path="/me/voice-credits" element={<AppChrome product="settings"><VoiceCreditsPage/></AppChrome>}/>
<Route path="/feedback" element={<AppChrome product="settings"><FeedbackPage/></AppChrome>}/>
<Route path="/purchase-info" element={<AppChrome product="settings"><PurchaseInfoPage/></AppChrome>}/>
<Route path="/pricing" element={<Navigate to="/purchase-info" replace/>}/>
<Route path="/me/orders" element={<AppChrome product="settings"><PurchaseOrdersPage/></AppChrome>}/>
<Route path="/privacy" element={<AppChrome product="settings"><PrivacyPage/></AppChrome>}/>
<Route path="/guides/:slug" element={<AppChrome product="teacher"><GuidePage/></AppChrome>}/>
<Route path="/lab/ai-talk" element={<AiTalkLab/>}/>
<Route path="/sandbox-lab" element={<AppChrome product="briefing"><SandboxLab/></AppChrome>}/>
<Route path="/usage" element={<AppChrome product="briefing"><UsageDashboardPage/></AppChrome>}/>
<Route path="/usage/voices" element={<AppChrome product="briefing"><CharacterVoiceAdminPage/></AppChrome>}/>
 <Route path="/usage/prompts" element={<AppChrome product="briefing"><PromptInspectorPage/></AppChrome>}/>
<Route path="/usage/feedback" element={<AppChrome product="briefing"><FeedbackInboxPage/></AppChrome>}/>
<Route path="/teacher" element={<TeacherLayout/>}><Route index element={<PracticePage/>}/><Route path="practice" element={<PracticePage/>}/><Route path="fortune" element={<TeacherFortunePage/>}/><Route path="shorts" element={<ShortsPage/>}/><Route path="shorts/:friendId" element={<ShortsProfilePage/>}/><Route path="friends" element={<LegacyRoleRedirect destination="/chat"/>}/><Route path="learn" element={<Navigate to="/learn" replace/>}/><Route path="tutor" element={<LegacyRoleRedirect destination="/learn"/>}/><Route path="me" element={<Navigate to="/learn" replace/>}/><Route path="vocabulary" element={<LearningMaterialGate material="vocabulary"><VocabularyPage/></LearningMaterialGate>}/><Route path="course" element={<CoursePage/>}/><Route path="course/:slug" element={<CoursePage/>}/><Route path="pronunciation" element={<PronunciationPage/>}/><Route path="pronunciation-practice" element={<EnglishPronunciationPracticePage/>}/><Route path="textbook" element={<TextbookPage/>}/><Route path="phrasebook" element={<LearningMaterialGate material="phrasebook"><PhrasebookPage/></LearningMaterialGate>}/><Route path="reports" element={<ReportsPage/>}/><Route path="memory" element={<StudentMemoryPage/>}/><Route path="reading-library" element={<ReadingLibraryPage/>}/><Route path="confusing-words" element={<ConfusingWordsPage/>}/><Route path="confusing-words/:slug" element={<ConfusingWordsPage/>}/><Route path="irregular-verbs" element={<IrregularVerbsPage/>}/><Route path="level-check" element={<EnglishLevelCheckPage/>}/><Route path="workplace-english" element={<WorkplaceEnglishPage/>}/><Route path="english-games" element={<Navigate to="/teacher/vocabulary" replace/>}/><Route path="english-tools" element={<EnglishLookupToolsPage/>}/><Route path="chinese" element={<ChineseLessonsPage/>}/><Route path="chinese/:slug" element={<ChineseLessonsPage/>}/><Route path="japanese" element={<JapaneseLessonsPage/>}/><Route path="japanese/:slug" element={<JapaneseLessonsPage/>}/><Route path="scenarios" element={<EnglishScenariosPage/>}/><Route path="scenarios/:slug" element={<EnglishScenariosPage/>}/><Route path="mixed-quiz" element={<MixedQuizPage/>}/></Route>
<Route path="/circle" element={<BooksPage/>}/>
<Route path="/play" element={<Navigate to="/games" replace/>}/>
<Route path="/games" element={<AppChrome product="home"><GameRouteReady/><CrewPlayHubPage/></AppChrome>}/>
<Route path="/games/friend-gomoku" element={<AppChrome product="home"><GameRouteReady/><FriendGomokuPage/></AppChrome>}/>
<Route path="/games/gomoku" element={<Navigate to="/games/friend-gomoku" replace/>}/>
<Route path="/games/1a2b" element={<AppChrome product="home"><GameRouteReady/><NumberGamePage/></AppChrome>}/>
<Route path="/games/number-bomb" element={<Navigate to="/games" replace/>}/>
<Route path="/games/memory" element={<Navigate to="/games" replace/>}/>
<Route path="/games/taboo" element={<Navigate to="/games" replace/>}/>
<Route path="/games/crazy-court" element={<AppChrome product="home"><GameRouteReady/><CrazyCourtPage/></AppChrome>}/>
<Route path="/games/twenty-questions" element={<Navigate to="/games" replace/>}/>
<Route path="/games/mystery" element={<Navigate to="/games" replace/>}/>
<Route path="/games/werewolf" element={<Navigate to="/games" replace/>}/>
<Route path="/games/truth-news" element={<Navigate to="/games" replace/>}/>
 <Route path="/games/nonsense" element={<AppChrome product="home"><GameRouteReady/><NonsenseLiveNewsPage/></AppChrome>}/>
<Route path="/games/:gameId" element={<AppChrome product="home"><GameRouteReady/><CrewPlayGamePage/></AppChrome>}/>
<Route path="/timeline" element={<Navigate to="/explore" replace/>}/>
<Route path="/timeline/simulate" element={<Navigate to="/games" replace/>}/>
<Route path="/timeline/observe" element={<Navigate to="/games" replace/>}/>
<Route path="/timeline/observe/classic" element={<Navigate to="/games" replace/>}/>
 <Route path="/timeline/compare" element={<Navigate to="/explore" replace/>}/>
<Route path="/timeline/live" element={<Navigate to="/explore" replace/>}/>
<Route path="/teacher/board" element={<TeacherBoardPage/>}/><Route path="/teacher/sync/live" element={<SyncTeacherPage/>}/>
<Route path="/teacher/live" element={new URLSearchParams(search).get("intent")==="assessment"?<EnglishAssessmentPage/>:<TeacherLivePage/>}/><Route path="/friend/live" element={<FriendLivePage/>}/>
<Route path="/story" element={<StoryLayout/>}><Route index element={<StoryShelfPage/>}/><Route path="shelf" element={<StoryShelfPage/>}/><Route path="me" element={<StoryMyPage/>}/><Route path="create" element={<StoryCreatePage/>}/><Route path="edit/:id" element={<StoryEditorPage/>}/><Route path="physical" element={<PhysicalBookPage/>}/><Route path="physical/:id" element={<PhysicalBookPage/>}/><Route path="read/:id" element={<StoryReaderPage/>}/></Route>
<Route path="/story/live" element={<StoryLivePage/>}/>
<Route path="/fortune" element={<FortuneLayout/>}><Route index element={<FortuneHomePage/>}/><Route path="history" element={<FortuneHistoryPage/>}/><Route path="purchases" element={<FortunePurchasedReportsPage/>}/><Route path="ecpay/test" element={<Navigate to="/fortune" replace/>}/><Route path="purchases/:reportId" element={<FortunePurchasedReportDetailPage/>}/><Route path="reading" element={<FortuneReadingPage/>}/><Route path="premium" element={<FortunePremiumPage/>}/></Route>
<Route path="/fortune/live" element={<FortuneLivePage/>}/>
<Route path="/zh-TW/*" element={<ZhTwCanonicalRedirect/>}/>
<Route path="*" element={<Navigate to="/" replace/>}/>
</Routes><RoutePrefetch pathname={pathname}/>{/^\/teacher\/(?:live|pronunciation)\/*$/.test(pathname)&&<VoiceRouteReady/>}</ProductCatalogGateForPath></Suspense></GameRouteMonitor></RouteErrorBoundary></Activity>{study&&<RouteErrorBoundary key="study-question-call"><Suspense fallback={<KooloLoader label={t("loading")}/>}><ProductCatalogGateForPath pathname={pathname}><Routes><Route path="/teacher/live" element={<TeacherLivePage/>}/></Routes><VoiceRouteReady/></ProductCatalogGateForPath></Suspense></RouteErrorBoundary>}{!isFortuneDomain()&&!privateBoardRoute&&!/^\/features\/*$/.test(pathname)&&!pathname.endsWith("/live")&&pathname!=="/teacher/board"&&pathname!=="/lab/ai-talk"&&pathname!=="/lab/ai-talk/"&&!/^\/explore\/translate\/*$/.test(pathname)&&<GlobalNav active={active} mobileImmersive={false} portalPreview={portalPreview}/>}{(pathname==="/"||pathname==="/settings")&&<OptionalWidgetBoundary><Suspense fallback={null}><OnboardingGate pathname={pathname}/></Suspense></OptionalWidgetBoundary>}{isLearningLanguageEntry(pathname)&&<OptionalWidgetBoundary><Suspense fallback={null}><LearningLanguageGate pathname={pathname}/></Suspense></OptionalWidgetBoundary>}<OptionalWidgetBoundary><Suspense fallback={null}><CrewUpdateNotice pathname={pathname}/></Suspense></OptionalWidgetBoundary>{pathname==="/"&&<OptionalWidgetBoundary><Suspense fallback={null}><CrewInstallNudge/></Suspense></OptionalWidgetBoundary>}</>}
