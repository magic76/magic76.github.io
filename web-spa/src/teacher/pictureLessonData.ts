// Descriptions are checked against the images and are the teacher's source of scene facts.
export const pictureLessons = {
 Picture:{title:"Living room",description:"A living room with a window, a floor lamp, a book and a cup on a wooden coffee table, an orange cat under the table, a sofa and houseplants.",scenario:"Talk about everyday activities at home."},
 PictureCafe:{title:"Café",description:"A café with a customer and a barista at the counter, a cup of coffee and a pastry.",scenario:"After discussing the picture, invite the learner to practice ordering a drink with the teacher as the barista."},
 PictureAirport:{title:"Airport",description:"At an airport check-in counter, a traveler holds a passport and stands with a suitcase while speaking to an airline agent. Other travelers and an airplane are visible in the background.",scenario:"After discussing the picture, invite the learner to practice checking in for a flight with the teacher as the airline agent."},
 PictureMarket:{title:"Grocery store",description:"A customer selects apples in a grocery store, with a shopping basket and a shop worker nearby.",scenario:"After discussing the picture, invite the learner to practice asking a shop worker about groceries."}
} as const;
export function pictureLessonFor(scene:string){return Object.hasOwn(pictureLessons,scene)?pictureLessons[scene as keyof typeof pictureLessons]:null}
const commonPolicy="[PICTURE SPEAKING LESSON] Silently prepare at least five distinct questions grounded in these visible details, adapted to the learner's level. Ask one short question at a time and wait for the learner's answer before responding and asking the next. Vary the questions across the scene, avoid revealing the answer, and give concise corrections or hints when helpful. After at least five questions, continue naturally or let the learner choose to stop. Respect interruptions, requests to change topic and the remaining call time. Do not claim to have marked, seen or changed the image.";

export function picturePolicyFor(scene:string){const lesson=pictureLessonFor(scene);return lesson?"[SCENE FACTS] "+lesson.description+" [OPTIONAL SCENARIO] "+lesson.scenario+" "+commonPolicy:""}
export const picturePolicy=picturePolicyFor("Picture");

/** Only use a scene when its contents match the existing lesson. */
export function coursePictureScene(id:string){return id==="travel_u1_l1"?"PictureCafe":id==="travel_u2_l1"?"PictureAirport":null}
export function coursePictureContext(id:string){const scene=coursePictureScene(id),lesson=scene&&pictureLessonFor(scene);return lesson?"\n[OPTIONAL PICTURE CONTEXT] "+lesson.description+" The image is a visual reference. Follow the existing lesson and roleplay; do not claim you can see the screen.":""}
