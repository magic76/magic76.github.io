import {Link} from "react-router-dom";

export function HomeStrangerMessage({title,description,cta,onClick}:{title:string;description:string;cta:string;onClick:()=>void}){
 return <div className="home-stranger-intro">
  <h2>{title}</h2>
  <p>{description}</p>
  <Link to="/start?utm_source=home_stranger" onClick={onClick}>{cta}</Link>
 </div>;
}
