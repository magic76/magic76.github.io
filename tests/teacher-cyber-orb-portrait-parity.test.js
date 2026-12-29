const test=require("node:test"),assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=p=>fs.readFileSync(path.join(root,p),"utf8");

test("Teacher selection, detail, live session and Cyber Orb use one photographic portrait renderer",()=>{
 const avatar=read("web-spa/src/teacher/TeacherAvatar.tsx");
 const picker=read("web-spa/src/teacher/TeacherProfilePicker.tsx");
 const live=read("web-spa/src/teacher/LivePage.tsx");
 const livePortrait=read("web-spa/src/teacher/TeacherCallHeaderButtons.tsx");
 const orb=read("web-spa/src/pages/CyberOrbPanel.tsx");
 const css=read("web-spa/src/pages/cyberOrb.css");

 // All 16 teachers use one unified photographic portrait via profile.avatar;
 // the legacy HQ sprite and its per-teacher frame positions are retired.
 assert.doesNotMatch(avatar,/portraitSprite|HQ_POSITION|teacher-portraits-hq/);
 assert.match(avatar,/backgroundImage:"url\("\+\(image\|\|profile\.avatar\)\+"\)"/);
 assert.match(picker,/<TeacherAvatar profile=\{profile\} className="teacher-profile-image"\/>/);
 assert.match(picker,/<TeacherAvatar profile=\{detail\}\/>/);
 assert.match(live,/<TeacherPrecallPortrait profile=\{profile\} state=\{presenceState\}/);
 assert.match(livePortrait,/<TeacherAvatar profile=\{profile\} decorative\/>/);

 // Native Orb should keep the same photo as the Web teacher selection and live page.
 assert.match(orb,/import \{TeacherAvatar\} from "\.\.\/teacher\/TeacherAvatar";/);
 assert.match(orb,/"recommendedVoice" in profile\s*\?<TeacherAvatar profile=\{profile\} className="crew-orb-role-avatar" decorative\/>/);
 assert.match(orb,/:<img src=\{profile\.avatar\} alt="" loading="lazy"\/>/); // Friends retain their own photos.
 assert.match(css,/\.crew-orb-role \.crew-orb-role-avatar\{[^}]*aspect-ratio:1/);
});
