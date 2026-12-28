const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const root=path.resolve(__dirname,'..');
const read=file=>fs.readFileSync(path.join(root,file),'utf8');

test('retired Souls and quick-game routes keep safe redirects without legacy page modules',()=>{
 const app=read('web-spa/src/App.tsx');
 assert.ok(app.includes('<Route path="/souls" element={<Navigate to="/" replace/>}/>'));
 for(const route of ['number-bomb','memory','taboo'])
  assert.ok(app.includes(`<Route path="/games/${route}" element={<Navigate to="/games" replace/>}/>`));
 for(const file of ['web-spa/src/souls/SoulsPage.tsx','web-spa/src/souls/SoulCamera.tsx','web-spa/src/games/quickPlayEngine.ts','web-spa/src/games/CrewWordGames.tsx'])
  assert.equal(fs.existsSync(path.join(root,file)),false,file);
});
