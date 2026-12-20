"use strict";
let room=null,peer=null,host=false,stream=null,pcs=new Map(),pollTimer=null,featuredId=null,ice={iceServers:[],relayConfigured:false},generation=0,connectedRoom=null,connecting=false;
let featuredSnapshot=null,productSignature="",catalogSignature="",chatSignature="",chatPaused=false;
const liveApi=(action,data)=>api("live/"+action,data);
function current(g){return g===generation&&room!==null}
function liveStatus(text){$("liveStatus").textContent=text}
function hint(text){$("videoHint").textContent=text;$("videoHint").hidden=!text}
function renderRoom(r){
 const p=products.find(p=>p.id===r.product);
 const card=node("article","room-card"),photo=media(p),label=node("div","live-label","LIVE · "+r.viewers+" watching");
 photo.append(label);const body=node("div","product-body");
 body.append(node("div","shop",r.shop),node("div","product-name",r.title));
 if(p)body.append(node("div","price",money(p.price)));
 const b=button("Watch live","primary",()=>task("join-live",()=>joinLive(r),"globalStatus","Broadcast opened. Check the video connection."));
 b.disabled=host&&room===r.id;body.append(b);card.append(photo,body);return card;
}
async function listLive(){if(!me){$("liveRooms").replaceChildren(empty("Sign in to watch live sellers."));$("liveEmpty").hidden=true;return}
 const list=await liveApi("list");$("liveRooms").replaceChildren(...list.map(renderRoom));$("liveEmpty").hidden=list.length>0||room!==null;
}
function updateLiveProduct(){
 const p=featuredSnapshot;const signature=JSON.stringify([room,host,p?.id,p?.name,p?.price,p?.stock,p?.has_photo,p?.description]);
 if(signature===productSignature)return;productSignature=signature;
 const target=$("liveProduct");target.replaceChildren();
 if(p){
 const product=node("div","live-featured");
 product.append(media(p));const info=node("div","live-featured-info");
 info.append(node("div","muted","Featured product"),node("strong","",p.name),node("p","price",money(p.price)),node("p","muted",p.stock?p.stock+" available":"Sold out"));
 if(p.description)info.append(node("p","live-description",p.description));
 product.append(info);target.append(product)
 }else if(room){target.append(node("p","muted","Featured product is unavailable."))}
 $("liveBuy").hidden=host||!room||!p||!p.stock;
}
function updateCatalog(catalog){
 const select=$("liveCatalog"),signature=JSON.stringify(catalog);
 if(signature!==catalogSignature){
 const previous=select.value;catalogSignature=signature;
 select.replaceChildren(...catalog.map(p=>{const option=node("option","",p.name+" · "+money(p.price)+" ("+p.stock+" left)");option.value=p.id;return option}));
 select.value=catalog.some(p=>String(p.id)===previous)?previous:String(featuredId);
 if(select.selectedIndex<0&&catalog.length)select.selectedIndex=0;
 }
 $("pinProduct").disabled=!catalog.length||Number(select.value)===featuredId;
}
function updateMediaControls(){
 const audio=stream?.getAudioTracks()||[],video=stream?.getVideoTracks()||[];
 const micOn=audio.some(t=>t.readyState==="live"&&t.enabled),cameraOn=video.some(t=>t.readyState==="live"&&t.enabled);
 $("toggleMic").disabled=!audio.some(t=>t.readyState==="live");
 $("toggleCamera").disabled=!video.some(t=>t.readyState==="live");
 $("toggleMic").textContent=micOn?"Mute microphone":"Unmute microphone";
 $("toggleCamera").textContent=cameraOn?"Turn camera off":"Turn camera on";
 $("toggleMic").setAttribute("aria-pressed",String(!micOn));$("toggleCamera").setAttribute("aria-pressed",String(!cameraOn));
 $("mediaState").textContent="Microphone "+(micOn?"on":"off")+" · Camera "+(cameraOn?"on":"off");
}
function toggleTrack(kind){
 if(!host||!stream)return;
 const tracks=kind==="audio"?stream.getAudioTracks():stream.getVideoTracks();
 const active=tracks.some(t=>t.enabled);tracks.forEach(t=>t.enabled=!active);updateMediaControls()
}
function updateSound(){
 const muted=$("videoLive").muted||$("videoLive").volume===0;
 $("toggleSound").textContent=muted?"Unmute sound":"Mute sound";
 $("toggleSound").setAttribute("aria-pressed",String(muted));
}
function updateChat(data){
 chatPaused=data.chatPaused===true;
 $("pauseChat").textContent=chatPaused?"Resume viewer chat":"Pause viewer chat";
 $("pauseChat").setAttribute("aria-pressed",String(chatPaused));
 $("chatPausedNotice").hidden=!chatPaused;$("chatInput").disabled=!host&&chatPaused;$("sendLiveChat").disabled=!host&&chatPaused;
 const signature=JSON.stringify(data.messages);
 if(signature===chatSignature)return;chatSignature=signature;
 const chat=$("chatLive"),atBottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<35;
 chat.replaceChildren(...data.messages.map(m=>{
 const row=node("div","live-message"),p=node("p");p.append(node("b","",m.user+" "),document.createTextNode(m.text));row.append(p);
 if(host){const remove=button("Remove","text-button",()=>task("chat-remove-"+m.id,()=>liveApi("chat-remove",{room,host:true,id:m.id}),"liveActionStatus","Comment removed."));
 remove.setAttribute("aria-label","Remove comment by "+m.user);row.append(remove)}return row
 }));if(atBottom)chat.scrollTop=chat.scrollHeight;
}
function showSession(title){
 $("broadcastName").textContent=title;
 $("livePanel").hidden=false;$("liveEmpty").hidden=true;$("liveRooms").hidden=true;
 $("viewerCount").textContent="0 viewers";
 $("endLive").textContent=host?"End live":"Leave";
 $("chatLive").replaceChildren();$("videoLive").muted=true;hint("Connecting…");
 $("hostMediaControls").hidden=!host;$("viewerMediaControls").hidden=host;
 $("pinControls").hidden=!host;$("pinProduct").disabled=true;$("liveCatalog").replaceChildren();
 $("liveShopActions").hidden=host;$("pauseChat").hidden=!host;
 $("chatPausedNotice").hidden=true;$("chatInput").disabled=false;$("sendLiveChat").disabled=false;$("chatInput").value="";
 status("liveActionStatus","");updateMediaControls();updateSound();
 updateLiveProduct();navigate("live")
}
async function tryPlay(){
 try{await $("videoLive").play();$("playVideo").hidden=true}
 catch{$("playVideo").hidden=false;hint("Tap Play video to start watching")}
}
$("videoLive").addEventListener("playing",()=>{hint("");$("playVideo").hidden=true;if(!host)liveStatus("Receiving live video · tap Unmute sound to hear the seller.")});
$("videoLive").addEventListener("waiting",()=>{if(room&&!host)hint("Buffering live video…")});
$("videoLive").addEventListener("error",()=>{if(room){hint("Video playback unavailable");liveStatus("Leave and rejoin the broadcast to try again.")}});
async function startLive(){
 requireAccount();if(connecting)throw Error("A connection is already starting.");
 connecting=true;
 try{
 await stopLive();
 const title=$("titleLive").value.trim(),product=Number($("featured").value);
 if(!title||!product)throw Error("Publish and select a product first, then enter a broadcast title.");
 if(!navigator.mediaDevices?.getUserMedia)throw Error("Open the HTTPS website in a browser with camera support.");
 ice=await api("ice");
 try{stream=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:720},height:{ideal:1280},facingMode:"user"},audio:true})}
 catch(e){throw Error("Camera or microphone unavailable. Check browser permissions and the selected device.")}
 try{room=(await liveApi("start",{title,product})).id;host=true;featuredId=product;featuredSnapshot=products.find(p=>p.id===product)||myProducts.find(p=>p.id===product)||null;connectedRoom={id:room,title,product};showSession(title);
 $("videoLive").srcObject=stream;tryPlay();liveStatus("Broadcast active · "+(ice.relayConfigured?"relay configured":"direct test connection"));poll(generation);
 }catch(e){await stopLive();throw e}
 }finally{connecting=false}
}
async function joinLive(r){
 requireAccount();if(connecting)throw Error("A connection is already starting.");
 connecting=true;
 try{await stopLive();ice=await api("ice");room=r.id;
 try{peer=(await liveApi("join",{room})).peer;host=false;featuredId=r.product;featuredSnapshot=null;connectedRoom=r;
 showSession(r.title);liveStatus("Connecting to seller…");poll(generation);
 const g=generation;setTimeout(()=>{if(current(g)&&!host&&$("videoLive").readyState<2){hint("Still connecting");liveStatus(ice.relayConfigured?"Connection taking longer than expected. Leave and rejoin if needed.":"Direct connection may need both devices on the same Wi-Fi. A relay is not configured.")}},15000)
 }catch(e){await stopLive();throw e}
 }finally{connecting=false}
}
async function stopLive(){
 generation++;clearTimeout(pollTimer);const old=room,wasHost=host,oldPeer=peer;
 room=null;peer=null;host=false;connectedRoom=null;featuredId=null;featuredSnapshot=null;productSignature="";catalogSignature="";chatSignature="";chatPaused=false;
 for(const p of pcs.values())p.pc.close();pcs.clear();
 if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
 $("videoLive").pause();$("videoLive").srcObject=null;$("livePanel").hidden=true;$("liveRooms").hidden=false;$("liveBuy").hidden=true;$("playVideo").hidden=true;hint("");liveStatus("Not connected");
 if(old&&token)await liveApi(wasHost?"end":"leave",wasHost?{room:old}:{room:old,peer:oldPeer}).catch(()=>{});
}
function drop(id){const entry=pcs.get(id);if(entry){entry.pc.close();pcs.delete(id)}}
async function sendSignal(id,signal,g){
 if(!current(g))return;
 return liveApi("signal",{room,peer:id,host,signal})
}
function makePC(id,g){
 const pc=new RTCPeerConnection({iceServers:ice.iceServers});
 const entry={pc,localReady:false,localCandidates:[],remoteCandidates:[],sendChain:Promise.resolve()};
 pcs.set(id,entry);
 pc.onicecandidate=e=>{
 if(!e.candidate||!current(g))return;
 const signal={type:"candidate",candidate:e.candidate.toJSON()};
 if(!entry.localReady){entry.localCandidates.push(signal);return}
 entry.sendChain=entry.sendChain.then(()=>sendSignal(id,signal,g)).catch(()=>{});
 };
 pc.onconnectionstatechange=()=>{
 if(!current(g))return;
 if(!host){
 if(pc.connectionState==="connected")liveStatus("Connected · waiting for media");
 if(pc.connectionState==="failed"){hint("Unable to connect");liveStatus(ice.relayConfigured?"Connection failed. Leave and rejoin.":"Unable to establish a direct connection. Try the same Wi-Fi or configure TURN relay.")}
 if(pc.connectionState==="disconnected")liveStatus("Connection interrupted · waiting to reconnect");
 }
 };
 if(host)stream.getTracks().forEach(t=>pc.addTrack(t,stream));
 else pc.ontrack=e=>{
 if(!current(g))return;
 $("videoLive").srcObject=e.streams[0]||new MediaStream([e.track]);
 liveStatus("Media track received · starting playback");tryPlay();
 };
 return entry
}
async function sendDescription(id,entry,g){
 await sendSignal(id,entry.pc.localDescription.toJSON(),g);
 entry.localReady=true;
 const candidates=entry.localCandidates.splice(0);
 for(const signal of candidates)entry.sendChain=entry.sendChain.then(()=>sendSignal(id,signal,g)).catch(()=>{});
 await entry.sendChain;
}
async function acceptSignal(e,g){
 if(host&&!pcs.has(e.peer))return;
 const entry=pcs.get(e.peer)||makePC(e.peer,g),pc=entry.pc,s=e.signal;
 if(s.type==="candidate"){
 if(!pc.remoteDescription)entry.remoteCandidates.push(s.candidate);
 else await pc.addIceCandidate(s.candidate);
 return
 }
 await pc.setRemoteDescription({type:s.type,sdp:s.sdp});
 for(const c of entry.remoteCandidates.splice(0))await pc.addIceCandidate(c);
 if(s.type==="offer"){await pc.setLocalDescription(await pc.createAnswer());await sendDescription(e.peer,entry,g)}
}
async function poll(g){
 if(!current(g))return;
 try{
 const data=await liveApi("poll",{room,peer,host});if(!current(g))return;
 $("viewerCount").textContent=data.viewers+" viewer"+(data.viewers===1?"":"s");
 if(host){
 for(const id of pcs.keys())if(!data.peers.includes(id))drop(id);
 for(const id of data.peers){
 if(!current(g))return;
 if(!pcs.has(id)){try{const entry=makePC(id,g);await entry.pc.setLocalDescription(await entry.pc.createOffer());await sendDescription(id,entry,g)}catch{drop(id)}}
 }
 }
 for(const e of data.events){if(!current(g))return;try{await acceptSignal(e,g)}catch(err){if(host)drop(e.peer);else{liveStatus("Video connection needs to be retried. Leave and join again.");hint("Connection error")}}}
 if(!current(g))return;
 featuredId=data.product;featuredSnapshot=data.featuredProduct;updateLiveProduct();
 if(host){updateCatalog(data.catalog);updateMediaControls()}updateChat(data);
 if(current(g))pollTimer=setTimeout(()=>poll(g),850)
 }catch(e){if(current(g)){await stopLive();notice(e.message,true);listLive().catch(()=>{})}}
}
async function sendChat(){
 if(!room)throw Error("Join a broadcast first");
 const text=$("chatInput").value.trim();if(!text)throw Error("Enter a comment.");
 await liveApi("chat",{room,peer,host,text});$("chatInput").value="";
}

$("toggleMic").onclick=()=>toggleTrack("audio");
$("toggleCamera").onclick=()=>toggleTrack("video");
$("toggleSound").onclick=()=>{const v=$("videoLive");v.muted=!(v.muted||v.volume===0);if(!v.muted&&v.volume===0)v.volume=1;updateSound();if(!v.muted)tryPlay()};
$("videoLive").addEventListener("volumechange",updateSound);
$("liveCatalog").onchange=()=>{$("pinProduct").disabled=!$("liveCatalog").value||Number($("liveCatalog").value)===featuredId};
$("pinProduct").onclick=()=>task("pin-product",async()=>{
 if(!host||!room)throw Error("Start a broadcast first.");
 await liveApi("pin",{room,host:true,product:Number($("liveCatalog").value)});
},"liveActionStatus","Featured product updated for viewers.");
$("pauseChat").onclick=()=>task("chat-pause",async()=>{
 if(!host||!room)throw Error("Start a broadcast first.");
 await liveApi("chat-pause",{room,host:true,paused:!chatPaused});
},"liveActionStatus","Chat setting updated.");
$("liveBuy").onclick=()=>{
 if(host||!room||!featuredSnapshot?.stock)return;
 // Use the product snapshot actually shown when the buyer clicked.
 const p=featuredSnapshot,idx=products.findIndex(x=>x.id===p.id);
 if(idx>=0)products[idx]=p;else products.push(p);
 purchase(p.id,true);
};
$("liveCart").onclick=()=>navigate("cart");
