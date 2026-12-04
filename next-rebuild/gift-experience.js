(function(){
"use strict";
const id="tiknation-gift-experience";
const data={
heart_pulse:["🌹","Velvet Rose","A rose unfolds in a shower of glowing petals","#ff7197","#ffd8e3","rose"],
melody_note:["🎼","Starlight Serenade","A celestial orchestra sweeps across the stage","#75eaff","#e6c9ff","music"],
mystic_portal:["🌀","The Dream Portal","A luminous gateway opens into another world","#a58bff","#71f5ff","portal"],
dragon_spirit:["🐉","Ember Crown Dragon","A mighty wingbeat sends fire across the stage","#ff7735","#ffe3a1","fire"],
galaxy_gift:["🌌","The Living Nebula","A galaxy blooms and scatters cosmic light","#967bff","#7deaff","cosmos"],
creator_crown:["👑","The Royal Entrance","A jeweled crown descends through golden rays","#f4c85f","#fff0b0","gold"],
infinity_crystal:["💎","Fortune's Heart","A crystal refracts light into radiant treasure","#7deaff","#e4fbff","ice"],
phoenix_rebirth:["🔥","Phoenix Reborn","Wings of flame rise through golden embers","#ff6b35","#ffe29a","fire"],
treasure_explosion:["🏛️","The Gilded Vault","An ancient vault opens in a cascade of gold","#edb64f","#fff0a6","gold"],
book_of_death:["📕","The Nightmare Codex","Dark mist and spectral runes escape the pages","#9bff89","#d9ffc8","shadow"],
storm_of_the_world:["🌩️","Worldbreaker","Thunder rolls as lightning tears across the sky","#91caff","#f4fbff","storm"],
founder_rise:["✦","Founder's Ascension","A radiant crest rises through a monumental halo","#f4d27c","#c9a7ff","royal"]
};
const css=[
"#__ID__{--a:#8f7bff;--b:#7ceaff;position:fixed;inset:0;z-index:2147483647;display:grid;place-items:center;overflow:hidden;isolation:isolate;pointer-events:none;background:radial-gradient(ellipse at 50% 48%,color-mix(in srgb,var(--a) 22%,transparent),rgba(3,5,16,.98) 72%)}",
"#__ID__ .back{position:absolute;inset:0;background:radial-gradient(ellipse at 50% 78%,var(--a),transparent 55%),linear-gradient(#03061144,#02030bc9);opacity:.7}",
"#__ID__ .halo{position:absolute;width:min(78vw,680px);aspect-ratio:1;border:3px solid var(--b);border-radius:50%;box-shadow:0 0 35px var(--a),inset 0 0 55px var(--a);animation:gx-spin 8s linear infinite}",
"#__ID__ .orbit{position:absolute;width:min(92vw,850px);height:min(35vw,310px);border:1px solid #ffffff88;border-radius:50%;transform:rotate(-24deg);box-shadow:0 0 22px var(--a);animation:gx-orbit 5s linear infinite}",
"#__ID__ .nebula3d{position:absolute;inset:0;width:100%;height:100%;z-index:3;pointer-events:none}",
"#__ID__.cosmos .object{display:none}",
"#__ID__ .object{position:absolute;top:39%;left:50%;width:min(50vw,350px);height:min(50vw,350px);display:grid;place-items:center;transform:translate(-50%,-50%);animation:gx-arrive 1.5s cubic-bezier(.16,1,.3,1) both}",
"#__ID__ .object:before{content:'';position:absolute;inset:8%;border-radius:40%;background:radial-gradient(circle,var(--a),transparent 68%);filter:blur(28px);animation:gx-pulse 2s ease-in-out infinite alternate}",
"#__ID__ .symbol{position:relative;font-size:clamp(112px,27vw,230px);line-height:1;filter:drop-shadow(0 0 16px var(--a)) drop-shadow(0 0 35px var(--b));animation:gx-float 3s ease-in-out infinite}",
"#__ID__ .horizon{position:absolute;left:-15%;right:-15%;bottom:-34%;height:58%;border-radius:50%;background:radial-gradient(ellipse,var(--a),transparent 65%);filter:blur(26px);opacity:.55}",
"#__ID__ .copy{position:absolute;left:5%;right:5%;bottom:8%;text-align:center;color:#fff;text-shadow:0 2px 12px #000;animation:gx-copy 1s .25s both}",
"#__ID__ .kicker{font-size:10px;font-weight:900;letter-spacing:.24em;color:var(--b)}#__ID__ h2{margin:8px 0;font-size:clamp(22px,5vw,42px);font-weight:1000}#__ID__ p{margin:0 auto;max-width:620px;color:#e8e9ff;font-size:clamp(12px,2.5vw,17px)}",
"#__ID__ .sender{margin-top:12px;color:var(--b);font-size:11px;font-weight:800;letter-spacing:.1em}",
"#__ID__ .particle{position:absolute;left:var(--x);bottom:-5%;width:var(--size);height:var(--size);border-radius:50%;background:var(--b);box-shadow:0 0 12px 3px var(--a);animation:gx-rise var(--dur) linear var(--delay) infinite}",
"#__ID__.rose .symbol{animation:gx-rose 3s ease-in-out infinite}#__ID__.music .object{animation:gx-arrive 1.5s both,gx-music 4s 1.5s ease-in-out infinite}#__ID__.portal .halo{border-width:8px;animation:gx-portal 4s ease-in-out infinite}#__ID__.fire .symbol{animation:gx-fire 1.5s ease-in-out infinite}#__ID__.cosmos .halo{border-style:dotted}#__ID__.ice .halo{border-radius:28%;transform:rotate(45deg)}#__ID__.storm .back{background:repeating-linear-gradient(105deg,transparent 0 32px,#c9eaff22 33px,transparent 35px),linear-gradient(#101a30,#02040b)}#__ID__.shadow .back{background:radial-gradient(ellipse,#3e6a3b88,#02030be8 72%)}",
"#__ID__.out{animation:gx-fade .65s ease-in forwards}",
"@keyframes gx-spin{to{transform:rotate(360deg) scale(.9)}}@keyframes gx-orbit{to{transform:rotate(336deg)}}@keyframes gx-arrive{0%{opacity:0;transform:translate(-50%,65vh) scale(.15) rotate(-22deg)}65%{opacity:1;transform:translate(-50%,-54%) scale(1.13) rotate(5deg)}100%{transform:translate(-50%,-50%) scale(1)}}@keyframes gx-float{50%{transform:translateY(-24px) rotate(4deg)}}@keyframes gx-pulse{to{transform:scale(1.3);opacity:.55}}@keyframes gx-copy{from{opacity:0;transform:translateY(25px)}to{opacity:1;transform:none}}@keyframes gx-rise{0%{opacity:0;transform:translateY(0) scale(.2)}12%{opacity:1}100%{opacity:0;transform:translate(var(--drift),-115vh) scale(1.2)}}@keyframes gx-rose{0%,100%{transform:scale(.88) rotate(-7deg)}50%{transform:scale(1.12) rotate(7deg)}}@keyframes gx-music{50%{transform:translate(-50%,-56%) rotate(9deg)}}@keyframes gx-portal{0%,100%{transform:scale(.78) rotate(0)}50%{transform:scale(1.12) rotate(180deg)}}@keyframes gx-fire{50%{transform:scale(1.18) rotate(-5deg)}}@keyframes gx-fade{to{opacity:0;transform:scale(1.08)}}",
"@media(max-width:600px){#__ID__ .copy{bottom:6%}#__ID__ .object{top:38%;width:65vw;height:65vw}#__ID__ .halo{width:88vw}}@media(prefers-reduced-motion:reduce){#__ID__ *{animation-duration:.01ms!important;animation-iteration-count:1!important}}"
].join("\n").replace(/#__ID__/g,"#"+id);
let style;
function install(){if(!style){style=document.createElement("style");style.id=id+"-style";style.textContent=css;document.head.appendChild(style)}}
function sound(code){
 try{const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=sound.ctx||(sound.ctx=new C());if(c.state==="suspended")c.resume().catch(()=>{});
 const bank={heart_pulse:[523,659,784,988],melody_note:[392,494,587,784,988],mystic_portal:[110,220,330,440,660],dragon_spirit:[73,98,147,196,294],galaxy_gift:[110,165,220,330,440,660],creator_crown:[196,261,329,392,523,659],infinity_crystal:[330,440,554,659,880,1108],phoenix_rebirth:[130,196,261,392,523,784],treasure_explosion:[82,123,185,277,415],book_of_death:[55,73,110,82,55],storm_of_the_world:[49,65,55,73,49],founder_rise:[130,196,261,329,392,523,659]};
 const notes=bank[code]||[440,660,880],now=c.currentTime,g=c.createGain();g.gain.value=.27;g.connect(c.destination);
 notes.forEach((hz,i)=>{const o=c.createOscillator(),v=c.createGain(),f=c.createBiquadFilter();o.type=["storm_of_the_world","dragon_spirit","book_of_death"].includes(code)?"triangle":"sine";o.frequency.setValueAtTime(hz,now+i*.16);if(["storm_of_the_world","dragon_spirit"].includes(code))o.frequency.exponentialRampToValueAtTime(Math.max(28,hz*.48),now+i*.16+.7);f.type="lowpass";f.frequency.value=code==="book_of_death"?420:2400;v.gain.setValueAtTime(.0001,now+i*.16);v.gain.exponentialRampToValueAtTime(.075,now+i*.16+.035);v.gain.exponentialRampToValueAtTime(.0001,now+i*.16+.85);o.connect(f);f.connect(v);v.connect(g);o.start(now+i*.16);o.stop(now+i*.16+.9)});
 setTimeout(()=>g.disconnect(),4000);
 }catch(e){console.warn("Gift sound unavailable",e)}
}
let threeLoader;
function loadThree(){
 if(window.THREE)return Promise.resolve(window.THREE);
 if(threeLoader)return threeLoader;
 threeLoader=new Promise((resolve,reject)=>{
  const script=document.createElement("script");
  script.src="https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.min.js";
  script.onload=()=>window.THREE?resolve(window.THREE):reject(new Error("Three.js did not initialize"));
  script.onerror=()=>reject(new Error("3D renderer could not be loaded"));
  document.head.appendChild(script);
 });
 return threeLoader;
}
function startNebula3D(root){
 let renderer,frame,observer;
 const host=document.createElement("div");host.className="nebula3d";root.appendChild(host);
 loadThree().then(THREE=>{
  if(!root.isConnected)return;
  const scene=new THREE.Scene();
  const camera=new THREE.PerspectiveCamera(38,1,.1,100);camera.position.set(0,0,7.2);
  renderer=new THREE.WebGLRenderer({alpha:true,antialias:true,powerPreference:"low-power"});
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.6));
  renderer.setClearColor(0x000000,0);
  host.appendChild(renderer.domElement);
  const resize=()=>{const r=host.getBoundingClientRect();if(!r.width||!r.height)return;renderer.setSize(r.width,r.height,false);camera.aspect=r.width/r.height;camera.updateProjectionMatrix()};
  observer=new ResizeObserver(resize);observer.observe(host);resize();
  scene.add(new THREE.AmbientLight(0x8c9cff,1.5));
  const key=new THREE.PointLight(0x78cfff,38,18);key.position.set(3,2,4);scene.add(key);
  const violet=new THREE.PointLight(0x9b48ff,32,16);violet.position.set(-3,-1,2);scene.add(violet);
  const coreGeo=new THREE.SphereGeometry(1.28,96,72);
  const coreMat=new THREE.ShaderMaterial({
   uniforms:{uTime:{value:0},uBlue:{value:new THREE.Color("#37bfff")},uViolet:{value:new THREE.Color("#9b4dff")}},
   vertexShader:"varying vec3 vNormal; varying vec2 vUv; varying vec3 vPos; void main(){vNormal=normalize(normalMatrix*normal);vUv=uv;vPos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
   fragmentShader:"uniform float uTime;uniform vec3 uBlue;uniform vec3 uViolet;varying vec3 vNormal;varying vec2 vUv;varying vec3 vPos;void main(){float flow=sin(vUv.x*19.0+uTime*0.7+sin(vUv.y*13.0-uTime)*2.0)*cos(vUv.y*17.0-uTime*0.55);float bands=smoothstep(-0.2,0.85,flow);float cloud=0.5+0.5*sin(vUv.x*31.0-vUv.y*21.0+uTime);vec3 col=mix(uViolet,uBlue,clamp(bands*0.75+cloud*0.25,0.0,1.0));float rim=pow(1.0-max(dot(normalize(vNormal),vec3(0.0,0.0,1.0)),0.0),2.2);col+=vec3(0.22,0.45,1.0)*rim*1.6;gl_FragColor=vec4(col,0.88);}"
  });
  const core=new THREE.Mesh(coreGeo,coreMat);scene.add(core);
  const glass=new THREE.Mesh(new THREE.SphereGeometry(1.34,72,56),new THREE.MeshPhysicalMaterial({color:0x9bdfff,metalness:.08,roughness:.08,transparent:true,opacity:.16,clearcoat:1,clearcoatRoughness:.03,transmission:.12,thickness:.4}));scene.add(glass);
  const ringMat=new THREE.MeshStandardMaterial({color:0x9feaff,metalness:.8,roughness:.18,emissive:0x246cff,emissiveIntensity:1.1});
  const ring1=new THREE.Mesh(new THREE.TorusGeometry(1.72,.018,12,180),ringMat);ring1.rotation.set(.8,.25,.3);scene.add(ring1);
  const ring2=new THREE.Mesh(new THREE.TorusGeometry(1.9,.012,10,180),new THREE.MeshStandardMaterial({color:0xc38cff,metalness:.7,roughness:.22,emissive:0x6522bb,emissiveIntensity:1.3}));ring2.rotation.set(1.15,-.5,.8);scene.add(ring2);
  const count=1100,positions=new Float32Array(count*3),sizes=new Float32Array(count);
  for(let i=0;i<count;i++){const radius=1.48+Math.random()*1.5,theta=Math.random()*Math.PI*2,phi=Math.acos(2*Math.random()-1);positions[i*3]=radius*Math.sin(phi)*Math.cos(theta);positions[i*3+1]=radius*Math.sin(phi)*Math.sin(theta);positions[i*3+2]=radius*Math.cos(phi);sizes[i]=.5+Math.random()*1.7}
  const starGeo=new THREE.BufferGeometry();starGeo.setAttribute("position",new THREE.BufferAttribute(positions,3));
  const stars=new THREE.Points(starGeo,new THREE.PointsMaterial({color:0xc7f4ff,size:.035,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false}));scene.add(stars);
  const clock=new THREE.Clock();
  const animate=()=>{if(!root.isConnected){dispose();return}const t=clock.getElapsedTime();coreMat.uniforms.uTime.value=t;core.rotation.y=t*.28;core.rotation.x=Math.sin(t*.23)*.12;glass.rotation.y=-t*.12;ring1.rotation.z=t*.32;ring2.rotation.y=t*.22;stars.rotation.y=t*.035;stars.rotation.x=Math.sin(t*.1)*.08;camera.position.x=Math.sin(t*.18)*.12;camera.lookAt(0,0,0);renderer.render(scene,camera);frame=requestAnimationFrame(animate)};
  animate();
 }).catch(err=>{console.warn("TikNation 3D gift renderer unavailable; using visual fallback.",err);host.remove()});
 function dispose(){if(frame)cancelAnimationFrame(frame);if(observer)observer.disconnect();if(renderer){renderer.dispose();renderer.domElement.remove()}host.remove()}
 return dispose;
}
function render(item){install();const gift=item.gift,opts=item.opts||{},code=gift.code||gift.gift_code||Object.keys(data).find(k=>gift.style===k),d=data[code]||["✦",gift.name||"A gift arrives","A moment made spectacular","#8f7bff","#7ceaff","cosmos"];
 const old=document.getElementById(id);if(old)old.remove();
 const root=document.createElement("div");root.id=id;root.className=d[5];root.style.setProperty("--a",d[3]);root.style.setProperty("--b",d[4]);
 const back=document.createElement("div");back.className="back";const halo=document.createElement("div");halo.className="halo";const orbit=document.createElement("div");orbit.className="orbit";
 const obj=document.createElement("div");obj.className="object";const sym=document.createElement("div");sym.className="symbol";sym.textContent=d[0];obj.appendChild(sym);
 const horizon=document.createElement("div");horizon.className="horizon";const copy=document.createElement("div");copy.className="copy";
 const kicker=document.createElement("div");kicker.className="kicker";kicker.textContent=opts.meta||"TIKNATION GIFT";
 const title=document.createElement("h2");title.textContent=d[1];const desc=document.createElement("p");desc.textContent=d[2];
 const sender=document.createElement("div");sender.className="sender";sender.textContent=(opts.senderName||"A TikNation member")+(opts.recipientName?" → "+opts.recipientName:"");
 copy.append(kicker,title,desc,sender);root.append(back,halo,orbit,obj,horizon,copy);
 const dispose3D=code==="galaxy_gift"?startNebula3D(root):null;
 for(let i=0;i<42;i++){const p=document.createElement("i");p.className="particle";p.style.setProperty("--x",Math.random()*100+"%");p.style.setProperty("--delay",Math.random()*2+"s");p.style.setProperty("--dur",2.2+Math.random()*3+"s");p.style.setProperty("--drift",(Math.random()-.5)*260+"px");p.style.setProperty("--size",3+Math.random()*7+"px");root.appendChild(p)}
 const candidates=[opts.stage,document.getElementById("viewerVideo"),document.getElementById("creatorVideo")].filter(Boolean);
 const stage=opts.isPreview?(opts.stage&&opts.stage.isConnected?opts.stage:null):candidates.find(node=>{if(!node.isConnected)return false;const r=node.getBoundingClientRect(),s=getComputedStyle(node);return r.width>=120&&r.height>=100&&s.display!=="none"&&s.visibility!=="hidden";});
 if(stage&&opts.isPreview){stage.style.setProperty("position","relative","important");stage.style.setProperty("display","grid","important");stage.style.setProperty("min-height","210px","important");stage.style.setProperty("overflow","hidden","important");root.style.cssText="position:absolute!important;inset:0!important;width:100%!important;height:100%!important;min-height:210px!important;z-index:999!important;display:grid!important;place-items:center!important;overflow:hidden!important;border-radius:inherit!important;pointer-events:none!important;background:radial-gradient(ellipse at 50% 45%,color-mix(in srgb,var(--a) 35%,#111827),#070b18 76%)!important;";stage.appendChild(root);}
 else if(stage){const r=stage.getBoundingClientRect(),left=Math.max(0,r.left),top=Math.max(0,r.top),width=Math.max(0,Math.min(window.innerWidth-left,r.width)),height=Math.max(0,Math.min(window.innerHeight-top,r.height));root.style.cssText="position:fixed!important;inset:auto!important;top:"+top+"px!important;left:"+left+"px!important;width:"+width+"px!important;height:"+height+"px!important;z-index:2147483647!important;display:grid!important;place-items:center!important;overflow:hidden!important;border-radius:"+((getComputedStyle(stage).borderRadius)||"16px")+"!important;pointer-events:none!important;";document.body.appendChild(root);}
 else{throw new Error(opts.isPreview?"Gift preview stage is not visible. Open Live Gifts and try again.":"The LIVE video stage is not visible yet. Wait for the video to connect, then try again.");}
 if(opts.onSound)opts.onSound();else sound(code);
 const duration=Math.max(3500,Number(opts.duration)||6200);setTimeout(()=>{root.classList.add("out");setTimeout(()=>{if(dispose3D)dispose3D();root.remove()},700)},duration);
 return {isConnected:root.isConnected,remove:()=>root.remove()};
}
const queue=[];let busy=false;function drain(){if(busy||!queue.length)return;busy=true;const x=queue.shift();try{x.resolve(render(x))}catch(e){x.reject(e)}setTimeout(()=>{busy=false;drain()},Math.max(3900,Number(x.opts.duration)||6200)+250)}
function show(gift,opts){return new Promise((resolve,reject)=>{queue.push({gift,opts:opts||{},resolve,reject});drain()})}
window.TikNationGiftEngine=Object.freeze({show,preview:show});
})();