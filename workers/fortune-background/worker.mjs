import {WorkflowEntrypoint} from "cloudflare:workers";
import {dispatchBooks,runFortuneBook} from "./runner.mjs";
export class FortuneBookWorkflow extends WorkflowEntrypoint{
 async run(event,step){
  return runFortuneBook({env:this.env,day:event.payload.day,slot:event.payload.slot,instanceId:event.instanceId,step});
 }
}
export default {
 async fetch(request,env){
  if(request.method!=="POST"||request.url!=="https://fortune-background.internal/dispatch")return new Response(null,{status:404});
  try{await dispatchBooks(env);return new Response(null,{status:204})}
  catch{return new Response(null,{status:503})}
 },
 async scheduled(controller,env){await dispatchBooks(env,controller.scheduledTime)}
};
