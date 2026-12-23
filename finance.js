"use strict";
// Shared presentation and print helpers: fictional records only; no gateway or bank connection.
const VyroFinance=(()=>{
 const make=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=String(text);if(cls)e.className=cls;return e};
 const money=c=>"Rs "+new Intl.NumberFormat("en-MU",{minimumFractionDigits:2,maximumFractionDigits:2}).format(Number(c||0)/100);
 const month=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Indian/Mauritius",year:"numeric",month:"2-digit"}).formatToParts(new Date()).filter(x=>x.type==="year"||x.type==="month").sort((a,b)=>a.type==="year"?-1:1).map(x=>x.value).join("-");
 const today=()=>new Intl.DateTimeFormat("en-CA",{timeZone:"Indian/Mauritius",year:"numeric",month:"2-digit",day:"2-digit"}).formatToParts(new Date()).reduce((a,p)=>(a[p.type]=p.value,a),{}); 
 function reportAnchor(prefix){
   const kind=document.getElementById(prefix+"Period").value,anchor=document.getElementById(prefix+"Month").value;
   return {kind,anchor,path:encodeURIComponent(kind)+"/"+encodeURIComponent(anchor)}
 }
 function periodInput(prefix){
   const kind=document.getElementById(prefix+"Period").value,input=document.getElementById(prefix+"Month");
   const d=today();input.type=kind==="month"?"month":"date";
   input.value=kind==="month"?month():d.year+"-"+d.month+"-"+d.day;
   document.getElementById(prefix+"DateLabel").textContent=kind==="month"?"Sale month (MU)":kind==="week"?"Any day of week (MU)":"Sale date (MU)"
 }
 const range=r=>r.start===r.end?r.start:r.start+" to "+r.end;
 const dateTime=ts=>ts?new Date(ts*1000).toLocaleString("en-MU",{timeZone:"Indian/Mauritius"}):"Date not recorded";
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
   print(r.status==="matched"?"Demo transfer receipt":"Demo transfer request",r.ref+" · "+(states[r.status]||r.status)+" · "+new Date(r.created_at*1000).toLocaleString("en-MU",{timeZone:"Indian/Mauritius"}),[
     make("p","No real bank transfer. Do not send money."),
     tbl(["Product","Quantity","Unit price","Delivery fee","Total"],r.items.map(i=>[i.name+(i.variant_label?" · "+i.variant_label:""),i.quantity,money(i.price),money(i.delivery_fee),money(i.price*i.quantity+(i.delivery_fee||0))])),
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
   for(const [label,v] of [["Gross incl. delivery",t.gross],["Net sales",t.net_sales],["Net VYRO commission",t.net_commission],["Net seller earnings",t.net_share]]){
     const card=make("div");card.append(make("span",label),make("strong",money(v)));kpis.append(card)
   }
   target.append(make("p",range(r)+" · "+r.scope+" · Mauritius time","muted"),kpis,make("p","Original commission: "+money(t.commission)+" · Demo refunds: "+money(t.refunds)+" · Reversed commission: "+money(t.reversed)+" · "+t.count+" order line(s)","muted"));
   if(r.delivery)target.append(make("p","Included delivery fees: "+money(r.delivery.gross)+" · Refunded delivery fees: "+money(r.delivery.refunds)+" · Net delivery fees: "+money(r.delivery.net)+". Commission excludes delivery.","muted"));
   if(owner){
     target.append(make("h3","Seller breakdown"));
     const wrap=make("div",undefined,"finance-scroll");
     wrap.append(tbl(["Shop / seller","Gross","Refunds","Net commission","Net earnings"],r.sellers.map(s=>[s.shop+" #"+s.seller,money(s.gross),money(s.refunds),money(s.net_commission),money(s.net_share)])));target.append(wrap)
   }
   target.append(make("h3","Order lines"));
   if(r.rows_truncated)target.append(make("p","Showing latest "+r.limit+" of "+t.count+" order lines. Totals include all lines; CSV exports up to 10,000.","muted"));
   const wrap=make("div",undefined,"finance-scroll");
   wrap.append(tbl(["Order","Product","Gross incl. delivery","Delivery fee","Refunds","Original commission","Reversed","Net commission","Net earnings"],r.orders.map(o=>["#"+o.id,o.product+" × "+o.quantity,money(o.gross),money(o.delivery_fee),money(o.refunds),money(o.commission),money(o.reversed),money(o.net_commission),money(o.net_share)])));
   target.append(wrap)
 }
 function reportPrint(r,owner=false){
   const t=r.totals, body=[make("p","Sales attributed to original sale date (Mauritius time). Later recorded refunds adjust the original sale period. Processing fees, taxes and payouts excluded."),
     tbl(["Gross sales","Refunds","Net sales","Net commission","Net seller earnings"],[[money(t.gross),money(t.refunds),money(t.net_sales),money(t.net_commission),money(t.net_share)]]),
     make("p","Original commission "+money(t.commission)+" · Reversals "+money(t.reversed)+" · "+t.count+" order line(s).")];
   if(r.delivery)body.push(make("p","Gross and net sales include delivery. Delivery fees: "+money(r.delivery.gross)+" · Refunded fees: "+money(r.delivery.refunds)+" · Net fees: "+money(r.delivery.net)+". Commission excludes delivery."));
   if(owner)body.push(make("h2","Seller breakdown (latest report, up to 250 sellers)"),tbl(["Shop","Gross","Net commission","Net earnings"],r.sellers.map(s=>[s.shop+" #"+s.seller,money(s.gross),money(s.net_commission),money(s.net_share)])));
   body.push(make("h2","Demo order lines"),tbl(["Order","Product","Gross incl. delivery","Fee","Refunds","Commission","Reversed","Net commission","Net earnings"],r.orders.map(o=>["#"+o.id,o.product+" × "+o.quantity,money(o.gross),money(o.delivery_fee),money(o.refunds),money(o.commission),money(o.reversed),money(o.net_commission),money(o.net_share)])));
   if(r.rows_truncated)body.push(make("p","Only "+r.limit+" order lines printed; totals include all lines. Use CSV for further detail."));
   print(owner&&r.seller_id===null?"Demo finance report":"Demo seller sales & commission statement",range(r)+" · "+r.scope+" · MUR",body)
 }
 function customerPrint(doc,invoice=false){
   const p=doc.payment,lines=doc.orders,first=lines[0],body=[];
   body.push(make("p","Reference: "+(invoice?"INV-DEMO-":"RCT-DEMO-")+p.ref),make("p","Demo payment: "+p.ref+" · "+dateTime(p.created_at)));
   if(p.checkout_id)body.push(make("p","Checkout: "+p.checkout_id));
   if(p.transfer_ref)body.push(make("p","Bank transfer rehearsal: "+p.transfer_ref));
   if(first.demo_recipient)body.push(make("p","Fictional recipient: "+first.demo_recipient+" · "+[first.demo_address,first.demo_area].filter(Boolean).join(" · ")));
   body.push(make("p","Seller names reflect current shop profiles. Historical records may lack fictional delivery information. No actual payment was collected or delivery arranged by this demo."));
   body.push(tbl(["Order / shop","Product","Qty","Unit price","Delivery","Gross incl. delivery","Refund"],lines.map(o=>["#"+o.id+" · "+o.shop+" #"+o.seller,o.product,o.quantity,money(o.unit_price),money(o.delivery_fee),money(o.amount),money(o.refund)])));
   const shipping=lines.reduce((n,o)=>n+(o.delivery_fee||0),0);
   if(lines.some(o=>o.delivery_method&&o.delivery_method!=="legacy"))body.push(make("p","Fulfilment: "+(first.delivery_method==="collection"?"Seller collection": "Home delivery · "+first.delivery_region)+" (fictional)."),tbl(["Charge breakdown","MUR"],[["Discounted product subtotal",money(p.amount-shipping)],["Total delivery fees",money(shipping)]]));
   const discounted=lines.filter(o=>o.promo_code);
   if(discounted.length){body.push(tbl(["Discount code","Product","Before discount / unit","Discount"],discounted.map(o=>[o.promo_code,o.product,money(o.original_unit_price),money((o.original_unit_price-o.unit_price)*o.quantity)])))}
   body.push(tbl(["Summary","MUR"],[["Original simulated amount",money(p.amount)],["Demo refunds",money(doc.refunds)],["Net simulated amount",money(doc.net)]]));
   if(doc.refunds)body.push(make("p","Refund references: "+lines.filter(o=>o.refund_ref).map(o=>o.refund_ref).join(", ")));
   body.push(make("p","Simulation only. Not a request for real payment, proof of payment, or tax invoice. Taxes not calculated. Delivery fees shown are fictional only."));
   print(invoice?"Customer demo invoice":"Customer demo payment receipt","VYRO LIVE · Mauritius · MUR",body)
 }
 function deliveryNote(o){
   const method=o.delivery_method==="collection"?"Seller collection":o.delivery_method==="home"?"Home delivery":"Legacy demo delivery";
   const state=({placed:"Order placed",confirmed:"Confirmed",packed:"Packed",dispatched:o.delivery_method==="collection"?"Ready for collection":"Dispatched",delivered:o.delivery_method==="collection"?"Collected":"Delivered",refunded:"Demo refunded"})[o.delivery_status]||o.delivery_status;
   print(o.delivery_method==="collection"?"Demo collection note":"Demo delivery note","Demo order #"+o.id+" · "+dateTime(o.created_at),[
     make("p","FICTIONAL ONLY — NOT A SHIPPING LABEL OR PROOF OF DELIVERY"),
     make("p","Shop: "+o.shop+" · "+method+" · "+state),
     make("p","Demo reference: "+(o.demo_tracking||"Not generated yet")),
     make("p","Fictional recipient: "+(o.demo_recipient||"Not recorded")),
     make("p","Fictional address / collection: "+[o.demo_address,o.demo_area,o.delivery_region].filter(Boolean).join(" · ")),
     tbl(["Product","Quantity","Allocated fictional delivery charge"],[[o.product,o.quantity,money(o.delivery_fee)]]),
     make("p",(o.case?.state==="open"?"OPEN DEMO CASE — fulfilment on hold. ":o.delivery_status==="refunded"?"REFUNDED — do not fulfil. ":"")+"No real delivery or collection arranged.")
   ])
 }
 function estimateBody(r){
   return [
     make("p",range(r)+" · All sellers · Mauritius time"),
     make("p","Hypothetical rate "+(r.rate_bp/100).toFixed(2)+"% + "+money(r.fixed)+" per successful demo payment. Fees assumed retained after refunds. No actual fees, taxes, or payouts. All payment methods use the same illustrative rate."),
     tbl(["Estimate basis","Amount"],[["Successful demo payments",r.payment_count],["Original simulated payment value",money(r.payment_gross)],["Net sales after recorded refunds",money(r.net_sales)],["Net VYRO commission",money(r.net_commission)],["Less hypothetical processing fees",money(r.estimated_fees)],["Less other hypothetical expenses",money(r.expenses)],["Estimated operating result",money(r.estimated_result)]]),
     make("p","Planning illustration, not accounting profit or a bank quotation. No fees charged to buyers or deducted from sellers. No entries are recorded in the ledger.")
   ]
 }
 function estimateView(target,r){target.replaceChildren(...estimateBody(r))}
 function estimatePrint(r){print("Platform cost & earnings estimate",range(r)+" · MUR",estimateBody(r))}
 return {month,money,tbl,download,states,outcomes,requestPrint,receipt,report,reportPrint,clearPrint,reportAnchor,periodInput,range,customerPrint,deliveryNote,estimateView,estimatePrint}
})();
