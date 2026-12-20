"use strict";
const $=id=>document.getElementById(id);
const currency=new Intl.NumberFormat("en-MU",{minimumFractionDigits:2,maximumFractionDigits:2});
const money=n=>"Rs "+currency.format(Number(n)/100);
let editedProduct=null,orderFilter="all",editPhoto="",editPhotoBusy=false,editPhotoVersion=0;
const categories=["Electronics","Fashion","Beauty","Home & Living","Sports & Outdoors","Food & Grocery","Kids & Baby","Other"];
let cart=[],pendingCheckout=null,cartLoaded=false;
let token="",me=null,products=[],myProducts=[],orders=[],filter="all",page="discover",photo="",photoBusy=false,photoVersion=0,pending=new Set();
try{token=sessionStorage.getItem("vyro10-session")||""}catch{}
function setToken(t){
 if(token!==t){cart=[];pendingCheckout=null;cartLoaded=false;try{sessionStorage.removeItem("vyro12-cart")}catch{}}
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
async function api(path,data){
 let r;
 try{r=await fetch("/api/"+path,{method:data===undefined?"GET":"POST",credentials:"same-origin",headers:{"Content-Type":"application/json","X-Vyro-Token":token},body:data===undefined?undefined:JSON.stringify(data)})}
 catch{throw Error("Connection unavailable. Check your internet and try again.")}
 let result;try{result=await r.json()}catch{throw Error(r.status===401?"Private preview access expired. Reload and enter your preview credentials.":"Unexpected server response. Please try again.")}
 if(!r.ok){const e=Error(result.error||"Request failed");e.status=r.status;throw e}return result
}
async function task(key,fn,id="globalStatus",message="Done."){
 if(pending.has(key))return false;
 pending.add(key);status(id,"Please wait…");
 try{await fn();status(id,message);return true}
 catch(e){status(id,e.message||"Something went wrong.",true);return false}
 finally{pending.delete(key)}
}
function requireAccount(){if(!me){navigate("account");throw Error("Sign in first.")}}
function navigate(destination){
 page=destination;
 for(const section of document.querySelectorAll(".view"))section.hidden=section.id!==destination;
 for(const b of document.querySelectorAll("[data-nav]")){if(b.dataset.nav===destination)b.setAttribute("aria-current","page");else b.removeAttribute("aria-current")}
 $("desktopTitle").textContent={discover:"Explore",live:"Live",studio:"Studio",orders:"Orders",account:"Account",cart:"Cart"}[destination];
 if(destination==="cart"){renderCart();if(me&&!pendingCheckout)loadProducts().catch(e=>notice(e.message,true))}
 if(destination==="live")listLive().catch(e=>notice(e.message,true));
 if(destination==="orders"&&me)loadOrders().catch(e=>notice(e.message,true));
 if(destination==="studio"&&me)loadMine().catch(e=>notice(e.message,true));
 window.scrollTo({top:0,behavior:"instant"})
}
function media(p){
 const box=node("div","product-media");
 if(p?.has_photo){const img=node("img");img.src="/api/photo/"+p.id;img.alt=p.name;img.loading="lazy";box.append(img)}
 else{const blank=node("div","placeholder","◇");blank.append(node("small","","No photo yet"));box.append(blank)}
 return box
}
function empty(text){return node("div","empty",text)}
function productCard(p,own=false){
 const card=node("article","product");card.id=own?"own-"+p.id:"product-"+p.id;
 const body=node("div","product-body");
 const seller=button(p.shop,"shop text-button",()=>{filter="all";updateFilters();$("categoryFilter").value="";$("search").value=p.shop;navigate("discover");renderProducts();if(p.bio)notice(p.bio)});seller.style.padding="0";seller.style.background="transparent";
 body.append(seller,node("div","category-tag",p.category||"Other"),node("div","product-name",p.name),node("div","price",money(p.price)),node("div","stock",p.hidden?"Hidden by owner":p.paused?"Paused by seller":p.stock?p.stock+" available":"Sold out"));
 if(own){
 const actions=node("div","product-actions manage-actions");
 actions.append(button("Edit","secondary",()=>openEdit(p)),button(p.paused?"Resume listing":"Pause listing","",()=>task("pause"+p.id,async()=>{
 requireAccount();if(!confirm(p.paused?"Resume this listing?":"Pause this listing? It will be removed from the marketplace and any related live broadcast will end."))throw Error("No changes made.");
 await api("product/pause",{id:p.id,paused:!p.paused});await Promise.all([loadMine(),loadProducts()]);
 },"globalStatus",p.paused?"Listing resumed (unless hidden by owner).":"Listing paused.")));
 body.append(actions);
 }
 if(!own){
 const actions=node("div","product-actions");
 if(p.description)body.append(node("p","listing-desc",p.description));
 body.append(button("View details","detail-link",()=>showDetails(p)));
 const buy=button("Add to cart","primary",()=>purchase(p.id));
 buy.disabled=p.stock===0||me?.id===p.seller;
 const like=button((p.liked?"♥":"♡")+" "+p.likes,p.liked?"liked":"",()=>task("like"+p.id,async()=>{requireAccount();await api("like",{id:p.id,active:!p.liked});await loadProducts()},"globalStatus",p.liked?"Like removed.":"Product liked."));
 like.setAttribute("aria-label",p.liked?"Unlike product":"Like product");
 actions.append(buy,like);body.append(actions);
 const lower=node("div","follow-row");
 if(me?.id!==p.seller)lower.append(button(p.following?"Following ✓":"Follow seller","",()=>task("follow"+p.seller,async()=>{requireAccount();await api("follow",{seller:p.seller,active:!p.following});await loadProducts()},"globalStatus",p.following?"Seller unfollowed.":"Seller followed.")));
 lower.append(button("Share ↗","",()=>shareProduct(p)));body.append(lower)
 }
 card.append(media(p),body);return card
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
 const q=$("search").value.trim().toLowerCase();
 const list=products.filter(p=>(filter==="all"||(filter==="following"&&p.following)||(filter==="liked"&&p.liked))&&(!$("categoryFilter").value||p.category===$("categoryFilter").value)&&([p.name,p.shop,p.bio,p.category,p.description].some(v=>String(v).toLowerCase().includes(q))));
 $("productCount").textContent=list.length+" product"+(list.length===1?"":"s");
 $("products").replaceChildren(...(list.length?list.map(p=>productCard(p)):[empty(q||$("categoryFilter").value?"No matching products.":filter==="all"?"No products yet. Create your first listing in Studio.":"Nothing here yet. Like products or follow sellers to build your feed.")]));
}
async function loadProducts(){
 const fresh=await api("products");
 // Include cart listings that are outside the marketplace's latest 100.
 if(me&&cart.length){const extra=await api("cart-products",{ids:cart.map(x=>x.id)});
 for(const p of extra)if(!fresh.some(x=>x.id===p.id))fresh.push(p)}
 products=fresh;renderProducts();renderCart();if(typeof updateLiveProduct==="function")updateLiveProduct()
}
async function loadMine(){
 if(!me)return;
 myProducts=await api("mine");
 $("ownCount").textContent=myProducts.length;
 $("ownProducts").replaceChildren(...(myProducts.length?myProducts.map(p=>productCard(p,true)):[empty("Your shop has no products yet.")]));
 const old=$("featured").value;
 $("featured").replaceChildren(...myProducts.filter(p=>!p.hidden&&!p.paused&&p.stock>0).map(p=>{const o=node("option","",p.name);o.value=p.id;return o}));if(myProducts.some(p=>!p.hidden&&!p.paused&&p.stock>0&&String(p.id)===old))$("featured").value=old;
}
function openEdit(p){
 editedProduct=p;editPhotoVersion++;editPhoto="";editPhotoBusy=false;$("editPhoto").value="";$("editPhotoPreview").hidden=!p.has_photo;if(p.has_photo)$("editPhotoPreview").src="/api/photo/"+p.id;$("removePhoto").checked=false;$("removePhoto").disabled=!p.photo_exists;
 $("editCategory").value=p.category||"Other";$("editDescription").value=p.description||"";$("editName").value=p.name;$("editPrice").value=(p.price/100).toFixed(2);$("editStock").value=p.stock;status("editStatus","");$("editDialog").showModal()
}
const deliverySteps=["placed","confirmed","packed","dispatched","delivered"];
const deliveryNames={placed:"Order placed",confirmed:"Confirmed",packed:"Packed",dispatched:"Dispatched",delivered:"Delivered"};
function orderDate(n){return n?new Date(n*1000).toLocaleString("en-MU",{timeZone:"Indian/Mauritius",dateStyle:"medium",timeStyle:"short"}):"Date not recorded"}
function totals(){
 const sales=orders.filter(o=>o.role==="Sale");const gross=sales.reduce((n,o)=>n+o.amount,0),fee=sales.reduce((n,o)=>n+o.commission,0);
 $("saleTotal").textContent=money(gross);$("ordersGross").textContent=money(gross);$("ordersShare").textContent=money(gross-fee);$("ordersCommission").textContent=money(fee)
}
async function loadOrders(){
 if(!me){$("orderList").replaceChildren(empty("Sign in to view your transactions."));return}
 orders=await api("orders");totals();renderOrders();
}
function renderOrders(){
 const filtered=orders.filter(o=>orderFilter==="all"||o.role===orderFilter);
 $("orderList").replaceChildren(...(filtered.length?filtered.map(o=>{
 const line=node("div","order"),left=node("div"),right=node("div","amount",money(o.amount));
 left.append(node("strong","",o.product),node("p","muted",o.role+" · Demo order #"+o.id),node("p","muted",(o.quantity||1)+" × "+money(o.unit_price??o.amount)),node("p","muted","VYRO commission "+money(o.commission)));
 if(o.role==="Sale")left.append(node("p","muted","Seller share "+money(o.amount-o.commission)));
 const detail=node("div","order-detail");
 detail.append(node("span","delivery-pill",deliveryNames[o.delivery_status]||"Order placed"),node("p","muted","Shop: "+o.shop+" · "+orderDate(o.created_at)));
 if(o.checkout_id)detail.append(node("p","muted","Checkout "+o.checkout_id));
 if(o.demo_recipient)detail.append(node("p","demo-address","Fictional delivery: "+o.demo_recipient+" · "+o.demo_address+" · "+o.demo_area));
 const progress=node("ol","delivery-progress");const current=deliverySteps.indexOf(o.delivery_status);
 deliverySteps.forEach((step,i)=>{const item=node("li",i<=current?"reached":"",deliveryNames[step]);if(i===current)item.setAttribute("aria-current","step");progress.append(item)});detail.append(progress);
 if(o.history?.length){const history=node("details","order-history");history.append(node("summary","","Status history"));for(const event of o.history)history.append(node("p","muted",(deliveryNames[event.status]||event.status)+" · "+orderDate(event.created_at)));detail.append(history)}
 if(o.role==="Sale"&&current>=0&&current<deliverySteps.length-1){
 const next=deliverySteps[current+1];detail.append(button("Mark "+deliveryNames[next].toLowerCase(),"primary",()=>task("status"+o.id,async()=>{
 if(!confirm("Update demo order #"+o.id+" to "+deliveryNames[next]+"?"))throw Error("No changes made.");
 await api("order/status",{id:o.id,status:next});await loadOrders()
 },"globalStatus","Delivery status updated.")))
 }
 line.append(left,right);const wrapper=node("article","order-card");wrapper.append(line,detail);return wrapper}):[empty(me?"No matching transactions.":"Sign in to view your transactions.")]))
}
function showDetails(p){
 const body=$("detailBody");body.replaceChildren(media(p),node("div","category-tag",p.category),node("h2","",p.name),node("p","shop",p.shop),node("div","price",money(p.price)),node("p","muted",p.stock+" available"),node("p","detail-description",p.description||"No description provided."));
 const buy=button("Add to cart","primary full",()=>{$("detailDialog").close();purchase(p.id)});buy.disabled=!p.stock||me?.id===p.seller;body.append(buy);$("detailDialog").showModal();
}
function freshKey(){return Array.from(crypto.getRandomValues(new Uint8Array(16)),x=>x.toString(16).padStart(2,"0")).join("")}
function purchase(id,stayLive=false){
 try{
 requireAccount();
 if(pendingCheckout)throw Error("A checkout is awaiting confirmation. Open Cart to retry it.");
 const p=products.find(x=>x.id===id);
 if(!p||!p.stock||p.seller===me.id)throw Error("Product unavailable or belongs to you.");
 const row=cart.find(x=>x.id===id);
 if(row){if(row.quantity>=Math.min(p.stock,99))throw Error("Maximum available quantity reached.");row.quantity++}
 else{if(cart.length>=25)throw Error("The demo cart is limited to 25 products.");cart.push({id:p.id,name:p.name,price:p.price,quantity:1})}
 saveCart();
 if(stayLive){renderCart();status("liveActionStatus","Added to your cart. Keep watching or open your cart.")}else{navigate("cart");notice("Added to your cart.")}
 return true
 }catch(e){if(stayLive)status("liveActionStatus",e.message,true);else notice(e.message,true);return false}
}
function changeQuantity(row,quantity){
 if(pendingCheckout)return;
 const p=products.find(x=>x.id===row.id);
 if(!Number.isInteger(quantity)||quantity<1||quantity>Math.min(99,p?.stock||0)){notice("Choose a quantity within available stock.",true);renderCart();return}
 row.quantity=quantity;saveCart();renderCart()
}
function renderCart(){
 const qty=cart.reduce((n,x)=>n+x.quantity,0);$("cartCount").textContent=qty;
 const body=$("cartItems");body.replaceChildren();
 if(!cart.length){body.append(empty("Your cart is empty."))}
 let valid=cart.length>0,total=0;
 for(const row of cart){
 const p=products.find(x=>x.id===row.id),available=p&&p.seller!==me?.id&&p.stock>=row.quantity;
 total+=row.price*row.quantity;
 const changed=!!p&&p.price!==row.price;
 if(!available||changed)valid=false;
 const line=node("article","cart-item");line.append(media(p));
 const info=node("div","cart-info");info.append(node("strong","",p?.name||row.name),node("p","muted",money(row.price)+" per unit"),node("div","price",money(row.price*row.quantity)));
 const controls=node("div","qty-controls"),minus=button("−","secondary",()=>changeQuantity(row,Math.max(1,Math.min(row.quantity-1,p?.stock||1)))),plus=button("+","secondary",()=>changeQuantity(row,row.quantity+1)),value=node("span","",String(row.quantity));
 minus.setAttribute("aria-label","Decrease quantity");plus.setAttribute("aria-label","Increase quantity");minus.disabled=!!pendingCheckout||row.quantity<=1||!p?.stock;plus.disabled=!!pendingCheckout||!p||row.quantity>=Math.min(p.stock,99);
 controls.append(minus,value,plus);const remove=button("Remove","detail-link",()=>{if(pendingCheckout)return;cart=cart.filter(x=>x.id!==row.id);saveCart();renderCart()});remove.disabled=!!pendingCheckout;controls.append(remove);info.append(controls);
 if(!available)info.append(node("p","error",p?"Only "+p.stock+" available. Adjust quantity or remove.":"Unavailable. Remove this item."));
 if(changed){const accept=button("Accept "+money(p.price),"secondary",()=>{row.price=p.price;saveCart();renderCart()});accept.disabled=!!pendingCheckout;info.append(node("p","error","Price changed to "+money(p.price)),accept)}
 line.append(info);body.append(line)
 }
 $("cartTotal").textContent=money(total);$("deliveryFields").hidden=!!pendingCheckout;
 $("deliveryFields").querySelectorAll("input").forEach(el=>el.disabled=!!pendingCheckout);
 $("checkoutButton").disabled=!me||(!pendingCheckout&&!valid)||pending.has("checkout");
 $("checkoutButton").textContent=pendingCheckout?"Retry same demo checkout":"Place demo order";
 if(pendingCheckout&&!pending.has("checkout"))status("checkoutStatus","A checkout is awaiting confirmation. Retry the same request to avoid duplicate orders.",true);
}
async function checkout(){
 if(pending.has("checkout"))return;
 try{
 requireAccount();
 if(!pendingCheckout){
 if(!$("checkoutForm").reportValidity())return;
 if(!cart.length)throw Error("Your cart is empty.");
 const items=cart.map(row=>{const p=products.find(x=>x.id===row.id);if(!p||p.price!==row.price||p.stock<row.quantity||p.seller===me.id)throw Error("Review changed prices and stock first.");return {id:row.id,quantity:row.quantity,expected_price:row.price}});
 pendingCheckout={key:freshKey(),items,recipient:$("recipient").value.trim(),address:$("address").value.trim(),area:$("area").value.trim(),demo_only:true};saveCart();
 }
 pending.add("checkout");renderCart();status("checkoutStatus","Recording demo order…");
 let result;
 try{result=await api("checkout",pendingCheckout)}catch(e){
 if(e.status>=400&&e.status<500){pendingCheckout=null;saveCart();await loadProducts().catch(()=>{});}
 throw e
 }
 cart=[];pendingCheckout=null;saveCart();$("demoConfirm").checked=false;status("checkoutStatus","Order recorded.");
 try{await Promise.all([loadProducts(),loadMine(),loadOrders()]);navigate("orders");notice("Demo checkout recorded: "+money(result.amount)+" · "+result.orders.length+" order(s). No money collected.")}
 catch{navigate("orders");notice("Demo checkout recorded. Refresh Orders to view it.")}
 }catch(e){status("checkoutStatus",e.message,true)}
 finally{pending.delete("checkout");renderCart()}
}
function accountView(){
 $("accountState").textContent=me?"Signed in as "+me.email:"Create your free account";
 $("accountLabel").textContent=me?(me.display_name||me.shop):"Sign in";
 $("avatar").textContent=me?(me.display_name||me.shop).slice(0,1).toUpperCase():"V";
 $("accountForm").hidden=!!me;$("logout").hidden=!me;$("displayNameForm").hidden=!me;
 $("studioGate").hidden=!!me;$("studioContent").hidden=!me;$("cartGate").hidden=!!me;$("cartContent").hidden=!me;
 if(me){restoreCart();$("shopName").value=me.shop;$("shopBio").value=me.bio;$("displayName").value=me.display_name||""}
 renderCart();
}
async function loadAccount(){me=await api("me");accountView();await Promise.all([loadMine(),loadOrders(),loadProducts()])}
async function auth(mode){
 await task("auth",async()=>{
 const email=$("email").value.trim(),password=$("pw").value;
 if(!$("email").checkValidity()||password.length<10)throw Error("Enter a valid email and a password of at least 10 characters.");
 const r=await api(mode,{email,password});setToken(r.token);$("pw").value="";
 await loadAccount();navigate("discover");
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
function bind(){
 for(const id of ["category","editCategory","categoryFilter"]){for(const cat of categories){const option=node("option","",cat);option.value=cat;$(id).append(option)}if(id!=="categoryFilter")$(id).value="Other"}
 $("categoryFilter").onchange=renderProducts;
 $("closeDetail").onclick=()=>$("detailDialog").close();
 $("checkoutForm").onsubmit=e=>{e.preventDefault();checkout()};
 $("removePhoto").onchange=()=>{if($("removePhoto").checked){editPhotoVersion++;editPhotoBusy=false;editPhoto="";$("editPhoto").value="";$("editPhotoPreview").hidden=true}};
 $("editPhoto").onchange=async()=>{const v=++editPhotoVersion;editPhoto="";$("editPhotoPreview").hidden=true;const f=$("editPhoto").files[0];if(!f){editPhotoBusy=false;return}editPhotoBusy=true;$("removePhoto").checked=false;status("editStatus","Preparing photo…");try{const data=await compressPhoto(f);if(v!==editPhotoVersion)return;editPhoto=data.split(",")[1];$("editPhotoPreview").src=data;$("editPhotoPreview").hidden=false;status("editStatus","Photo ready.")}catch(e){if(v===editPhotoVersion){$("editPhoto").value="";status("editStatus",e.message,true)}}finally{if(v===editPhotoVersion)editPhotoBusy=false}};

 $("cancelEdit").onclick=()=>$("editDialog").close();
 $("editForm").onsubmit=e=>{e.preventDefault();if(!editedProduct)return;const p=editedProduct;
 task("edit",async()=>{requireAccount();if(editPhotoBusy)throw Error("Wait for the photo to finish preparing.");await api("product/edit",{id:p.id,revision:p.revision,name:$("editName").value.trim(),price:Math.round(Number($("editPrice").value)*100),stock:Number($("editStock").value),category:$("editCategory").value,description:$("editDescription").value.trim(),photo_mode:editPhoto?"replace":$("removePhoto").checked?"remove":"keep",photo:editPhoto});$("editDialog").close();await Promise.all([loadMine(),loadProducts()]);notice("Listing updated.")},"editStatus","Listing saved.")};
 $("displayNameForm").onsubmit=e=>{e.preventDefault();task("display",async()=>{requireAccount();await api("display-name",{display_name:$("displayName").value.trim()});await loadAccount()},"displayStatus","Display name saved.")};
 document.querySelectorAll("[data-order-filter]").forEach(b=>b.onclick=()=>{orderFilter=b.dataset.orderFilter;document.querySelectorAll("[data-order-filter]").forEach(x=>x.classList.toggle("active",x===b));renderOrders()});
 document.querySelectorAll("[data-nav]").forEach(b=>b.addEventListener("click",e=>{e.preventDefault();navigate(b.dataset.nav)}));
 document.querySelectorAll("[data-filter]").forEach(b=>b.addEventListener("click",()=>{filter=b.dataset.filter;updateFilters();renderProducts()}));
 $("search").addEventListener("input",renderProducts);
 $("refresh").onclick=()=>task("refresh",loadProducts,"globalStatus","Marketplace refreshed.");
 $("refreshLive").onclick=()=>task("live-list",async()=>{requireAccount();await listLive()},"globalStatus","Live sellers refreshed.");
 $("refreshOrders").onclick=()=>task("orders",loadOrders,"globalStatus","Transactions refreshed.");
 $("accountForm").onsubmit=e=>{e.preventDefault();auth(e.submitter?.value||"login")};$("logout").onclick=logout;
 $("profileForm").onsubmit=e=>{e.preventDefault();task("profile",async()=>{requireAccount();await api("profile",{shop:$("shopName").value.trim(),bio:$("shopBio").value.trim()});await loadAccount()},"profileStatus","Shop profile saved.")};
 $("photo").onchange=async()=>{const v=++photoVersion;photo="";$("photoPreview").hidden=true;const file=$("photo").files[0];if(!file){photoBusy=false;return}photoBusy=true;status("sellerMsg","Preparing photo…");try{const data=await compressPhoto(file);if(v!==photoVersion)return;photo=data.split(",")[1];$("photoPreview").src=data;$("photoPreview").hidden=false;status("sellerMsg","Photo ready.")}catch(e){if(v===photoVersion){$("photo").value="";status("sellerMsg",e.message,true)}}finally{if(v===photoVersion)photoBusy=false}};
 $("productForm").onsubmit=e=>{e.preventDefault();task("publish",async()=>{
 requireAccount();if(photoBusy)throw Error("Wait for the photo to finish preparing.");
 const name=$("name").value.trim(),price=Math.round(Number($("price").value)*100),stock=Number($("stock").value);
 if(!name||!Number.isInteger(price)||price<=0||!Number.isInteger(stock)||stock<1)throw Error("Enter a product name, price and stock.");
 await api("products",{name,price,stock,photo,category:$("category").value,description:$("description").value.trim()});$("productForm").reset();photo="";$("photoPreview").hidden=true;await Promise.all([loadMine(),loadProducts()]);
 },"sellerMsg","Product published successfully.")};
 $("startForm").onsubmit=e=>{e.preventDefault();task("start-live",startLive,"studioLiveStatus","Broadcast started.")};
 $("endLive").onclick=()=>task("end-live",async()=>{await stopLive();await listLive()},"globalStatus","Broadcast left.");
 $("chatForm").onsubmit=e=>{e.preventDefault();task("chat",sendChat,"liveActionStatus","Comment sent.")};
 $("playVideo").onclick=()=>tryPlay();
}
document.addEventListener("DOMContentLoaded",async()=>{
 bind();accountView();await loadOrders();try{if(token){try{await loadAccount()}catch(e){if(e.status!==401)throw e;setToken("");me=null;accountView();await loadProducts()}}else await loadProducts();
 const id=new URL(location.href).searchParams.get("product");if(id&&products.some(p=>String(p.id)===id)){const el=$("product-"+id);el?.scrollIntoView({block:"center"});el?.focus()}
 }catch(e){notice(e.message,true)}
});
