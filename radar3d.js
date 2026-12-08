/* 3D-aarde voor radar.html: orkanen, cyclonen en stormen (NASA EONET) boven het oppervlak, aardbevingen (USGS) op hun echte diepte erin.
   Wordt pas geladen als je de stand "3D-aarde" kiest. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const $=id=>document.getElementById(id);
const R=window.RADAR,{esc,nl,km,store}=R;
const D=Math.PI/180;
const ESRI='https://server.arcgisonline.com/ArcGIS/rest/services/';

/* Engelse namen naar het Nederlands (zelfde regels als Weer & Alarm) */
const LAND={'United States':'Verenigde Staten','United Kingdom':'Verenigd Koninkrijk','Papua New Guinea':'Papoea-Nieuw-Guinea','Indonesia':'Indonesië','Philippines':'Filipijnen','Timor Leste':'Oost-Timor','Timor-Leste':'Oost-Timor','Somalia':'Somalië','Russia':'Rusland','Turkey':'Turkije','Greece':'Griekenland','Italy':'Italië','New Zealand':'Nieuw-Zeeland','Argentina':'Argentinië','Brazil':'Brazilië','Solomon Islands':'Salomonseilanden','Kermadec Islands':'Kermadeceilanden','South Sandwich Islands':'Zuidelijke Sandwicheilanden','Northern Mariana Islands':'Noordelijke Marianen','Mid-Atlantic Ridge':'Midden-Atlantische Rug','New Caledonia':'Nieuw-Caledonië','American Samoa':'Amerikaans-Samoa','Wallis and Futuna':'Wallis en Futuna','Ethiopia':'Ethiopië','Kenya':'Kenia','South Africa':'Zuid-Afrika','Egypt':'Egypte','Morocco':'Marokko','Algeria':'Algerije','Madagascar':'Madagaskar','Saudi Arabia':'Saoedi-Arabië','Yemen':'Jemen','Iraq':'Irak','Syria':'Syrië','Mongolia':'Mongolië','Tajikistan':'Tadzjikistan','Kyrgyzstan':'Kirgizië','Uzbekistan':'Oezbekistan','North Korea':'Noord-Korea','South Korea':'Zuid-Korea','Malaysia':'Maleisië','Australia':'Australië','Iceland':'IJsland','Norway':'Noorwegen','Spain':'Spanje','France':'Frankrijk','Germany':'Duitsland','Croatia':'Kroatië','Albania':'Albanië','Bulgaria':'Bulgarije','Romania':'Roemenië','Serbia':'Servië','Haiti':'Haïti','Dominican Republic':'Dominicaanse Republiek','Cuba':'Cuba','Peru':'Peru','Chile':'Chili','Mexico':'Mexico','Japan':'Japan','Taiwan':'Taiwan','Vanuatu':'Vanuatu','Tonga':'Tonga','Fiji':'Fiji'};
const LRE=new RegExp('\\b('+Object.keys(LAND).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b','g');
const tNL=s=>String(s??'')
  .replace(/^Tropical Cyclone /i,'Tropische cycloon ').replace(/^Tropical Storm /i,'Tropische storm ').replace(/^Tropical Depression /i,'Tropische depressie ')
  .replace(/^Hurricane /i,'Orkaan ').replace(/^Typhoon /i,'Tyfoon ').replace(/^Super Typhoon /i,'Supertyfoon ')
  .replace(/^(\d+) km ([NESW]{1,3}) of /,(m,k,d)=>`${k} km ${d.replace(/[NESW]/g,c=>({N:'N',E:'O',S:'Z',W:'W'})[c])} van `)
  .replace(/\s{2,}/g,' ').replace(LRE,m=>LAND[m]);

/* stormklassen (knopen) en dieptekleuren */
const CATS=[[0,'Tropische depressie','#5fa8d3'],[34,'Tropische storm','#2fb380'],[64,'Categorie 1','#f2c94c'],[83,'Categorie 2','#f39a3d'],[96,'Categorie 3','#e8572a'],[113,'Categorie 4','#c0392b'],[137,'Categorie 5','#b04bd8']];
const cat=k=>{let c=CATS[0];if(k!=null)for(const x of CATS)if(k>=x[0])c=x;return c};
const DEPTH=[[0,'ondiep, tot 70 km','#ff6a2b'],[70,'70 tot 300 km','#ffd166'],[300,'diep, meer dan 300 km','#b48cff']];
const dcol=d=>{let c=DEPTH[0];for(const x of DEPTH)if(d>=x[0])c=x;return c};

/* ---------- scène ---------- */
const canvas=$('globe'),stage=$('stage');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(38,1,.01,200);
const controls=new OrbitControls(camera,canvas);
Object.assign(controls,{enableDamping:true,dampingFactor:.08,enablePan:false,minDistance:1.25,maxDistance:6,rotateSpeed:.5,zoomSpeed:.8,autoRotateSpeed:.35});
const ll=(lat,lon,r=1)=>{const p=(90-lat)*D,t=(lon+180)*D;return new THREE.Vector3(-r*Math.sin(p)*Math.cos(t),r*Math.cos(p),r*Math.sin(p)*Math.sin(t))};

function size(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=camera.aspect<1?Math.min(62,38/Math.sqrt(camera.aspect)):38;camera.updateProjectionMatrix()}
new ResizeObserver(size).observe(stage);size();

/* zon: dag- en nachtkant zoals nu */
scene.add(new THREE.AmbientLight(0xffffff,.62));
const sun=new THREE.DirectionalLight(0xfff1dc,1.25);scene.add(sun);
function placeSun(){const n=new Date(),doy=(n-new Date(Date.UTC(n.getUTCFullYear(),0,0)))/864e5,decl=-23.44*Math.cos(2*Math.PI/365*(doy+10)),
  lon=(12-(n.getUTCHours()+n.getUTCMinutes()/60))*15;sun.position.copy(ll(decl,lon,10))}
placeSun();setInterval(placeSun,60000);

/* aarde */
const earthMat=new THREE.MeshPhongMaterial({color:0x2c5664,transparent:true,opacity:+$('opa').value,shininess:8,specular:0x16303a});
const earth=new THREE.Mesh(new THREE.SphereGeometry(1,128,96),earthMat);scene.add(earth);
/* gloed rond de aarde */
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.06,64,48),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,
  vertexShader:'varying vec3 vN;void main(){vN=normalize(normalMatrix*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}',
  fragmentShader:'varying vec3 vN;void main(){float i=pow(max(0.0,0.68-dot(vN,vec3(0,0,1.0))),3.0);gl_FragColor=vec4(0.3,0.7,1.0,1.0)*i*1.6;}'})));
/* sterren */
{const g=new THREE.BufferGeometry(),p=[];for(let i=0;i<1600;i++){const v=new THREE.Vector3().randomDirection().multiplyScalar(60+Math.random()*40);p.push(v.x,v.y,v.z)}
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xcfe6ff,size:.18,sizeAttenuation:true,transparent:true,opacity:.75})))}

/* kaartbeeld: Esri-tegels samenvoegen en omrekenen naar een wereldkaart die om de bol past */
const loadImg=u=>new Promise(res=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>res(im);im.onerror=()=>res(null);im.src=u});
async function worldTex(z){
  const n=2**z,S=256,W=n*S,mc=document.createElement('canvas');mc.width=mc.height=W;const x=mc.getContext('2d');
  for(const layer of ['World_Imagery','Reference/World_Boundaries_and_Places']){const jobs=[];
    for(let ty=0;ty<n;ty++)for(let tx=0;tx<n;tx++)jobs.push(loadImg(`${ESRI}${layer}/MapServer/tile/${z}/${ty}/${tx}`).then(im=>{if(im)x.drawImage(im,tx*S,ty*S)}));
    await Promise.all(jobs)}
  const H=W/2,o=document.createElement('canvas');o.width=W;o.height=H;const ox=o.getContext('2d');ox.fillStyle='#0b2430';ox.fillRect(0,0,W,H);
  for(let y=0;y<H;y++){const lat=Math.max(-85.05,Math.min(85.05,90-(y+.5)/H*180)),my=(1-Math.log(Math.tan(Math.PI/4+lat*D/2))/Math.PI)/2*W;ox.drawImage(mc,0,Math.min(W-1,Math.floor(my)),W,1,0,y,W,1)}
  ox.fillStyle='rgba(4,22,30,.16)';ox.fillRect(0,0,W,H);
  const t=new THREE.CanvasTexture(o);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();return t}
worldTex(2).then(t=>{earthMat.map=t;earthMat.color.set(0xffffff);earthMat.needsUpdate=true;$('load3d').classList.remove('on')
  ;return worldTex(3)}).then(t=>{if(t){earthMat.map?.dispose();earthMat.map=t;earthMat.needsUpdate=true}}).catch(()=>{$('load3d').textContent='Kaartbeeld van de aarde kon niet geladen worden.'});

/* ---------- thuis ---------- */
const homeG=new THREE.Group();scene.add(homeG);
function setHome(h){homeG.clear();const p=ll(h.lat,h.lon,1.002);
  const pin=new THREE.Mesh(new THREE.SphereGeometry(.009,16,12),new THREE.MeshBasicMaterial({color:0xff6a2b}));pin.position.copy(p);homeG.add(pin);
  const ring=new THREE.Mesh(new THREE.RingGeometry(.014,.018,40),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,side:THREE.DoubleSide}));
  ring.position.copy(p);ring.lookAt(p.clone().multiplyScalar(2));homeG.add(ring)}
setHome(R.home);
camera.position.copy(ll(R.home.lat,R.home.lon,3.1));

/* ---------- data ---------- */
const stG=new THREE.Group(),eqG=new THREE.Group();scene.add(stG,eqG);
const pick=[],spin=[],pulse=[],waves=[];
let STORMS=[],QUAKES=[];
const filt=Object.assign({st:true,eq:true,ts:false},store.get('radar-3df',{}));

function clearGroup(g){g.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});g.clear()}
function swirlTex(){const c=document.createElement('canvas');c.width=c.height=128;const x=c.getContext('2d');x.translate(64,64);
  for(let a=0;a<3;a++){x.rotate(Math.PI*2/3);x.beginPath();for(let t=0;t<1;t+=.02){const r=6+t*54,an=t*4.2;x.lineTo(Math.cos(an)*r,Math.sin(an)*r)}
    x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=7;x.lineCap='round';x.stroke()}
  x.beginPath();x.arc(0,0,7,0,7);x.fillStyle='#fff';x.fill();const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const SWIRL=swirlTex();
const alt=k=>1.008+Math.min(k||20,160)/160*.06;

async function loadStorms(){
  try{const d=await (await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?category=severeStorms&status=open')).json();
    STORMS=(d.events||[]).map(e=>{const pts=(e.geometry||[]).filter(g=>g.type==='Point').map(g=>({lat:g.coordinates[1],lon:g.coordinates[0],t:g.date,k:/kts/i.test(g.magnitudeUnit||'')?g.magnitudeValue:null}));
      return{name:tNL(e.title),pts,last:pts.at(-1),url:e.sources?.[0]?.url||e.link}}).filter(s=>s.pts.length);
  }catch(e){STORMS=[];$('l3st').innerHTML='<li class="err">Stormdata kon niet geladen worden.</li>';return}
  clearGroup(stG);pick.splice(0,pick.length,...pick.filter(o=>o.userData.type!=='st'));spin.length=0;
  STORMS.forEach((s,si)=>{
    const P=s.pts.map(p=>ll(p.lat,p.lon,alt(p.k)));
    for(let j=1;j<P.length;j++){const c=cat(s.pts[j].k)[2];
      stG.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(P[j-1],P[j]),1,.0034,6,false),new THREE.MeshBasicMaterial({color:c})))}
    s.pts.forEach((p,j)=>{const top=P[j],c=cat(p.k)[2];
      const g=new THREE.BufferGeometry().setFromPoints([ll(p.lat,p.lon,1.001),top]);stG.add(new THREE.Line(g,new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.35})));
      const dot=new THREE.Mesh(new THREE.SphereGeometry(.0055,10,8),new THREE.MeshBasicMaterial({color:c}));dot.position.copy(top);
      dot.userData={type:'st',s:si,p:j};stG.add(dot);pick.push(dot)});
    const lp=s.last,c=cat(lp.k),sz=.035+CATS.indexOf(c)*.008,top=P.at(-1);
    const sw=new THREE.Mesh(new THREE.PlaneGeometry(sz*2,sz*2),new THREE.MeshBasicMaterial({map:SWIRL,color:c[2],transparent:true,depthWrite:false,side:THREE.DoubleSide}));
    sw.position.copy(top);sw.lookAt(top.clone().multiplyScalar(2));sw.userData={type:'st',s:si,p:s.pts.length-1};stG.add(sw);pick.push(sw);spin.push(sw);
  });
  $('l3st').innerHTML=STORMS.length?STORMS.map((s,i)=>{const c=cat(s.last.k),d=Math.round(km(R.home.lat,R.home.lon,s.last.lat,s.last.lon));
    return`<li tabindex="0" data-st="${i}"><span class="tag" style="background:${c[2]}">${s.last.k?Math.round(s.last.k*1.852)+' km/u':'actief'}</span><span><b>${esc(s.name)}</b><span class="m">${c[1]} · ${d.toLocaleString('nl-NL')} km van ${esc(R.home.n)}</span></span><span class="m">${new Date(s.last.t).toLocaleDateString('nl-NL',{day:'numeric',month:'short'})}</span></li>`}).join('')
    :'<li>Op dit moment geen actieve orkanen, cyclonen of tropische stormen.</li>';
  applyFilter();
}

async function loadQuakes(){
  const per=$('eqPer').value;
  try{const d=await (await fetch(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_${per}.geojson`)).json();
    QUAKES=d.features.map(f=>({mag:f.properties.mag,place:tNL(f.properties.place),t:f.properties.time,ts:!!f.properties.tsunami,url:f.properties.url,lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0],dep:Math.max(0,f.geometry.coordinates[2]||0)}))
      .sort((a,b)=>b.mag-a.mag);
  }catch(e){QUAKES=[];$('l3eq').innerHTML='<li class="err">USGS-data kon niet geladen worden.</li>';return}
  clearGroup(eqG);pick.splice(0,pick.length,...pick.filter(o=>o.userData.type!=='eq'));pulse.length=0;waves.length=0;
  const span={day:864e5,week:7*864e5,month:30*864e5}[per];
  QUAKES.forEach((q,i)=>{
    const c=dcol(q.dep)[2],age=(Date.now()-q.t)/span,op=1-Math.min(.55,age*.55),r=1-q.dep/6371,pos=ll(q.lat,q.lon,r),surf=ll(q.lat,q.lon,1.001);
    const g=new THREE.Group();g.userData={lat:q.lat,lon:q.lon,ts:q.ts};
    const ball=new THREE.Mesh(new THREE.SphereGeometry(.0045*Math.pow(1.6,q.mag-4.5),16,12),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op}));
    ball.position.copy(pos);ball.userData={type:'eq',i};g.add(ball);pick.push(ball);
    if(q.dep>2)g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([surf,pos]),new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.55*op})));
    const ring=new THREE.Mesh(new THREE.RingGeometry(.006,.0085,28),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.8*op,side:THREE.DoubleSide,depthWrite:false}));
    ring.position.copy(surf);ring.lookAt(surf.clone().multiplyScalar(2));g.add(ring);
    if(Date.now()-q.t<864e5)pulse.push(ball);
    if(q.ts)for(let k=0;k<3;k++){const w=new THREE.Mesh(new THREE.RingGeometry(.9,1,48),new THREE.MeshBasicMaterial({color:0xff6a2b,transparent:true,opacity:.8,side:THREE.DoubleSide,depthWrite:false}));
      w.position.copy(ll(q.lat,q.lon,1.003));w.lookAt(w.position.clone().multiplyScalar(2));w.userData.ph=k/3;g.add(w);waves.push(w)}
    eqG.add(g)});
  const ts=QUAKES.filter(q=>q.ts).length;
  $('l3eq').innerHTML=(ts?`<li class="m" style="cursor:default;grid-template-columns:1fr">${ts} beving${ts>1?'en':''} met tsunami-informatie van USGS (oranje golven op de aarde). Kijk voor waarschuwingen op tsunami.gov.</li>`:'')+
    (QUAKES.length?QUAKES.slice(0,60).map((q,i)=>`<li tabindex="0" data-eq="${i}"><span class="tag" style="background:${dcol(q.dep)[2]};color:#1a0a02">M ${nl(q.mag)}</span><span><b>${esc(q.place)}</b><span class="m">${Math.round(q.dep)} km diep${q.ts?' · <b style="color:var(--alarm)">tsunami-informatie</b>':''}</span></span><span class="m">${new Date(q.t).toLocaleString('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</span></li>`).join('')
    :'<li>Geen bevingen van M4,5 of zwaarder in deze periode.</li>');
  applyFilter();
}

/* ---------- filters en legenda ---------- */
function applyFilter(){
  stG.visible=filt.st&&!filt.ts;eqG.visible=filt.eq||filt.ts;
  eqG.children.forEach(g=>g.visible=!filt.ts||g.userData.ts);
  $('fSt').setAttribute('aria-pressed',filt.st);$('fEq').setAttribute('aria-pressed',filt.eq);$('fTs').setAttribute('aria-pressed',filt.ts);
  store.set('radar-3df',filt)}
$('fSt').onclick=()=>{filt.st=!filt.st;filt.ts=false;applyFilter()};
$('fEq').onclick=()=>{filt.eq=!filt.eq;filt.ts=false;applyFilter()};
$('fTs').onclick=()=>{filt.ts=!filt.ts;applyFilter()};
$('eqPer').onchange=loadQuakes;
$('opa').oninput=()=>{earthMat.opacity=+$('opa').value};
$('spin').onchange=()=>{controls.autoRotate=$('spin').checked};controls.autoRotate=$('spin').checked;
$('lg3').innerHTML=`<div><b style="color:var(--ink)">Orkanen, cyclonen en stormen</b><br>${CATS.map(c=>`<span><i style="background:${c[2]}"></i>${c[1]}</span>`).join('')}</div>
  <div style="margin-top:6px"><b style="color:var(--ink)">Aardbevingen, diepte</b><br>${DEPTH.map(c=>`<span><i style="background:${c[2]}"></i>${c[1]}</span>`).join('')}<span><i style="background:transparent;border:2px solid var(--alarm)"></i>tsunami-informatie</span></div>
  <div style="margin-top:6px"><span><i style="background:var(--alarm);border:2px solid #fff"></i>${esc(R.home.n)}</span>Groter bolletje = zwaardere beving. Pulseert = afgelopen 24 uur.</div>`;

/* ---------- vliegen naar een punt ---------- */
/* Twee manieren: de hele aarde (draaien om het midden) of schuin inzoomen op één punt (draaien om dat punt),
   zodat je de hoogte van stormroutes en de diepte van bevingen echt ziet. */
let flyAnim=null;
function animTo(T,P,minD){const a=controls.target.clone(),p0=camera.position.clone(),t0=performance.now();
  const d0=p0.clone().normalize(),d1=P.clone().normalize(),r0=p0.length(),r1=P.length();
  controls.minDistance=Math.min(controls.minDistance,minD);
  flyAnim=now=>{const t=Math.min(1,(now-t0)/1400),e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
    const dir=d0.clone().lerp(d1,e);if(dir.lengthSq()<1e-6)dir.copy(d1);dir.normalize();
    camera.position.copy(dir.multiplyScalar(r0+(r1-r0)*e+Math.sin(Math.PI*e)*Math.max(0,1.6-Math.min(r0,r1))*.6));
    controls.target.copy(a.clone().lerp(T,e));
    if(t>=1){flyAnim=null;controls.minDistance=minD}}}
function fly(lat,lon,dist=2.6){animTo(new THREE.Vector3(),ll(lat,lon,dist),1.25);$('whole').hidden=true}
function focus(lat,lon,r){const n=ll(lat,lon).normalize(),up=new THREE.Vector3(0,1,0);let t=up.clone().sub(n.clone().multiplyScalar(n.dot(up)));
  if(t.lengthSq()<1e-6)t.set(1,0,0);t.normalize();const T=n.clone().multiplyScalar(r);
  animTo(T,T.clone().add(n.clone().multiplyScalar(.2)).add(t.multiplyScalar(-.36)),.08);$('whole').hidden=false}
$('whole').onclick=()=>{const d=camera.position.clone().normalize();animTo(new THREE.Vector3(),d.multiplyScalar(2.8),1.25);$('whole').hidden=true};
document.querySelector('.p-3d').addEventListener('click',e=>{const li=e.target.closest('li[data-st],li[data-eq]');if(!li)return;
  if(li.dataset.st){const s=STORMS[+li.dataset.st];if(!filt.st||filt.ts){filt.st=true;filt.ts=false;applyFilter()}focus(s.last.lat,s.last.lon,1.0)}
  else{const q=QUAKES[+li.dataset.eq];if(!filt.eq&&!filt.ts){filt.eq=true;applyFilter()}focus(q.lat,q.lon,1-q.dep/6371/2);if(q.dep>60&&+$('opa').value>.6){$('opa').value=.5;earthMat.opacity=.5}}
  document.body.classList.remove('showp')});
document.querySelector('.p-3d').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('li[data-st],li[data-eq]'))e.target.click()});

/* ---------- aanwijzen: tooltip ---------- */
const ray=new THREE.Raycaster(),mp=new THREE.Vector2(),tip=$('tip');
function tipFor(o){const u=o.userData;
  if(u.type==='eq'){const q=QUAKES[u.i];return`<b>M ${nl(q.mag)} · ${esc(q.place)}</b><small>${Math.round(q.dep)} km diep · ${new Date(q.t).toLocaleString('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}${q.ts?' · tsunami-informatie':''}</small>`}
  const s=STORMS[u.s],p=s.pts[u.p],c=cat(p.k);return`<b>${esc(s.name)}</b><small>${c[1]}${p.k?' · '+Math.round(p.k*1.852)+' km/u':''} · ${new Date(p.t).toLocaleString('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'})}</small>`}
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();mp.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mp,camera);
  const hit=ray.intersectObjects(pick.filter(o=>o.visible&&o.parent?.visible&&o.parent.parent?.visible!==false),false)[0];
  if(hit){tip.innerHTML=tipFor(hit.object);tip.style.display='block';tip.style.left=Math.min(r.width-270,e.clientX-r.left+14)+'px';tip.style.top=(e.clientY-r.top+14)+'px';canvas.style.cursor='pointer'}
  else{tip.style.display='none';canvas.style.cursor=''}});
canvas.addEventListener('pointerleave',()=>tip.style.display='none');
canvas.addEventListener('pointerdown',()=>{if(flyAnim)flyAnim=null});

/* ---------- tekenen ---------- */
let running=true,raf=0;const cam=new THREE.Vector3(),tmp=new THREE.Vector3();
function frame(now){
  raf=requestAnimationFrame(frame);if(!running)return;
  if(flyAnim)flyAnim(now);
  controls.update();
  cam.copy(camera.position).normalize();
  // achterkant van de aarde verbergen, anders schemert alles door elkaar
  for(const o of pick){tmp.copy(o.position).normalize();o.visible=tmp.dot(cam)>-.08}
  eqG.children.forEach(g=>{if(!g.visible)return;const v=ll(g.userData.lat,g.userData.lon).dot(cam)>-.08;g.children.forEach(c=>{if(c.userData.type!=='eq')c.visible=v})});
  stG.children.forEach(o=>{if(o.userData.type)return;if(o.geometry?.boundingSphere==null)o.geometry?.computeBoundingSphere();const c=o.geometry?.boundingSphere?.center;if(c){tmp.copy(c).normalize();o.visible=tmp.dot(cam)>-.08}});
  const t=now/1000;
  spin.forEach(s=>{s.rotateZ(-.02);s.scale.setScalar(Math.min(1,Math.max(.22,camera.position.distanceTo(s.position)/1.6)))});   // dichtbij kleiner
  pulse.forEach((b,i)=>b.scale.setScalar(1+.35*Math.max(0,Math.sin(t*3+i))));
  waves.forEach(w=>{const ph=(t*.35+w.userData.ph)%1;w.scale.setScalar(.01+ph*.11);w.material.opacity=.85*(1-ph)});
  renderer.render(scene,camera);
}
raf=requestAnimationFrame(frame);

window.G3={fly,home:h=>{setHome(h);loadStorms()},pause:()=>{running=false},resume:()=>{running=true;size()}};
loadStorms();loadQuakes();
setInterval(()=>{if(!document.hidden&&running){loadStorms();loadQuakes()}},10*60000);
