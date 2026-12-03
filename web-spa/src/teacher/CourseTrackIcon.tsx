import {Icon,type IconName} from "../components/Icon";

const trackIcons:Record<string,IconName>={travel:"scene",business:"chart",daily:"chat",teamwork:"messages-square",tickets:"cards",services:"settings",grammar:"book-open",writing:"book"};

export function CourseTrackIcon({id}:{id:string}){
 return <Icon name={trackIcons[id]??"book"}/>;
}
