import "./successCheck.css";
/** 140 success checkmark: circle draws, check sweeps in, gentle pop. */
export function SuccessCheck({label}:{label?:string}){
 return <span className="koolo-success-check" role="img" aria-label={label}>
  <svg viewBox="0 0 84 84" aria-hidden="true"><circle cx="42" cy="42" r="40"/><path d="M26 44 L38 56 L60 30"/></svg>
 </span>;
}
