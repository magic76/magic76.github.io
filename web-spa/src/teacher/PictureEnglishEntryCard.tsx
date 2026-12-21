import{Link}from"react-router-dom";
import{Icon}from"../components/Icon";
import{readPictureEnglishProgress}from"./pictureEnglishMvp";
export default function PictureEnglishEntryCard({uiLanguage}:{uiLanguage:string}){const count=readPictureEnglishProgress().completed.length,zh=uiLanguage.startsWith("zh");return <Link className="learn-hub-library picture-english-entry" to="/teacher/course/picture-english"><span className="learn-hub-icon"><Icon name="scene"/></span><span><strong>{zh?"畫面學英文":"Picture English"}</strong><small>{zh?`每天一個畫面 · ${count}/6 課已打通`:`One scene a day · ${count}/6 unlocked`}</small></span><span aria-hidden="true">›</span></Link>}
