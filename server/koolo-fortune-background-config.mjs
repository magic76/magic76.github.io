// Positive rollout timestamp, shared by Pages and the scheduled Worker.
export function fortuneBackgroundStart(env){
 const start=Number(env?.KOOLO_FORTUNE_BACKGROUND_START_SEC);
 return Number.isSafeInteger(start)&&start>0&&start<=Math.floor(Date.now()/1000)?start:0;
}
export const LAB_BOOK28_PROGRESS_VERSIONS=["bazi-private-lab-book28-progress-v1","tarot-private-lab-book28-v1-progress","vedic-private-lab-book28-v1-progress"];
export const PAID_BACKGROUND_VERSIONS=["bazi-book28-v1","tarot-life-number-v1","vedic-chart-v1"];
export const retryableGenerationError=error=>/^(?:UPSTREAM_(?:408|429|500|502|503|504|TIMEOUT)|QUALITY_CHECK_FAILED)$/.test(error instanceof Error?error.message:"");
export const retryableLabFailure=code=>/^(?:GEMINI_UPSTREAM_(?:408|429|500|502|503|504)|AI_TIMEOUT|QUALITY_CHECK_FAILED)$/.test(code||"");

export const FORTUNE_RECHECK_SEC=120;
export const FORTUNE_RECLAIM_SEC=600;
// Internal service binding only. Cron remains the durable fallback if admission fails.
export async function requestFortuneDispatch(env){
 if(!fortuneBackgroundStart(env)||!env?.FORTUNE_BACKGROUND?.fetch)return false;
 try{
  const res=await env.FORTUNE_BACKGROUND.fetch("https://fortune-background.internal/dispatch",{method:"POST",signal:AbortSignal.timeout(3000)});
  return res.ok;
 }catch{return false}
}
