type NetworkInfo={saveData?:boolean;effectiveType?:string;downlink?:number};
export type PrefetchWindow=Window&{navigator:Navigator&{connection?:NetworkInfo}};
export function canPrefetch(browser:PrefetchWindow){
 const connection=browser.navigator.connection;
 return browser.document.visibilityState==="visible"&&browser.navigator.onLine!==false&&
  !connection?.saveData&&connection?.effectiveType==="4g"&&(connection.downlink??0)>=5;
}
