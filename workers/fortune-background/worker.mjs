import {WorkflowEntrypoint} from "cloudflare:workers";
import {ensureDailyLanes,runFortuneLane} from "./runner.mjs";
export class FortuneBookWorkflow extends WorkflowEntrypoint{
 async run(event,step){return runFortuneLane({env:this.env,day:event.payload.day,lane:event.payload.lane,step})}
}
export default {
 fetch(){return new Response(null,{status:404})},
 async scheduled(controller,env){await ensureDailyLanes(env,controller.scheduledTime)}
};
