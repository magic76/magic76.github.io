/**
 * Local, build-copied Explore illustrations. Destinations share static 3:2 public assets (not JS imports).
 */
export type ExploreKind="friends"|"fortune"|"games"|"story"|"research"|"circle"|"mate"|"souls";
export function ExploreArtwork({kind:destination}:{kind:ExploreKind}){
 const kind=destination==="friends"?"souls":destination;
 return <div className="crew-explore-illustration crew-explore-photo" aria-hidden="true">
  <img src={"/assets/explore/"+kind+".webp"} alt="" loading={kind==="fortune"?"eager":"lazy"} decoding="async" width={1200} height={800} draggable="false" {...(kind==="fortune"?{fetchPriority:"high" as const}:{})}/>
 </div>;
}
