/**
 * Explore illustrations, imported so local dev and production resolve the
 * same URL (DemoLab batch 2: no hardcoded /assets paths).
 */
import friendsArt from "../../../assets/explore/friends.webp";
import fortuneArt from "../../../assets/explore/fortune.webp";
import gamesArt from "../../../assets/explore/games.webp";
import storyArt from "../../../assets/explore/story.webp";
import researchArt from "../../../assets/explore/research.webp";
import circleArt from "../../../assets/explore/circle.webp";
import mateArt from "../../../assets/explore/mate.webp";
import soulsArt from "../../../assets/explore/souls.webp";
export type ExploreKind="friends"|"fortune"|"games"|"story"|"research"|"circle"|"mate"|"souls";
const EXPLORE_ART:Record<ExploreKind,string>={friends:friendsArt,fortune:fortuneArt,games:gamesArt,story:storyArt,research:researchArt,circle:circleArt,mate:mateArt,souls:soulsArt};
export function ExploreArtwork({kind}:{kind:ExploreKind}){
 return <div className="crew-explore-illustration crew-explore-photo" aria-hidden="true">
  <img src={EXPLORE_ART[kind]} alt="" loading={kind==="fortune"?"eager":"lazy"} decoding="async" width={1200} height={800} draggable="false" {...(kind==="fortune"?{fetchPriority:"high" as const}:{})}/>
 </div>;
}
