import{Outlet}from"react-router-dom";
import{AppChrome}from"../components/AppChrome";
import "../../../features/teacher/styles.css";

// Crew already provides the global navigation. Avoid a second Teacher tab row.
export function TeacherLayout(){return <AppChrome product="teacher"><Outlet/></AppChrome>}
