"use strict";
let room=null,peer=null,host=false,stream=null,pcs=new Map(),pollTimer=null,featuredId=null,ice={iceServers:[],relayConfigured:false},generation=0,connectedRoom=null,connecting=false;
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
 const p=products.find(p=>p.id===featuredId);$("liveProduct").replaceChildren();
 if(p){const product=node("div","panel");product.append(node("strong","",p.name),node("p","price",money(p.price)),node("p","muted",p.stock+" available"));$("liveProduct").append(product)}
 $("liveBuy").hidden=host||!room||!p||!p.stock;
}
function showSession(title){
 $("broadcastName").textContent=title;
 $("livePanel").hidden=false;$("liveEmpty").hidden=true;
 $("viewerCount").textContent="0 viewers";
 $("endLive").textContent=host?"End live":"Leave";
 $("chatLive").replaceChildren();$("videoLive").muted=true;hint("Connecting…");
 updateLiveProduct();navigate("live")
}
async function tryPlay(){
 try{await $("videoLive").play();$("playVideo").hidden=true}
 catch{$("playVideo").hidden=false;hint("Tap Play video to start watching")}
}
$("videoLive").addEventListener("playing",()=>{hint("");$("playVideo").hidden=true;if(!host)liveStatus("Receiving live video · unmute using the video controls.")});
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
 try{room=(await liveApi("start",{title,product})).id;host=true;featuredId=product;connectedRoom={id:room,title,product};showSession(title);
 $("videoLive").srcObject=stream;tryPlay();liveStatus("Broadcast active · "+(ice.relayConfigured?"relay configured":"direct test connection"));poll(generation);
 }catch(e){await stopLive();throw e}
 }finally{connecting=false}
}
async function joinLive(r){
 requireAccount();if(connecting)throw Error("A connection is already starting.");
 connecting=true;
 try{await stopLive();ice=await api("ice");room=r.id;
 try{peer=(await liveApi("join",{room})).peer;host=false;featuredId=r.product;connectedRoom=r;
 showSession(r.title);liveStatus("Connecting to seller…");$("liveBuy").onclick=()=>purchase(featuredId);poll(generation);
 const g=generation;setTimeout(()=>{if(current(g)&&!host&&$("videoLive").readyState<2){hint("Still connecting");liveStatus(ice.relayConfigured?"Connection taking longer than expected. Leave and rejoin if needed.":"Direct connection may need both devices on the same Wi-Fi. A relay is not configured.")}},15000)
 }catch(e){await stopLive();throw e}
 }finally{connecting=false}
}
async function stopLive(){
 generation++;clearTimeout(pollTimer);const old=room,wasHost=host,oldPeer=peer;
 room=null;peer=null;host=false;connectedRoom=null;featuredId=null;
 for(const p of pcs.values())p.pc.close();pcs.clear();
 if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
 $("videoLive").pause();$("videoLive").srcObject=null;$("livePanel").hidden=true;$("liveBuy").hidden=true;$("playVideo").hidden=true;hint("");liveStatus("Not connected");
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
 const chat=$("chatLive");const atBottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<35;
 chat.replaceChildren(...data.messages.map(m=>{const p=node("p");p.append(node("b","",m.user+" "),document.createTextNode(m.text));return p}));if(atBottom)chat.scrollTop=chat.scrollHeight;
 if(current(g))pollTimer=setTimeout(()=>poll(g),850)
 }catch(e){if(current(g)){await stopLive();notice(e.message,true);listLive().catch(()=>{})}}
}
async function sendChat(){
 if(!room)throw Error("Join a broadcast first");
 const text=$("chatInput").value.trim();if(!text)throw Error("Enter a comment.");
 await liveApi("chat",{room,peer,host,text});$("chatInput").value="";
}
