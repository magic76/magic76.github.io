import {useTranslation} from "react-i18next";
import "./collectionWallLoading.css";

export function CollectionWallLoading(){
 const {t}=useTranslation("common");
 return <div className="learn-collection-loading" role="status" aria-label={t("loading")} aria-busy="true">
  <div className="learn-collection-loading-grid" aria-hidden="true">
   <div className="learn-collection-loading-add"/>
   <div className="learn-collection-loading-card"/>
   <div className="learn-collection-loading-card"/>
   <div className="learn-collection-loading-card"/>
  </div>
 </div>;
}
