import {useEffect,useState} from "react";
import {useSearchParams} from "react-router-dom";
import {useTranslation} from "react-i18next";
import {accountProviders,accountProviderName,type AccountProvider as Provider} from "../lib/accountSession";
type LinkInfo={providers:Provider[];pending:null|{provider:Provider;name:string;merge:boolean}};
const labels:Record<string,string[]> = {
 "zh-TW":["登入方式","已綁定","綁定","確認綁定","取消","已完成帳號綁定。","請結束通話、等待付款或命書生成完成後再試。","無法完成綁定，請重新驗證。","即將連結的帳號","保留目前帳號並合併另一帳號的餘額、訂單及命書；其他裝置需重新登入。","之後可以使用任一方式登入同一個帳號。"],
 "zh-CN":["登录方式","已绑定","绑定","确认绑定","取消","已完成账号绑定。","请结束通话、等待付款或命书生成完成后重试。","无法完成绑定，请重新验证。","即将绑定的账号","保留当前账号并合并另一账号的余额、订单及命书；其他设备需重新登录。","之后可以使用任一方式登录同一账号。"],
 en:["Sign-in methods","Linked","Link","Confirm link","Cancel","Accounts linked.","Finish calls, payments or book generation, then try again.","Unable to link. Please verify again.","Account to link","Keep this account and merge the other account's balance, orders and books. Other devices must sign in again.","Use either sign-in method for the same account."],
 ja:["ログイン方法","連携済み","連携","連携を確認","キャンセル","連携しました。","通話、決済、レポート生成の完了後に再試行してください。","連携できません。再認証してください。","連携するアカウント","現在のアカウントを残し、残高・注文・レポートを統合します。他の端末では再ログインが必要です。","どちらの方法でも同じアカウントにログインできます。"],
 ko:["로그인 방법","연결됨","연결","연결 확인","취소","계정이 연결되었습니다.","통화, 결제 또는 보고서 생성 완료 후 다시 시도하세요.","연결할 수 없습니다. 다시 인증하세요.","연결할 계정","현재 계정을 유지하고 잔액, 주문, 보고서를 합칩니다. 다른 기기는 다시 로그인해야 합니다.","두 로그인 방법 모두 같은 계정을 사용합니다."],
 de:["Anmeldemethoden","Verknüpft","Verknüpfen","Verknüpfung bestätigen","Abbrechen","Konten verknüpft.","Beende Anrufe, Zahlungen oder Berichterstellung und versuche es erneut.","Verknüpfung fehlgeschlagen. Bitte erneut bestätigen.","Zu verknüpfendes Konto","Dieses Konto bleibt bestehen; Guthaben, Bestellungen und Berichte werden zusammengeführt. Andere Geräte müssen sich erneut anmelden.","Beide Anmeldemethoden verwenden dasselbe Konto."],
 es:["Métodos de acceso","Vinculado","Vincular","Confirmar vínculo","Cancelar","Cuentas vinculadas.","Finaliza llamadas, pagos o informes e inténtalo de nuevo.","No se pudo vincular. Verifica de nuevo.","Cuenta que se vinculará","Conserva esta cuenta y combina saldo, pedidos e informes. Los demás dispositivos deberán iniciar sesión de nuevo.","Ambos métodos acceden a la misma cuenta."],
 fr:["Méthodes de connexion","Associé","Associer","Confirmer","Annuler","Comptes associés.","Termine les appels, paiements ou rapports puis réessaie.","Association impossible. Vérifie à nouveau.","Compte à associer","Ce compte est conservé et les soldes, commandes et rapports sont fusionnés. Les autres appareils doivent se reconnecter.","Les deux méthodes donnent accès au même compte."],
 id:["Metode masuk","Terhubung","Hubungkan","Konfirmasi","Batal","Akun terhubung.","Selesaikan panggilan, pembayaran atau laporan, lalu coba lagi.","Tidak dapat menghubungkan. Verifikasi ulang.","Akun yang akan dihubungkan","Pertahankan akun ini dan gabungkan saldo, pesanan dan laporan. Perangkat lain harus masuk kembali.","Kedua metode masuk memakai akun yang sama."],
 "pt-BR":["Métodos de login","Vinculado","Vincular","Confirmar vínculo","Cancelar","Contas vinculadas.","Conclua chamadas, pagamentos ou relatórios e tente novamente.","Não foi possível vincular. Verifique novamente.","Conta a vincular","Mantenha esta conta e una saldo, pedidos e relatórios. Outros dispositivos precisam entrar novamente.","Ambos os métodos acessam a mesma conta."],
 th:["วิธีเข้าสู่ระบบ","เชื่อมแล้ว","เชื่อมบัญชี","ยืนยัน","ยกเลิก","เชื่อมบัญชีแล้ว","สิ้นสุดการโทร การชำระเงิน หรือการสร้างรายงานก่อนลองอีกครั้ง","เชื่อมบัญชีไม่ได้ โปรดยืนยันใหม่","บัญชีที่จะเชื่อม","เก็บบัญชีปัจจุบันและรวมยอดคงเหลือ คำสั่งซื้อ และรายงาน อุปกรณ์อื่นต้องเข้าสู่ระบบใหม่","ใช้ทั้งสองวิธีเข้าสู่บัญชีเดียวกัน"],
 vi:["Cách đăng nhập","Đã liên kết","Liên kết","Xác nhận","Hủy","Đã liên kết tài khoản.","Hoàn tất cuộc gọi, thanh toán hoặc báo cáo rồi thử lại.","Không thể liên kết. Hãy xác minh lại.","Tài khoản sẽ liên kết","Giữ tài khoản này và gộp số dư, đơn hàng, báo cáo. Thiết bị khác cần đăng nhập lại.","Cả hai cách đăng nhập dùng cùng một tài khoản."]
};
export function AccountLinkPanel({available}:{available:Partial<Record<Provider,boolean>>}){
 const {i18n}=useTranslation();
 const copy=labels[i18n.resolvedLanguage||i18n.language]||labels.en;
 const [query]=useSearchParams(),[info,setInfo]=useState<LinkInfo|null>(null);
 useEffect(()=>{
  const controller=new AbortController();
  void fetch("/api/auth/link",{credentials:"same-origin",cache:"no-store",signal:controller.signal})
   .then(r=>r.ok?r.json():null).then(value=>{if(!controller.signal.aborted)setInfo(value)}).catch(()=>{});
  return()=>controller.abort();
 },[]);
 if(!info)return null;
 const status=query.get("link");
 const message=status==="done"?copy[5]:status==="busy"?copy[6]:status&&["failed","expired","unavailable","already"].includes(status)?copy[7]:null;
 return <section className="panel section crew-account-panel" aria-label={copy[0]}>
  <h2>{copy[0]}</h2>
  {message&&<p role="status">{message}</p>}
  {info.pending?<div className="crew-account-link-review">
   <p>{copy[8]}: <strong>{accountProviderName(info.pending.provider)} · {info.pending.name}</strong></p>
   <p>{info.pending.merge?copy[9]:copy[10]}</p>
   <form action="/api/auth/link" method="post" className="crew-account-buttons">
    <button className="btn" name="action" value="confirm" type="submit">{copy[3]}</button>
    <button className="btn secondary" name="action" value="cancel" type="submit">{copy[4]}</button>
   </form>
  </div>:<>{accountProviders.filter(provider=>available[provider]||info.providers.includes(provider)).map(provider=><div className="crew-account-link-row" key={provider}>
   <strong>{accountProviderName(provider)}</strong>
   {info.providers.includes(provider)?<span>{copy[1]}</span>:<form action="/api/auth/link/start" method="post"><button className="btn secondary" name="provider" value={provider} type="submit">{copy[2]}</button></form>}
  </div>)}<p className="crew-account-privacy">{copy[10]}</p></>}
 </section>;
}
