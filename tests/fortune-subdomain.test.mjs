import test from "node:test";
import assert from "node:assert/strict";
import {fortuneDomainDestination} from "../web-spa/src/lib/fortuneDomain.ts";
import {start,logout} from "../server/crew-auth.mjs";
import {publicBookCheckout,publicBookConfig} from "../server/koolo-fortune-book-checkout.mjs";
import {bookAcceptanceReturn} from "../server/koolo-book-acceptance.mjs";
const HOST="https://fortune.koolo.app", MAIN="https://koolo.app";
test("fortune hostname only retains its own paths and preserves locale and query",()=>{
 assert.equal(fortuneDomainDestination(HOST,"/","?daily=1","#x"),HOST+"/fortune?daily=1#x");
 assert.equal(fortuneDomainDestination(HOST,"/en/","?a=1","","/en"),HOST+"/en/fortune?a=1");
 assert.equal(fortuneDomainDestination(HOST,"/en/fortune/purchases/a","","","/en"),null);
 assert.equal(fortuneDomainDestination(HOST,"/account","",""),null);
 assert.equal(fortuneDomainDestination(HOST,"/learn","?a=1","#x"),MAIN+"/learn?a=1#x");
 assert.equal(fortuneDomainDestination(HOST,"/fortune/live","",""),MAIN+"/fortune/live");
 assert.equal(fortuneDomainDestination(MAIN,"/fortune","",""),null);
});
test("subdomain OAuth uses exact callback and host-only cookies",async()=>{
 const env={CREW_AUTH_DB:{},CREW_AUTH_GOOGLE_CLIENT_ID:"test-id",CREW_AUTH_GOOGLE_CLIENT_SECRET:"test-secret"};
 const response=await start({request:new Request(HOST+"/api/auth/google/start"),env},"google");
 assert.equal(response.status,302);
 assert.equal(new URL(response.headers.get("Location")).searchParams.get("redirect_uri"),HOST+"/api/auth/google/callback");
 assert.match(response.headers.get("Set-Cookie"),/__Host-crew_oauth=/);
 assert.doesNotMatch(response.headers.get("Set-Cookie"),/Domain=/i);
 assert.equal((await logout({request:new Request(HOST+"/api/auth/logout",{method:"POST",headers:{Origin:MAIN}}),env})).status,403);
});
test("new-host checkout is closed by default and rejects sibling-origin posts",async()=>{
 const url=HOST+"/api/fortune/book-checkout";
 const env={KOOLO_FORTUNE_BOOKS_PUBLIC_ENABLED:"true"};
 assert.deepEqual(await (await publicBookConfig({request:new Request(url),env})).json(),{enabled:false,loggedIn:false});
 for(const origin of [HOST,MAIN]){
  const response=await publicBookCheckout({request:new Request(url,{method:"POST",headers:{Origin:origin}}),env});
  assert.equal(response.status,404);
 }
 const cross=await publicBookCheckout({request:new Request(url,{method:"POST",headers:{Origin:MAIN}}),env:{...env,KOOLO_FORTUNE_SUBDOMAIN_CHECKOUT:"true"}});
 assert.equal(cross.status,404);
 const returned=await bookAcceptanceReturn({request:new Request(HOST+"/api/fortune/newebpay/product-return",{method:"POST",body:new URLSearchParams({Status:"SUCCESS"})}),env:{}});
 assert.equal(returned.status,303);
 assert.equal(returned.headers.get("Location"),"/fortune/purchases");
});
