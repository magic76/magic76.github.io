/** Product policy only. No sockets, session ownership, timers, audio or React state. */
export interface ReadingOpeningPolicy{
 deadlineMs:number;
 silentNextPassage?:boolean;
 articleStage:{slowMs:number;retryMs:number;retryPhase:"article-slow"};
 voiceStage:{slowMs:number;retryMs:number;retryPhase:"slow"};
 wantsProtection(textOnly:boolean,protect:boolean,sent:boolean,settled:boolean,prompt:string):boolean;
 hasPassageTool(names:readonly string[]):boolean;
 expectsQuote(requiresQuote:boolean,nextPending:boolean,names:readonly string[]):boolean;
 awaitsArticle(textOnly:boolean,requiresQuote:boolean,accepted:boolean,unblocked:boolean):boolean;
 hasPassage(nextPending:boolean,nextAccepted:boolean,requiresQuote:boolean,accepted:boolean):boolean;
 retryPrompt(nextPending:boolean,hasTool:boolean):string;
 nextPassagePrompt:string;
 voiceRetryPrompt:string;
 timeout(hasPassage:boolean):{decision:"opening-audio-timeout"|"article-timeout";phase:"audio-timeout"|"article-timeout";status:string};
}

const nextPassagePrompt="Generate a fresh reading passage using our current topic and difficulty, including any changes requested during our conversation. Follow the current word and sentence count preference, using the short reading default unless the learner has requested a different length. Call show_reading_passage with the complete text before speaking. Do not read it aloud or assess this request. Briefly invite the learner to read after success.";
export const readingOpeningPolicy: ReadingOpeningPolicy={
 deadlineMs:25000,
 articleStage:{slowMs:8000,retryMs:15000,retryPhase:"article-slow"},
 voiceStage:{slowMs:8000,retryMs:10000,retryPhase:"slow"},
 wantsProtection:(textOnly,protect,sent,settled,prompt)=>!textOnly&&protect&&!sent&&!settled&&!!prompt.trim(),
 hasPassageTool:names=>names.includes("show_reading_passage"),
 expectsQuote:(requiresQuote,nextPending,names)=>(requiresQuote||nextPending)&&(names.includes("show_reading_passage")||names.includes("render_reply")),
 awaitsArticle:(textOnly,requiresQuote,accepted,unblocked)=>!textOnly&&requiresQuote&&!accepted&&!unblocked,
 hasPassage:(nextPending,nextAccepted,requiresQuote,accepted)=>nextPending?nextAccepted:(!requiresQuote||accepted),
 retryPrompt:(nextPending,hasTool)=>nextPending?nextPassagePrompt:hasTool?"Call show_reading_passage now with a fresh complete reading matching the requested topic, initial difficulty and specified total word and sentence count. Briefly invite the learner to read after success.":"The initial reading article has not been displayed. Now call render_reply with exactly one quote containing the full fresh paragraph for the requested topic and initial difficulty. Do not repeat the welcome. Briefly invite the learner to read after the tool succeeds.",
 nextPassagePrompt,
 voiceRetryPrompt:"The reading passage is already visible. Give one brief spoken invitation to read now. Do not generate another passage, assess speech or repeat a welcome.",
 timeout:hasPassage=>hasPassage?{decision:"opening-audio-timeout",phase:"audio-timeout",status:"老師未開口，可以直接朗讀"}:{decision:"article-timeout",phase:"article-timeout",status:"老師尚未顯示短文，請重新出題"}
};

/** Web practice uses a silent control turn after the first spoken opening.
 * Keep the original policy available for contract replay and unchanged callers.
 */
const silentNextPrompt="Application Next passage control, not learner speech. Generate a fresh reading passage using the current topic, difficulty and length preference, including any requested changes. Call show_reading_passage with the complete text. After the tool succeeds, end the turn silently. Do not greet, invite, demonstrate, explain, assess or produce audio.";
export const pronunciationReadingOpeningPolicy:ReadingOpeningPolicy={
 ...readingOpeningPolicy,
 silentNextPassage:true,
 nextPassagePrompt:silentNextPrompt,
 retryPrompt:(nextPending,hasTool)=>nextPending?silentNextPrompt:readingOpeningPolicy.retryPrompt(false,hasTool)
};
