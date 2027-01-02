import {createElement} from "react";
import {Link} from "react-router-dom";

export function HomeStrangerMessage({title,description,cta,onClick}:{title:string;description:string;cta:string;onClick:()=>void}){
 return createElement("div",{className:"home-stranger-intro"},
  createElement("h2",null,title),
  createElement("p",null,description),
  createElement(Link,{to:"/start?utm_source=home_stranger",onClick},cta)
 );
}
