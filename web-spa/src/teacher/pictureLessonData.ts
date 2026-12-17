// Descriptions are checked against the images and are the teacher's source of scene facts.
export const pictureLessons = {
 Picture:{title:"Living room",description:"A living room with a window, a floor lamp, a book and a cup on a wooden coffee table, an orange cat under the table, a sofa and houseplants."},
 PictureCafe:{title:"Café",description:"A café with a customer and a barista at the counter, a cup of coffee and a pastry."},
 PictureAirport:{title:"Airport",description:"At an airport check-in counter, a traveler holds a passport and stands with a suitcase while speaking to an airline agent. Other travelers and an airplane are visible in the background."},
 PictureMarket:{title:"Grocery store",description:"A customer selects apples in a grocery store, with a shopping basket and a shop worker nearby."}
} as const;
export function pictureLessonFor(scene:string){return Object.hasOwn(pictureLessons,scene)?pictureLessons[scene as keyof typeof pictureLessons]:null}
const commonPolicy="[PICTURE SPEAKING LESSON] Silently prepare at least five distinct questions grounded in these visible details, adapted to the learner's level. Ask one short question at a time and wait for the learner's answer before responding and asking the next. Vary the questions across the scene, avoid revealing the answer, and give concise corrections or hints when helpful. Use these questions flexibly; do not require a fixed number of answers or a task completion. Follow the learner's interests and let them end at any time. Respect interruptions, requests to change topic and the remaining call time. Do not claim to have marked, seen or changed the image.";

export function picturePolicyFor(scene:string){const lesson=pictureLessonFor(scene);return lesson?"[SCENE FACTS] "+lesson.description+" "+commonPolicy:""}
export const picturePolicy=picturePolicyFor("Picture");
