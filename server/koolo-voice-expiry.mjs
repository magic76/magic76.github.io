// SQL fragments are server-owned constants, never constructed from user input.
export function spendableVoiceSeconds(wallet,at){
 return `${wallet}.available_seconds-COALESCE((SELECT SUM(b.available_seconds) FROM koolo_voice_credit_batches b JOIN koolo_billing_orders o ON o.id=b.order_id WHERE o.user_id=${wallet}.user_id AND b.expires_at<=${at}),0)`;
}
export function expireVoiceCredits(db,userId,at){
 // The expiry trigger debits the wallet in the same transaction. A retry
 // sees zero available seconds and cannot repeat the adjustment.
 return db.prepare("INSERT INTO koolo_voice_credit_ledger(id,user_id,event_type,delta_available_seconds,delta_reserved_seconds,source_type,source_id,created_at) SELECT lower(hex(randomblob(16))),o.user_id,'adjustment',-b.available_seconds,0,'system','voice-expiry:'||b.order_id||CASE WHEN b.reserved_seconds>0 THEN ':open' ELSE ':closed' END,? FROM koolo_voice_credit_batches b JOIN koolo_billing_orders o ON o.id=b.order_id WHERE o.user_id=? AND b.expires_at<=? AND b.available_seconds>0").bind(at,userId,at);
}
