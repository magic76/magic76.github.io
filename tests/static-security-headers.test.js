const test=require("node:test");
const assert=require("node:assert/strict");
const fs=require("node:fs");
const path=require("node:path");
test("static baseline headers keep voice and camera available to Koolo and scope HSTS to the current host",()=>{
 const headers=fs.readFileSync(path.join(__dirname,"../_headers"),"utf8");
 const baseline=headers.split(/\r?\n\s*\r?\n/)[0];
 assert.match(baseline,/Strict-Transport-Security: max-age=86400\s*$/m);
 assert.doesNotMatch(baseline,/includeSubDomains|preload/i);
 assert.match(baseline,/Permissions-Policy: camera=\(self\), microphone=\(self\), geolocation=\(\), accelerometer=\(\), gyroscope=\(\), magnetometer=\(\)/);
 for(const name of ["X-Content-Type-Options","Referrer-Policy","X-Frame-Options"])assert.ok(baseline.includes(name+":"));
});
