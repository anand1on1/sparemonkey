// Delivery is independent of the response to the shopper. Only a saved ticket ID and event index
// goes into this outbox, inside the same transaction that records the ticket.
const from="orders@alerts.sparebucket.in";
const toAdmin="https://sparebucket.in/admin";
export function initAlerts(db){
  db.sql.exec("CREATE TABLE IF NOT EXISTS sb_mail_settings(id INTEGER PRIMARY KEY,recipient TEXT,activated INTEGER)");
  db.sql.exec("CREATE TABLE IF NOT EXISTS sb_outbox(ticket TEXT PRIMARY KEY,due INTEGER,attempts INTEGER DEFAULT 0)");
  db.sql.exec("CREATE INDEX IF NOT EXISTS sb_due ON sb_outbox(due)");
}
export function enqueue(db,id,at,eventIndex=0){
  // A later acceptance is distinct even if the first email is still queued.
  const key=eventIndex ? id+":"+eventIndex : id;
  db.sql.exec("INSERT OR IGNORE INTO sb_outbox(ticket,due) VALUES(?,?)",key,at);
}
export function setting(db){
  return db.one("SELECT recipient,activated FROM sb_mail_settings WHERE id=1");
}
export function alertStatus(db,bound){
  const config=setting(db);
  return {bound:!!bound,recipient:config?.recipient||"",activated:config?.activated,
    pending:db.one("SELECT COUNT(*) AS n FROM sb_outbox").n};
}
export async function configure(db,mail,address){
  const to=String(address||"").trim().toLowerCase();
  if(!mail||!/^[-a-z0-9._+]+@[a-z0-9.-]+\.[a-z]{2,20}$/.test(to)||to.length>200||setting(db))
    throw Error("Check the email settings");
  await mail.send({from,to,subject:"SpareBucket | Email alerts test",text:
    "This is a test of SpareBucket enquiry and purchase alerts. No customer request was created.\n\nOpen your private dashboard at "+toAdmin});
  db.sql.exec("INSERT INTO sb_mail_settings VALUES(1,?,?)",to,Date.now());
  return alertStatus(db,mail);
}
export function notification(t,recipient,index=0){
  const [event,at]=t.history[index];
  const type=event==="Order placed"?"Purchase request":
    event==="Checking stock"?"Fresh quote request":"Customer enquiry";
  // No customer address, phone number, private rates or free-form customer input in mail.
  const units=t.lines.reduce((a,l)=>a+l.qty,0);
  const body=[type+" received on SpareBucket",t.id,
    new Date(at||t.at).toLocaleString("en-IN",{timeZone:"Asia/Kolkata"})+" IST",
    t.market?"Seller marketplace":"Parts catalogue",
    t.lines.length+" line(s) · "+units+" unit(s)",
    t.region||"All India",
    "","Open Enquiries & orders in the secure admin centre for the parts list and customer details.",toAdmin];
  return {from,to:recipient,subject:"SpareBucket | "+type+" | "+t.id,text:body.join("\n")};
}
export async function schedule(db){
  const next=db.one("SELECT due FROM sb_outbox ORDER BY due LIMIT 1");
  if(!next||!setting(db))return;
  const current=await db.storage.getAlarm();
  if(current==null||current>next.due+1000)await db.storage.setAlarm(Math.max(Date.now()+200,next.due));
}
export async function deliver(db,mail){
  const destination=setting(db);
  if(!destination||!mail)return;
  const batch=Array.from(db.sql.exec("SELECT ticket,attempts FROM sb_outbox WHERE due<=? ORDER BY due LIMIT 5",Date.now()));
  for(const r of batch){
    const [id,index="0"]=r.ticket.split(":");
    const row=db.one("SELECT data FROM tickets WHERE id=?",id);
    if(!row){db.sql.exec("UPDATE sb_outbox SET due=? WHERE ticket=?",Date.now()+21600000,r.ticket);continue;}
    try{
      await mail.send(notification(JSON.parse(row.data),destination.recipient,Number(index)));
    }catch{
      const delay=Math.min(21600000,60000*2**Math.min(r.attempts,9));
      db.sql.exec("UPDATE sb_outbox SET attempts=attempts+1,due=? WHERE ticket=?",Date.now()+delay,r.ticket);
      continue;
    }
    db.sql.exec("DELETE FROM sb_outbox WHERE ticket=?",r.ticket);
  }
  await schedule(db);
}
