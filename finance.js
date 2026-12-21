"use strict";
// Shared presentation and print helpers: fictional records only; no gateway or bank connection.
const VyroFinance=(()=>{
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e};
 const money=c=>"Rs "+new Intl.NumberFormat("en-MU",{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(c||0)/100);
 const month=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Indian/Mauritius",year:"numeric",month:"2-digit"}).formatToParts(new Date()).filter(x=>x.type==="year"||x.type==="month").sort((a,b)=>a.type==="year"?-1:1).map(x=>x.value).join("-");
 function tbl(headers,rows){
   const t=make("table",undefined,"finance-table"),head=make("thead"),hr=make("tr"),body=make("tbody");
   for(const h of headers){const th=make("th",h);th.scope="col";hr.append(th)}head.append(hr);t.append(head);
   for(const row of rows){const r=make("tr");for(const value of row)r.append(make("td",value??""));body.append(r)}t.append(body);return t
 }
 function download(blob,filename){
   const url=URL.createObjectURL(blob),a=make("a");a.href=url;a.download=filename;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 const states={pending:"Awaiting demo match",matched:"Matched (demo)",expired:"Expired",cancelled:"Cancelled",exception:"Review required"};
 const outcomes={matched:"Matched",unknown_reference:"Unknown reference",amount_mismatch:"Amount mismatch",not_pending:"Request not pending",expired:"Expired request",listing_changed:"Listing changed / unavailable",buyer_unavailable:"Buyer unavailable"};
 function clearPrint(){document.querySelector?.(".vyro-print-sheet")?.remove();document.body?.classList.remove("vyro-printing")}
 function print(title,subtitle,body){
   clearPrint();
   const sheet=make("section",undefined,"vyro-print-sheet");
   sheet.append(make("div","VYRO LIVE","print-brand"),make("h1",title),make("p","SIMULATION ONLY — NOT PROOF OF PAYMENT, NOT A TAX INVOICE","print-warning"),make("p",subtitle),...body);
   document.body.append(sheet);document.body.classList.add("vyro-printing");
   window.addEventListener("afterprint",clearPrint,{once:true});
   try{window.print()}catch(e){clearPrint();throw e}
 }
 function requestPrint(r){
   print(r.status==="matched"?"Demo transfer receipt":"Demo invoice / transfer request",r.ref+" · "+(states[r.status]||r.status)+" · "+new Date(r.created_at*1000).toLocaleString("en-MU",{timeZone:"Indian/Mauritius"}),[
     make("p","No real bank transfer. Do not send money."),
     tbl(["Product","Quantity","Unit price","Total"],r.items.map(i=>[i.name,i.quantity,money(i.price),money(i.price*i.quantity)])),
     make("h2","Total: "+money(r.amount)),make("p",r.payment_ref?"Demo payment: "+r.payment_ref+" · Demo order(s): "+(r.orders||[]).join(", ")+" · Demo refunds: "+money(r.refunded):"No order created until an exact fictional credit is matched.")
   ])
 }
 function receipt(p){
   print("Demo payment receipt",p.ref+" · "+(p.created_at?new Date(p.created_at*1000).toLocaleString("en-MU",{timeZone:"Indian/Mauritius"}):"Date not recorded"),[
     make("p","Simulated payment. No money was collected."),
     tbl(["Item","Recorded amount"],[["Original demo payment",money(p.amount)],["Demo refunds",money(p.refunded_amount)],["Net simulated amount",money(p.amount-(p.refunded_amount||0))],["Order lines",p.order_count],["Checkout",p.checkout_id||"Not recorded"],["Transfer reference",p.transfer_ref||"Not applicable"]])
   ])
 }
 function report(target,r,owner=false){
   target.replaceChildren();
   const t=r.totals;
   const kpis=make("div",undefined,"seller-kpis");
   for(const [label,v] of [["Gross demo sales",t.gross],["Net sales",t.net_sales],["Net VYRO commission",t.net_commission],["Net seller earnings",t.net_share]]){
     const card=make("div");card.append(make("span",label),make("strong",money(v)));kpis.append(card)
   }
   target.append(kpis,make("p","Demo refunds: "+money(t.refunds)+" · Reversed commission: "+money(t.reversed)+" · "+t.count+" order line(s)","muted"));
   if(owner){
     target.append(make("h3","Seller breakdown"));
     const wrap=make("div",undefined,"finance-scroll");
     wrap.append(tbl(["Shop / seller","Gross","Refunds","Net commission","Net earnings"],r.sellers.map(s=>[s.shop+" #"+s.seller,money(s.gross),money(s.refunds),money(s.net_commission),money(s.net_share)])));target.append(wrap)
   }
   target.append(make("h3","Order lines"));
   if(r.rows_truncated)target.append(make("p","Showing latest "+r.limit+" of "+t.count+" order lines. Totals include all lines; CSV exports up to 10,000.","muted"));
   const wrap=make("div",undefined,"finance-scroll");
   wrap.append(tbl(["Order","Product","Gross","Refunds","Net commission","Net earnings"],r.orders.map(o=>["#"+o.id,o.product+" × "+o.quantity,money(o.gross),money(o.refunds),money(o.net_commission),money(o.net_share)])));
   target.append(wrap)
 }
 function reportPrint(r,owner=false){
   const t=r.totals, body=[make("p","Sales attributed to original sale month (Mauritius time). Later recorded refunds adjust that month. Processing fees, taxes and payouts excluded."),
     tbl(["Gross sales","Refunds","Net sales","Net commission","Net seller earnings"],[[money(t.gross),money(t.refunds),money(t.net_sales),money(t.net_commission),money(t.net_share)]]),
     make("p","Original commission "+money(t.commission)+" · Reversals "+money(t.reversed)+" · "+t.count+" order line(s).")];
   if(owner)body.push(make("h2","Seller breakdown (latest report, up to 250 sellers)"),tbl(["Shop","Gross","Net commission","Net earnings"],r.sellers.map(s=>[s.shop+" #"+s.seller,money(s.gross),money(s.net_commission),money(s.net_share)])));
   body.push(make("h2","Demo order lines"),tbl(["Order","Product","Gross","Refunds","Net earnings"],r.orders.map(o=>["#"+o.id,o.product+" × "+o.quantity,money(o.gross),money(o.refunds),money(o.net_share)])));
   if(r.rows_truncated)body.push(make("p","Only "+r.limit+" order lines printed; totals include all lines. Use CSV for further detail."));
   print(owner?"Monthly demo finance report":"Monthly demo seller statement",r.month+" · MUR",body)
 }
 return {month,money,tbl,download,states,outcomes,requestPrint,receipt,report,reportPrint,clearPrint}
})();
