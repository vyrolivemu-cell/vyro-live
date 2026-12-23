"use strict";
const $=id=>document.getElementById(id);
const currency=new Intl.NumberFormat("en-MU",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=n=>"Rs "+currency.format(Number(n)/100);
let paymentHistory=[],walletState=null,pendingPayout=null,caseOrder=null;
let transferState=[],sellerFinance=null;
let accountUpdates={items:[],unread:0},installPrompt=null,supportTickets=[],sellerRehearsal=null;
let sellerStats=null,stockProduct=null,reviewOrder=null,notificationState={items:[],unread:0},notificationRequest=null,detailVersion=0;
let editedProduct=null,orderFilter="all",editPhoto="",editPhotoBusy=false,editPhotoVersion=0;
const categories=["Electronics","Fashion","Beauty","Home & Living","Sports & Outdoors","Food & Grocery","Kids & Baby","Other"];
let shopDirectory=[],activeShop=null,shopState=null,shopRequest=0,categoryRequest=0,marketCategory="",categoryProducts=null;
let cart=[],pendingCheckout=null,cartLoaded=false;
let promoQuote=null,savedState=null,featuredState=null,sharedProduct=null,eventRequest=0;
let deliveryRates=[],deliveryRateRequest=0;
let reportTarget=null,appealEmail="",moderationEpoch=0,verificationState=null;
let catalogueState=null,catalogueIndex=0,catalogueRequest=0,catalogueTimer=null;
let variantProduct=null,variantDraft=[],galleryProduct=null,galleryPhoto="",galleryBusy=false,galleryVersion=0;
let token="",me=null,products=[],myProducts=[],orders=[],filter="all",page="discover",photo="",photoBusy=false,photoVersion=0,pending=new Set();
try{token=sessionStorage.getItem("vyro10-session")||""}catch{}
function setToken(t){
 if(token!==t){clearBetaFeedback();clearVerification();clearModeration();catalogueRequest++;catalogueState=null;catalogueIndex=0;variantProduct=null;variantDraft=[];galleryProduct=null;galleryPhoto="";galleryVersion++;for(const id of ["variantDialog","galleryDialog"])if($(id).open)$(id).close();deliveryRates=[];deliveryRateRequest++;$("deliveryMethod").value="";resetDistricts();promoQuote=null;savedState=null;featuredState=null;sharedProduct=null;$("cartPromoCode").value="";$("savedProducts").replaceChildren();$("savedShops").replaceChildren();$("myEvents").replaceChildren();$("myPromos").replaceChildren();caseOrder=null;if($("caseDialog").open)$("caseDialog").close();$("caseNote").value="";paymentHistory=[];transferState=[];sellerFinance=null;if(typeof VyroFinance!=="undefined")VyroFinance.clearPrint();$("transferList").replaceChildren();$("sellerFinanceReport").replaceChildren();$("sellerFinanceCsv").disabled=true;$("sellerFinancePrint").disabled=true;walletState=null;pendingPayout=null;status("payoutStatus","");try{sessionStorage.removeItem("vyro18-payout")}catch{};clearRecovery();clearSecurity();clearLaunchViews();accountUpdates={items:[],unread:0};activeShop=null;shopState=null;shopDirectory=[];categoryProducts=null;cart=[];pendingCheckout=null;cartLoaded=false;sellerStats=null;notificationState={items:[],unread:0};stockProduct=null;reviewOrder=null;try{sessionStorage.removeItem("vyro12-cart")}catch{}}
 token=t;try{if(t)sessionStorage.setItem("vyro10-session",t);else sessionStorage.removeItem("vyro10-session")}catch{}
}
function restoreCart(){
 if(cartLoaded)return;cartLoaded=true;
 try{const saved=JSON.parse(sessionStorage.getItem("vyro12-cart")||"null");if(saved?.uid===me.id){cart=Array.isArray(saved.items)?saved.items.filter(x=>Number.isInteger(x.id)&&Number.isInteger(x.quantity)&&x.quantity>0&&x.quantity<=99&&Number.isInteger(x.price)).slice(0,25):[];pendingCheckout=saved.pending||null}}catch{}
}
function saveCart(){try{if(me)sessionStorage.setItem("vyro12-cart",JSON.stringify({uid:me.id,items:cart,pending:pendingCheckout}));else sessionStorage.removeItem("vyro12-cart")}catch{}}

function node(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function button(text,cls,click){const b=node("button",cls,text);b.type="button";b.onclick=click;return b}
function status(id,text,error=false){const e=$(id);e.textContent=text;e.classList.toggle("error",error);e.hidden=!text}
function notice(text,error=false){status("globalStatus",text,error)}
async function api(path,data,{timeout=0}={}){
 const controller=timeout&&typeof AbortController!=="undefined"?new AbortController():null;
 const timer=controller?setTimeout(()=>controller.abort(),timeout):null;
 try{
 let r;
 try{r=await fetch("/api/"+path,{method:data===undefined?"GET":"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Vyro-Token":token},body:data===undefined?undefined:JSON.stringify(data),...(controller?{signal:controller.signal}:{})})}
 catch{throw Error("Connection unavailable. Check your internet and try again.")}
 let result;try{result=await r.json()}catch{const e=Error(r.status===401?"Private preview access expired. Reload and enter your preview credentials.":"Unexpected server response. Please try again.");if(!r.ok)e.status=r.status;throw e}
 if(!r.ok){const e=Error(result.error||"Request failed");e.status=r.status;throw e}return result
 }finally{if(timer!==null)clearTimeout(timer)}
}
async function task(key,fn,id="globalStatus",message="Done."){
 if(pending.has(key))return false;
 pending.add(key);status(id,"Please wait…");
 try{await fn();status(id,message);return true}
 catch(e){status(id,e.message||"Something went wrong.",true);return false}
 finally{pending.delete(key)}
}
function requireAccount(){if(!me){navigate("account");throw Error("Sign in first.")}}
function navigate(destination,sharedId=null){
 if(page==="studio"&&destination!=="studio"&&typeof exitStudioPreview==="function"&&!room)exitStudioPreview();
 if(page==="account"&&destination!=="account"){clearRecovery();clearSecurity();clearModeration();clearBetaFeedback()}
 if(destination==="account"){loadBetaStatus().catch(()=>{});if(me)loadBetaFeedback().catch(e=>status("betaFeedbackStatus",e.message,true))}
 page=destination;
 for(const section of document.querySelectorAll(".view"))section.hidden=section.id!==destination;
 for(const b of document.querySelectorAll("[data-nav]")){if(b.dataset.nav===destination)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")}
 $("desktopTitle").textContent={discover:"Explore",live:"Live",studio:"Studio",orders:"Orders",account:"Account",cart:"Cart",notifications:"Updates",shops:"Shops",storefront:"Shop",payments:"Payment history",transfers:"Demo bank transfers",finance:"Seller statement",wallet:"Demo earnings & payouts",help:"Help centre",rehearsal:"Seller launch rehearsal",verification:"Seller verification preparation",events:"Upcoming live shows",saved:"Saved & followed",growth:"Grow your shop"}[destination];
 if(destination==="events")loadEvents().catch(e=>notice(e.message,true));
 if(destination==="saved")loadSaved().catch(e=>notice(e.message,true));
 if(destination==="growth")loadGrowth().catch(e=>notice(e.message,true));
 if(destination==="discover")loadFeatured().catch(()=>{});
 if(destination==="cart"){renderCart();if(me&&!pendingCheckout){loadProducts().catch(e=>notice(e.message,true));loadDeliveryRates().catch(e=>status("deliveryQuoteStatus",e.message,true))}}
 if(destination==="live")listLive(sharedId).catch(e=>notice(e.message,true));
 if(destination==="orders"&&me)loadOrders().catch(e=>notice(e.message,true));
 if(destination==="studio"&&me)refreshSellerAccess().catch(e=>notice(e.message,true));
 if(destination==="shops")loadShops().catch(e=>notice(e.message,true));
 if(destination==="payments")loadPayments().catch(e=>notice(e.message,true));
 if(destination==="transfers")loadTransfers().catch(e=>notice(e.message,true));
 if(destination==="finance"){if(me)loadSellerFinance().catch(e=>status("sellerFinanceStatus",e.message,true));else status("sellerFinanceStatus","Sign in to view your own demo sales.",true)}
 if(destination==="wallet")loadWallet().catch(e=>notice(e.message,true));
 if(destination==="account"&&me)loadSessions().catch(e=>status("securityStatus",e.message,true));
 if(destination==="help"){renderSupport();if(me)loadSupport().catch(e=>status("supportStatus",e.message,true))}
 if(destination==="rehearsal"){renderRehearsal();if(me?.seller_status==="approved")loadRehearsal().catch(e=>status("rehearsalStatus",e.message,true))}
 if(destination==="verification"){renderVerification();if(me?.seller_status==="approved")loadVerification().catch(e=>status("verificationStatus",e.message,true))}
 if(destination==="notifications")loadNotifications().catch(e=>notice(e.message,true));
 window.scrollTo({top:0,behavior:"instant"})
}
function photoSlots(p){return p&&!p.hidden&&!p.paused?(p.photo_slots|| (p.has_photo?[1]:[])):[]}
function photoUrl(p,slot){return slot===1?"/api/photo/"+p.id:"/api/gallery/"+p.id+"/"+slot}
function media(p,slot=null){
 const box=node("div","product-media"),slots=photoSlots(p),shown=slot??slots[0];
 if(shown&&slots.includes(shown)){const img=node("img");img.src=photoUrl(p,shown);img.alt=p.name+" · photo "+shown;img.loading="lazy";box.append(img)}

 else{const blank=node("div","placeholder","◇");blank.append(node("small","","No photo yet"));box.append(blank)}
 return box
}
function variationLabel(v){return [v.size,v.colour].filter(Boolean).join(" / ")}
function variationFor(p,id){return (p?.variants||[]).find(v=>v.id===id)}
function cartStock(p,row){if(!p)return 0;return row.variant_id?variationFor(p,row.variant_id)?.stock??0:(p.variants?.length?0:p.stock)}
function cartLineName(row,p){const v=variationFor(p,row.variant_id);return (p?.name||row.name)+(row.variant_id?" · "+(v?variationLabel(v):row.variant_label||"Unavailable option"):"")}
function galleryView(p){
 const slots=photoSlots(p),wrap=node("div","detail-gallery"),hero=node("div","gallery-hero");hero.append(media(p));wrap.append(hero);
 if(slots.length>1){const thumbs=node("div","gallery-thumbs");for(const slot of slots){
  const b=button("","gallery-thumb",()=>{hero.replaceChildren(media(p,slot));for(const child of thumbs.children)child.setAttribute("aria-pressed",String(child===b))});
  b.setAttribute("aria-label","View product photo "+slot);b.setAttribute("aria-pressed",String(slot===slots[0]));b.append(media(p,slot));thumbs.append(b)
 }wrap.append(thumbs)}
 return wrap
}
function empty(text){return node("div","empty",text)}
function productCard(p,own=false){
 const card=node("article","product");card.id=own?"own-"+p.id:"product-"+p.id;
 const body=node("div","product-body");
 const seller=button(p.shop,"shop text-button",()=>openShop(p.seller));seller.style.padding="0";seller.style.background="transparent";
 body.append(seller);body.append(node("span","island-tag",p.seller_island||"Mauritius"));if(p.featured&&!own)body.append(node("span","shop-marker","Featured"));if(p.seller_reviewed)body.append(node("span","shop-marker","Demo shop reviewed"));if(p.review_count)body.append(node("div","rating-line",ratingText(p.seller_rating,p.review_count)));body.append(node("div","category-tag",p.category||"Other"),node("div","product-name",p.name),node("div","price",money(p.price)),node("div","stock",p.hidden?"Hidden by owner":p.paused?"Paused by seller":p.stock?p.stock+" available":"Sold out"));
 if(own){
 const actions=node("div","product-actions manage-actions");
 actions.append(button("Edit","secondary",()=>openEdit(p)),button(p.variants?.length?"Variation stock":"Update stock","secondary",()=>openStock(p)),button("Manage variations","secondary",()=>openVariants(p)),button("Gallery ("+(p.photo_slots?.length??(p.has_photo?1:0))+"/4)","secondary",()=>openGallery(p)),button(p.paused?"Resume listing":"Pause listing","",()=>task("pause"+p.id,async()=>{
 requireAccount();if(!confirm(p.paused?"Resume this listing?":"Pause this listing? It will be removed from the marketplace and any related live broadcast will end."))throw Error("No changes made.");
 await api("product/pause",{id:p.id,paused:!p.paused});await Promise.all([loadMine(),loadProducts(),loadSellerDashboard().catch(()=>{})]);
 },"globalStatus",p.paused?"Listing resumed (unless hidden by owner).":"Listing paused.")));
 if(!p.hidden&&!p.paused&&p.stock>=1&&p.stock<=5)body.append(node("span","low-stock-label","Low stock"));
 body.append(actions);
 }
 if(p.variants?.length)body.append(node("p","muted variation-meta",p.variants.length+" size / colour options"));
 if(!own){
 const actions=node("div","product-actions");
 if(p.description)body.append(node("p","listing-desc",p.description));
 body.append(button("View details","detail-link",()=>showDetails(p)));
 const buy=button(p.variants?.length?"Choose options":"Add to cart","primary",()=>p.variants?.length?showDetails(p):purchase(p.id));
 buy.disabled=p.stock===0||me?.id===p.seller;
 const like=button((p.liked?"♥":"♡")+" "+p.likes,p.liked?"liked":"",()=>task("like"+p.id,async()=>{requireAccount();await api("like",{id:p.id,active:!p.liked});await refreshMarketViews()},"globalStatus",p.liked?"Like removed.":"Product liked."));
 like.setAttribute("aria-label",p.liked?"Unlike product":"Like product");
 actions.append(buy,like);body.append(actions);
 const lower=node("div","follow-row");
 if(me?.id!==p.seller)lower.append(button(p.following?"Following ✓":"Follow seller","",()=>task("follow"+p.seller,async()=>{requireAccount();await api("follow",{seller:p.seller,active:!p.following});await refreshMarketViews()},"globalStatus",p.following?"Seller unfollowed.":"Seller followed.")));
 lower.append(button("Share ↗","",()=>shareProduct(p)));body.append(lower)
 }
 card.append(media(p),body);return card
}
async function shareLink(kind,id,title){
 const url=new URL(location.href);url.search="";url.hash="";url.searchParams.set(kind,String(id));
 try{if(navigator.share){await navigator.share({title,url:url.href});return}
 if(navigator.clipboard){await navigator.clipboard.writeText(url.href);notice("Private link copied. Preview access is still required.");return}}
 catch(e){if(e.name==="AbortError")return}
 notice("Private link: "+url.href)
}
async function shareProduct(p){
 const url=new URL(location.href);url.search="";url.hash="";url.searchParams.set("product",p.id);
 try{if(navigator.share){await navigator.share({title:p.name,text:p.shop+" · "+money(p.price),url:url.href});return}
 if(navigator.clipboard){await navigator.clipboard.writeText(url.href);notice("Private product link copied. Preview credentials are still required.");return}}
 catch(e){if(e.name==="AbortError")return}
 notice("Private product link: "+url.href)
}
function updateFilters(){for(const b of document.querySelectorAll("[data-filter]"))b.classList.toggle("active",b.dataset.filter===filter)}
function renderProducts(){
 if(catalogueState){const list=catalogueState.items;$("productCount").textContent=list.length+" shown";$("products").replaceChildren(...(list.length?list.map(p=>productCard(p)):[empty("No matching products.")]));$("cataloguePage").textContent="Page "+(catalogueIndex+1);$("cataloguePrev").disabled=catalogueIndex===0;$("catalogueNext").disabled=!catalogueState.has_more;return}
 const q=$("search").value.trim().toLowerCase();
 const list=(categoryProducts||products).filter(p=>(filter==="all"||(filter==="following"&&p.following)||(filter==="liked"&&p.liked))&&(!$("categoryFilter").value||p.category===$("categoryFilter").value)&&([p.name,p.shop,p.bio,p.category,p.description].some(v=>String(v).toLowerCase().includes(q))));
 $("productCount").textContent=list.length+" product"+(list.length===1?"":"s");
 $("products").replaceChildren(...(list.length?list.map(p=>productCard(p)):[empty(q||$("categoryFilter").value?"No matching products.":filter==="all"?"No products yet. Create your first listing in Studio.":"Nothing here yet. Like products or follow sellers to build your feed.")]));
}
async function loadCatalogue(index=0){
 const request=++catalogueRequest,session=token;
 const range=id=>$(id).value.trim()===""?null:Math.round(Number($(id).value)*100);
 const body={q:$("search").value.trim(),category:$("categoryFilter").value,island:$("islandFilter").value,feed:filter,sort:$("catalogueSort").value||"newest",stock:!!$("catalogueStock").checked,minimum:range("catalogueMin"),maximum:range("catalogueMax"),page:index};
 $("cataloguePrev").disabled=true;$("catalogueNext").disabled=true;status("catalogueStatus","Searching catalogue…");
 try{
 const result=await api("catalogue/search",body);
 if(request!==catalogueRequest||session!==token)return;
 catalogueIndex=result.page;catalogueState=result;categoryProducts=result.items;
 for(const p of result.items){const i=products.findIndex(x=>x.id===p.id);if(i<0)products.push(p);else products[i]=p}
 renderProducts();status("catalogueStatus","");
 }catch(e){if(request===catalogueRequest&&session===token)status("catalogueStatus",e.message,true)}
}
function scheduleCatalogue(){clearTimeout(catalogueTimer);catalogueRequest++;catalogueTimer=setTimeout(()=>loadCatalogue(0),250)}
async function loadProducts(){
 const fresh=await api("products");
 // Include cart listings that are outside the marketplace's latest 100.
 if(me&&cart.length){const extra=await api("cart-products",{ids:cart.map(x=>x.id)});
 for(const p of extra)if(!fresh.some(x=>x.id===p.id))fresh.push(p)}
 products=fresh;await loadCatalogue(catalogueIndex);renderCart();if(typeof updateLiveProduct==="function")updateLiveProduct()
}
function renderCategoryChips(){
 $("categoryChips").replaceChildren(...["",...categories].map(cat=>{
 const b=button(cat||"All categories","secondary"+(marketCategory===cat?" selected":""),()=>chooseCategory(cat));
 b.setAttribute("aria-pressed",String(marketCategory===cat));return b
 }))
}
async function loadCategory(cat){
 marketCategory=cat;$("categoryFilter").value=cat;renderCategoryChips();await loadCatalogue(0)
}
function chooseCategory(cat){loadCategory(cat).catch(e=>notice(e.message,true))}
function renderShops(){
 const q=$("shopSearch").value.trim().toLowerCase(),list=shopDirectory.filter(s=>[s.shop,s.bio].some(v=>String(v).toLowerCase().includes(q)));
 $("shopDirectory").replaceChildren(...(list.length?list.map(s=>{
 const c=node("article","panel shop-card"),avatar=node("div","shop-avatar",s.shop.slice(0,1).toUpperCase());
 c.append(avatar,node("h2","",s.shop));if(s.seller_reviewed)c.append(node("span","shop-marker","Demo shop reviewed"));
 c.append(node("p","muted",s.bio||"No shop description yet."),node("p","rating-line",ratingText(s.seller_rating,s.review_count)),node("p","muted",(s.island||"Mauritius")+" · "+s.product_count+" listings · "+s.followers+" followers"),button("Visit shop","primary",()=>openShop(s.id)));return c
 }):[empty("No matching approved shops.")]))
}
async function loadShops(){shopDirectory=await api("shops");renderShops()}
async function openShop(id){
 activeShop=id;shopState=null;navigate("storefront");$("shopHeader").replaceChildren(node("p","muted","Loading shop…"));$("shopProducts").replaceChildren();$("shopReviews").replaceChildren();$("shopProductCount").textContent="";
 await refreshShop().catch(e=>{if(activeShop===id){$("shopHeader").replaceChildren(empty(e.message));$("shopProducts").replaceChildren();$("shopReviews").replaceChildren()}})
}
async function refreshShop(){
 if(!activeShop)return;
 const id=activeShop,request=++shopRequest;const data=await api("shop/"+id);
 if(request!==shopRequest||activeShop!==id)return;
 shopState=data;const s=data.shop;
 const identity=node("div","shop-identity");identity.append(node("div","shop-avatar",s.shop.slice(0,1).toUpperCase()));
 const description=node("div");description.append(node("h1","",s.shop),node("span","island-tag",s.island||"Mauritius"));if(s.seller_reviewed)description.append(node("span","shop-marker","Demo shop reviewed · not identity verified"));description.append(node("p","muted",s.bio||"No shop description yet."),node("p","rating-line",ratingText(s.seller_rating,s.review_count)),node("p","muted",s.followers+" followers"));identity.append(description);
 const actions=node("div","shop-actions");
 if(me?.id!==s.id)actions.append(button(s.following?"Following ✓":"Follow shop","primary",()=>task("follow-shop",async()=>{requireAccount();await api("follow",{seller:s.id,active:!s.following});await refreshMarketViews()})));
 actions.append(button("Share shop","secondary",async()=>{const url=new URL(location.href);url.search="";url.hash="";url.searchParams.set("shop",String(s.id));try{if(navigator.clipboard){await navigator.clipboard.writeText(url.href);notice("Private shop link copied.");return}}catch{}notice("Private shop link: "+url.href)}));
 if(me&&me.id!==s.id)actions.append(button("Report seller","secondary",()=>openSellerReport(s)));
 $("shopHeader").replaceChildren(identity,actions);
 $("shopProductCount").textContent=data.products.length+" shown · "+s.product_count+" listings";
 $("shopProducts").replaceChildren(...(data.products.length?data.products.map(p=>productCard(p)):[empty("No visible products yet.")]));
 const reviews=$("shopReviews");reviews.replaceChildren(node("h2","","Shop reviews"),node("p","rating-line",ratingText(data.reviews.average,data.reviews.count)));
 for(const r of data.reviews.reviews){const review=node("article","review-item");review.append(node("strong","rating-line","★ "+r.rating+"/5"),node("p","muted","Verified demo purchase · "+r.product+" · "+orderDate(r.updated_at)));if(r.comment)review.append(node("p","",r.comment));reviews.append(review)}
}
async function refreshMarketViews(){await loadProducts();if(page==="storefront")await refreshShop();if(page==="shops")await loadShops();if(page==="saved")await loadSaved();if(page==="discover")await loadFeatured()}
function collectionCard(p){const c=productCard(p);c.removeAttribute("id");return c}
function collectionShop(s,allowRemove=false){
 const card=node("article","panel shop-card");
 card.append(node("div","shop-avatar",s.shop.slice(0,1).toUpperCase()),node("h2","",s.shop),node("p","muted",s.followers+" followers · "+s.product_count+" listings"),button("Visit shop","primary",()=>openShop(s.id)));
 if(allowRemove)card.append(button("Unfollow","secondary",()=>task("unfollow-saved"+s.id,async()=>{requireAccount();await api("follow",{seller:s.id,active:false});await loadSaved()})));
 return card
}
async function loadFeatured(){
 const session=token,data=await api("growth");if(session!==token)return;featuredState=data;
 $("featuredArea").hidden=!data.products.length&&!data.shops.length;
 $("featuredProducts").replaceChildren(...(data.products.length?data.products.map(collectionCard):[]));
 $("featuredProducts").previousElementSibling.hidden=!data.products.length;
 $("featuredShopArea").hidden=!data.shops.length;
 $("featuredShops").replaceChildren(...data.shops.map(s=>collectionShop(s)));
}
async function loadSaved(){
 $("savedGate").hidden=!!me;$("savedContent").hidden=!me;
 if(!me)return;const session=token,data=await api("saved");if(session!==token)return;savedState=data;
 $("savedProducts").replaceChildren(...(data.products.length?data.products.map(collectionCard):[empty("Like a product to save it here.")]));
 $("savedShops").replaceChildren(...(data.shops.length?data.shops.map(s=>collectionShop(s,true)):[empty("Follow a shop to find it here.")]));
}
function eventCard(e,own=false){
 const card=node("article","panel growth-card"),state=e.cancelled?"Cancelled":e.start_at*1000<Date.now()?"Scheduled time passed":"Upcoming";
 card.append(node("span","shop-marker",state),node("h2","",e.title),node("p","muted",e.shop+" · "+orderDate(e.start_at)+" (MU)"));
 if(e.product_name)card.append(node("p","",e.product_name));
 const actions=node("div","growth-actions");
 if(!e.cancelled){actions.append(button("Share show","secondary",()=>shareLink("event",e.id,e.title)));
 if(own){actions.append(button("Cancel announcement","quiet",()=>{if(confirm("Cancel this show announcement?"))task("cancel-event"+e.id,async()=>{await api("seller/event/cancel",{id:e.id});await loadGrowth()},"eventStatus","Show cancelled.")}))}
 else{actions.append(button("Visit shop","secondary",()=>openShop(e.seller)),button("Live now","quiet",()=>navigate("live")))}}
 card.append(actions);return card
}
async function loadEvents(id=null){
 const request=++eventRequest,data=id?[await api("event/"+id)]:await api("events");
 if(request!==eventRequest)return;
 $("eventList").replaceChildren(...(data.length?data.map(e=>eventCard(e)):[empty("No upcoming shows. Check back soon.")]));
}
function muTimestamp(value){const ms=Date.parse(value+":00+04:00");if(!Number.isFinite(ms))throw Error("Select a valid Mauritius date and time.");return Math.floor(ms/1000)}
async function loadGrowth(){
 const allowed=me?.seller_status==="approved";$("growthGate").hidden=allowed;$("growthContent").hidden=!allowed;
 if(!allowed){$("myEvents").replaceChildren();$("myPromos").replaceChildren();return}const session=token,data=await api("seller/growth");if(session!==token)return;
 const old=$("eventProduct").value,options=myProducts.filter(p=>!p.hidden&&!p.paused).map(p=>{const o=node("option","",p.name);o.value=p.id;return o});
 const blank=node("option","","No product selected");blank.value="";$("eventProduct").replaceChildren(blank,...options);if(options.some(o=>o.value===old))$("eventProduct").value=old;
 $("myEvents").replaceChildren(...(data.events.length?data.events.map(e=>eventCard(e,true)):[empty("No show announcements yet.")]));
 $("myPromos").replaceChildren(...(data.promos.length?data.promos.map(p=>{
 const card=node("article","panel growth-card"),active=p.active&&p.expires_at*1000>Date.now();
 card.append(node("span","shop-marker",active?"Active":p.active?"Expired":"Disabled"),node("h2","",p.code+" · "+p.percent+"% off"),node("p","muted","Expires "+orderDate(p.expires_at)+" (MU) · "+p.uses+" demo order lines"));
 if(active)card.append(button("Disable code","quiet",()=>{if(confirm("Disable this code for new requests? Existing transfer quotes keep their discount."))task("disable-code"+p.code,async()=>{await api("seller/promo/disable",{code:p.code});await loadGrowth()},"sellerPromoStatus","Code disabled.")}));
 return card
 }):[empty("No demo discount codes yet.")]));
 await loadSellerDashboard().catch(()=>{})
}
function cartItemsForPromo(){return cart.map(row=>({id:row.id,quantity:row.quantity,expected_price:row.price,...(row.variant_id?{variant_id:row.variant_id}:{})}))}
function cartSignature(){return JSON.stringify(cartItemsForPromo())}
function clearPromo(){promoQuote=null;$("cartPromoCode").value="";status("cartPromoStatus","");renderCart()}
async function applyCartPromo(){
 if(pendingCheckout||pending.has("promo-preview"))return;
 await task("promo-preview",async()=>{
 requireAccount();const code=$("cartPromoCode").value.trim().toUpperCase(),signature=cartSignature(),session=token;
 promoQuote=null;renderCart();
 const result=await api("promo/preview",{code,items:cartItemsForPromo()});
 if(session!==token||cartSignature()!==signature||$("cartPromoCode").value.trim().toUpperCase()!==code)throw Error("Cart changed. Apply your code again.");
 promoQuote={...result,signature};renderCart()
 },"cartPromoStatus","Demo code applied. Review discounted total.")
}
async function openShared(){
 const url=new URL(location.href),shop=url.searchParams.get("shop"),id=url.searchParams.get("product"),event=url.searchParams.get("event"),liveId=url.searchParams.get("live");
 if(shop&&/^\d{1,18}$/.test(shop)){await openShop(Number(shop));return}
 if(id&&/^\d{1,18}$/.test(id)){sharedProduct=await api("product/"+id);navigate("discover");showDetails(sharedProduct);return}
 if(event&&/^\d{1,18}$/.test(event)){navigate("events");await loadEvents(event);return}
 if(liveId&&/^[A-Za-z0-9_-]{8,32}$/.test(liveId)){if(!me){navigate("account");notice("Sign in to open the shared live show.");return}navigate("live",liveId)}
}
function renderSellerAccess(){
 const state=me?.seller_status||"none",approved=!!me&&state==="approved";
 if(!approved&&typeof releasePreview==="function")releasePreview();
 $("studioContent").hidden=!approved;$("sellerApplication").hidden=!me||approved;
 $("applicationForm").hidden=!(me&&["none","rejected"].includes(state));
 $("applicationTitle").textContent=({none:"Become a seller",pending:"Application pending",rejected:"Application not approved",revoked:"Selling access restricted"})[state]||"Become a seller";
 $("applicationMessage").textContent=({none:"Apply to open a shop. You can still shop with your account.",pending:"Your application is awaiting the platform owner's approval. Refresh to check.",rejected:"Your demo application was not approved. You may update your details and apply again.",revoked:"The owner has restricted selling access. Existing orders remain available in Orders. Contact the owner."})[state]||"";
 $("sellerAccessNote").textContent=me?.seller_reviewed?"Demo shop reviewed by owner. Not identity verified.":"Private preview seller. Identity not verified.";
 if(me&&state==="rejected"){$("applyShop").value=me.shop;$("applyBio").value=me.bio}
}
async function refreshSellerAccess(){
 const session=token;const fresh=await api("me");if(session!==token)return;me=fresh;renderSellerAccess();
 if(me.seller_status==="approved"){ $("shopName").value=me.shop;$("shopBio").value=me.bio;await Promise.all([loadMine(),loadSellerDashboard()]) }
}
function clearRecovery(){if($("recoveryCode")){$("recoveryCode").textContent="";$("recoveryResult").hidden=true;$("recoveryPassword").value=""}}
function recoveryState(){
 $("recoveryPanel").hidden=!me;$("forgotPassword").hidden=!!me;
 $("resetForm").hidden=true;
 $("recoveryState").textContent=me?.recovery_ready?"A recovery code is active.":"No recovery code is set.";
 if(!me)clearRecovery()
}
async function loadMine(){
 if(!me)return;
 myProducts=await api("mine");
 $("ownCount").textContent=sellerStats?.inventory.total??myProducts.length;
 renderInventory();
 const old=$("featured").value;
 $("featured").replaceChildren(...myProducts.filter(p=>!p.hidden&&!p.paused&&p.stock>0).map(p=>{const o=node("option","",p.name);o.value=p.id;return o}));if(myProducts.some(p=>!p.hidden&&!p.paused&&p.stock>0&&String(p.id)===old))$("featured").value=old;
}
function openEdit(p){
 editedProduct=p;editPhotoVersion++;editPhoto="";editPhotoBusy=false;$("editPhoto").value="";$("editPhotoPreview").hidden=!p.has_photo;if(p.has_photo)$("editPhotoPreview").src="/api/photo/"+p.id;$("removePhoto").checked=false;$("removePhoto").disabled=!p.photo_exists;
 $("editCategory").value=p.category||"Other";$("editDescription").value=p.description||"";$("editName").value=p.name;$("editPrice").value=(p.price/100).toFixed(2);$("editStock").value=p.stock;$("editStock").disabled=!!p.variants?.length;$("editVariantHint").hidden=!p.variants?.length;status("editStatus","");$("editDialog").showModal()
}
const deliverySteps=["placed","confirmed","packed","dispatched","delivered"];
const deliveryNames={placed:"Order placed",confirmed:"Confirmed",packed:"Packed",dispatched:"Dispatched",delivered:"Delivered",refunded:"Demo refunded",case_opened:"Order support case opened",case_response:"Seller response received",case_refunded:"Demo refund recorded",case_rejected:"Order support case rejected"};
function fulfilmentName(method){return method==="home"?"Home delivery":method==="collection"?"Seller collection":"Legacy demo"}
function orderStep(o,step){if(o.delivery_method==="collection"){if(step==="dispatched")return "Ready for collection";if(step==="delivered")return "Collected"}return deliveryNames[step]||step}
function orderDate(n){return n?new Date(n*1000).toLocaleString("en-MU",{timeZone:"Indian/Mauritius",dateStyle:"medium",timeStyle:"short"}):"Date not recorded"}
function totals(){
 const sales=orders.filter(o=>o.role==="Sale");const gross=sales.reduce((n,o)=>n+o.amount,0),fee=sales.reduce((n,o)=>n+o.commission,0);
 $("saleTotal").textContent=money(gross);$("ordersGross").textContent=money(gross);$("ordersShare").textContent=money(gross-fee);$("ordersCommission").textContent=money(fee);
 const refunds=sales.filter(o=>o.case?.state==="refunded"),amount=refunds.reduce((n,o)=>n+o.amount,0),commission=refunds.reduce((n,o)=>n+o.commission,0);$("orderRefundSummary").textContent="Demo refunds: "+money(amount)+" · Net sales: "+money(gross-amount)+" · Net seller share: "+money(gross-fee-amount+commission)+" · Net VYRO commission: "+money(fee-commission)
}
async function loadOrders(){
 if(!me){$("orderList").replaceChildren(empty("Sign in to view your transactions."));return}
 const session=token;const result=await api("orders");if(session!==token)return;orders=result;totals();renderOrders();
}
function renderOrders(){
 const q=$("orderQuery").value.trim().toLowerCase(),state=$("orderStatusFilter").value;
 const filtered=orders.filter(o=>(orderFilter==="all"||o.role===orderFilter)&&
 (state==="all"||(state==="cases"?o.case?.state==="open":state==="outstanding"?deliverySteps.slice(0,-1).includes(o.delivery_status):o.delivery_status===state))&&
 [o.product,o.id,o.checkout_id,o.demo_payment_ref,o.shop,o.demo_tracking,o.delivery_region].some(v=>String(v??"").toLowerCase().includes(q)));
 $("orderList").replaceChildren(...(filtered.length?filtered.map(o=>{
 const line=node("div","order"),left=node("div"),right=node("div","amount",money(o.amount));
 left.append(node("strong","",o.product),node("p","muted",o.role+" · Demo order #"+o.id),node("p","muted",(o.quantity||1)+" × "+money(o.unit_price??o.amount)),node("p","muted","VYRO commission "+money(o.commission)));
 if(o.promo_code)left.append(node("p","muted","Demo code "+o.promo_code+" · saved "+money((o.original_unit_price-o.unit_price)*o.quantity)));
 if(o.delivery_method&&o.delivery_method!=="legacy"){left.append(node("p","muted","Product subtotal "+money(o.amount-o.delivery_fee)),node("p","muted","Delivery fee (allocated) "+money(o.delivery_fee)))}
 if(o.role==="Sale")left.append(node("p","muted","Seller share "+money(o.amount-o.commission)));
 const detail=node("div","order-detail");
 detail.append(node("span","delivery-pill",orderStep(o,o.delivery_status)||"Order placed"),node("p","muted","Shop: "+o.shop+" · "+orderDate(o.created_at)));
 if(o.checkout_id)detail.append(node("p","muted","Checkout "+o.checkout_id));
 if(o.delivery_method&&o.delivery_method!=="legacy")detail.append(node("p","muted",fulfilmentName(o.delivery_method)+(o.delivery_origin?" · from "+o.delivery_origin:"")+(o.delivery_region?" · to "+o.delivery_region:"")+" (demo only)"));
 if(o.demo_tracking)detail.append(node("p","payment-reference",(o.delivery_method==="collection"?"Fictional collection reference: ":"Fictional tracking: ")+o.demo_tracking));
 if(o.demo_payment_ref)detail.append(node("p","payment-reference","Demo payment: "+o.demo_payment_ref));
 if(o.demo_recipient)detail.append(node("p","demo-address",(o.delivery_method==="collection"?"Fictional collection: ":"Fictional delivery: ")+o.demo_recipient+" · "+o.demo_address+" · "+o.demo_area));
 if(o.role==="Sale")detail.append(button(o.delivery_method==="collection"?"Print demo collection note":"Print demo delivery note","secondary",()=>VyroFinance.deliveryNote(o)));
 const progress=node("ol","delivery-progress");const current=deliverySteps.indexOf(o.delivery_status);
 deliverySteps.forEach((step,i)=>{const item=node("li",i<=current?"reached":"",orderStep(o,step));if(i===current)item.setAttribute("aria-current","step");progress.append(item)});if(current>=0)detail.append(progress);
 if(o.history?.length){const history=node("details","order-history");history.append(node("summary","","Status history"));for(const event of o.history)history.append(node("p","muted",orderStep(o,event.status)+" · "+orderDate(event.created_at)));detail.append(history)}
 renderCase(o,detail);
 if(o.role==="Sale"&&o.case?.state!=="open"&&current>=0&&current<deliverySteps.length-1){
 const next=deliverySteps[current+1];detail.append(button("Mark "+orderStep(o,next).toLowerCase(),"primary",()=>task("status"+o.id,async()=>{
 if(!confirm("Update demo order #"+o.id+" to "+orderStep(o,next)+"?"))throw Error("No changes made.");
 await api("order/status",{id:o.id,status:next});await Promise.all([loadOrders(),loadSellerDashboard().catch(()=>{})])
 },"globalStatus","Delivery status updated.")))
 }
 if(o.role==="Purchase"&&o.delivery_status==="delivered"){
 if(o.review_rating)detail.append(node("p","rating-line","Your rating: "+o.review_rating+"/5"+(o.review_hidden?" · Hidden by owner":"")));
 detail.append(button(o.review_rating?"Edit review":"Write a review","secondary",()=>openReview(o)));
 }
 line.append(left,right);const wrapper=node("article","order-card");wrapper.id="order-"+o.id;wrapper.append(line,detail);return wrapper}):[empty(me?"No matching transactions.":"Sign in to view your transactions.")]))
}
const caseNames={cancellation:"Cancellation request",return:"Return request",dispute:"Order dispute"};
const caseReasons={cancellation:["Changed mind","Ordered by mistake","Other demo reason"],return:["Item not as described","Item damaged","Changed mind","Other demo reason"],dispute:["Delivery issue","Item not as described","Other demo reason"]};
function renderCase(o,detail){
 const c=o.case;
 if(!c){
 if(o.role==="Purchase"&&deliverySteps.includes(o.delivery_status))detail.append(button("Request order support","secondary",()=>openCase(o)));
 return
 }
 const panel=node("div","case-panel");
 panel.append(node("strong","",caseNames[c.kind]||"Order support"),node("span","delivery-pill",c.state==="open"?"Awaiting owner decision":c.state==="refunded"?"Refund recorded (demo)":"Request rejected"),node("p","muted",c.reason+" · "+orderDate(c.created_at)));
 if(c.note)panel.append(node("p","case-note",c.note));
 if(c.seller_response)panel.append(node("p","",c.seller_response==="accept"?"Seller agrees to request":"Seller disagrees — owner review"),node("p","case-note",c.seller_note||""));
 if(c.state==="open"){
 panel.append(node("p","muted","Delivery changes are paused until the owner decides."));
 if(o.role==="Sale"&&!c.seller_response)panel.append(button("Respond to request","primary",()=>openCase(o)));
 }
 if(c.decision_note)panel.append(node("p","case-note","Owner decision: "+c.decision_note));
 if(c.state==="refunded")panel.append(node("p","rating-line","Simulated refund: "+money(c.refund_amount)),node("p","muted","Commission reversed: "+money(c.reversed_commission)),node("p","payment-reference","Refund: "+c.refund_ref),node("p","muted","No money transferred. Stock is not automatically restored."));
 detail.append(panel)
}
function caseOptions(sel,items){sel.replaceChildren(...items.map(([value,label])=>{const op=node("option","",label);op.value=value;return op}));sel.value=items[0]?.[0]||""}
function updateCaseReasons(){caseOptions($("caseReason"),(caseReasons[$("caseKind").value]||[]).map(x=>[x,x]))}
function openCase(o){
 caseOrder=o;const seller=o.role==="Sale";
 $("caseTitle").textContent=seller?"Respond to support request":"Request order support";
 $("caseProduct").textContent=o.product+" · Demo order #"+o.id+" · "+money(o.amount);
 $("caseKindLabel").hidden=seller;$("caseReasonLabel").hidden=seller;$("caseReason").disabled=seller;$("caseKind").disabled=seller;$("caseResponseLabel").hidden=!seller;$("caseResponse").disabled=!seller;
 if(!seller){const kinds=o.delivery_status==="delivered"?["return","dispute"]:o.delivery_status==="dispatched"?["dispute"]:["cancellation","dispute"];caseOptions($("caseKind"),kinds.map(k=>[k,caseNames[k]]));updateCaseReasons()}
 else $("caseResponse").value="accept";
 $("caseNote").value="";status("caseFormStatus","");$("caseSubmit").textContent=seller?"Send response":"Submit case";$("caseDialog").showModal()
}
async function submitCase(){
 if(!caseOrder||!me)return;const o=caseOrder;
 const body={id:o.id,note:$("caseNote").value,demo_only:true};
 const seller=o.role==="Sale";
 if(seller)body.response=$("caseResponse").value;else{body.kind=$("caseKind").value;body.reason=$("caseReason").value}
 if(await task("order-case",async()=>{await api(seller?"order/case-response":"order/case",body);await Promise.all([loadOrders(),loadNotifications().catch(()=>{}),loadSellerDashboard().catch(()=>{})])},"caseFormStatus","Recorded.")){
 $("caseDialog").close();caseOrder=null;$("caseNote").value="";notice(seller?"Demo response recorded.":"Demo support request submitted.")
 }
}
function showDetails(p,stayLive=false){
 const body=$("detailBody");body.replaceChildren(galleryView(p),node("div","category-tag",p.category),node("h2","",p.name),node("p","shop",p.shop),node("div","price",money(p.price)),node("p","muted",p.stock+" available"),node("p","detail-description",p.description||"No description provided."));
 const variants=p.variants||[];let selection=null;
 const buy=button("Add to cart","primary full",()=>{if(variants.length&&!selection)return;$("detailDialog").close();purchase(p.id,stayLive,selection?.id)});buy.disabled=!p.stock||me?.id===p.seller||variants.length>0;
 if(variants.length){
 const group=node("div","variant-picker");const label=node("label","","Choose size / colour");const select=node("select");select.setAttribute("aria-label","Choose size / colour");const blank=node("option","","Select option");blank.value="";select.append(blank);
 for(const v of variants){const o=node("option","",variationLabel(v)+" · "+(v.stock?v.stock+" available":"Sold out"));o.value=String(v.id);o.disabled=!v.stock;select.append(o)}
 const stock=node("p","muted","Select an available option.");
 select.onchange=()=>{selection=variants.find(v=>String(v.id)===select.value&&v.stock>0)||null;stock.textContent=selection?selection.stock+" available for "+variationLabel(selection):"Select an available option.";buy.disabled=!selection||me?.id===p.seller};
 label.append(select);group.append(label,stock);body.append(group)
 }
 body.append(button("Share product","secondary full",()=>shareProduct(p)));
 const feedback=node("section","review-list");feedback.append(node("h3","","Shop reviews"),node("p","muted","Loading reviews…"));body.append(buy,feedback);$("detailDialog").showModal();
 const version=++detailVersion;api("seller-reviews/"+p.seller).then(data=>{
 if(version!==detailVersion||!$("detailDialog").open)return;
 feedback.replaceChildren(node("h3","","Shop reviews"),node("p","rating-line",ratingText(data.average,data.count)));
 for(const r of data.reviews){const item=node("article","review-item");item.append(node("strong","rating-line", "★ "+r.rating+"/5"),node("p","muted","Verified demo purchase · "+r.product+" · "+orderDate(r.updated_at)));if(r.comment)item.append(node("p","",r.comment));feedback.append(item)}
 }).catch(()=>{if(version===detailVersion)feedback.replaceChildren(node("h3","","Shop reviews"),node("p","muted","Reviews unavailable. Try again later."))});
}
function freshKey(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("")}
function purchase(id,stayLive=false,variantId=null){
 try{
 requireAccount();
 if(pendingCheckout)throw Error("A checkout is awaiting confirmation. Open Cart to retry it.");
 const p=products.find(x=>x.id===id)||(categoryProducts||[]).find(x=>x.id===id)||shopState?.products.find(x=>x.id===id)||savedState?.products.find(x=>x.id===id)||featuredState?.products.find(x=>x.id===id)||(sharedProduct?.id===id?sharedProduct:null);
 if(p&&!products.some(x=>x.id===id))products.push(p);
 if(!p||!p.stock||p.seller===me.id)throw Error("Product unavailable or belongs to you.");
 if(p.variants?.length&&!variantId){showDetails(p,stayLive);return false}
 const v=variationFor(p,variantId);if(p.variants?.length&&(!v||!v.stock)||variantId&&!v)throw Error("Choose an available size / colour.");
 const available=v?v.stock:p.stock;
 const row=cart.find(x=>x.id===id&&(x.variant_id||null)===(variantId||null));
 if(row){if(row.quantity>=Math.min(available,99))throw Error("Maximum available quantity reached.");row.quantity++}
 else{if(cart.length>=25)throw Error("The demo cart is limited to 25 product / option lines.");cart.push({id:p.id,name:p.name,price:p.price,quantity:1,...(v?{variant_id:v.id,variant_label:variationLabel(v)}:{})})}
 saveCart();
 if(stayLive){renderCart();status("liveActionStatus","Added to your cart. Keep watching or open your cart.")}else{navigate("cart");notice("Added to your cart.")}
 return true
 }catch(e){if(stayLive)status("liveActionStatus",e.message,true);else notice(e.message,true);return false}
}
function changeQuantity(row,quantity){
 if(pendingCheckout)return;
 const p=products.find(x=>x.id===row.id);
 if(!Number.isInteger(quantity)||quantity<1||quantity>Math.min(99,cartStock(p,row))){notice("Choose a quantity within available stock.",true);renderCart();return}
 row.quantity=quantity;saveCart();renderCart()
}
function resetDistricts(){
 const blank=node("option","","Choose destination");blank.value="";$("deliveryDistrict").replaceChildren(blank)
}
async function loadDeliveryRates(){
 if(!me)return;const session=token,request=++deliveryRateRequest,data=await api("delivery-rates");
 if(session!==token||request!==deliveryRateRequest)return;
 deliveryRates=data.rates;const old=$("deliveryDistrict").value;resetDistricts();
 for(const r of deliveryRates.filter(x=>x.kind!=="surcharge"&&x.region!=="Inter-island surcharge")){const o=node("option","",r.region+" · "+money(r.fee)+" base / seller");o.value=r.region;$("deliveryDistrict").append(o)}
 if(deliveryRates.some(r=>r.region===old&&r.region!=="Inter-island surcharge"))$("deliveryDistrict").value=old;
 renderCart()
}
function cartDelivery(total,valid){
 const method=$("deliveryMethod").value,region=$("deliveryDistrict").value;
 const rate=deliveryRates.find(x=>x.region===region&&x.region!=="Inter-island surcharge"),surcharge=deliveryRates.find(x=>x.region==="Inter-island surcharge");
 const home=method==="home",collection=method==="collection";
 $("deliveryDistrictField").hidden=!home;
 $("deliveryDistrict").required=home;$("deliveryDistrict").disabled=!home||!!pendingCheckout;
 $("deliveryAddressFields").hidden=collection;$("address").required=!collection;$("area").required=!collection;
 $("address").disabled=collection||!!pendingCheckout;$("area").disabled=collection||!!pendingCheckout;
 $("deliveryMethod").disabled=!!pendingCheckout;
 $("deliveryBreakdown").hidden=true;
 if(!valid||(!home&&!collection)||(home&&(!rate||!surcharge))){$("deliveryQuoteStatus").textContent=home&&(!rate||!surcharge)?"Choose a destination and refresh demo rates.":"Select a delivery method. Home delivery is charged once per seller; collection is free.";return null}
 const shops=new Map();
 for(const row of cart){const p=products.find(x=>x.id===row.id);if(!p)return null;shops.set(p.seller,{name:p.shop,island:p.seller_island||"Mauritius"})}
 const destination=region==="Rodrigues"?"Rodrigues":"Mauritius";const cross=home?[...shops.values()].filter(s=>s.island!==destination).length:0;
 const fee=home?rate.fee*shops.size+surcharge.fee*cross:0;
 const merchandise=promoQuote?promoQuote.amount:total;
 $("deliveryBreakdown").hidden=false;$("deliveryFeeTotal").textContent=money(fee);$("deliveryGrandTotal").textContent=money(merchandise+fee);
 $("deliveryShopBreakdown").textContent=home?shops.size+" seller(s) × "+money(rate.fee)+" for "+region+(cross?" + "+cross+" inter-island × "+money(surcharge.fee):""):"Collect from each seller on their island ("+[...new Set([...shops.values()].map(s=>s.island))].join(", ")+"). No delivery charge.";
 $("deliveryQuoteStatus").textContent="Fictional rates only. Inter-island surcharge is applied once per cross-island seller. Commission excludes all delivery fees.";
 return {delivery_method:method,delivery_region:home?region:null,delivery_total:fee,checkout_total:merchandise+fee}
}
function renderCart(){
 const qty=cart.reduce((n,x)=>n+x.quantity,0);$("cartCount").textContent=qty;
 const body=$("cartItems");body.replaceChildren();
 if(!cart.length){body.append(empty("Your cart is empty."))}
 let valid=cart.length>0,total=0;
 for(const row of cart){
 const p=products.find(x=>x.id===row.id),stock=cartStock(p,row),available=p&&p.seller!==me?.id&&stock>=row.quantity;
 total+=row.price*row.quantity;
 const changed=!!p&&p.price!==row.price;
 if(!available||changed)valid=false;
 const line=node("article","cart-item");line.append(media(p));
 const info=node("div","cart-info");info.append(node("strong","",cartLineName(row,p)),node("p","muted",money(row.price)+" per unit"),node("div","price",money(row.price*row.quantity)));
 const controls=node("div","qty-controls"),minus=button("−","secondary",()=>changeQuantity(row,Math.max(1,Math.min(row.quantity-1,stock||1)))),plus=button("+","secondary",()=>changeQuantity(row,row.quantity+1)),value=node("span","",String(row.quantity));
 minus.setAttribute("aria-label","Decrease quantity");plus.setAttribute("aria-label","Increase quantity");minus.disabled=!!pendingCheckout||row.quantity<=1||!stock;plus.disabled=!!pendingCheckout||!p||row.quantity>=Math.min(stock,99);
 controls.append(minus,value,plus);const remove=button("Remove","detail-link",()=>{if(pendingCheckout)return;cart=cart.filter(x=>x!==row);saveCart();renderCart()});remove.disabled=!!pendingCheckout;controls.append(remove);info.append(controls);
 if(!available)info.append(node("p","error",p&&row.variant_id&&!variationFor(p,row.variant_id)?"This option is no longer offered. Remove it.":p?"Only "+stock+" available for this selection. Adjust quantity or remove.":"Unavailable. Remove this item."));
 if(changed){const accept=button("Accept "+money(p.price),"secondary",()=>{row.price=p.price;saveCart();renderCart()});accept.disabled=!!pendingCheckout;info.append(node("p","error","Price changed to "+money(p.price)),accept)}
 line.append(info);body.append(line)
 }
 $("cartTotal").textContent=money(total);
 if(promoQuote&&(promoQuote.signature!==cartSignature()||promoQuote.code!==$("cartPromoCode").value.trim().toUpperCase())){promoQuote=null;status("cartPromoStatus","Cart changed. Apply the code again.",true)}
 $("cartPromo").hidden=!!pendingCheckout;
 $("promoTotals").hidden=!promoQuote;
 if(promoQuote){$("promoDiscount").textContent="−"+money(promoQuote.discount);$("promoTotal").textContent=money(promoQuote.amount)}
 if(pendingCheckout?.delivery_method){$("cartTotal").textContent=money(pendingCheckout.checkout_total)+" (locked simulated total)"}
 else if(pendingCheckout?.promo_code){$("cartTotal").textContent=money(pendingCheckout.promo_total)+" (quoted total)"}
 $("applyPromo").disabled=!me||!valid||!!pendingCheckout;$("deliveryFields").hidden=!!pendingCheckout;
 $("deliveryFields").querySelectorAll("input").forEach(el=>el.disabled=!!pendingCheckout);
 const delivery=cartDelivery(total,valid);
 $("paymentChoice").hidden=!!pendingCheckout;$("paymentScenario").disabled=!!pendingCheckout;
 $("checkoutButton").disabled=!me||(!pendingCheckout&&(!valid||!delivery||($("cartPromoCode").value.trim()&&!promoQuote)))||pending.has("checkout");
 $("checkoutButton").textContent=pendingCheckout?"Retry same demo request":$("paymentScenario").value==="transfer"?"Create demo transfer reference":"Simulate payment";
 if(pendingCheckout&&!pending.has("checkout"))status("checkoutStatus","A checkout is awaiting confirmation. Retry the same request to avoid duplicate orders.",true);
}
async function checkout(){
 if(pending.has("checkout"))return;
 try{
 requireAccount();
 if(!pendingCheckout){
 if(!$("checkoutForm").reportValidity())return;
 if(!cart.length)throw Error("Your cart is empty.");
 const items=cart.map(row=>{const p=products.find(x=>x.id===row.id);if(!p||p.price!==row.price||cartStock(p,row)<row.quantity||p.seller===me.id)throw Error("Review changed prices and stock first.");return {id:row.id,quantity:row.quantity,expected_price:row.price,...(row.variant_id?{variant_id:row.variant_id}:{})}});
 if($("cartPromoCode").value.trim()&&!promoQuote)throw Error("Apply or remove the demo discount code first.");
 const delivery=cartDelivery(cart.reduce((n,x)=>n+x.price*x.quantity,0),true);if(!delivery)throw Error("Choose delivery or collection and review the total.");
 pendingCheckout={...delivery,...(promoQuote?{promo_code:promoQuote.code,promo_total:promoQuote.amount}:{}),key:freshKey(),items,recipient:$("recipient").value.trim(),address:$("address").value.trim(),area:$("area").value.trim(),demo_only:true,scenario:$("paymentScenario").value};saveCart();
 }
 pending.add("checkout");renderCart();status("checkoutStatus","Processing simulated payment…");
 let result;
 try{result=await api("checkout",pendingCheckout)}catch(e){
 if(e.status>=400&&e.status<500){pendingCheckout=null;promoQuote=null;saveCart();await Promise.all([loadProducts().catch(()=>{}),loadDeliveryRates().catch(()=>{})]);}
 throw e
 }
 if(result.payment_status==="awaiting_transfer"){
 cart=[];pendingCheckout=null;promoQuote=null;$("cartPromoCode").value="";status("cartPromoStatus","");saveCart();$("paymentScenario").value="success";$("demoConfirm").checked=false;
 status("checkoutStatus","Demo transfer request created.");navigate("transfers");notice("Fictional reference "+result.transfer_ref+" created. No money collected and no order yet.");return
 }
 if(result.ok===false){
 pendingCheckout=null;saveCart();$("paymentScenario").value="success";
 status("checkoutStatus",(result.payment_status==="simulated_cancelled"?"Demo payment cancelled.":"Demo payment declined.")+" Your cart is unchanged. No order or commission recorded. Try another simulated payment.",true);
 await loadPayments().catch(()=>{});return
 }
 cart=[];pendingCheckout=null;promoQuote=null;$("cartPromoCode").value="";status("cartPromoStatus","");saveCart();$("paymentScenario").value="success";orderFilter="all";updateOrderFilters();$("orderStatusFilter").value="all";$("orderQuery").value="";$("demoConfirm").checked=false;status("checkoutStatus","Order recorded.");
 try{await Promise.all([loadProducts(),loadMine(),loadOrders(),loadSellerDashboard().catch(()=>{}),loadNotifications().catch(()=>{}),loadPayments().catch(()=>{})]);navigate("orders");notice("Demo payment successful: "+money(result.amount)+" · "+result.orders.length+" order(s). No money collected.")}
 catch{navigate("orders");notice("Demo checkout recorded. Refresh Orders to view it.")}
 }catch(e){status("checkoutStatus",e.message,true)}
 finally{pending.delete("checkout");renderCart()}
}
const paymentNames={simulated_success:"Successful demo",simulated_declined:"Declined demo",simulated_cancelled:"Cancelled demo"};
const payoutNames={requested:"Awaiting owner action",simulated_completed:"Demo payout completed",rejected:"Rejected · balance released"};
function renderPayments(){
 const list=paymentHistory.filter(p=>$("paymentFilter").value==="all"||p.status===$("paymentFilter").value);
 const target=$("paymentList");target.replaceChildren();
 if(!me){target.append(empty("Sign in to view your payment history."));return}
 if(!list.length){target.append(empty("No matching demo payments."));return}
 for(const p of list){
 const item=node("article","finance-record"),head=node("div","finance-record-head");
 head.append(node("strong","",money(p.amount)),node("span","finance-status "+(p.status==="simulated_success"?"success":"unsuccessful"),paymentNames[p.status]||p.status));
 item.append(head,node("p","payment-reference",p.ref),node("p","muted",orderDate(p.created_at)+" · "+(p.origin==="historical_demo"?"Imported demo order history":"Simulated payment attempt")),node("p","muted",p.order_count+" order line(s) · No money collected"));
 if(p.refunded_amount)item.append(node("p","rating-line","Demo refunded: "+money(p.refunded_amount)+" · Net: "+money(p.amount-p.refunded_amount)));
 if(p.checkout_id)item.append(node("p","muted","Checkout "+p.checkout_id));
 if(p.transfer_ref)item.append(node("p","muted","Transfer "+p.transfer_ref));
 if(p.status==="simulated_success")item.append(button("Print demo invoice","secondary",()=>printCustomerDocument(p.ref,true)),button("Print demo receipt","secondary",()=>printCustomerDocument(p.ref,false)));
 target.append(item)
 }
}
async function loadPayments(){if(!me){paymentHistory=[];renderPayments();return}const session=token;const result=await api("payments");if(session!==token)return;paymentHistory=result;renderPayments()}
function renderTransfers(){
 const target=$("transferList");target.replaceChildren();
 if(!me){target.append(empty("Sign in to view your demo transfer requests."));return}
 if(!transferState.length){target.append(empty("No demo transfers yet. Choose Rehearse bank transfer at checkout."));return}
 for(const r of transferState){
  const card=node("article","finance-record"),head=node("div","finance-record-head");
  head.append(node("strong","",money(r.amount)),node("span","finance-status "+(r.status==="matched"?"success":"unsuccessful"),VyroFinance.states[r.status]||r.status));
  card.append(head,node("p","payment-reference",r.ref),node("p","muted",orderDate(r.created_at)));
  for(const i of r.items)card.append(node("p","muted",i.name+(i.variant_label?" · "+i.variant_label:"")+" × "+i.quantity+" · "+money(i.price*i.quantity)+(i.delivery_method?" · "+fulfilmentName(i.delivery_method)+" fee "+money(i.delivery_fee):"")));
  if(r.items.some(i=>i.delivery_method))card.append(node("p","muted","Total delivery charges: "+money(r.items.reduce((n,i)=>n+(i.delivery_fee||0),0))+" · Included in quoted amount"));
  if(r.status==="pending"){
   card.append(node("p","muted","Expires "+orderDate(r.expires_at)+". No stock is reserved. Ask the owner to import an exact fictional credit."),button("Cancel demo request","secondary",()=>{if(confirm("Cancel this fictional transfer request?"))task("transfer-cancel",async()=>{await api("transfer/cancel",{ref:r.ref,demo_only:true});await loadTransfers()},"globalStatus","Demo transfer cancelled.")}));
  }else if(r.status==="matched"){
   card.append(node("p","muted","Demo payment "+r.payment_ref+" · Order(s) "+r.orders.join(", ")),node("p","muted","Demo refunded "+money(r.refunded)),button("View orders","secondary",()=>navigate("orders")));
  }else if(r.status==="exception")card.append(node("p","muted","No order created. Owner can inspect the simulated exception. Start another test with current stock and prices."));
  if(r.status==="matched")card.append(button("Print demo receipt","secondary",()=>printCustomerDocument(r.payment_ref,false)),button("Print demo invoice","secondary",()=>printCustomerDocument(r.payment_ref,true)));
  else card.append(button("Print demo transfer request","secondary",()=>VyroFinance.requestPrint(r)));
  target.append(card)
 }
}
async function loadTransfers(){
 if(!me){transferState=[];renderTransfers();return}const session=token,r=await api("transfers");if(session!==token)return;transferState=r.items;renderTransfers()
}
function printCustomerDocument(ref,invoice){
 task("customer-document",async()=>{requireAccount();const session=token;const doc=await api("payment-document/"+encodeURIComponent(ref));if(session===token)VyroFinance.customerPrint(doc,invoice)},"globalStatus","Demo document prepared.")
}
function invalidateSellerFinance(){
 sellerFinance=null;$("sellerFinanceCsv").disabled=true;$("sellerFinancePrint").disabled=true;$("sellerFinanceReport").replaceChildren();status("sellerFinanceStatus","Load the selected period.")
}
async function loadSellerFinance(){
 requireAccount();const selected=VyroFinance.reportAnchor("sellerFinance"),session=token;
 invalidateSellerFinance();status("sellerFinanceStatus","Loading demo statement…");
 const r=await api("finance-period/"+selected.path);if(session!==token||selected.path!==VyroFinance.reportAnchor("sellerFinance").path)return;
 sellerFinance={...r,requestPath:selected.path};VyroFinance.report($("sellerFinanceReport"),r);$("sellerFinanceCsv").disabled=false;$("sellerFinancePrint").disabled=false;status("sellerFinanceStatus","Statement loaded.")
}
async function sellerFinanceExport(){
 if(!sellerFinance)return;
 const data=sellerFinance,session=token;
 const r=await fetch("/api/finance-period-export/"+data.requestPath,{credentials:"same-origin",cache:"no-store",headers:{"X-Vyro-Token":session}});
 if(!r.ok)throw Error("Unable to export statement. Sign in and try again.");
 const blob=await r.blob();if(session!==token||data!==sellerFinance)return;
 VyroFinance.download(blob,"VYRO-demo-seller-"+data.start+"-"+data.end+".csv")
}
function restorePayout(){if(pendingPayout||!me)return;try{const x=JSON.parse(sessionStorage.getItem("vyro18-payout")||"null");if(x?.uid===me.id&&x.request&&typeof x.request.key==="string"&&Number.isSafeInteger(x.request.amount))pendingPayout=x.request}catch{}}
function savePayout(){try{if(me&&pendingPayout)sessionStorage.setItem("vyro18-payout",JSON.stringify({uid:me.id,request:pendingPayout}));else sessionStorage.removeItem("vyro18-payout")}catch{}}
function renderWallet(){
 $("walletGate").hidden=!!me;$("walletContent").hidden=!me;
 const w=walletState;
 $("walletAvailable").textContent=money(w?.available||0);$("walletEarned").textContent=money(w?.earned||0);
 $("walletDelivery").textContent=money(w?.awaiting_delivery||0);$("walletReserved").textContent=money(w?.reserved||0);$("walletCompleted").textContent=money(w?.completed||0);
 $("walletRefundSummary").textContent="Seller earnings reversed by demo refunds: "+money(w?.refunded_share||0);
 $("walletAvailableLabel").textContent=w?.payout_hold?"Unreserved earnings (payout on hold)":"Available for demo payout";$("walletHold").hidden=!w?.payout_hold;$("walletHold").textContent=w?.payout_hold?"Demo payout paused: resolve open delivered-order support cases first.":"";
 const btn=$("requestPayout");btn.disabled=!me||pending.has("payout")||(!pendingPayout&&!!w?.payout_hold)||(!pendingPayout&&(!w||w.available<=0||w.reserved>0));
 btn.textContent=pendingPayout?"Retry same demo payout request":"Request demo payout";
 const list=$("payoutList");list.replaceChildren();
 if(!w?.history?.length){list.append(empty("No demo payout history yet."));return}
 for(const p of w.history){const item=node("article","finance-record"),head=node("div","finance-record-head");head.append(node("strong","",money(p.amount)),node("span","finance-status "+(p.status==="simulated_completed"?"success":"unsuccessful"),payoutNames[p.status]||p.status));item.append(head,node("p","payment-reference",p.ref),node("p","muted","Requested "+orderDate(p.created_at)));if(p.decided_at)item.append(node("p","muted","Decided "+orderDate(p.decided_at)));list.append(item)}
}
async function loadWallet(){if(!me){walletState=null;renderWallet();return}const session=token;restorePayout();const w=await api("wallet");if(session!==token)return;walletState=w;renderWallet()}
async function requestDemoPayout(){
 if(pending.has("payout"))return;
 try{
 requireAccount();
 if(!pendingPayout){
 const available=walletState?.available||0;if(available<=0||walletState.reserved>0)throw Error("Refresh to check your available demo balance.");
 if(!confirm("Request a simulated payout of "+money(available)+"? No real money will be transferred."))return;
 pendingPayout={key:freshKey(),amount:available,demo_only:true};savePayout()
 }
 const session=token;pending.add("payout");renderWallet();status("payoutStatus","Recording demo payout request…");
 let result;
 try{result=await api("payout/request",pendingPayout)}catch(e){if(session!==token)return;if(e.status>=400&&e.status<500){pendingPayout=null;savePayout();await loadWallet().catch(()=>{})}throw e}
 if(session!==token)return;
 pendingPayout=null;savePayout();status("payoutStatus",(payoutNames[result.status]||result.status)+": "+money(result.amount)+". No real transfer.");
 await loadWallet()
 }catch(e){status("payoutStatus",e.message,true)}
 finally{pending.delete("payout");renderWallet()}
}
function accountView(){
 renderBetaAccess();
 $("accountState").textContent=me?"Signed in as "+me.email:"Create your free account";
 $("accountLabel").textContent=me?(me.display_name||me.shop):"Sign in";
 $("avatar").textContent=me?(me.display_name||me.shop).slice(0,1).toUpperCase():"V";
 $("accountForm").hidden=!!me;$("logout").hidden=!me;$("displayNameForm").hidden=!me;
 $("securityPanel").hidden=!me;renderSupport();renderRehearsal();
 $("updatesLink").hidden=!me;renderNotifications();renderSellerDashboard();renderPayments();renderWallet();
 $("studioGate").hidden=!!me;renderSellerAccess();recoveryState();$("cartGate").hidden=!!me;$("cartContent").hidden=!me;
 if(me){restoreCart();$("shopName").value=me.shop;$("shopBio").value=me.bio;$("shopIsland").value=me.island||"Mauritius";$("applyIsland").value=me.island||"Mauritius";$("displayName").value=me.display_name||""}
 renderCart();
}
async function loadAccount(){me=await api("me");accountView();await Promise.all([loadMine(),loadOrders(),loadProducts(),loadSellerDashboard().catch(()=>{}),loadNotifications().catch(()=>{})])}
async function auth(mode){
 await task("auth",async()=>{
 const email=$("email").value.trim(),password=$("pw").value;$("moderationEmail").value=email;
 if(!$("email").checkValidity()||password.length<10)throw Error("Enter a valid email and a password of at least 10 characters.");
 const data={email,password};
 if(mode==="register"){data.invite_code=$("betaInviteCode").value.trim();data.demo_only=$("betaRegistrationDemo").checked;if((betaInviteRequired||data.invite_code)&&!data.demo_only)throw Error("Confirm fictional private test details only.")}
 const r=await api(mode,data);setToken(r.token);$("pw").value="";$("betaInviteCode").value="";$("betaRegistrationDemo").checked=false;
 await loadAccount();navigate("discover");await openShared().catch(e=>notice(e.message,true));
 },"globalStatus",mode==="register"?"Account created. You are signed in.":"Signed in successfully.")
}
async function logout(){
 await task("auth",async()=>{
 await stopLive();try{await api("logout",{})}catch(e){if(e.status!==401)throw e}setToken("");me=null;myProducts=[];orders=[];filter="all";updateFilters();accountView();totals();$("orderList").replaceChildren(empty("Sign in to view your transactions."));await loadProducts();navigate("account")
 },"globalStatus","Signed out.")
}
async function compressPhoto(file){
 if(!file.type.startsWith("image/")||file.size>15*1024*1024)throw Error("Choose a photo under 15 MB.");
 const url=URL.createObjectURL(file);
 try{
 const img=new Image();img.src=url;await img.decode();
 let size=Math.min(1,1000/Math.max(img.width,img.height));const canvas=document.createElement("canvas");
 for(let i=0;i<5;i++){canvas.width=Math.max(1,Math.round(img.width*size));canvas.height=Math.max(1,Math.round(img.height*size));
 const ctx=canvas.getContext("2d");ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(img,0,0,canvas.width,canvas.height);
 const data=canvas.toDataURL("image/jpeg",.78-i*.10);if(data.length<290000)return data;size*=.75}
 throw Error("Photo too large. Choose another image.")
 }finally{URL.revokeObjectURL(url)}
}
function ratingText(avg,count){return count?"★ "+Number(avg).toFixed(1)+" / 5 · "+count+" demo review"+(count===1?"":"s"):"No demo reviews yet"}
function renderSellerDashboard(){
 if(!sellerStats){
 $("audienceStats").replaceChildren();
 for(const id of ["sellerGross","sellerShare","sellerCommission"])$(id).textContent=money(0);
 $("sellerRefundSummary").textContent="";$("sellerUnits").textContent="0 / 0";$("fulfillmentSummary").replaceChildren();$("topSellerItems").replaceChildren();$("sellerRating").textContent="";$("inventoryAlert").textContent="";return
 }
 const d=sellerStats.periods[$("salesPeriod").value]||sellerStats.periods.all;
 $("sellerGross").textContent=money(d.gross);$("sellerShare").textContent=money(d.share);$("sellerCommission").textContent=money(d.commission);
 $("sellerRefundSummary").textContent="Demo refunds: "+money(d.refunds||0)+" · Net sales: "+money(d.net_gross??d.gross)+" · Net earnings: "+money(d.net_share??d.share)+" · Net VYRO commission: "+money(d.net_commission??d.commission)+" (by original sale date)"+(d.delivery_fee?" · Includes delivery "+money(d.delivery_fee)+"; delivery refunds "+money(d.delivery_refunds):"");
 $("sellerUnits").textContent=d.orders+" / "+d.units;
 $("fulfillmentSummary").replaceChildren(...[...deliverySteps,"refunded"].map(step=>{
 const row=node("div","fulfillment-row");row.append(node("span","",deliveryNames[step]),node("strong","",String(sellerStats.fulfillment[step]||0)));return row
 }));
 const items=$("topSellerItems");items.replaceChildren();
 if(!d.items.length)items.append(node("p","muted","No demo sales for this period."));
 else for(const p of d.items){const row=node("div","seller-item");const left=node("div");left.append(node("strong","",p.name),node("p","muted",p.units+" sold"));row.append(left,node("strong","",money(p.gross)));items.append(row)}
 const a=sellerStats.audience||{};$("audienceStats").replaceChildren(...[["Followers",a.followers],["Product likes",a.likes],["Upcoming shows",a.upcoming_events],["Active codes",a.active_codes],["Discounted order lines",a.discounted_lines]].map(([label,value])=>{const n=node("div","growth-stat");n.append(node("span","muted",label),node("strong","",String(value??0)));return n}));
 $("sellerRating").textContent=ratingText(sellerStats.rating.average,sellerStats.rating.count);
 $("inventoryAlert").textContent=sellerStats.inventory.low+" low-stock · "+sellerStats.inventory.soldout+" sold-out active listings";
}
async function loadSellerDashboard(){
 if(!me)return;const session=token;const result=await api("seller-dashboard");if(session!==token)return;
 sellerStats=result;renderSellerDashboard();$("ownCount").textContent=result.inventory.total
}
function renderInventory(){
 const q=$("inventorySearch").value.trim().toLowerCase(),state=$("inventoryFilter").value;
 const list=myProducts.filter(p=>[p.name,p.category,...(p.variants||[]).map(variationLabel)].some(x=>String(x||"").toLowerCase().includes(q))&&
 (state==="all"||(state==="hidden"?p.hidden:state==="paused"?p.paused&&!p.hidden:!p.hidden&&!p.paused&&(state==="low"?p.stock>0&&p.stock<=5:state==="soldout"?p.stock===0:p.stock>0))));
 $("ownProducts").replaceChildren(...(list.length?list.map(p=>productCard(p,true)):[empty(myProducts.length?"No matching inventory.":"Your shop has no products yet.")]))
}
function openStock(p){
 if(p.variants?.length){openVariants(p);return}
 stockProduct=p;$("stockProduct").textContent=p.name+" · Current available stock: "+p.stock;$("stockQuantity").value=p.stock;status("stockStatus","");$("stockDialog").showModal()
}
async function saveStock(){
 if(!stockProduct)return;
 await task("save-stock",async()=>{
 const value=Number($("stockQuantity").value);
 if(!Number.isInteger(value)||value<0||value>100000)throw Error("Enter a valid available quantity.");
 try{await api("product/stock",{id:stockProduct.id,revision:stockProduct.revision,stock:value})}
 catch(e){if(e.status===409){await loadMine();const latest=myProducts.find(p=>p.id===stockProduct.id);if(latest){stockProduct=latest;$("stockProduct").textContent=latest.name+" · Current stock: "+latest.stock;$("stockQuantity").value=latest.stock}}throw e}
 $("stockDialog").close();stockProduct=null;await Promise.all([loadMine(),loadProducts(),loadSellerDashboard().catch(()=>{})]);notice("Stock updated.")
 },"stockStatus","Stock saved.")
}
function renderVariantTotal(){
 const sum=variantDraft.reduce((n,v)=>n+(Number(v.stock)||0),0);$("variantTotal").textContent="Total: "+sum+" units";
 $("addVariant").disabled=variantDraft.length>=40;$("makeSimple").hidden=!variantProduct?.variants?.length;
}
function renderVariantRows(){
 const target=$("variantRows");target.replaceChildren();
 for(const [i,v] of variantDraft.entries()){
  const row=node("div","variant-row");
  const field=(name,key,type)=>{const lbl=node("label","",name),input=node("input");input.type=type;input.value=String(v[key]??"");if(type==="number"){input.min="0";input.max="100000";input.step="1";input.required=true}else{input.maxLength=32;input.placeholder=key==="size"?"e.g. M":"e.g. Black"}input.oninput=()=>{v[key]=input.value;renderVariantTotal()};lbl.append(input);return lbl};
  row.append(field("Size","size","text"),field("Colour","colour","text"),field("Stock","stock","number"),button("Remove","quiet",()=>{variantDraft.splice(i,1);renderVariantRows()}));target.append(row)
 }
 if(!variantDraft.length)target.append(empty("No variations. Add an option to split the product stock."));
 renderVariantTotal()
}
function openVariants(p){
 variantProduct=p;variantDraft=(p.variants||[]).map(v=>({size:v.size,colour:v.colour,stock:v.stock}));
 $("variantProduct").textContent=p.name+" · "+money(p.price)+" · current total "+p.stock;status("variantStatus","");renderVariantRows();$("variantDialog").showModal()
}
async function saveVariants(simple=false){
 if(!variantProduct)return;const p=variantProduct,session=token;
 await task("variants-save",async()=>{
 requireAccount();
 if(!simple&&!variantDraft.length)throw Error("Add a variation or choose one stock quantity.");
 const variants=simple?[]:variantDraft.map(v=>({size:v.size.trim(),colour:v.colour.trim(),stock:v.stock===""?NaN:Number(v.stock)}));
 if(variants.some(v=>!v.size&&!v.colour||!Number.isInteger(v.stock)||v.stock<0))throw Error("Enter a size or colour and a valid stock quantity for each row.");
 const total=variants.length?variants.reduce((n,v)=>n+v.stock,0):p.stock;
 if(!confirm(simple?"Remove variations and retain "+p.stock+" total units as a simple listing? Existing orders stay unchanged.":"Save "+variants.length+" options with "+total+" total units? Existing orders stay unchanged."))return;
 await api("product/variants",{id:p.id,revision:p.revision,variants});if(session!==token)return;
 if(variantProduct===p){$("variantDialog").close();variantProduct=null;}await Promise.all([loadMine(),loadProducts(),loadSellerDashboard().catch(()=>{})]);notice("Variation inventory saved.")
 },"variantStatus","")
}
function renderGallerySlots(){
 const p=galleryProduct;const target=$("gallerySlots");target.replaceChildren();
 for(const slot of [1,2,3,4]){const exists=p.photo_slots?.includes(slot)??(slot===1&&p.photo_exists);const card=node("div","gallery-slot");card.append(node("strong","",slot===1?"Main photo":"Photo "+slot));if(exists&&!p.hidden&&!p.paused)card.append(media(p,slot));else card.append(node("p","muted",exists?"Saved · listing not visible":"Empty"));target.append(card)}
 $("galleryRemove").disabled=!p.photo_slots?.includes(Number($("gallerySlot").value))
}
function openGallery(p){
 galleryVersion++;galleryProduct=p;galleryPhoto="";galleryBusy=false;$("galleryFile").value="";$("galleryPreview").hidden=true;$("gallerySlot").value="2";$("galleryProduct").textContent=p.name;status("galleryStatus","");renderGallerySlots();$("galleryDialog").showModal()
}
async function updateGallery(mode){
 const p=galleryProduct,session=token,version=galleryVersion;if(!p)return;
 await task("gallery-save",async()=>{
 requireAccount();if(galleryBusy)throw Error("Wait for the photo to finish preparing.");
 if(mode==="replace"&&!galleryPhoto)throw Error("Choose a photo first.");
 const slot=Number($("gallerySlot").value);
 if(mode==="remove"&&!confirm("Remove this additional photo?"))return;
 await api("product/gallery",{id:p.id,revision:p.revision,mode,slot,photo:galleryPhoto});
 if(token!==session)return;
 await Promise.all([loadMine(),loadProducts()]);const latest=myProducts.find(x=>x.id===p.id);
 if(!latest||!$("galleryDialog").open||galleryProduct?.id!==p.id||galleryVersion!==version)return;
 galleryProduct=latest;galleryPhoto="";$("galleryFile").value="";$("galleryPreview").hidden=true;renderGallerySlots()
 },"galleryStatus","Gallery updated.")
}
function openReview(o){
 reviewOrder=o;$("reviewProduct").textContent=o.product+" · Demo order #"+o.id;$("reviewRating").value=String(o.review_rating||5);$("reviewComment").value=o.review_comment||"";status("reviewStatus","");$("reviewDialog").showModal()
}
async function saveReview(){
 if(!reviewOrder)return;
 await task("save-review",async()=>{
 await api("review",{order_id:reviewOrder.id,rating:Number($("reviewRating").value),comment:$("reviewComment").value.trim()});
 $("reviewDialog").close();reviewOrder=null;await Promise.all([loadOrders(),loadProducts()]);notice("Demo review saved.")
 },"reviewStatus","Review saved.")
}
function updateOrderFilters(){for(const b of document.querySelectorAll("[data-order-filter]"))b.classList.toggle("active",b.dataset.orderFilter===orderFilter)}
function renderNotifications(){
 const unread=notificationState.unread+accountUpdates.unread;
 $("updatesCount").textContent=unread>99?"99+":String(unread);
 $("updatesLink").setAttribute("aria-label","Updates, "+unread+" unread");
 $("unreadLabel").textContent=unread+" unread · latest 50 in each section";
 $("readAllUpdates").disabled=!unread;
 const accountTarget=$("accountUpdateList");accountTarget.replaceChildren();
 if(!me)accountTarget.append(empty("Sign in to view account updates."));
 else if(!accountUpdates.items.length)accountTarget.append(empty("No account updates yet."));
 else for(const n of accountUpdates.items){
  const row=node("article","update-item"+(!n.read_at?" unread":"")),info=node("div");
  info.append(node("strong","",({security:"Security",seller:"Seller access",payout:"Demo payout",support:"Help centre",rehearsal:"Seller checklist",verification:"Verification preparation",transfer:"Demo bank transfer",moderation:"Account moderation"})[n.kind]||"Account update"),node("p","",n.message),node("p","muted",orderDate(n.created_at)));
  const actions=node("div","update-actions");
  if(n.kind==="verification")actions.append(button("Open verification","secondary",()=>navigate("verification")));
  if(n.kind==="moderation")actions.append(button("View decisions","secondary",()=>{navigate("account");$("moderationPanel").scrollIntoView({block:"start"})}));
  if(n.kind==="transfer")actions.append(button("Open demo transfers","secondary",()=>navigate("transfers")));
  if(n.kind==="support"||n.kind==="rehearsal")actions.append(button(n.kind==="support"?"Open Help":"Open checklist","secondary",()=>navigate(n.kind==="support"?"help":"rehearsal")));
  if(!n.read_at)actions.append(button("Mark read","text-button",()=>task("read-account"+n.id,async()=>{await api("account-updates/read",{id:n.id});await loadNotifications()},"globalStatus","Update marked as read.")));
  row.append(info,actions);accountTarget.append(row)
 }
 const target=$("notificationList");target.replaceChildren();
 if(!me){target.append(empty("Sign in to see order updates."));return}
 if(!notificationState.items.length){target.append(empty("No order updates yet."));return}
 for(const n of notificationState.items){
 const row=node("article","update-item"+(!n.read_at?" unread":"")),info=node("div");
 info.append(node("strong","",n.event==="new_sale"?"New demo sale":orderStep(n,n.event)||"Order updated"),node("p","",n.product+" · Order #"+n.order_id),node("p","muted",orderDate(n.created_at)));
 const actions=node("div","update-actions");
 actions.append(button("View order","secondary",()=>task("open-update",async()=>{
 if(!n.read_at)await api("notifications/read",{id:n.id});
 await loadNotifications();orderFilter="all";updateOrderFilters();$("orderStatusFilter").value="all";$("orderQuery").value="";navigate("orders");await loadOrders();
 $("order-"+n.order_id)?.scrollIntoView({block:"center",behavior:"smooth"})
 },"globalStatus","Order opened.")));
 if(!n.read_at)actions.append(button("Mark read","text-button",()=>task("read-update"+n.id,async()=>{await api("notifications/read",{id:n.id});await loadNotifications()},"globalStatus","Update marked as read.")));
 row.append(info,actions);target.append(row)
 }
}
async function loadNotifications(){
 if(!me)return;
 const session=token;
 if(notificationRequest)await notificationRequest.catch(()=>{});
 if(!me||session!==token)return;
 const request=Promise.all([api("notifications"),api("account-updates")]);notificationRequest=request;
 try{const [result,account]=await request;if(session===token&&notificationRequest===request&&(JSON.stringify(result)!==JSON.stringify(notificationState)||JSON.stringify(account)!==JSON.stringify(accountUpdates))){notificationState=result;accountUpdates=account;renderNotifications()}}
 catch(e){if(session===token&&e.status===401&&e.message==="Sign in first"){await resetLocalAccount("Session ended. Please sign in again.");return}throw e}
 finally{if(notificationRequest===request)notificationRequest=null}
}
const rehearsalKeys={profile:"rehearsalProfile",business:"rehearsalBusiness",delivery:"rehearsalDelivery",returns:"rehearsalReturns",payout:"rehearsalPayout"};
function clearLaunchViews(){
 supportTickets=[];sellerRehearsal=null;
 $("supportSubject").value="";$("supportMessage").value="";$("supportDemo").checked=false;
 $("mySupportTickets").replaceChildren();$("rehearsalState").replaceChildren();$("rehearsalForm").hidden=true;$("supportContent").hidden=true;$("supportGate").hidden=false;
 for(const id of [...Object.values(rehearsalKeys),"rehearsalDemo"])$(id).checked=false;
 status("supportStatus","");status("rehearsalStatus","");
}
function renderSupport(){
 $("supportGate").hidden=!!me;$("supportContent").hidden=!me;
 const target=$("mySupportTickets");target.replaceChildren();
 if(!me)return;
 if(!supportTickets.length){target.append(empty("No demo tickets yet."));return}
 for(const t of supportTickets){
  const card=node("article","support-card");
  card.append(node("strong","","#"+t.id+" · "+t.subject),node("p","muted",t.category+" · "+({open:"Awaiting owner",answered:"Owner replied",closed:"Closed"})[t.status]+" · "+orderDate(t.updated_at)));
  for(const m of t.messages){
   const bubble=node("div","support-message");
   bubble.append(node("small","muted",(m.author==="owner"?"Owner":"You")+" · "+orderDate(m.created_at)),node("p","",m.message));card.append(bubble)
  }
  if(t.status==="answered"&&t.messages.length<19){
   const form=node("form"),field=node("textarea");field.rows=3;field.maxLength=800;field.minLength=3;field.required=true;field.placeholder="Fictional follow-up only";field.setAttribute("aria-label","Follow-up message");
   const send=node("button","secondary","Send follow-up");send.type="submit";
   form.append(field,send);
   form.onsubmit=e=>{e.preventDefault();if(!confirm("Confirm this reply contains fictional test details only."))return;task("support-reply",async()=>{const session=token;await api("support/reply",{id:t.id,message:field.value.trim(),demo_only:true});if(session===token)await loadSupport()},"supportStatus","Demo follow-up sent.")};
   card.append(form)
  }
  target.append(card)
 }
}
async function loadSupport(){
 if(!me)return;const session=token;const result=await api("support");
 if(session===token){supportTickets=result.items;renderSupport()}
}
function renderRehearsal(){
 const target=$("rehearsalState");target.replaceChildren();$("rehearsalForm").hidden=true;
 if(!me||me.seller_status!=="approved"){target.append(empty("Approved preview seller access is required."));return}
 const r=sellerRehearsal;
 if(r){
  target.append(node("h2","",({submitted:"Awaiting owner review",reviewed:"Demo checklist reviewed",changes_requested:"Changes requested"})[r.status]),node("p","muted","Submitted "+orderDate(r.submitted_at)));
  if(r.note)target.append(node("p","",r.note));
  target.append(node("p","muted","This rehearsal is not identity or business verification."));
  if(r.status!=="changes_requested")return;
  $("rehearsalType").value=r.merchant_type
 }else target.append(node("h2","","Practise onboarding"));
 $("rehearsalForm").hidden=false
}
async function loadRehearsal(){
 if(me?.seller_status!=="approved")return;const session=token;const result=await api("seller/rehearsal");
 if(session===token){sellerRehearsal=result.rehearsal;renderRehearsal()}
}
function clearSecurity(){
 for(const id of ["revokePassword","changeCurrentPassword","changeNewPassword","changeConfirmPassword"])$(id).value="";
 $("sessionList").replaceChildren();$("sessionCount").textContent="Active sessions";status("securityStatus","");
}
function renderSessions(result){
 const target=$("sessionList");target.replaceChildren();
 $("sessionCount").textContent=result.count+" active session"+(result.count===1?"":"s");
 for(const item of result.items){
  const row=node("div","session-item");
  row.append(node("strong","",item.device+(item.current?" · This session":"")),
   node("p","muted","Signed in: "+orderDate(item.created_at)),
   node("p","muted","Expires: "+orderDate(item.expires)));
  target.append(row);
 }
 if(result.count>result.items.length)target.append(node("p","muted","Showing latest 100 sessions."));
}
async function loadSessions(){
 if(!me)return;const session=token;
 const result=await api("security/sessions");
 if(session===token&&page==="account")renderSessions(result);
}
async function resetLocalAccount(message){
 const email=me?.email||"";
 for(const id of ["stockDialog","editDialog","caseDialog","reviewDialog","detailDialog","variantDialog","galleryDialog"])if($(id).open)$(id).close();
 setToken("");me=null;myProducts=[];orders=[];filter="all";
 await stopLive();
 updateFilters();accountView();totals();$("orderList").replaceChildren(empty("Sign in to view your transactions."));
 $("email").value=email;navigate("account");notice(message);
 loadProducts().catch(()=>{});
}
let betaInviteRequired=false;
function betaAppMode(){
 return window.matchMedia?.("(display-mode: standalone)").matches||navigator.standalone===true?"home_screen":"browser";
}
function renderBetaAccess(){
 $("betaFeedbackGate").hidden=!!me;$("betaFeedbackContent").hidden=!me;
}
function clearBetaFeedback(){
 $("betaFeedbackForm").reset();$("betaFeedbackList").replaceChildren();status("betaFeedbackStatus","");
}
async function loadBetaStatus(){
 const r=await api("beta/status");betaInviteRequired=r.invite_required;
 $("betaRegistrationNotice").textContent=r.invite_required?"New registrations require an invitation from the owner. Existing accounts can sign in without a code.":"Private test registration. Enter your beta invitation code if the owner supplied one.";
}
async function loadBetaFeedback(){
 if(!me)return;
 const session=token,data=await api("beta/feedback");if(session!==token||page!=="account")return;
 const root=$("betaFeedbackList");root.replaceChildren();
 if(!data.items.length)root.append(empty("No test results yet."));
 for(const r of data.items){
  const card=node("article","beta-result");card.append(node("strong","",r.feature+" · "+(r.outcome==="passed"?"Worked":"Problem found")),node("p","muted",r.device+" · "+orderDate(r.created_at)+" · "+(r.reviewed_at?"Reviewed by owner":"Sent to owner")));if(r.note)card.append(node("p","",r.note));root.append(card)
 }
}
function setupBeta(){
 $("betaInstallShortcut").onclick=()=>$("mobileBeta").scrollIntoView({block:"start",behavior:"smooth"});
 const ua=navigator.userAgent||"";
 const device=/Android/i.test(ua)?"Android":/iPhone|iPad/i.test(ua)?"iPhone / iPad":"Browser";
 $("betaDevice").textContent=device+" · "+(betaAppMode()==="home_screen"?"Opened as a home-screen app":"Opened in browser");
 $("betaFeedbackRefresh").onclick=()=>task("beta-feedback",loadBetaFeedback,"betaFeedbackStatus","Test results refreshed.");
 $("betaFeedbackForm").onsubmit=e=>{
  e.preventDefault();task("beta-feedback",async()=>{
   requireAccount();const session=token;
   await api("beta/feedback",{feature:$("betaFeature").value,outcome:$("betaOutcome").value,note:$("betaNote").value.trim(),app_mode:betaAppMode(),demo_only:$("betaFeedbackDemo").checked});
   if(session===token){$("betaFeedbackForm").reset();await loadBetaFeedback()}
  },"betaFeedbackStatus","Test result sent to the owner.")
 };
 loadBetaStatus().catch(()=>{});
}
function setupInstall(){
 if(typeof navigator==="undefined")return;
 if("serviceWorker" in navigator)navigator.serviceWorker.register("/sw.js").catch(()=>{});
 window.addEventListener("beforeinstallprompt",e=>{e.preventDefault();installPrompt=e;$("installApp").hidden=false});
 window.addEventListener("appinstalled",()=>{installPrompt=null;$("installApp").hidden=true;status("installStatus","VYRO LIVE installed.")});
 $("installApp").onclick=async()=>{
  const prompt=installPrompt;if(!prompt)return;
  installPrompt=null;$("installApp").hidden=true;
  try{await prompt.prompt();const result=await prompt.userChoice;status("installStatus",result.outcome==="accepted"?"Installation accepted by your browser.":"You can install later from the browser menu.")}
  catch{status("installStatus","Use your browser menu to install, if available.")}
 };
}
const verificationKeys={identity:"verifyIdentity",business:"verifyBusiness",fulfilment:"verifyFulfilment",returns:"verifyReturns",settlement:"verifySettlement",conduct:"verifyConduct"};
function clearVerification(){
 verificationState=null;$("verificationState").replaceChildren();$("verificationForm").hidden=true;for(const id of [...Object.values(verificationKeys),"verificationDemo"])$(id).checked=false;status("verificationStatus","")
}
function renderVerification(){
 const target=$("verificationState");target.replaceChildren();$("verificationForm").hidden=true;
 if(me?.seller_status!=="approved"){target.append(empty("Approved preview seller access is required."));return}
 const r=verificationState;
 if(r){
  target.append(node("h2","",r.profile_changed?"Profile changed — resubmit":({submitted:"Awaiting owner review",reviewed:"Preparation reviewed",changes_requested:"Changes requested"})[r.status]));
  target.append(node("p","muted",r.shop+" · "+r.island+" · submission #"+r.id+" · "+orderDate(r.submitted_at)));
  if(r.note)target.append(node("p","",r.note));
  if(!r.profile_changed&&r.status!=="changes_requested")return;
  $("verificationType").value=r.merchant_type;
 }else target.append(node("h2","","Prepare a fictional submission"));
 $("verificationForm").hidden=false;
}
async function loadVerification(){
 if(me?.seller_status!=="approved")return;
 const session=token,r=await api("seller/verification");if(session===token){verificationState=r.request;renderVerification()}
}
function bind(){
 $("verificationRefresh").onclick=()=>task("verification",loadVerification,"verificationStatus","Verification preparation refreshed.");
 $("verificationForm").onsubmit=e=>{e.preventDefault();task("verification",async()=>{
  requireAccount();const session=token;await api("seller/verification",{merchant_type:$("verificationType").value,checks:Object.keys(verificationKeys).filter(k=>$(verificationKeys[k]).checked),demo_only:$("verificationDemo").checked});
  if(session===token){$("verificationForm").reset();await Promise.all([loadVerification(),loadNotifications()])}
 },"verificationStatus","Fictional verification preparation submitted.")};
 $("moderationAccess").onsubmit=e=>{e.preventDefault();viewDecisions()};
 $("appealForm").onsubmit=e=>{e.preventDefault();submitAppeal()};
 $("moderationEmail").oninput=()=>{moderationEpoch++;appealEmail="";$("moderationHistory").replaceChildren();$("appealForm").hidden=true;$("appealPassword").value="";$("appealMessage").value="";$("appealDemo").checked=false;status("moderationStatus","")};
 $("closeReport").onclick=()=>{reportTarget=null;$("sellerReportDialog").close();$("sellerReportForm").reset()};
 $("sellerReportDialog").addEventListener("close",()=>{reportTarget=null;$("sellerReportForm").reset()});
 $("sellerReportForm").onsubmit=e=>{e.preventDefault();sendSellerReport()};

 $("catalogueApply").onclick=()=>loadCatalogue(0);$("catalogueReset").onclick=()=>{$("search").value="";$("catalogueMin").value="";$("catalogueMax").value="";$("catalogueSort").value="newest";$("islandFilter").value="";$("catalogueStock").checked=false;filter="all";updateFilters();chooseCategory("")};
 $("cataloguePrev").onclick=()=>loadCatalogue(Math.max(0,catalogueIndex-1));$("catalogueNext").onclick=()=>loadCatalogue(catalogueIndex+1);
 $("islandFilter").onchange=()=>loadCatalogue(0);$("catalogueSort").onchange=()=>loadCatalogue(0);$("catalogueStock").onchange=()=>loadCatalogue(0);
 $("addVariant").onclick=()=>{if(variantDraft.length<40){variantDraft.push({size:"",colour:"",stock:0});renderVariantRows()}};
 $("closeVariants").onclick=()=>{$("variantDialog").close();variantDraft=[];variantProduct=null};
 $("variantForm").onsubmit=e=>{e.preventDefault();saveVariants()};$("makeSimple").onclick=()=>saveVariants(true);
 $("closeGallery").onclick=()=>{$("galleryDialog").close();galleryVersion++;galleryPhoto="";galleryProduct=null};
 $("gallerySlot").onchange=()=>{galleryVersion++;galleryBusy=false;galleryPhoto="";$("galleryFile").value="";$("galleryPreview").hidden=true;renderGallerySlots()};
 $("galleryFile").onchange=async()=>{const v=++galleryVersion;galleryPhoto="";$("galleryPreview").hidden=true;const f=$("galleryFile").files[0];if(!f){galleryBusy=false;return}galleryBusy=true;status("galleryStatus","Preparing photo…");try{const data=await compressPhoto(f);if(v!==galleryVersion)return;galleryPhoto=data.split(",")[1];$("galleryPreview").src=data;$("galleryPreview").hidden=false;status("galleryStatus","Photo ready.")}catch(e){if(v===galleryVersion){$("galleryFile").value="";status("galleryStatus",e.message,true)}}finally{if(v===galleryVersion)galleryBusy=false}};
 $("galleryForm").onsubmit=e=>{e.preventDefault();updateGallery("replace")};$("galleryRemove").onclick=()=>updateGallery("remove");
 $("deliveryMethod").onchange=renderCart;$("deliveryDistrict").onchange=renderCart;
 $("refreshDeliveryRates").onclick=()=>task("delivery-rates",loadDeliveryRates,"deliveryQuoteStatus","Fictional rates refreshed.");
 $("sellerDeliveries").onclick=()=>{orderFilter="Sale";updateOrderFilters();$("orderStatusFilter").value="outstanding";$("orderQuery").value="";renderOrders()};
 $("refreshEvents").onclick=()=>task("events",()=>loadEvents());
 $("refreshSaved").onclick=()=>task("saved",loadSaved);
 $("refreshGrowth").onclick=()=>task("growth",loadGrowth);
 $("eventForm").onsubmit=e=>{e.preventDefault();task("event-create",async()=>{requireAccount();await api("seller/event",{title:$("eventTitle").value,start_at:muTimestamp($("eventStart").value),product:$("eventProduct").value?Number($("eventProduct").value):null});$("eventForm").reset();await loadGrowth()},"eventStatus","Show scheduled.")};
 $("promoForm").onsubmit=e=>{e.preventDefault();task("promo-create",async()=>{requireAccount();await api("seller/promo",{code:$("sellerPromoCode").value,percent:Number($("sellerPromoPercent").value),expires_at:muTimestamp($("sellerPromoExpiry").value)});$("promoForm").reset();await loadGrowth()},"sellerPromoStatus","Demo code created.")};
 $("applyPromo").onclick=applyCartPromo;
 $("removePromo").onclick=clearPromo;
 $("cartPromoCode").oninput=()=>{promoQuote=null;status("cartPromoStatus","");renderCart()};
 $("refreshHelp").onclick=()=>task("support-refresh",async()=>{requireAccount();await loadSupport()},"supportStatus","Tickets refreshed.");
 $("supportForm").onsubmit=e=>{e.preventDefault();task("support-create",async()=>{
  requireAccount();const session=token;await api("support",{category:$("supportCategory").value,subject:$("supportSubject").value.trim(),message:$("supportMessage").value.trim(),demo_only:$("supportDemo").checked});
  if(session===token){$("supportForm").reset();await loadSupport()}
 },"supportStatus","Demo ticket sent.")};
 $("refreshRehearsal").onclick=()=>task("rehearsal-refresh",loadRehearsal,"rehearsalStatus","Checklist refreshed.");
 $("rehearsalForm").onsubmit=e=>{e.preventDefault();task("rehearsal-submit",async()=>{
  requireAccount();const session=token;await api("seller/rehearsal",{merchant_type:$("rehearsalType").value,checks:Object.keys(rehearsalKeys).filter(key=>$(rehearsalKeys[key]).checked),demo_only:$("rehearsalDemo").checked});
  if(session===token){$("rehearsalForm").reset();await Promise.all([loadRehearsal(),loadNotifications()])}
 },"rehearsalStatus","Fictional checklist submitted.")};
 $("refreshSessions").onclick=()=>task("sessions",loadSessions,"securityStatus","Sessions refreshed.");
 $("revokeSessionsForm").onsubmit=e=>{e.preventDefault();if(!confirm("Sign out every other session? Active live activity on this account will end."))return;task("security-action",async()=>{
  requireAccount();const session=token,password=$("revokePassword").value;$("revokePassword").value="";
  
  const result=await api("security/revoke-others",{password});if(session!==token)return;
  if(result.revoked)await stopLive();await Promise.all([loadSessions(),loadNotifications()]);
 },"securityStatus","Session check complete.")};
 $("changePasswordForm").onsubmit=e=>{e.preventDefault();if(!confirm("Change your password and sign out all sessions? Your recovery code will be invalidated."))return;task("security-action",async()=>{
  requireAccount();const session=token,password=$("changeCurrentPassword").value,new_password=$("changeNewPassword").value;
  if(new_password!==$("changeConfirmPassword").value)throw Error("New passwords do not match.");
  
  $("changeCurrentPassword").value="";$("changeNewPassword").value="";$("changeConfirmPassword").value="";
  await api("security/password",{password,new_password});if(session===token)await resetLocalAccount("Password changed. Sign in with your new password and create a new recovery code.");
 },"securityStatus","Password changed. Sign in again.")};
 $("caseKind").onchange=updateCaseReasons;$("caseClose").onclick=()=>{$("caseDialog").close();caseOrder=null;$("caseNote").value=""};
 $("caseForm").onsubmit=e=>{e.preventDefault();submitCase()};
 $("paymentScenario").onchange=renderCart;
 $("refreshTransfers").onclick=()=>task("transfer-refresh",loadTransfers,"globalStatus","Demo transfers refreshed.");
 VyroFinance.periodInput("sellerFinance");
 $("sellerFinancePeriod").onchange=()=>{VyroFinance.periodInput("sellerFinance");invalidateSellerFinance()};
 $("sellerFinanceMonth").onchange=invalidateSellerFinance;
 $("sellerFinanceForm").onsubmit=e=>{e.preventDefault();task("seller-finance",loadSellerFinance,"sellerFinanceStatus","Statement loaded.")};
 $("sellerFinanceCsv").onclick=()=>task("seller-finance-export",sellerFinanceExport,"sellerFinanceStatus","Demo CSV prepared.");
 $("sellerFinancePrint").onclick=()=>{if(sellerFinance)VyroFinance.reportPrint(sellerFinance)};
 $("paymentFilter").onchange=renderPayments;
 $("refreshPayments").onclick=()=>task("payment-refresh",loadPayments,"globalStatus","Demo payments refreshed.");
 $("refreshWallet").onclick=()=>task("wallet-refresh",loadWallet,"globalStatus","Demo balances refreshed.");
 $("requestPayout").onclick=requestDemoPayout;
 $("salesPeriod").onchange=renderSellerDashboard;
 $("refreshSeller").onclick=()=>task("seller-dashboard",async()=>{await Promise.all([loadSellerDashboard(),loadMine(),loadOrders()])},"sellerDashboardStatus","Sales and inventory refreshed.");
 $("inventorySearch").oninput=renderInventory;$("inventoryFilter").onchange=renderInventory;
 $("refreshInventory").onclick=()=>task("inventory",async()=>{await Promise.all([loadMine(),loadSellerDashboard()])},"globalStatus","Inventory refreshed.");
 $("viewPendingOrders").onclick=()=>{orderFilter="Sale";updateOrderFilters();$("orderStatusFilter").value="outstanding";$("orderQuery").value="";navigate("orders");renderOrders()};
 $("orderQuery").oninput=renderOrders;$("orderStatusFilter").onchange=renderOrders;
 $("cancelStock").onclick=()=>$("stockDialog").close();
 $("stockForm").onsubmit=e=>{e.preventDefault();saveStock()};
 $("cancelReview").onclick=()=>$("reviewDialog").close();
 $("reviewForm").onsubmit=e=>{e.preventDefault();saveReview()};
 $("refreshUpdates").onclick=()=>task("updates-refresh",loadNotifications,"globalStatus","Updates refreshed.");
 $("readAllUpdates").onclick=()=>task("updates-read-all",async()=>{
 const through=notificationState.items[0]?.id,accountThrough=accountUpdates.items[0]?.id;
 const requests=[];if(through)requests.push(api("notifications/read",{through}));if(accountThrough)requests.push(api("account-updates/read",{through:accountThrough}));
 try{await Promise.all(requests)}finally{await loadNotifications()}
 },"globalStatus","Updates marked as read.");
 window.setInterval(()=>{if(me&&!document.hidden)loadNotifications().catch(()=>{})},15000);
 document.addEventListener("visibilitychange",()=>{if(me&&!document.hidden)loadNotifications().catch(()=>{})});

 for(const id of ["category","editCategory","categoryFilter"]){for(const cat of categories){const option=node("option","",cat);option.value=cat;$(id).append(option)}if(id!=="categoryFilter")$(id).value="Other"}
 $("categoryFilter").onchange=()=>chooseCategory($("categoryFilter").value);renderCategoryChips();
 $("shopSearch").oninput=renderShops;
 $("openMyShop").onclick=()=>{if(me)openShop(me.id)};
 $("refreshApproval").onclick=()=>task("approval-refresh",refreshSellerAccess,"globalStatus","Seller status refreshed.");
 $("applicationForm").onsubmit=e=>{e.preventDefault();task("apply-seller",async()=>{requireAccount();await api("seller/apply",{shop:$("applyShop").value.trim(),bio:$("applyBio").value.trim(),island:$("applyIsland").value,demo_only:$("applyDemo").checked});$("applicationForm").reset();await refreshSellerAccess()},"applicationStatus","Application submitted.")};
 $("forgotPassword").onclick=()=>{$("resetEmail").value=$("email").value;$("resetForm").hidden=false;status("resetStatus","")};
 $("cancelReset").onclick=()=>{$("resetForm").reset();$("resetForm").hidden=true};
 $("resetForm").onsubmit=e=>{e.preventDefault();task("reset-password",async()=>{const email=$("resetEmail").value.trim();await api("recovery/reset",{email,code:$("resetCode").value.trim(),password:$("resetPassword").value});$("resetForm").reset();$("resetForm").hidden=true;$("email").value=email;notice("Password reset. Sign in with your new password, then generate a new recovery code.")},"resetStatus","Password reset.")};
 $("recoveryForm").onsubmit=e=>{e.preventDefault();task("recovery-code",async()=>{requireAccount();const session=token;const password=$("recoveryPassword").value;clearRecovery();const result=await api("recovery/create",{password});if(session!==token||page!=="account")return;me.recovery_ready=1;$("recoveryState").textContent="A recovery code is active.";$("recoveryCode").textContent=result.code;$("recoveryResult").hidden=false},"recoveryStatus","New recovery code generated.")};
 $("hideCode").onclick=clearRecovery;
 $("closeDetail").onclick=()=>$("detailDialog").close();
 $("checkoutForm").onsubmit=e=>{e.preventDefault();checkout()};
 $("removePhoto").onchange=()=>{if($("removePhoto").checked){editPhotoVersion++;editPhotoBusy=false;editPhoto="";$("editPhoto").value="";$("editPhotoPreview").hidden=true}};
 $("editPhoto").onchange=async()=>{const v=++editPhotoVersion;editPhoto="";$("editPhotoPreview").hidden=true;const f=$("editPhoto").files[0];if(!f){editPhotoBusy=false;return}editPhotoBusy=true;$("removePhoto").checked=false;status("editStatus","Preparing photo…");try{const data=await compressPhoto(f);if(v!==editPhotoVersion)return;editPhoto=data.split(",")[1];$("editPhotoPreview").src=data;$("editPhotoPreview").hidden=false;status("editStatus","Photo ready.")}catch(e){if(v===editPhotoVersion){$("editPhoto").value="";status("editStatus",e.message,true)}}finally{if(v===editPhotoVersion)editPhotoBusy=false}};

 $("cancelEdit").onclick=()=>$("editDialog").close();
 $("editForm").onsubmit=e=>{e.preventDefault();if(!editedProduct)return;const p=editedProduct;
 task("edit",async()=>{requireAccount();if(editPhotoBusy)throw Error("Wait for the photo to finish preparing.");await api("product/edit",{id:p.id,revision:p.revision,name:$("editName").value.trim(),price:Math.round(Number($("editPrice").value)*100),stock:Number($("editStock").value),category:$("editCategory").value,description:$("editDescription").value.trim(),photo_mode:editPhoto?"replace":$("removePhoto").checked?"remove":"keep",photo:editPhoto});$("editDialog").close();await Promise.all([loadMine(),loadProducts(),loadSellerDashboard().catch(()=>{})]);notice("Listing updated.")},"editStatus","Listing saved.")};
 $("displayNameForm").onsubmit=e=>{e.preventDefault();task("display",async()=>{requireAccount();await api("display-name",{display_name:$("displayName").value.trim()});await loadAccount()},"displayStatus","Display name saved.")};
 document.querySelectorAll("[data-order-filter]").forEach(b=>b.onclick=()=>{orderFilter=b.dataset.orderFilter;document.querySelectorAll("[data-order-filter]").forEach(x=>x.classList.toggle("active",x===b));renderOrders()});
 document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();navigate(b.dataset.nav)}));
 document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;updateFilters();loadCatalogue(0)}));
 $("search").addEventListener("input",scheduleCatalogue);
 $("refresh").onclick=()=>task("refresh",loadProducts,"globalStatus","Marketplace refreshed.");
 $("refreshLive").onclick=()=>task("live-list",async()=>{requireAccount();await listLive()},"globalStatus","Live sellers refreshed.");
 $("refreshOrders").onclick=()=>task("orders",loadOrders,"globalStatus","Transactions refreshed.");
 $("accountForm").onsubmit=e=>{e.preventDefault();auth(e.submitter?.value||"login")};$("logout").onclick=logout;
 $("profileForm").onsubmit=e=>{e.preventDefault();task("profile",async()=>{requireAccount();await api("profile",{shop:$("shopName").value.trim(),bio:$("shopBio").value.trim(),island:$("shopIsland").value});await loadAccount()},"profileStatus","Shop profile saved.")};
 $("photo").onchange=async()=>{const v=++photoVersion;photo="";$("photoPreview").hidden=true;const file=$("photo").files[0];if(!file){photoBusy=false;return}photoBusy=true;status("sellerMsg","Preparing photo…");try{const data=await compressPhoto(file);if(v!==photoVersion)return;photo=data.split(",")[1];$("photoPreview").src=data;$("photoPreview").hidden=false;status("sellerMsg","Photo ready.")}catch(e){if(v===photoVersion){$("photo").value="";status("sellerMsg",e.message,true)}}finally{if(v===photoVersion)photoBusy=false}};
 $("productForm").onsubmit=e=>{e.preventDefault();task("publish",async()=>{
 requireAccount();if(photoBusy)throw Error("Wait for the photo to finish preparing.");
 const name=$("name").value.trim(),price=Math.round(Number($("price").value)*100),stock=Number($("stock").value);
 if(!name||!Number.isInteger(price)||price<=0||!Number.isInteger(stock)||stock<1)throw Error("Enter a product name, price and stock.");
 await api("products",{name,price,stock,photo,category:$("category").value,description:$("description").value.trim()});$("productForm").reset();photo="";$("photoPreview").hidden=true;await Promise.all([loadMine(),loadProducts(),loadSellerDashboard().catch(()=>{})]);
 },"sellerMsg","Product published successfully.")};
 $("startForm").onsubmit=e=>{e.preventDefault();task("start-live",startLive,"studioLiveStatus","Broadcast started.")};
 $("endLive").onclick=()=>task("end-live",async()=>{await stopLive();await listLive()},"globalStatus","Broadcast left.");
 $("chatForm").onsubmit=e=>{e.preventDefault();task("chat",sendChat,"liveActionStatus","Comment sent.")};
 $("playVideo").onclick=()=>tryPlay();
}
document.addEventListener("DOMContentLoaded",async()=>{
 bind();setupInstall();setupBeta();accountView();await loadOrders();try{if(token){try{await loadAccount()}catch(e){if(e.status!==401)throw e;setToken("");me=null;accountView();await loadProducts()}}else await loadProducts();
 await loadFeatured().catch(()=>{});await openShared();
 }catch(e){notice(e.message,true)}
});

function clearModeration(){
 moderationEpoch++;appealEmail="";reportTarget=null;
 for(const id of ["moderationEmail","moderationPassword","appealPassword","appealMessage"])$(id).value="";
 $("appealDemo").checked=false;$("moderationHistory").replaceChildren();$("appealDecision").replaceChildren();$("appealForm").hidden=true;status("moderationStatus","");
 if($("sellerReportDialog").open)$("sellerReportDialog").close();$("sellerReportForm").reset()
}
const modNames={warning:"Warning",strike:"Strike",suspend:"Suspension",ban:"Permanent ban",restore:"Restored"};
function renderModerationHistory(data,email){
 appealEmail=email;const target=$("moderationHistory");target.replaceChildren(node("p","moderation-state",({active:"Account active",suspended:"Account suspended",banned:"Account permanently banned"})[data.state]+" · "+data.strike_count+" recorded strike(s)"));
 const opts=[];
 for(const r of data.items){
  const item=node("article","moderation-record");item.append(node("strong","",modNames[r.action]+" · #"+r.id),node("p","muted",orderDate(r.created_at)),node("p","",r.reason));
  if(r.appeal_status){item.append(node("p","muted","Appeal: "+r.appeal_status),node("p","",r.appeal_message));if(r.decision_note)item.append(node("p","",r.decision_note))}
  else if(r.action!=="restore"){const o=node("option","",modNames[r.action]+" #"+r.id);o.value=r.id;opts.push(o)}
  target.append(item);
 }
 if(!data.items.length)target.append(empty("No formal account decisions."));
 $("appealDecision").replaceChildren(...opts);$("appealForm").hidden=!opts.length;
}
async function viewDecisions(){
 if(pending.has("moderation-access"))return;
 const email=$("moderationEmail").value.trim(),password=$("moderationPassword").value,epoch=++moderationEpoch;
 $("moderationPassword").value="";appealEmail="";$("appealForm").hidden=true;$("moderationHistory").replaceChildren();
 await task("moderation-access",async()=>{const data=await api("moderation/access",{email,password});if(epoch===moderationEpoch&&page==="account")renderModerationHistory(data,email)},"moderationStatus","Account decisions loaded.")
}
async function submitAppeal(){
 if(pending.has("moderation-access")||!appealEmail)return;
 const email=appealEmail,password=$("appealPassword").value,epoch=moderationEpoch,action_id=Number($("appealDecision").value),message=$("appealMessage").value.trim(),demo_only=$("appealDemo").checked;
 $("appealPassword").value="";
 await task("moderation-access",async()=>{const data=await api("moderation/appeal",{email,password,action_id,message,demo_only});if(epoch===moderationEpoch&&page==="account"){$("appealMessage").value="";$("appealDemo").checked=false;renderModerationHistory(data,email)}},"moderationStatus","Appeal submitted for owner review.")
}
function openSellerReport(shop){
 if(!me){navigate("account");return}
 reportTarget=shop.id;$("reportShop").textContent=shop.shop;$("sellerReportForm").reset();status("reportStatus","");$("sellerReportDialog").showModal()
}
async function sendSellerReport(){
 if(!reportTarget||pending.has("seller-report"))return;
 const target=reportTarget,session=token;
 await task("seller-report",async()=>{await api("moderation/report",{target,category:$("reportCategory").value,note:$("reportNote").value.trim(),demo_only:$("reportDemo").checked});if(session===token&&reportTarget===target){$("sellerReportDialog").close();notice("Report sent to owner for review. No automatic account action.")}},"reportStatus","Report received.")
}
