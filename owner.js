"use strict";
const $=id=>document.getElementById(id);
let ownerToken="",snapshot=null,launchSnapshot=null,busy=false,betaData=null;
let transferOverview=null,ownerFinance=null,ownerEstimate=null,deliveryMonitor=null,moderationData=null,verificationData=null,riskData=null;
const fmt=new Intl.NumberFormat("en-MU",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=n=>"Rs "+fmt.format(Number(n||0)/100);
const number=n=>Number(n||0).toLocaleString("en-MU");
const date=n=>n?new Date(n*1000).toLocaleString("en-MU",{timeZone:"Indian/Mauritius",dateStyle:"medium",timeStyle:"short"}):"Not recorded";
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function label(text,cls=""){return el("span","pill "+cls,text)}
function msg(text,error=false){const e=$("ownerNotice");e.textContent=text;e.classList.toggle("error",error);e.hidden=!text}
function showGate(message=""){
 betaData=null;clearBetaCode();$("betaInviteForm").reset();$("betaInvites").replaceChildren();$("betaFeedbackQueue").replaceChildren();$("betaToggle").disabled=true;for(const id of ["betaActive","betaJoined","betaPending"])txt(id,"0");txt("betaSettingStatus","Checking registration setting…");
 verificationData=null;riskData=null;for(const id of ["ownerVerificationRequests","ownerRiskSignals","ownerMcbChecks","ownerMobileChecks"])$(id).replaceChildren();for(const id of ["verificationPending","riskTotal","riskUnreviewed","riskFollowUp"])txt(id,"0");txt("riskLimit","");
 moderationData=null;$("moderationActionForm").reset();for(const id of ["moderationReports","moderationAppeals","moderationActions"])$(id).replaceChildren();txt("moderationPending","0");
 deliveryMonitor=null;for(const id of ["deliveryMonitorSummary","ownerDeliveryRates","ownerDeliveryOrders","ownerDeliveryRegion"])$(id).replaceChildren();$("ownerDeliveryFee").value="";
 ownerToken="";snapshot=null;launchSnapshot=null;transferOverview=null;ownerFinance=null;clearEstimate();$("estimateRate").value="0";$("estimateFixed").value="0";$("estimateExpenses").value="0";$("ownerFinanceSeller").value="";if(typeof VyroFinance!=="undefined")VyroFinance.clearPrint();
 $("ownerTransfers").replaceChildren();$("ownerCredits").replaceChildren();$("ownerFinanceReport").replaceChildren();$("ownerFinanceCsv").disabled=true;$("ownerFinancePrint").disabled=true;$("statementCsv").value="";$("statementDemo").checked=false;txt("statementResult","");
 for(const id of ["ownerOrders","ownerUsers","ownerListings","ownerBroadcasts","ownerAudit","ownerReviews","ownerApplications","ownerPayments","ownerPayouts","ownerCases","ownerLaunchChecks","ownerSupportTickets","ownerRehearsals"])$(id).replaceChildren();
 $("ownerDashboard").hidden=true;$("ownerLogout").hidden=true;$("ownerGate").hidden=false;$("ownerPassword").value="";
 if(message)msg(message,true);else msg("")
}
async function api(path,data,blob=false){
 const response=await fetch("/api/owner/"+path,{method:data===undefined?"GET":"POST",credentials:"same-origin",cache:"no-store",headers:{"Content-Type":"application/json","X-Vyro-Owner-Token":ownerToken},body:data===undefined?undefined:JSON.stringify(data)});
 if(!response.ok){
  let error="Owner request failed ("+response.status+")";try{const result=await response.json();error=result.error||error}catch{}
  if(response.status===401&&ownerToken&&path!=="login")showGate("Owner session expired. Unlock the dashboard again.");
  throw Error(error)
 }
 return blob?response.blob():response.json()
}
async function run(fn,success=""){
 if(busy)return;
 busy=true;
 try{await fn();msg(success)}
 catch(e){msg(e.message||"Request failed. Try again.",true)}
 finally{busy=false}
}
function txt(id,v){$(id).textContent=v}
function table(container,heads,rows,emptyText){
 const target=$(container);target.replaceChildren();
 if(!rows.length){target.append(el("div","empty",emptyText));return}
 const scroll=el("div","scroll-table"),t=el("table","owner-table"),thead=el("thead"),tr=el("tr");
 for(const h of heads){const th=el("th","",h);th.scope="col";tr.append(th)}
 thead.append(tr);t.append(thead);
 const tbody=el("tbody");
 for(const row of rows){
 const tr=el("tr");for(const v of row){const td=el("td");if(v instanceof Node)td.append(v);else td.textContent=String(v??"");tr.append(td)}tbody.append(tr)
 }
 t.append(tbody);scroll.append(t);target.append(scroll)
}
function longText(s){return el("div","long-cell",s)}
function action(name,destructive,handler){
 const b=el("button",destructive?"destructive":"secondary",name);b.type="button";b.onclick=handler;return b
}
function moderation(path,data,prompt,success){
 if(!window.confirm(prompt))return;
 run(async()=>{await api(path,data);await refresh()},success)
}
function deliveryMethodName(m){return m==="home"?"Home delivery":m==="collection"?"Seller collection":"Legacy demo"}
function deliveryStatusName(o){return ({placed:"Placed",confirmed:"Confirmed",packed:"Packed",dispatched:o.delivery_method==="collection"?"Ready for collection":"Dispatched",delivered:o.delivery_method==="collection"?"Collected":"Delivered",refunded:"Demo refunded"})[o.delivery_status]||o.delivery_status}
function renderDeliveryOrders(){
 if(!deliveryMonitor)return;
 const m=$("ownerDeliveryMethod").value,st=$("ownerDeliveryStatus").value,q=$("ownerDeliverySearch").value.trim().toLowerCase();
 const rows=deliveryMonitor.orders.filter(o=>(m==="all"||o.delivery_method===m)&&(st==="all"||(st==="outstanding"?["placed","confirmed","packed","dispatched"].includes(o.delivery_status):o.delivery_status===st))&&[o.id,o.product,o.shop,o.demo_tracking,o.delivery_region].some(v=>String(v??"").toLowerCase().includes(q))).map(o=>[
 "#"+o.id,date(o.created_at),longText(o.shop+" #"+o.seller),longText(o.product+" × "+o.quantity),deliveryMethodName(o.delivery_method),(o.delivery_origin?o.delivery_origin+" → ":"")+(o.delivery_region||"Collection"),money(o.delivery_fee),label(deliveryStatusName(o),o.delivery_status==="delivered"?"green":"amber"),o.on_hold?label("Case hold","red"):"—",longText(o.demo_tracking||"—"),date(o.updated_at)]);
 table("ownerDeliveryOrders",["Order","Date (MU)","Seller","Product","Method","Route / destination","Allocated fee","Status","Hold","Demo reference","Updated (MU)"],rows,"No matching fulfilment records.")
}
function renderDeliveryMonitor(){
 if(!deliveryMonitor)return;
 const groups=deliveryMonitor.groups,sums=[["Outstanding lines",groups.filter(g=>["placed","confirmed","packed","dispatched"].includes(g.delivery_status)).reduce((n,g)=>n+g.count,0)],["Delivered / collected",groups.filter(g=>g.delivery_status==="delivered").reduce((n,g)=>n+g.count,0)],["Home delivery lines",groups.filter(g=>g.delivery_method==="home").reduce((n,g)=>n+g.count,0)],["Collection lines",groups.filter(g=>g.delivery_method==="collection").reduce((n,g)=>n+g.count,0)]];
 $("deliveryMonitorSummary").replaceChildren(...sums.map(([name,n])=>{const x=el("div");x.append(el("span","",name),el("strong","",number(n)));return x}));
 table("ownerDeliveryRates",["Destination / surcharge","Fictional charge per seller"],deliveryMonitor.rates.map(r=>[r.region,money(r.fee)]),"No rates.");
 const old=$("ownerDeliveryRegion").value;$("ownerDeliveryRegion").replaceChildren(...deliveryMonitor.rates.map(r=>{const o=el("option","",r.region);o.value=r.region;return o}));
 if(deliveryMonitor.rates.some(r=>r.region===old))$("ownerDeliveryRegion").value=old;
 updateDeliveryRateInput();renderDeliveryOrders()
}
function updateDeliveryRateInput(){
 const r=deliveryMonitor?.rates.find(x=>x.region===$("ownerDeliveryRegion").value);$("ownerDeliveryFee").value=r?(r.fee/100).toFixed(2):""
}
async function fetchDeliveries(){
 const session=ownerToken,data=await api("deliveries");if(ownerToken!==session)return;deliveryMonitor=data;renderDeliveryMonitor()
}
async function saveDeliveryRate(){
 if(!deliveryMonitor)return;
 const r=deliveryMonitor.rates.find(x=>x.region===$("ownerDeliveryRegion").value),fee=Math.round(Number($("ownerDeliveryFee").value)*100);
 if(!r||!Number.isSafeInteger(fee)||fee<0||fee>100000)throw Error("Enter a valid fictional rate from Rs 0 to Rs 1,000.");
 if(!confirm("Change the fictional "+r.region+" rate to "+money(fee)+" per seller for new checkouts?"))return;
 await api("delivery-rate",{region:r.region,fee,revision:r.revision,demo_only:true});await fetchDeliveries()
}
function renderOrders(){
 if(!snapshot)return;
 const q=$("orderSearch").value.trim().toLowerCase();
 const rows=snapshot.orders.filter(o=>[o.product,o.id,o.buyer,o.seller].some(x=>String(x).toLowerCase().includes(q))).map(o=>[
 "#"+o.id,date(o.created_at),longText(o.product+" × "+(o.quantity||1)),"#"+o.buyer,"#"+o.seller,money(o.amount),money(o.delivery_fee),money(o.commission),money(o.amount-o.commission),label(deliveryStatusName(o)||"Placed","amber")
 ]);
 table("ownerOrders",["Order","Date (MU)","Product","Buyer ID","Seller ID","Original gross incl. delivery","Delivery fee","Original commission","Original seller share","Delivery (demo)"],rows,"No matching demo orders.")
}
const demoPaymentNames={simulated_success:"Successful demo",simulated_declined:"Declined demo",simulated_cancelled:"Cancelled demo"};
const demoPayoutNames={requested:"Requested",simulated_completed:"Completed demo",rejected:"Rejected"};
function renderPayments(){
 if(!snapshot)return;
 const q=$("paymentSearch").value.trim().toLowerCase();
 const rows=(snapshot.payments||[]).filter(p=>[p.ref,p.buyer,p.status,p.checkout_id,demoPaymentNames[p.status]].some(v=>String(v??"").toLowerCase().includes(q))).map(p=>[
 longText(p.ref),date(p.created_at),"#"+p.buyer,label(demoPaymentNames[p.status]||p.status,p.status==="simulated_success"?"green":"amber"),p.transfer_ref?"Matched demo transfer":p.origin==="historical_demo"?"Imported history":"Demo attempt",money(p.amount),money(p.commission),number(p.order_count),money(p.refunded_amount),longText(p.checkout_id||"—")]);
 table("ownerPayments",["Reference","Time (MU)","Buyer","Status","Source","Attempted amount","Commission","Orders","Demo refunded","Checkout"],rows,"No matching demo payments.")
}
function renderPayouts(){
 if(!snapshot)return;
 const q=$("payoutSearch").value.trim().toLowerCase();
 const rows=(snapshot.payouts||[]).filter(p=>[p.ref,p.seller,p.shop,p.status,demoPayoutNames[p.status]].some(v=>String(v??"").toLowerCase().includes(q))).map(p=>{
 const actions=el("div","seller-owner-actions");
 if(p.status==="requested"){
 if(!p.suspended)actions.append(action("Complete demo",false,()=>moderation("payout",{ref:p.ref,action:"complete",demo_only:true},"Record "+money(p.amount)+" as completed in the demo ledger? No funds will be transferred.","Demo payout completed.")));
 actions.append(action("Reject",true,()=>moderation("payout",{ref:p.ref,action:"reject",demo_only:true},"Reject this request and release the demo balance?","Demo payout rejected.")))
 }
 return [longText(p.ref),longText(p.shop+" (#"+p.seller+")"),date(p.created_at),money(p.amount),label(demoPayoutNames[p.status]||p.status,p.status==="simulated_completed"?"green":"amber"),date(p.decided_at),actions]
 });
 table("ownerPayouts",["Reference","Shop","Requested (MU)","Amount","Status","Decided","Action"],rows,"No matching demo payout requests.")
}
function renderCases(){
 if(!snapshot)return;
 const q=$("caseSearch").value.trim().toLowerCase(),target=$("ownerCases");
 target.replaceChildren();
 const cases=(snapshot.cases||[]).filter(c=>[c.order_id,c.product,c.shop,c.state,c.kind,c.reason].some(v=>String(v??"").toLowerCase().includes(q)));
 if(!cases.length){target.append(el("div","empty","No matching demo support cases."));return}
 for(const c of cases){
 const card=el("article","case-panel"),head=el("div","finance-record-head");
 head.append(el("strong","",c.product+" · Order #"+c.order_id),label(c.state==="open"?"Open":c.state==="refunded"?"Refunded demo":"Rejected",c.state==="refunded"?"green":"amber"));
 card.append(head,el("p","muted",c.shop+" · Buyer #"+c.buyer+" · Seller #"+c.seller+" · "+date(c.created_at)),el("p","",c.kind+" · "+c.reason+" · "+money(c.amount)),el("p","muted","Original delivery: "+c.original_status));
 if(c.note)card.append(el("p","case-note","Buyer note: "+c.note));
 card.append(el("p","",c.seller_response?"Seller: "+(c.seller_response==="accept"?"Agrees":"Disagrees"):"Seller has not responded"));
 if(c.seller_note)card.append(el("p","case-note",c.seller_note));
 if(c.state==="open"){
 if(c.available!==null&&c.available!==undefined){card.append(el("p","muted","Unreserved delivered demo earnings: "+money(c.available)+" · Seller share to reverse: "+money(c.amount-c.commission)));if(c.available<c.amount-c.commission)card.append(el("p","notice","Refund blocked by insufficient unreserved delivered earnings. Review pending or completed payouts."))}
 const decision=el("textarea");decision.rows=2;decision.maxLength=400;decision.placeholder="Owner decision reason (fictional only)";decision.setAttribute("aria-label","Owner decision reason for order "+c.order_id);card.append(decision);
 const actions=el("div","seller-owner-actions");
 const decide=what=>{const note=decision.value.trim();if(!note){msg("Enter a decision reason first.",true);decision.focus();return}
 moderation("case",{id:c.order_id,action:what,note,demo_only:true},what==="refund"?"Record a full demo refund of "+money(c.amount)+" and reverse "+money(c.commission)+" of commission? Confirm any required simulated return or delivery resolution. No actual transfer or stock adjustment.":"Reject this demo request and allow delivery to resume if applicable?","Demo case decision recorded.")};
 const refund=action("Approve demo refund",false,()=>decide("refund"));refund.disabled=c.available!==null&&c.available!==undefined&&c.available<c.amount-c.commission;
 actions.append(refund,action("Reject request",true,()=>decide("reject")));card.append(actions)
 }else{
 card.append(el("p","case-note","Decision: "+(c.decision_note||"")),el("p","muted",date(c.decided_at)));
 if(c.refund_ref)card.append(el("p","payment-reference",c.refund_ref+" · Refunded "+money(c.refund_amount)+" · Commission reversed "+money(c.reversed_commission)))
 }
 target.append(card)
 }
}
function renderUsers(){
 if(!snapshot)return;
 const q=$("userSearch").value.trim().toLowerCase();
 const rows=snapshot.users.filter(u=>[u.id,u.email,u.shop].some(x=>String(x).toLowerCase().includes(q))).map(u=>{
 const identity=el("div","long-cell");identity.append(el("strong","",u.shop),el("div","muted",u.email),el("div","muted",u.island||"Mauritius"));
 return ["#"+u.id,identity,number(u.products),number(u.sales),number(u.purchases),u.suspended?label(u.moderation_state==="banned"?"Banned":"Suspended","red"):label("Active","green"),number(u.strikes),
 action("Review",false,()=>selectModerationUser(u.id,u.suspended?"restore":"warning"))]
 });
 table("ownerUsers",["ID","Shop / email","Listings","Sales","Purchases","Status","Strikes","Action"],rows,"No matching accounts.")
}
function renderApplications(){
 if(!snapshot)return;
 const q=$("sellerSearch").value.trim().toLowerCase(),names={pending:"Pending",approved:"Approved",rejected:"Rejected",revoked:"Revoked"};
 const rows=(snapshot.applications||[]).filter(u=>[u.id,u.email,u.shop,u.seller_status].some(v=>String(v).toLowerCase().includes(q))).map(u=>{
 const state=u.seller_status,actions=el("div","seller-owner-actions");
 function add(name,what,warn){actions.append(action(name,what==="revoke"||what==="reject",()=>moderation("seller",{id:u.id,action:what},warn,"Seller status updated.")))}
 if(state==="pending"){if(!u.suspended)add("Approve","approve","Approve this demo seller to list products and go live?");add("Reject","reject","Reject this demo application? The user can apply again.")}
 if(state==="approved"&&!u.suspended)actions.append(action(u.featured?"Unfeature shop":"Feature shop",false,()=>moderation("feature",{kind:"shop",id:u.id,featured:!u.featured},"Change shop feature placement?","Shop feature updated.")));
 if(state==="approved"){add("Revoke","revoke","Revoke selling access? Listings become unavailable and live broadcasts end; existing orders remain viewable.");if(!u.suspended)add(u.seller_reviewed?"Remove demo review":"Mark demo reviewed",u.seller_reviewed?"unreview":"review",u.seller_reviewed?"Remove the shop's demo review marker?":"Confirm you have reviewed the fictional shop details. This is not real identity verification.")}
 if(state==="revoked"&&!u.suspended)add("Restore selling","restore","Restore this user's selling access?");
 const identity=el("div","long-cell");identity.append(el("strong","",u.shop),el("p","muted",u.email),el("p","muted",u.island||"Mauritius"),el("p","muted",u.bio||"No description"));
 return ["#"+u.id,identity,date(u.seller_requested_at),label(names[state]||state,state==="approved"?"green":state==="pending"?"amber":"red"),u.suspended?"Suspended":u.seller_reviewed?"Demo reviewed":"Not identity verified",actions]
 });
 table("ownerApplications",["ID","Shop details","Applied (MU)","Selling access","Review status","Actions"],rows,"No matching seller applications.")
}
function renderListings(){
 if(!snapshot)return;
 const q=$("listingSearch").value.trim().toLowerCase();
 const rows=snapshot.listings.filter(p=>[p.id,p.name,p.shop,p.seller].some(x=>String(x).toLowerCase().includes(q))).map(p=>{
 const actions=el("div","seller-owner-actions");
 if(p.featured||(!p.hidden&&!p.paused&&!p.suspended&&p.seller_status==="approved"&&p.stock>0))actions.append(action(p.featured?"Unfeature":"Feature",false,()=>moderation("feature",{kind:"product",id:p.id,featured:!p.featured},"Change product feature placement?","Product feature updated.")));
 return [
 "#"+p.id,longText(p.name+" · "+(p.category||"Other")),longText(p.shop),money(p.price),number(p.stock),
 p.hidden?label("Hidden","red"):p.suspended?label("Seller suspended","amber"):p.seller_status!=="approved"?label("Selling restricted","amber"):p.paused?label("Seller paused","amber"):label("Visible","green"),
 (actions.append(action(p.hidden?"Restore":"Hide",!p.hidden,()=>moderation("listing",{id:p.id,hidden:!p.hidden},p.hidden?"Restore this listing? It will remain unavailable if its seller is suspended.":"Hide this listing? Buyers cannot purchase it and its active broadcasts will end.",p.hidden?"Listing restored.":"Listing hidden."))),actions)
 ]});
 table("ownerListings",["ID","Product","Shop","Price","Stock","Status","Action"],rows,"No matching products.")
}
function renderBroadcasts(){
 if(!snapshot)return;
 const modes={saver:"Data saver",balanced:"Balanced",hd:"HD test"};
 const rows=snapshot.broadcasts.map(r=>[longText(r.title),longText(r.shop),"#"+r.product,number(r.viewers)+" / "+number(r.limit||4),number(r.connected),number(r.reconnecting),number(r.peak),number(r.rejoins),number(r.cheers||0),number(r.chat_sent||0),modes[r.quality]||"Balanced",Math.floor((r.uptime||0)/60)+"m "+((r.uptime||0)%60)+"s",label((r.host_age||0)>15?"Host poll delayed":"LIVE",(r.host_age||0)>15?"amber":"green"),action("End live",true,()=>moderation("broadcast",{id:r.id},"End this test broadcast for the host and connected viewers?","Broadcast ended."))]);
 table("ownerBroadcasts",["Broadcast","Seller","Product ID","Joined / cap","Reported connected","Reconnecting","Peak","Rejoins","Cheers","Comments sent","Preset","Uptime","Status","Action"],rows,"No active broadcasts.")
}
function renderReviews(){
 if(!snapshot)return;
 const rows=(snapshot.reviews||[]).map(r=>["#"+r.order_id,date(r.updated_at),longText(r.shop),longText(r.product),r.rating+"/5",longText(r.comment||"—"),r.hidden?label("Hidden","red"):label("Visible","green"),
 action(r.hidden?"Restore":"Hide",!r.hidden,()=>moderation("review",{id:r.order_id,hidden:!r.hidden},r.hidden?"Restore this review to the shop rating?":"Hide this review and exclude it from the displayed shop rating?",r.hidden?"Review restored.":"Review hidden."))]);
 table("ownerReviews",["Order","Updated (MU)","Shop","Product","Rating","Review","Status","Action"],rows,"No demo reviews yet.")
}
function renderAudit(){
 if(!snapshot)return;
 table("ownerAudit",["Time (MU)","Action","Target"],snapshot.audit.map(a=>[date(a.created_at),longText(a.action),longText(a.target)]),"No owner moderation or export actions yet.")
}
function render(){
 const m=snapshot.metrics;
 txt("kCommission",money(m.commission));txt("kGross",money(m.gross));txt("kShare",money(m.seller_share));txt("kOrderCount",number(m.orders)+" demo orders");txt("kUsers",number(m.accounts));txt("kSuspended",number(m.suspended)+" suspended");
 txt("kSellers",number(m.sellers));txt("kBuyers",number(m.buyers));txt("kListings",number(m.visible_products));txt("kLive",number(m.live));txt("kViewers",number(m.viewers));txt("liveGlobalCapacity",number(m.viewers)+" / "+number(m.preview_viewer_limit||24));txt("liveConnected",number(m.connected_viewers));txt("liveRoomsCount",number(m.live));
 const sellerPercent=m.gross?m.seller_share/m.gross*100:0,vyroPercent=m.gross?m.commission/m.gross*100:0;
 $("splitSeller").style.width=sellerPercent+"%";$("splitVyro").style.width=vyroPercent+"%";
 txt("splitSellerValue",money(m.seller_share));txt("splitVyroValue",money(m.commission));
 txt("relayStatus",snapshot.relaySettingsError?"Check settings":snapshot.relayConfigured?((snapshot.relayProvider||"TURN")+" · configured, unverified"):"Not configured");$("relayStatus").className="pill "+(snapshot.relayConfigured?"green":"amber");
 txt("dbPath","SQLite · "+snapshot.databaseDirectory);txt("storageId",snapshot.storage.identifier);txt("storageDate",date(snapshot.storage.created_at));
 const pm=snapshot.paymentTotals,po=snapshot.payoutTotals;
 if(pm&&po){
 txt("paymentGross",money(pm.gross));txt("paymentFees",money(pm.commission));txt("paymentCounts",number(pm.successes)+" / "+number(pm.declined)+" / "+number(pm.cancelled));
 txt("paymentCheck",pm.gross===m.gross&&pm.commission===m.commission?"Matches":"Check discrepancy");
 txt("payoutAvailable",money(po.available));txt("payoutAwaiting",money(po.awaiting_delivery));txt("payoutReserved",money(po.reserved));txt("payoutCompleted",money(po.completed));txt("pendingPayoutCount",number(po.pending));
 }
 const rt=snapshot.refundTotals||{};
 txt("pendingCases",number(rt.open));txt("caseRefundAmount",money(rt.amount));txt("caseRefundFee",money(rt.commission));txt("caseNetGross",money(rt.net_gross??m.gross));txt("caseNetFee",money(rt.net_commission??m.commission));txt("caseNetShare","Net seller earnings: "+money(rt.net_share??m.seller_share)+" · "+number(rt.count)+" full demo refund(s)");
 txt("ownerNetSummary","Refunds: "+money(rt.amount)+" · Net sales: "+money(rt.net_gross??m.gross)+" · Net VYRO commission: "+money(rt.net_commission??m.commission));
 renderCases();renderPayments();renderPayouts();txt("pendingSellers",number(m.pending_sellers));renderApplications();renderOrders();renderUsers();renderListings();renderBroadcasts();renderReviews();renderAudit();
}
function makeSelect(options,current){
 const select=el("select");
 for(const [value,name] of options){const opt=el("option","",name);opt.value=value;select.append(opt)}
 select.value=current;return select
}
function fieldLabel(text,field){const l=el("label","",text);l.append(field);return l}
function renderLaunch(){
 if(!launchSnapshot)return;
 txt("launchReviewed",launchSnapshot.reviewed+" / "+launchSnapshot.checks.length);
 txt("ownerSupportCount",number(launchSnapshot.support_open));txt("ownerRehearsalCount",number(launchSnapshot.seller_submitted));
 const checks=$("ownerLaunchChecks"),mcb=$("ownerMcbChecks"),mobile=$("ownerMobileChecks");checks.replaceChildren();mcb.replaceChildren();mobile.replaceChildren();
 for(const c of launchSnapshot.checks){
  const card=el("article","launch-card"),form=el("form");
  card.append(el("h3","",c.title),el("p","muted",c.description));
  const select=makeSelect([["not_started","Not started"],["in_progress","In progress"],["reviewed","Review recorded"]],c.status);
  const note=el("textarea");note.rows=3;note.maxLength=300;note.value=c.note;note.placeholder="Review reference or remaining tasks";
  const save=el("button","secondary","Save checklist entry");save.type="submit";
  form.append(fieldLabel("Review status",select),fieldLabel("Non-sensitive notes",note),save);
  form.onsubmit=e=>{e.preventDefault();if(select.value==="reviewed"&&note.value.trim().length<3){msg("Record a short review note first.",true);return}run(async()=>{await api("launch/check",{key:c.key,status:select.value,note:note.value.trim(),demo_only:true});await refresh()},"Checklist entry saved. Launch remains disabled.")};
  if(c.updated_at)card.append(el("small","muted","Last updated "+date(c.updated_at)));
  card.append(form);(c.key.startsWith("mcb_")?mcb:c.key.startsWith("mobile_")||["delivery_regions","trust_operations","pilot"].includes(c.key)?mobile:checks).append(card)
 }
 const tickets=$("ownerSupportTickets");tickets.replaceChildren();
 if(!launchSnapshot.tickets.length)tickets.append(el("div","empty","No demo support tickets yet."));
 for(const t of launchSnapshot.tickets){
  const card=el("article","launch-card");
  card.append(el("h3","","#"+t.id+" · "+t.subject),el("p","muted",t.shop+" · account #"+t.uid+" · "+t.category+" · "+date(t.updated_at)),label(({open:"Awaiting owner",answered:"Answered",closed:"Closed"})[t.status],t.status==="closed"?"green":"amber"));
  for(const m of t.messages){
   const bubble=el("div","support-message");bubble.append(el("small","muted",(m.author==="owner"?"Owner":"Customer")+" · "+date(m.created_at)),el("p","",m.message));card.append(bubble)
  }
  if(t.status!=="closed"&&t.messages.length<20){
   const reply=el("textarea");reply.rows=3;reply.maxLength=800;reply.placeholder="Fictional response only";
   card.append(fieldLabel("Owner response",reply));
   function send(decision){
    if(reply.value.trim().length<3){msg("Enter a response of at least three characters.",true);return}
    if(decision==="closed"&&!window.confirm("Close this demo support ticket?"))return;
    run(async()=>{await api("support/reply",{id:t.id,message:reply.value.trim(),decision,demo_only:true});await refresh()},"Demo ticket updated.")
   }
   const actions=el("div","owner-launch-actions");
   if(t.status==="open"&&t.messages.length<19)actions.append(action("Send reply",false,()=>send("answered")));
   actions.append(action("Reply & close",false,()=>send("closed")));card.append(actions)
  }
  tickets.append(card)
 }
 const rehearsals=$("ownerRehearsals");rehearsals.replaceChildren();
 if(!launchSnapshot.rehearsals.length)rehearsals.append(el("div","empty","No seller checklists submitted yet."));
 for(const r of launchSnapshot.rehearsals){
  const card=el("article","launch-card");
  card.append(el("h3","",r.shop+" · #"+r.uid),el("p","muted",(r.merchant_type==="business"?"Fictional business":"Individual demo seller")+" · "+date(r.submitted_at)),label(({submitted:"Awaiting review",reviewed:"Demo checklist reviewed",changes_requested:"Changes requested"})[r.status],r.status==="reviewed"?"green":"amber"),el("p","muted","Five fictional checks confirmed. Not identity verified."));
  if(r.note)card.append(el("p","",r.note));
  if(r.status==="submitted"&&r.seller_status==="approved"&&!r.suspended){
   const note=el("textarea");note.rows=3;note.maxLength=400;note.placeholder="Non-sensitive feedback for seller";card.append(fieldLabel("Review feedback",note));
   function decide(decision){
    if(note.value.trim().length<3){msg("Enter review feedback first.",true);return}
    run(async()=>{await api("launch/rehearsal",{uid:r.uid,decision,note:note.value.trim(),demo_only:true});await refresh()},"Fictional checklist updated. No identity verification.")
   }
   const actions=el("div","owner-launch-actions");actions.append(action("Record demo review",false,()=>decide("reviewed")),action("Request changes",false,()=>decide("changes_requested")));card.append(actions)
  }
  rehearsals.append(card)
 }
}
async function fetchTransfers(){
 const session=ownerToken,r=await api("transfers");if(session!==ownerToken)return;
 transferOverview=r;renderReconcile()
}
function renderReconcile(){
 if(!transferOverview)return;
 const a=transferOverview.summary;
 txt("transferPending",number(a.pending));txt("transferAwaiting",money(a.awaiting));txt("transferMatched",money(a.matched_amount));txt("transferUnmatched",number(a.unmatched));
 table("ownerTransfers",["Reference","Buyer","Expected amount","Status","Created (MU)","Payment"],transferOverview.requests.map(r=>[longText(r.ref),"#"+r.buyer,money(r.amount),label(VyroFinance.states[r.status]||r.status,r.status==="matched"?"green":"amber"),date(r.created_at),longText(r.payment_ref||"—")]),"No fictional transfer requests yet.");
 table("ownerCredits",["Synthetic ID","Reference","Credit","Result","Imported (MU)"],transferOverview.credits.map(r=>[longText(r.transaction_id),longText(r.reference),money(r.amount),label(VyroFinance.outcomes[r.outcome]||r.outcome,r.outcome==="matched"?"green":"amber"),date(r.imported_at)]),"No synthetic credits imported yet.")
}
function sampleStatement(){
 const requests=(transferOverview?.requests||[]).filter(r=>r.status==="pending").slice(0,200);
 if(!requests.length)throw Error("No pending fictional transfer requests. Create one at buyer checkout first.");
 // Stable IDs make repeated sample imports idempotent.
 return ["demo_transaction_id,reference,amount_mur",...requests.map(r=>"SIM-"+r.ref.slice(5)+","+r.ref+","+(r.amount/100).toFixed(2))].join("\n")
}
async function importStatement(){
 const csv=$("statementCsv").value;const r=await api("transfer/import",{csv,demo_only:$("statementDemo").checked});
 txt("statementResult",r.matched+" matched · "+r.unmatched+" unmatched · "+r.duplicates+" duplicate row(s) ignored. No real money moved.");
 $("statementDemo").checked=false;
 await refresh()
}
function clearEstimate(){
 ownerEstimate=null;$("estimateResult").replaceChildren();$("estimatePrint").disabled=true;txt("estimateStatus","")
}
function invalidateOwnerFinance(){
 ownerFinance=null;$("ownerFinanceCsv").disabled=true;$("ownerFinancePrint").disabled=true;$("ownerFinanceReport").replaceChildren();clearEstimate();txt("ownerFinanceStatus","Load the selected period.")
}
function ownerSelection(){const p=VyroFinance.reportAnchor("ownerFinance"),scope=$("ownerFinanceSeller").value||"all";return {...p,scope,path:p.path+"/"+encodeURIComponent(scope)}}
async function loadOwnerFinance(){
 const selected=ownerSelection(),session=ownerToken;
 invalidateOwnerFinance();txt("ownerFinanceStatus","Loading demo report…");
 const r=await api("finance-period/"+selected.path);if(session!==ownerToken||selected.path!==ownerSelection().path)return;
 ownerFinance={...r,requestPath:selected.path};VyroFinance.report($("ownerFinanceReport"),r,true);$("ownerFinanceCsv").disabled=false;$("ownerFinancePrint").disabled=false;txt("ownerFinanceStatus","Report loaded.")
}
async function calculateEstimate(){
 const {kind,anchor,path}=ownerSelection(),session=ownerToken;
 clearEstimate();
 const inputs={period:kind,anchor,demo_only:true,rate:$("estimateRate").value,fixed:$("estimateFixed").value,expenses:$("estimateExpenses").value};
 const signature=()=>JSON.stringify([ownerSelection().path,$("estimateRate").value,$("estimateFixed").value,$("estimateExpenses").value]);
 const initial=signature();txt("estimateStatus","Calculating hypothetical fees…");
 const r=await api("finance-estimate",inputs);
 if(session!==ownerToken||initial!==signature())return;
 ownerEstimate=r;VyroFinance.estimateView($("estimateResult"),r);$("estimatePrint").disabled=false;txt("estimateStatus","Estimate calculated for all sellers.")
}
async function refresh(){
 const session=ownerToken;const [overview,launch,md]=await Promise.all([api("overview"),api("launch"),api("moderation")]);
 if(session!==ownerToken)return;snapshot=overview;launchSnapshot=launch;moderationData=md;render();renderLaunch();renderModeration();if(!$("reconcile").hidden)await fetchTransfers();if(!$("finance").hidden)await loadOwnerFinance();if(!$("deliveries").hidden)await fetchDeliveries();if(!$("beta").hidden)await fetchBeta()
}
async function unlock(){
 await run(async()=>{
  const pw=$("ownerPassword").value;
  if(pw.length<16)throw Error("Use your separate owner password of at least 16 characters.");
  const result=await api("login",{password:pw});ownerToken=result.token;$("ownerPassword").value="";
  try{await refresh()}catch(e){showGate();throw e}
  $("ownerGate").hidden=true;$("ownerDashboard").hidden=false;$("ownerLogout").hidden=false;
 },"Owner dashboard unlocked.")
}
function switchTab(id){
 if(id!=="beta")clearBetaCode();
 for(const x of document.querySelectorAll(".manage-section"))x.hidden=x.id!==id;
 for(const b of document.querySelectorAll("[data-section]")){if(b.dataset.section===id)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")}
 if(id==="beta")run(fetchBeta);if(id==="verification")run(fetchVerification);if(id==="risk")run(fetchRisk);if(id==="moderation")run(fetchModeration);if(id==="reconcile")run(fetchTransfers);if(id==="finance")run(loadOwnerFinance);if(id==="deliveries")run(fetchDeliveries);
}
async function csvExport(payments=false){
 await run(async()=>{
  const blob=await api(payments?"payment-export":"export",undefined,true);
  const url=URL.createObjectURL(blob),a=el("a");a.href=url;a.download=payments?"VYRO-LIVE-demo-payments.csv":"VYRO-LIVE-demo-transactions.csv";document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
  await refresh()
 },"Demo transaction CSV prepared.")
}
document.addEventListener("DOMContentLoaded",async()=>{
 setupOwnerBeta();$("refreshVerification").onclick=()=>run(fetchVerification,"Verification queue refreshed.");$("refreshRisk").onclick=()=>run(fetchRisk,"Risk signals refreshed.");$("riskFilter").onchange=renderRisk;
 $("refreshModeration").onclick=()=>run(fetchModeration,"Moderation refreshed.");
 $("moderationActionForm").onsubmit=e=>{e.preventDefault();const id=Number($("moderationUid").value),decision=$("moderationAction").value,reason=$("moderationReason").value.trim();if(!confirm("Record "+decision+" for account #"+id+"? "+(["ban","suspend"].includes(decision)?"This ends sessions and live activity without deleting orders.":"This decision will be visible to the account.")))return;run(async()=>{await api("moderation/action",{id,action:decision,reason});$("moderationReason").value="";await refresh()},"Owner decision recorded.")};
 $("refreshDeliveries").onclick=()=>run(fetchDeliveries,"Delivery dashboard refreshed.");
 $("ownerDeliverySearch").oninput=renderDeliveryOrders;$("ownerDeliveryStatus").onchange=renderDeliveryOrders;$("ownerDeliveryMethod").onchange=renderDeliveryOrders;
 $("ownerDeliveryRegion").onchange=updateDeliveryRateInput;$("deliveryRateForm").onsubmit=e=>{e.preventDefault();run(saveDeliveryRate)};
 VyroFinance.periodInput("ownerFinance");
 $("ownerFinancePeriod").onchange=()=>{VyroFinance.periodInput("ownerFinance");invalidateOwnerFinance()};
 $("ownerFinanceMonth").onchange=invalidateOwnerFinance;$("ownerFinanceSeller").oninput=invalidateOwnerFinance;
 $("ownerFinanceForm").onsubmit=e=>{e.preventDefault();run(loadOwnerFinance)};
 $("ownerFinanceCsv").onclick=()=>run(async()=>{if(!ownerFinance)return;const data=ownerFinance,session=ownerToken;const blob=await api("finance-period-export/"+data.requestPath,undefined,true);if(session===ownerToken&&data===ownerFinance)VyroFinance.download(blob,"VYRO-demo-finance-"+data.start+"-"+data.end+".csv")},"Demo financial CSV prepared.");
 $("ownerFinancePrint").onclick=()=>{if(ownerFinance)VyroFinance.reportPrint(ownerFinance,true)};
 for(const id of ["estimateRate","estimateFixed","estimateExpenses"])$(id).oninput=clearEstimate;
 $("estimateForm").onsubmit=e=>{e.preventDefault();run(calculateEstimate)};
 $("estimatePrint").onclick=()=>{if(ownerEstimate)VyroFinance.estimatePrint(ownerEstimate)};
 $("refreshReconcile").onclick=()=>run(fetchTransfers,"Fictional reconciliation refreshed.");
 $("fillSynthetic").onclick=()=>run(async()=>{$("statementCsv").value=sampleStatement();$("statementDemo").checked=false},"Fictional sample filled. Review it before importing.");
 $("downloadSynthetic").onclick=()=>run(async()=>{VyroFinance.download(new Blob([sampleStatement()],{type:"text/csv;charset=utf-8"}),"VYRO-fictional-statement.csv")},"Fictional sample CSV prepared.");
 $("statementForm").onsubmit=e=>{e.preventDefault();run(importStatement,"Fictional import processed.")};
 $("ownerLogin").onsubmit=e=>{e.preventDefault();unlock()};
 $("ownerLogout").onclick=()=>run(async()=>{try{await api("logout",{})}finally{showGate()}},"Owner dashboard locked.");
 $("reloadOwner").onclick=()=>run(refresh,"Dashboard refreshed.");
 $("downloadCsv").onclick=()=>csvExport(false);$("downloadPayments").onclick=()=>csvExport(true);$("paymentSearch").oninput=renderPayments;$("payoutSearch").oninput=renderPayouts;$("caseSearch").oninput=renderCases;
 $("orderSearch").oninput=renderOrders;$("userSearch").oninput=renderUsers;$("listingSearch").oninput=renderListings;$("sellerSearch").oninput=renderApplications;
 document.querySelectorAll("[data-section]").forEach(b=>b.onclick=()=>switchTab(b.dataset.section));
 try{const result=await api("status");$("ownerSetup").hidden=result.configured;$("ownerLoginButton").disabled=!result.configured}
 catch(e){msg(e.message,true)}
});

const moderationLabels={warning:"Warning",strike:"Strike",suspend:"Suspended",ban:"Banned",restore:"Restored"};
function selectModerationUser(id,decision="warning"){
 $("moderationUid").value=id;$("moderationAction").value=decision;$("moderationReason").value="";switchTab("moderation");$("moderationActionForm").scrollIntoView({block:"start"})
}
function moderationReview(path,id,choice){
 const note=window.prompt("Enter a reason for this owner decision (5–400 characters). It will be recorded.");
 if(note===null)return;
 if(note.trim().length<5||note.trim().length>400){msg("Enter a reason of 5–400 characters.",true);return}
 if(path==="appeal"&&choice==="accepted"&&!confirm("Accept this appeal? If it is the current suspension or ban, access will be restored."))return;
 run(async()=>{await api("moderation/"+path,{id,status:choice,note:note.trim()});await refresh()},"Review recorded.")
}
async function fetchModeration(){
 const session=ownerToken,data=await api("moderation");if(session===ownerToken){moderationData=data;renderModeration()}
}
function renderModeration(){
 if(!moderationData)return;
 const {reports,appeals,actions,pending}=moderationData;txt("moderationPending",number(pending));
 const reportRows=reports.map(r=>{
  const buttons=el("div","manage-actions");buttons.append(action("Review account",false,()=>selectModerationUser(r.target)));
  if(r.status==="pending")buttons.append(action("Mark reviewed",false,()=>moderationReview("report",r.id,"reviewed")),action("Dismiss",false,()=>moderationReview("report",r.id,"dismissed")));
  return ["#"+r.id,date(r.created_at),longText(r.shop+" #"+r.target), "#"+r.reporter,r.category,longText(r.note),label(r.status,r.status==="pending"?"amber":"green"),longText(r.decision_note||"—"),buttons]
 });
 table("moderationReports",["Report","Date (MU)","Seller","Reporter","Category","Details","State","Review note","Actions"],reportRows,"No seller reports.");
 const appealRows=appeals.map(a=>{
  const buttons=el("div","manage-actions");buttons.append(action("Review account",false,()=>selectModerationUser(a.uid)));
  if(a.status==="pending")buttons.append(action("Accept appeal",false,()=>moderationReview("appeal",a.id,"accepted")),action("Uphold decision",false,()=>moderationReview("appeal",a.id,"upheld")));
  return ["#"+a.id,date(a.created_at),longText(a.shop+" #"+a.uid),longText(moderationLabels[a.action]+" #"+a.action_id+" · "+a.reason),longText(a.message),label(a.status,a.status==="pending"?"amber":"green"),longText(a.decision_note||"—"),buttons]
 });
 table("moderationAppeals",["Appeal","Date (MU)","Account","Decision","Appeal explanation","State","Decision note","Actions"],appealRows,"No account appeals.");
 table("moderationActions",["Decision","Date (MU)","Account","Action","Reason"],actions.map(a=>["#"+a.id,date(a.created_at),longText(a.shop+" #"+a.uid),label(moderationLabels[a.action],["ban","suspend"].includes(a.action)?"red":"green"),longText(a.reason)]),"No recorded owner decisions.")
}

async function fetchVerification(){
 const session=ownerToken,data=await api("verification");if(session===ownerToken){verificationData=data;renderVerificationQueue()}
}
function renderVerificationQueue(){
 if(!verificationData)return;txt("verificationPending",number(verificationData.pending));const root=$("ownerVerificationRequests");root.replaceChildren();
 if(!verificationData.items.length)root.append(el("div","empty","No verification preparation submitted."));
 for(const r of verificationData.items){
  const card=el("article","launch-card");
  const name=r.profile_changed?"Profile changed · resubmission required":({submitted:"Awaiting review",reviewed:"Preparation reviewed",changes_requested:"Changes requested"})[r.status];
  card.append(el("h3","","#"+r.id+" · "+r.shop),el("p","muted","Account #"+r.uid+" · "+r.island+" · "+r.merchant_type+" · "+date(r.submitted_at)),label(name,r.status==="reviewed"&&!r.profile_changed?"green":"amber"));
  card.append(el("p","muted","Seller affirmed six fictional preparation items. No evidence or documents collected."));
  if(r.note)card.append(el("p","",r.note));
  if(r.status==="submitted"&&!r.profile_changed&&!r.suspended&&r.seller_status==="approved"){
   const form=el("form"),note=el("textarea");note.rows=3;note.required=true;note.minLength=5;note.maxLength=400;note.placeholder="Fictional review reason";
   const choose=makeSelect([["reviewed","Record preparation review"],["changes_requested","Request changes"]],"reviewed");
   const submit=el("button","primary","Record review");submit.type="submit";
   form.append(fieldLabel("Decision",choose),fieldLabel("Note shown to seller",note),submit);
   form.onsubmit=e=>{e.preventDefault();run(async()=>{await api("verification/review",{id:r.id,decision:choose.value,note:note.value.trim(),demo_only:true});await fetchVerification()},"Preparation review recorded. No real identity verified.")};card.append(form);
  }
  root.append(card)
 }
}
async function fetchRisk(){
 const session=ownerToken,data=await api("risk");if(session===ownerToken){riskData=data;renderRisk()}
}
function renderRisk(){
 if(!riskData)return;
 txt("riskTotal",number(riskData.total));txt("riskUnreviewed",number(riskData.unreviewed));txt("riskFollowUp",number(riskData.follow_up));
 txt("riskLimit",riskData.total>riskData.items.length?"Showing first "+riskData.items.length+" current signals. Review ongoing cases separately.":"Current signals only. A changed signal requires a fresh review.");
 const root=$("ownerRiskSignals"),filter=$("riskFilter").value||"all";root.replaceChildren();
 const items=riskData.items.filter(r=>filter==="all"||r.status===filter);
 if(!items.length)root.append(el("div","empty","No matching demo risk signals."));
 for(const r of items){
  const card=el("article","launch-card");
  card.append(el("h3","",r.shop+" #"+r.uid),el("p","muted",r.island+" · Account "+r.moderation_state),el("strong","",r.description+" · "+r.count),label(({unreviewed:"Unreviewed",follow_up:"Follow-up",reviewed:"Reviewed"})[r.status],r.status==="reviewed"?"green":"amber"));
  if(r.note)card.append(el("p","",r.note+" · "+date(r.updated_at)));
  const form=el("form"),note=el("textarea");note.rows=2;note.required=true;note.minLength=5;note.maxLength=400;note.value=r.note||"";note.placeholder="Non-sensitive findings or follow-up";
  const choose=makeSelect([["reviewed","Reviewed — no automatic action"],["follow_up","Needs follow-up"]],r.status==="follow_up"?"follow_up":"reviewed");
  const submit=el("button","secondary","Save review");submit.type="submit";form.append(fieldLabel("Review status",choose),fieldLabel("Owner-only note",note),submit);
  form.onsubmit=e=>{e.preventDefault();run(async()=>{await api("risk/review",{uid:r.uid,signal:r.signal,fingerprint:r.fingerprint,decision:choose.value,note:note.value.trim(),demo_only:true});await fetchRisk()},"Risk review saved. No account restriction applied.")};
  card.append(form,action("Open account moderation",false,()=>selectModerationUser(r.uid,"warning")));root.append(card)
 }
}

function clearBetaCode(){
 $("betaNewCode").value="";txt("betaCodeExpiry","");$("betaCodePanel").hidden=true;
}
async function fetchBeta(){
 const session=ownerToken,data=await api("beta");if(session===ownerToken){betaData=data;renderBeta()}
}
function renderBeta(){
 if(!betaData)return;const b=betaData;
 txt("betaActive",number(b.active_invites));txt("betaJoined",number(b.joined));txt("betaPending",number(b.pending_feedback));
 txt("betaSettingStatus",b.invite_required?"Invite-only registration enabled":"Preview registration open to anyone with preview access");
 txt("betaToggle",b.invite_required?"Allow preview registration":"Require invitations");$("betaToggle").disabled=false;
 table("betaInvites",["Invitation","Tester","Intended role","Expires (MU)","Status","Account","Action"],b.invites.map(i=>[
 "#"+i.id,longText(i.label),i.intended_role,date(i.expires_at),label(i.status,i.status==="available"?"green":"amber"),i.used_by?"#"+i.used_by:"—",
 i.status==="available"?action("Revoke",true,()=>{if(confirm("Revoke this unused invitation?"))run(async()=>{await api("beta/revoke",{id:i.id,demo_only:true});await fetchBeta()},"Unused invitation revoked.")}):"—"
 ]),"No invitations yet.");
 const root=$("betaFeedbackQueue");root.replaceChildren();
 if(!b.feedback.length)root.append(el("div","empty","No test results received."));
 for(const f of b.feedback){
  const card=el("article","launch-card");card.append(el("h3","",f.feature),label(f.outcome==="passed"?"Worked":"Problem found",f.outcome==="passed"?"green":"amber"),el("p","muted",f.tester_label+" · Account #"+f.uid),el("p","muted",f.device+" · "+(f.app_mode==="home_screen"?"Home-screen app":f.app_mode==="browser"?"Browser":"Unknown mode")+" · "+date(f.created_at)));
  if(f.note)card.append(el("p","long-cell",f.note));
  if(f.reviewed_at)card.append(el("p","muted","Reviewed "+date(f.reviewed_at)));
  else card.append(action("Mark reviewed",false,()=>run(async()=>{await api("beta/review",{id:f.id,demo_only:true});await fetchBeta()},"Test result marked reviewed.")));
  root.append(card)
 }
}
function setupOwnerBeta(){
 $("refreshBeta").onclick=()=>run(fetchBeta,"Mobile beta refreshed.");
 $("betaHideCode").onclick=clearBetaCode;
 $("betaToggle").onclick=()=>{if(!betaData)return;const required=!betaData.invite_required;if(!confirm(required?"Require invitations for new registrations? Existing accounts will still work.":"Allow registration without invitations for anyone with preview access?"))return;run(async()=>{await api("beta/settings",{invite_required:required,demo_only:true});await fetchBeta()},"Beta registration setting saved.")};
 $("betaInviteForm").onsubmit=e=>{
  e.preventDefault();if(!$("betaCodePanel").hidden&&!confirm("Create another code? Save the previous code first; it cannot be shown again."))return;
  run(async()=>{
   const session=ownerToken;clearBetaCode();const r=await api("beta/invite",{label:$("betaTesterLabel").value.trim(),intended_role:$("betaRole").value,demo_only:true});
   if(session!==ownerToken)return;
   $("betaNewCode").value=r.code;txt("betaCodeExpiry","Expires "+date(r.expires_at)+" · one registration only");$("betaCodePanel").hidden=false;$("betaTesterLabel").value="";await fetchBeta()
  },"Invitation created. Copy the code before hiding it.")
 };
}
