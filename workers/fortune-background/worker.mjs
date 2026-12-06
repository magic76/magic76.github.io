import {WorkflowEntrypoint} from "cloudflare:workers";
import {dispatchBooks,runFortuneBook} from "./runner.mjs";
export class FortuneBookWorkflow extends WorkflowEntrypoint{
 async run(event,step){
  return runFortuneBook({env:this.env,day:event.payload.day,slot:event.payload.slot,instanceId:event.instanceId,step});
 }
}
export default {
 fetch(){return new Response(null,{status:404})},
 async scheduled(controller,env){await dispatchBooks(env,controller.scheduledTime)}
};
