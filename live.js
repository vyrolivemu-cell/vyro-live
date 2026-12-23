"use strict";
let room=null,peer=null,host=false,stream=null,pcs=new Map(),pollTimer=null,featuredId=null,ice={iceServers:[],relayConfigured:false},generation=0,connectedRoom=null,connecting=false;
let featuredSnapshot=null,productSignature="",catalogSignature="",chatSignature="",chatPaused=false;
let watchKey=null,watchSequence=0,roomLimit=4,roomQuality="balanced",revisions={},latestMessages=[],deadPeers=new Set();
let retryTimer=null,recoveryCount=0,recovering=false,pollFailures=0,lastPoll=0,mediaSince=0,stableSince=0,statsTime=0,statsBusy=false,statsLast=null;
const mediaPresets={saver:{width:360,height:640,fps:18,bitrate:350000,label:"Data saver"},balanced:{width:540,height:960,fps:24,bitrate:650000,label:"Balanced"},hd:{width:720,height:1280,fps:30,bitrate:1100000,label:"HD test"}};
const liveApi=(action,data)=>api("live/"+action,data,{timeout:8000});
const delay=ms=>new Promise(resolve=>setTimeout(resolve,ms));
const transient=e=>!e.status||e.status===429||e.status>=500;
function peerState(){const pc=peer&&pcs.get(peer)?.pc;return pc?.connectionState==="connected"?"connected":recovering||pc?.connectionState==="disconnected"||pc?.connectionState==="failed"?"reconnecting":"connecting"}
function updateCapacityChoice(){if($("liveLimit").value==="6"){$("liveQuality").value="saver";$("liveQuality").disabled=true}else $("liveQuality").disabled=false}
function clearTransport(){
 clearTimeout(pollTimer);clearTimeout(retryTimer);pollTimer=null;retryTimer=null;
 for(const id of [...pcs.keys()])drop(id);deadPeers.clear();revisions={};latestMessages=[];
 statsLast=null;statsTime=0;statsBusy=false;stableSince=0;
}
async function joinAttempt(g,key){
 const sequence=++watchSequence;
 for(let i=0;i<3;i++){
 if(!current(g))throw Error("Connection stopped.");
 try{return await liveApi("join",{room,watch_key:watchKey,attempt_key:key,attempt_seq:sequence})}
 catch(e){if(!transient(e)||i===2)throw e;await delay(700*(i+1))}
 }
}
function monitorStats(data){
 $("liveCapacity").textContent=data.viewers+" / "+(data.limit||roomLimit)+" joined · "+(data.connected||0)+" reported connected"+(data.reconnecting?" · "+data.reconnecting+" reconnecting":"");
 $("livePeak").textContent="Peak "+(data.peak||0)+" · Rejoins "+(data.rejoins||0)+" · "+(mediaPresets[data.quality]?.label||"Balanced");
}
function requestSample(g){
 if(host||statsBusy||Date.now()-statsTime<5000)return;
 const entry=pcs.get(peer);if(!entry?.pc.getStats||entry.pc.connectionState!=="connected")return;
 statsTime=Date.now();statsBusy=true;
 entry.pc.getStats().then(report=>{
 if(!current(g)||pcs.get(peer)!==entry)return;
 let video=null,pair=null,selected=null;
 report.forEach(s=>{if(s.type==="inbound-rtp"&&(s.kind==="video"||s.mediaType==="video")&&!s.isRemote)video=s;if(s.type==="transport"&&s.selectedCandidatePairId)selected=s.selectedCandidatePairId;if(s.type==="candidate-pair"&&s.nominated&&s.state==="succeeded")pair=s});
 if(selected)pair=report.get(selected)||pair;
 const parts=[];
 if(video?.frameWidth&&video?.frameHeight)parts.push(video.frameWidth+" × "+video.frameHeight);
 if(Number.isFinite(video?.framesPerSecond))parts.push(Math.round(video.framesPerSecond)+" fps");
 if(video&&Number.isFinite(video.bytesReceived)&&Number.isFinite(video.timestamp)){
 if(statsLast&&statsLast.id===video.id&&video.timestamp>statsLast.time&&video.bytesReceived>=statsLast.bytes)parts.push(Math.round((video.bytesReceived-statsLast.bytes)*8/(video.timestamp-statsLast.time))+" kb/s video");
 statsLast={id:video.id,time:video.timestamp,bytes:video.bytesReceived}
 }
 if(Number.isFinite(pair?.currentRoundTripTime))parts.push(Math.round(pair.currentRoundTripTime*1000)+" ms RTT");
 $("liveMediaStats").textContent=parts.length?parts.join(" · "):"Playback statistics unavailable in this browser.";
 }).catch(()=>{if(current(g))$("liveMediaStats").textContent="Playback statistics unavailable in this browser."}).finally(()=>{if(current(g))statsBusy=false})
}
function scheduleRecovery(g,reason,ms=1500){
 if(!current(g)||host||recovering||retryTimer!==null)return;
 if(recoveryCount>=3){liveStatus("Automatic reconnection paused. Tap Reconnect video to try again.");hint("Tap Reconnect video");return}
 retryTimer=setTimeout(()=>{retryTimer=null;if(current(g)&&peerState()!=="connected")reconnectViewer(false,reason)},ms);
}
async function reconnectViewer(manual=false,reason="Video connection interrupted"){
 if(!room||host||recovering)return;
 if(manual)recoveryCount=0;
 if(recoveryCount>=3)return;
 recoveryCount++;recovering=true;const g=++generation;
 clearTransport();$("videoLive").srcObject=null;$("reconnectVideo").disabled=true;
 $("liveMediaStats").textContent="Waiting for playback statistics…";hint("Reconnecting…");liveStatus(reason+" · retry "+recoveryCount+"/3");
 try{
 const config=await api("ice",undefined,{timeout:20000});if(!current(g))return;ice=config;
 const joined=await joinAttempt(g,freshKey());if(!current(g))return;
 peer=joined.peer;roomLimit=joined.limit||roomLimit;roomQuality=joined.quality||roomQuality;
 pollFailures=0;lastPoll=Date.now();mediaSince=Date.now();recovering=false;$("reconnectVideo").disabled=false;
 liveStatus("Reconnecting to seller…");poll(g)
 }catch(e){
 if(!current(g))return;
 recovering=false;$("reconnectVideo").disabled=false;
 if(!transient(e)){await stopLive();notice(e.message,true);listLive().catch(()=>{});return}
 liveStatus(e.message+" · retrying video connection");scheduleRecovery(g,"Reconnecting",3000)
 }
}
async function tuneSender(sender){
 if(sender?.track?.kind!=="video"||!sender.getParameters||!sender.setParameters)return;
 try{const params=sender.getParameters();if(!params.encodings?.length)return;params.encodings[0].maxBitrate=mediaPresets[roomQuality].bitrate;params.encodings[0].maxFramerate=mediaPresets[roomQuality].fps;await sender.setParameters(params)}catch{/* Some browsers ignore or reject requested encoding caps. */}
}
function current(g){return g===generation&&room!==null}
function liveStatus(text){$("liveStatus").textContent=text}
function hint(text){$("videoHint").textContent=text;$("videoHint").hidden=!text}
function renderRoom(r){
 const p=products.find(p=>p.id===r.product);
 const card=node("article","room-card"),photo=media(p),label=node("div","live-label","LIVE · "+r.viewers+"/"+(r.limit||4)+" joined");
 photo.append(label);const body=node("div","product-body");
 body.append(node("div","shop",r.shop),node("div","product-name",r.title));
 if(p)body.append(node("div","price",money(p.price)));
 const b=button(r.viewers>=(r.limit||4)?"Broadcast full":"Watch live","primary",()=>task("join-live",()=>joinLive(r),"globalStatus","Broadcast opened. Check the video connection."));
 b.disabled=(host&&room===r.id)||r.viewers>=(r.limit||4);body.append(b,button("Share live","secondary",()=>shareLink("live",r.id,r.title)));card.append(photo,body);return card;
}
async function listLive(sharedId=null){if(!me){$("liveRooms").replaceChildren(empty("Sign in to watch live sellers."));$("liveEmpty").hidden=true;return}
 const list=await liveApi("list");if(sharedId){const match=list.find(r=>r.id===sharedId);if(!match){notice("Shared broadcast has ended or is unavailable.",true)}else{list.splice(list.indexOf(match),1);list.unshift(match);notice("Shared broadcast ready. Tap Watch live to join.")}}$("liveRooms").replaceChildren(...list.map(renderRoom));$("liveEmpty").hidden=list.length>0||room!==null;
}
function updateLiveProduct(){
 const p=featuredSnapshot;const signature=JSON.stringify([room,host,p?.id,p?.name,p?.price,p?.stock,p?.has_photo,p?.description,p?.variants,p?.photo_slots]);
 if(signature===productSignature)return;productSignature=signature;
 const target=$("liveProduct");target.replaceChildren();
 if(p){
 const product=node("div","live-featured");
 product.append(media(p));const info=node("div","live-featured-info");
 info.append(node("div","muted","Featured product"),node("strong","",p.name),node("p","price",money(p.price)),node("p","muted",p.stock?p.stock+" available":"Sold out"));
 if(p.description)info.append(node("p","live-description",p.description));
 product.append(info);target.append(product)
 }else if(room){target.append(node("p","muted","Featured product is unavailable."))}
 $("liveBuy").hidden=host||!room||!p||!p.stock;$("liveBuy").textContent=p?.variants?.length?"Choose options":"Add to cart";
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
 if(Array.isArray(data.messages))latestMessages=data.messages;
 const signature=JSON.stringify(latestMessages);
 if(signature===chatSignature)return;chatSignature=signature;
 const chat=$("chatLive"),atBottom=chat.scrollHeight-chat.scrollTop-chat.clientHeight<35;
 chat.replaceChildren(...latestMessages.map(m=>{
 const row=node("div","live-message"),p=node("p");p.append(node("b","",m.user+" "),document.createTextNode(m.text));row.append(p);
 if(host){const remove=button("Remove","text-button",()=>task("chat-remove-"+m.id,()=>liveApi("chat-remove",{room,host:true,id:m.id}),"liveActionStatus","Comment removed."));
 remove.setAttribute("aria-label","Remove comment by "+m.user);row.append(remove)}return row
 }));if(atBottom)chat.scrollTop=chat.scrollHeight;
}
function showSession(title){
 $("broadcastName").textContent=title;
 $("livePanel").hidden=false;$("liveEmpty").hidden=true;$("liveRooms").hidden=true;
 $("viewerCount").textContent="0 / "+roomLimit+" joined";
 $("liveCapacity").textContent="Waiting for viewer updates…";$("livePeak").textContent=mediaPresets[roomQuality]?.label||"Balanced";
 $("liveMediaStats").textContent=host?"Requested quality preset; actual encoding depends on browser.":"Waiting for playback statistics…";
 $("reconnectVideo").disabled=false;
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
 const g=generation;
 try{await $("videoLive").play();if(current(g))$("playVideo").hidden=true}
 catch{if(current(g)){$("playVideo").hidden=false;hint("Tap Play video to start watching")}}
}
$("videoLive").addEventListener("playing",()=>{hint("");$("playVideo").hidden=true;if(!host)liveStatus("Receiving live video · tap Unmute sound to hear the seller.")});
$("videoLive").addEventListener("waiting",()=>{if(room&&!host)hint("Buffering live video…")});
$("videoLive").addEventListener("error",()=>{if(room&&!host&&!recovering){hint("Video playback unavailable");liveStatus("Tap Reconnect video to try again.")}});
async function startLive(){
 requireAccount();if(connecting)throw Error("A connection is already starting.");
 connecting=true;const session=token;
 try{
 await stopLive();const g=generation;
 const title=$("titleLive").value.trim(),product=Number($("featured").value),limit=Number($("liveLimit").value);
 const quality=limit===6?"saver":$("liveQuality").value, preset=mediaPresets[quality];
 if(!title||!product||!preset)throw Error("Publish and select a product first, then enter a broadcast title.");
 if(!navigator.mediaDevices?.getUserMedia)throw Error("Open the HTTPS website in a browser with camera support.");
 ice=await api("ice",undefined,{timeout:20000});
 if(g!==generation||token!==session)throw Error("Connection stopped.");
 let captured;
 try{captured=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:preset.width},height:{ideal:preset.height},frameRate:{ideal:preset.fps,max:preset.fps},facingMode:"user"},audio:true})}
 catch(e){
 if(e?.name==="OverconstrainedError"){
 try{captured=await navigator.mediaDevices.getUserMedia({video:{width:{ideal:preset.width},height:{ideal:preset.height},facingMode:"user"},audio:true})}
 catch{throw Error("Camera or microphone unavailable. Check browser permissions and the selected device.")}
 }else throw Error("Camera or microphone unavailable. Check browser permissions and the selected device.")
 }
 if(g!==generation||token!==session){captured.getTracks().forEach(t=>t.stop());throw Error("Connection stopped.")}
 stream=captured;
 try{
 const started=await liveApi("start",{title,product,limit,quality});if(g!==generation||token!==session)throw Error("Connection stopped.");
 room=started.id;host=true;roomLimit=started.limit||limit;roomQuality=started.quality||quality;featuredId=product;featuredSnapshot=products.find(p=>p.id===product)||myProducts.find(p=>p.id===product)||null;connectedRoom={id:room,title,product};showSession(title);
 $("videoLive").srcObject=stream;tryPlay();liveStatus("Broadcast active · "+(ice.relayConfigured?"relay configured":"direct test connection"));lastPoll=Date.now();poll(generation)
 }catch(e){if(g===generation)await stopLive();throw e}
 }finally{connecting=false}
}
async function joinLive(r){
 requireAccount();if(connecting)throw Error("A connection is already starting.");
 connecting=true;const session=token;
 try{
 await stopLive();const g=generation;
 ice=await api("ice",undefined,{timeout:20000});if(g!==generation||session!==token)throw Error("Connection stopped.");
 room=r.id;watchKey=freshKey();watchSequence=0;host=false;roomLimit=r.limit||4;roomQuality=r.quality||"balanced";
 try{
 const joined=await joinAttempt(g,freshKey());if(!current(g)||session!==token)throw Error("Connection stopped.");
 peer=joined.peer;roomLimit=joined.limit||roomLimit;roomQuality=joined.quality||roomQuality;
 featuredId=r.product;featuredSnapshot=null;connectedRoom=r;showSession(r.title);liveStatus("Connecting to seller…");lastPoll=Date.now();mediaSince=Date.now();poll(g)
 }catch(e){if(current(g))await stopLive();throw e}
 }finally{connecting=false}
}
async function stopLive(){
 generation++;const old=room,wasHost=host,oldPeer=peer,oldWatch=watchKey;
 room=null;peer=null;host=false;watchKey=null;watchSequence=0;connectedRoom=null;featuredId=null;featuredSnapshot=null;productSignature="";catalogSignature="";chatSignature="";chatPaused=false;
 clearTransport();recoveryCount=0;recovering=false;pollFailures=0;lastPoll=0;mediaSince=0;
 if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;
 $("videoLive").pause();$("videoLive").srcObject=null;$("livePanel").hidden=true;$("liveRooms").hidden=false;$("liveBuy").hidden=true;$("playVideo").hidden=true;hint("");liveStatus("Not connected");
 if(old&&token&&(wasHost||oldPeer||oldWatch))await liveApi(wasHost?"end":"leave",wasHost?{room:old}:{room:old,peer:oldPeer,...(oldWatch?{watch_key:oldWatch}:{})}).catch(()=>{});
}
function drop(id){const entry=pcs.get(id);if(entry){pcs.delete(id);entry.pc.onconnectionstatechange=null;entry.pc.onicecandidate=null;entry.pc.ontrack=null;entry.pc.close()}}
async function sendSignal(id,signal,g,entry){
 if(!current(g)||pcs.get(id)!==entry)return;
 return liveApi("signal",{room,peer:id,host,signal})
}
function makePC(id,g){
 const pc=new RTCPeerConnection({iceServers:ice.iceServers});
 const entry={pc,localReady:false,localCandidates:[],remoteCandidates:[],sendChain:Promise.resolve()};
 pcs.set(id,entry);
 pc.onicecandidate=e=>{
 if(!e.candidate||!current(g)||pcs.get(id)!==entry)return;
 const signal={type:"candidate",candidate:e.candidate.toJSON()};
 if(!entry.localReady){entry.localCandidates.push(signal);return}
 entry.sendChain=entry.sendChain.then(()=>sendSignal(id,signal,g,entry)).catch(()=>{});
 };
 pc.onconnectionstatechange=()=>{
 if(!current(g)||pcs.get(id)!==entry)return;
 if(host){if(pc.connectionState==="failed"){deadPeers.add(id);drop(id)}return}
 if(pc.connectionState==="connected"){stableSince=Date.now();clearTimeout(retryTimer);retryTimer=null;liveStatus("Connected · waiting for media")}
 if(pc.connectionState==="failed"){stableSince=0;hint("Reconnecting video…");liveStatus("Video connection interrupted");scheduleRecovery(g,"Connection failed",500)}
 if(pc.connectionState==="disconnected"){stableSince=0;mediaSince=Date.now();liveStatus("Connection interrupted · trying to recover");scheduleRecovery(g,"Connection interrupted",6000)}
 };
 if(host)stream.getTracks().forEach(t=>pc.addTrack(t,stream));
 else pc.ontrack=e=>{
 if(!current(g)||pcs.get(id)!==entry)return;
 $("videoLive").srcObject=e.streams[0]||new MediaStream([e.track]);
 liveStatus("Media track received · starting playback");tryPlay();
 };
 return entry
}
async function sendDescription(id,entry,g){
 await sendSignal(id,entry.pc.localDescription.toJSON(),g,entry);
 if(!current(g)||pcs.get(id)!==entry)return;
 entry.localReady=true;
 const candidates=entry.localCandidates.splice(0);
 for(const signal of candidates)entry.sendChain=entry.sendChain.then(()=>sendSignal(id,signal,g,entry)).catch(()=>{});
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
 else if(host&&s.type==="answer")for(const sender of pc.getSenders())tuneSender(sender);
}
async function poll(g){
 if(!current(g)||recovering)return;
 try{
 const data=await liveApi("poll",{room,peer,host,known:revisions,...(!host?{state:peerState()}:{})});if(!current(g))return;
 const resumed=pollFailures>0;pollFailures=0;lastPoll=Date.now();if(resumed)liveStatus(host?"Broadcast control connection restored":"Connection restored · checking video");
 $("viewerCount").textContent=data.viewers+" / "+(data.limit||roomLimit)+" joined";monitorStats(data);
 if(host){
 for(const id of pcs.keys())if(!data.peers.includes(id))drop(id);
 for(const id of deadPeers)if(!data.peers.includes(id))deadPeers.delete(id);
 for(const id of data.peers){
 if(!current(g))return;
 if(!pcs.has(id)&&!deadPeers.has(id)){try{
 const entry=makePC(id,g);
 for(const sender of entry.pc.getSenders())tuneSender(sender);
 await entry.pc.setLocalDescription(await entry.pc.createOffer());await sendDescription(id,entry,g)
 }catch{if(current(g)){deadPeers.add(id);drop(id)}}}
 }
 }
 for(const e of data.events){if(!current(g))return;try{await acceptSignal(e,g)}catch(err){if(!current(g))return;if(host){deadPeers.add(e.peer);drop(e.peer)}else{drop(e.peer);scheduleRecovery(g,"Signaling needs to reconnect",500)}}}
 if(!current(g))return;
 featuredId=data.product;if(Object.prototype.hasOwnProperty.call(data,"featuredProduct"))featuredSnapshot=data.featuredProduct;updateLiveProduct();
 if(host){if(Array.isArray(data.catalog))updateCatalog(data.catalog);updateMediaControls()}updateChat(data);
 if(data.revisions)revisions=data.revisions;
 if(!host){
 if(peerState()==="connected"){
 if(stableSince&&Date.now()-stableSince>10000)recoveryCount=0;
 requestSample(g);
 }else if(Date.now()-mediaSince>25000){hint("Video connection taking longer than expected");scheduleRecovery(g,"Video connection timed out",500)}
 }
 const negotiating=[...pcs.values()].some(e=>e.pc.connectionState!=="connected");
 if(current(g))pollTimer=setTimeout(()=>poll(g),negotiating||(!host&&peerState()!=="connected")?850:host&&pcs.size===0?2200:1600)
 }catch(e){
 if(!current(g))return;
 if(!host&&e.status===403){drop(peer);scheduleRecovery(g,"Viewer connection expired",500);return}
 if(!transient(e)){await stopLive();notice(e.message,true);listLive().catch(()=>{});return}
 pollFailures++;
 if(Date.now()-lastPoll>45000){
 if(!host){scheduleRecovery(g,"Network connection lost",1000);if(peerState()==="connected"){await stopLive();notice("Broadcast control connection timed out. Rejoin when your internet is stable.",true)}return}
 await stopLive();notice("Broadcast control connection timed out. Start a new broadcast when your connection is stable.",true);listLive().catch(()=>{});return
 }
 liveStatus("Network interruption · retrying automatically");if(current(g))pollTimer=setTimeout(()=>poll(g),Math.min(8000,800*2**Math.min(pollFailures,4)))
 }
}
async function sendChat(){
 if(!room)throw Error("Join a broadcast first");
 const text=$("chatInput").value.trim();if(!text)throw Error("Enter a comment.");
 await liveApi("chat",{room,peer,host,text});$("chatInput").value="";
}

$("liveLimit").onchange=updateCapacityChoice;updateCapacityChoice();
$("reconnectVideo").onclick=()=>reconnectViewer(true,"Manual video reconnect");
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
