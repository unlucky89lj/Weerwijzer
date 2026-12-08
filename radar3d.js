/* 3D-aarde voor radar.html: orkanen en cyclonen (NASA EONET), tornado's (NWS), onweer (EUMETSAT), bosbranden (NASA),
   aardbevingen met schudkaart (USGS), bevingen in Nederland (KNMI) en tsunami-reistijden (eigen schatting).
   Wordt pas geladen als je de stand "3D-aarde" kiest. */
import * as THREE from 'three';
import {OrbitControls} from 'three/addons/controls/OrbitControls.js';

const $=id=>document.getElementById(id);
const R=window.RADAR,{esc,nl,km,store}=R;
const D=Math.PI/180;
const fmtT=t=>new Date(t).toLocaleString('nl-NL',{day:'numeric',month:'short',hour:'2-digit',minute:'2-digit'});
const hmT=t=>new Date(t).toLocaleTimeString('nl-NL',{hour:'2-digit',minute:'2-digit'});
const dayT=t=>new Date(t).toLocaleDateString('nl-NL',{day:'numeric',month:'short'});
const COMPASS=['N','NO','O','ZO','Z','ZW','W','NW'];
const bearing=(a,b,c,d)=>{const y=Math.sin((d-b)*D)*Math.cos(c*D),x=Math.cos(a*D)*Math.sin(c*D)-Math.sin(a*D)*Math.cos(c*D)*Math.cos((d-b)*D);return(Math.atan2(y,x)/D+360)%360};
const dirNL=deg=>COMPASS[Math.round(deg/45)%8];

/* Engelse namen naar het Nederlands (zelfde regels als Weer & Alarm) */
const LAND={'United States':'Verenigde Staten','United Kingdom':'Verenigd Koninkrijk','Papua New Guinea':'Papoea-Nieuw-Guinea','Indonesia':'Indonesië','Philippines':'Filipijnen','Timor Leste':'Oost-Timor','Timor-Leste':'Oost-Timor','Somalia':'Somalië','Russia':'Rusland','Turkey':'Turkije','Greece':'Griekenland','Italy':'Italië','New Zealand':'Nieuw-Zeeland','Argentina':'Argentinië','Brazil':'Brazilië','Solomon Islands':'Salomonseilanden','Kermadec Islands':'Kermadeceilanden','South Sandwich Islands':'Zuidelijke Sandwicheilanden','Northern Mariana Islands':'Noordelijke Marianen','Mid-Atlantic Ridge':'Midden-Atlantische Rug','New Caledonia':'Nieuw-Caledonië','American Samoa':'Amerikaans-Samoa','Wallis and Futuna':'Wallis en Futuna','Ethiopia':'Ethiopië','Kenya':'Kenia','South Africa':'Zuid-Afrika','Egypt':'Egypte','Morocco':'Marokko','Algeria':'Algerije','Madagascar':'Madagaskar','Saudi Arabia':'Saoedi-Arabië','Yemen':'Jemen','Iraq':'Irak','Syria':'Syrië','Mongolia':'Mongolië','Tajikistan':'Tadzjikistan','Kyrgyzstan':'Kirgizië','Uzbekistan':'Oezbekistan','North Korea':'Noord-Korea','South Korea':'Zuid-Korea','Malaysia':'Maleisië','Australia':'Australië','Iceland':'IJsland','Norway':'Noorwegen','Spain':'Spanje','France':'Frankrijk','Germany':'Duitsland','Croatia':'Kroatië','Albania':'Albanië','Bulgaria':'Bulgarije','Romania':'Roemenië','Serbia':'Servië','Haiti':'Haïti','Dominican Republic':'Dominicaanse Republiek','Cuba':'Cuba','Peru':'Peru','Chile':'Chili','Mexico':'Mexico','Japan':'Japan','Taiwan':'Taiwan','Vanuatu':'Vanuatu','Tonga':'Tonga','Fiji':'Fiji','Canada':'Canada','Colombia':'Colombia','Bolivia':'Bolivia','Venezuela':'Venezuela','Nigeria':'Nigeria','Angola':'Angola','Zambia':'Zambia','Mozambique':'Mozambique','Zimbabwe':'Zimbabwe','Tanzania':'Tanzania','Congo':'Congo','Thailand':'Thailand','Vietnam':'Vietnam','Cambodia':'Cambodja','Laos':'Laos','Myanmar':'Myanmar','India':'India','China':'China','Portugal':'Portugal','Ukraine':'Oekraïne'};
const LRE=new RegExp('\\b('+Object.keys(LAND).sort((a,b)=>b.length-a.length).map(k=>k.replace(/[.*+?^${}()|[\]\\]/g,'\\$&')).join('|')+')\\b','g');
const tNL=s=>String(s??'')
  .replace(/^Tropical Cyclone /i,'Tropische cycloon ').replace(/^Tropical Storm /i,'Tropische storm ').replace(/^Tropical Depression /i,'Tropische depressie ')
  .replace(/^Hurricane /i,'Orkaan ').replace(/^Typhoon /i,'Tyfoon ').replace(/^Super Typhoon /i,'Supertyfoon ')
  .replace(/^Wildfire /i,'Natuurbrand ').replace(/ Wildfire\b/i,'-brand').replace(/ Fire\b/,'-brand')
  .replace(/^(\d+) km ([NESW]{1,3}) of /,(m,k,d)=>`${k} km ${d.replace(/[NESW]/g,c=>({N:'N',E:'O',S:'Z',W:'W'})[c])} van `)
  .replace(/\s{2,}/g,' ').replace(LRE,m=>LAND[m]);

/* kleuren */
const CATS=[[0,'Tropische depressie','#5fa8d3'],[34,'Tropische storm','#2fb380'],[64,'Categorie 1','#f2c94c'],[83,'Categorie 2','#f39a3d'],[96,'Categorie 3','#e8572a'],[113,'Categorie 4','#c0392b'],[137,'Categorie 5','#b04bd8']];
const cat=k=>{let c=CATS[0];if(k!=null)for(const x of CATS)if(k>=x[0])c=x;return c};
const DEPTH=[[0,'ondiep, tot 70 km','#ff6a2b'],[70,'70 tot 300 km','#ffd166'],[300,'diep, meer dan 300 km','#b48cff']];
const dcol=d=>{let c=DEPTH[0];for(const x of DEPTH)if(d>=x[0])c=x;return c};
const HEAT='linear-gradient(90deg,#fff3b0,#ffd166,#ffa94d,#ff7a3d,#e8382a,#a50f15)';
const ICON={
  st:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="2.2"/><path d="M4.5 10C6 4.5 14 3 18.5 7.5M19.5 14C18 19.5 10 21 5.5 16.5"/></svg>',
  to:'<svg viewBox="0 0 24 24"><path d="M3 4h18M5 8h14M7.5 12h10M10 16h6M11.5 20h3"/></svg>',
  li:'<svg viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.5h6.5l-1.5 8.5 9-11.5H12z"/></svg>',
  fi:'<svg viewBox="0 0 24 24"><path d="M12 22c3.9 0 7-2.9 7-6.8 0-4.6-4.4-6.6-4.9-12.2C11 5 9.4 8 9.4 10.6 8.3 9.8 7.6 8.6 7.4 7 5.6 9 5 11.5 5 15.2 5 19.1 8.1 22 12 22z"/></svg>',
  eq:'<svg viewBox="0 0 24 24"><path d="M2 12h4l2-6 3.2 13 3-10 2 3H22"/></svg>',
  nl:'<svg viewBox="0 0 24 24"><path d="M4 11 12 4l8 7v9H4z"/><path d="M12.5 9.5 10.5 13l3 2-2 4"/></svg>',
  ts:'<svg viewBox="0 0 24 24"><path d="M2 17c2.5 0 2.5-1.8 5-1.8s2.5 1.8 5 1.8 2.5-1.8 5-1.8 2.5 1.8 5 1.8M5 13c0-5 4.5-8.5 10-7.5-3.5 1-5 3.5-3.5 7"/></svg>'};

/* bronnen: wat is geladen en hoe vers */
const SRC={};
function src(k,label,st,txt){SRC[k]={label,st,txt};const o=['st','to','li','fi','eq','nl','wo'];
  $('src3').innerHTML=o.filter(x=>SRC[x]).map(x=>`<li class="${SRC[x].st}"><b>${SRC[x].label}</b><span>${SRC[x].txt}</span></li>`).join('')}

/* ---------- scène ---------- */
const canvas=$('globe'),stage=$('stage');
const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
renderer.setPixelRatio(Math.min(devicePixelRatio,2));
const scene=new THREE.Scene();
const camera=new THREE.PerspectiveCamera(38,1,.002,200);
const controls=new OrbitControls(camera,canvas);
Object.assign(controls,{enableDamping:true,dampingFactor:.08,enablePan:false,minDistance:1.03,maxDistance:6,rotateSpeed:.5,zoomSpeed:.8,autoRotateSpeed:.35});
const ll=(lat,lon,r=1)=>{const p=(90-lat)*D,t=(lon+180)*D;return new THREE.Vector3(-r*Math.sin(p)*Math.cos(t),r*Math.cos(p),r*Math.sin(p)*Math.sin(t))};
const zeUrl=(la,lo,z,ov)=>`https://zoom.earth/maps/satellite/#view=${la.toFixed(2)},${lo.toFixed(2)},${z}z${ov?"/overlays="+ov:""}`;
/* punt op afstand (km) en richting vanaf een plek, over de bol */
const dest=(lat,lon,brg,dk)=>{const a=dk/6371,b=brg*D,p1=lat*D,l1=lon*D,p2=Math.asin(Math.sin(p1)*Math.cos(a)+Math.cos(p1)*Math.sin(a)*Math.cos(b));
  return[p2/D,((l1+Math.atan2(Math.sin(b)*Math.sin(a)*Math.cos(p1),Math.cos(a)-Math.sin(p1)*Math.sin(p2)))/D+540)%360-180]};
const UNI={time:{value:0},scale:{value:1}};
function size(){const w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=camera.aspect<1?Math.min(62,38/Math.sqrt(camera.aspect)):38;camera.updateProjectionMatrix();UNI.scale.value=h*renderer.getPixelRatio()/700}
new ResizeObserver(size).observe(stage);size();

/* zon: dag- en nachtkant zoals nu */
const sunDir=new THREE.Vector3(),sun=new THREE.DirectionalLight(0xfff4e6,1.6);scene.add(sun,new THREE.AmbientLight(0xffffff,.1));
function placeSun(){const n=new Date(),doy=(n-new Date(Date.UTC(n.getUTCFullYear(),0,0)))/864e5,decl=-23.44*Math.cos(2*Math.PI/365*(doy+10)),
  lon=(12-(n.getUTCHours()+n.getUTCMinutes()/60))*15;sunDir.copy(ll(decl,lon)).normalize();sun.position.copy(sunDir).multiplyScalar(10)}
placeSun();setInterval(placeSun,60000);

/* aarde: dagbeeld, nachtkant met stadslichten, glimmende zee (beelden van NASA, via three.js, in textures/) */
const opt3=Object.assign({wolk:true,nacht:true,breuk:true},store.get('radar-3do',{}));
const U={day:{value:null},night:{value:null},spec:{value:null},sun:{value:sunDir},nightOn:{value:opt3.nacht?1:0},nf:{value:1},op:{value:+$('opa').value}};
const earthMat=new THREE.ShaderMaterial({uniforms:U,transparent:+$('opa').value<1,
  vertexShader:`varying vec2 vUv;varying vec3 vN;varying vec3 vP;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);vP=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
  fragmentShader:`uniform sampler2D day,night,spec;uniform vec3 sun;uniform float nightOn,op,nf;varying vec2 vUv;varying vec3 vN;varying vec3 vP;
  void main(){vec3 N=normalize(vN),V=normalize(cameraPosition-vP);float d=dot(N,sun);float lit=smoothstep(-.12,.18,d);
   vec3 dc=texture2D(day,vUv).rgb*(.3+.95*smoothstep(-.05,.5,d));vec3 nc=texture2D(night,vUv).rgb*vec3(1.,.85,.6)*1.6*nightOn*nf;
   vec3 H=normalize(sun+V);float s=pow(max(dot(N,H),0.),70.)*texture2D(spec,vUv).r*.28*lit;
   vec3 col=mix(nc+dc*.28,dc,lit)+s*vec3(1.,.95,.85);float fr=pow(1.-max(dot(N,V),0.),3.);col+=vec3(.3,.6,1.)*fr*(.12+.4*lit);
   gl_FragColor=vec4(col,op);
   #include <colorspace_fragment>
  }`});
const earth=new THREE.Mesh(new THREE.SphereGeometry(1,160,120),earthMat);scene.add(earth);
let WATER=null;   // zee/land-masker uit de glansfoto, voor de tsunamiringen
{const tl=new THREE.TextureLoader(),ld=(f,srgb=true)=>new Promise(r=>tl.load('textures/'+f,t=>{if(srgb)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();r(t)},undefined,()=>r(null)));
 Promise.all([ld('earth_atmos_2048.jpg'),ld('earth_lights_2048.png'),ld('earth_specular_2048.jpg',false)]).then(([a,b,c])=>{U.day.value=a;U.night.value=b;U.spec.value=c;
   if(c?.image){const cv=document.createElement('canvas');cv.width=1024;cv.height=512;const x=cv.getContext('2d',{willReadFrequently:true});x.drawImage(c.image,0,0,1024,512);WATER=x.getImageData(0,0,1024,512).data;buildTsunami()}
   if(a)$('load3d').classList.remove('on');else $('load3d').textContent='Beeld van de aarde kon niet geladen worden.'})}
const isWater=(lat,lon)=>{if(!WATER)return true;const x=Math.min(1023,Math.max(0,Math.floor((lon+180)/360*1024))),y=Math.min(511,Math.max(0,Math.floor((90-lat)/180*512)));return WATER[(y*1024+x)*4]>90};
/* atmosfeer, aan de dagkant helderder */
scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.055,96,72),new THREE.ShaderMaterial({side:THREE.BackSide,transparent:true,blending:THREE.AdditiveBlending,depthWrite:false,uniforms:{sun:{value:sunDir}},
  vertexShader:'varying vec3 vN;varying vec3 vW;void main(){vN=normalize(normalMatrix*normal);vW=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:'uniform vec3 sun;varying vec3 vN;varying vec3 vW;void main(){float i=pow(max(0.,.66-dot(vN,vec3(0,0,1.))),3.2);float l=.25+.75*smoothstep(-.3,.4,dot(vW,sun));gl_FragColor=vec4(.35,.65,1.,1.)*i*1.9*l;}'})));
/* sterren */
{const g=new THREE.BufferGeometry(),p=[];for(let i=0;i<2500;i++){const v=new THREE.Vector3().randomDirection().multiplyScalar(70+Math.random()*30);p.push(v.x,v.y,v.z)}
 g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));scene.add(new THREE.Points(g,new THREE.PointsMaterial({color:0xdde8ff,size:.16,transparent:true,opacity:.8})))}

/* echte wolken: NASA-satellietfoto (VIIRS) van gisteren; alleen de witte wolken blijven over */
const cloudMat=new THREE.MeshPhongMaterial({transparent:true,depthWrite:false,opacity:.95,shininess:0});
const clouds=new THREE.Mesh(new THREE.SphereGeometry(1.009,160,120),cloudMat);clouds.visible=false;scene.add(clouds);
const yday=n=>new Date(Date.now()-n*864e5).toISOString().slice(0,10);
/* Beeld van gisteren (UTC): dat van vandaag is nog maar half klaar. Eerst NOAA-21, dan NOAA-20, dan eergisteren. */
function loadClouds(){const tries=[['VIIRS_NOAA21',1],['VIIRS_NOAA20',1],['VIIRS_NOAA21',2],['VIIRS_NOAA20',2]];let k=0;src('wo','Wolken (NASA)','wait','laden…');
  const next=()=>{if(k>=tries.length){src('wo','Wolken (NASA)','bad','niet gelukt');return}const[sat,n]=tries[k++],im=new Image();im.crossOrigin='anonymous';im.onerror=next;
    im.onload=()=>{const s=document.createElement('canvas');s.width=256;s.height=128;const sx=s.getContext('2d',{willReadFrequently:true});sx.drawImage(im,0,0,256,128);
      const q=sx.getImageData(0,0,256,128).data;let zw=0;for(let i=0;i<q.length;i+=4)if(q[i]+q[i+1]+q[i+2]<12)zw++;
      if(zw/(q.length/4)>.4)next();else{useClouds(im);src('wo','Wolken (NASA)','',dayT(Date.now()-n*864e5))}};
    im.src='https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS='+sat+'_CorrectedReflectance_TrueColor&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=4096&HEIGHT=2048&FORMAT=image/jpeg&TIME='+yday(n)};
  next()}
function useClouds(im){const sc=innerWidth<820?.5:1,W=im.width*sc,H=im.height*sc,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,W,H);
  const id=x.getImageData(0,0,W,H),p=id.data,sm=(a,b,v)=>{const t=Math.min(1,Math.max(0,(v-a)/(b-a)));return t*t*(3-2*t)};
  for(let i=0;i<p.length;i+=4){const mn=Math.min(p[i],p[i+1],p[i+2])/255,mx=Math.max(p[i],p[i+1],p[i+2])/255,sat=mx?(mx-mn)/mx:0;
    const a=sm(.50,.82,mn)*(1-sm(.05,.15,sat));p[i]=p[i+1]=p[i+2]=Math.round(225+30*mn);p[i+3]=Math.round(a*255)}
  x.putImageData(id,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();
  cloudMat.map?.dispose();cloudMat.map=t;cloudMat.needsUpdate=true;clouds.visible=opt3.wolk}
loadClouds();setInterval(loadClouds,3*3600e3);

/* breuklijnen tussen aardplaten (PB2002, Bird 2003) */
const plates=new THREE.Group();plates.visible=opt3.breuk;scene.add(plates);
fetch('https://raw.githubusercontent.com/fraxen/tectonicplates/master/GeoJSON/PB2002_boundaries.json').then(r=>r.json()).then(j=>{
  const m=new THREE.LineBasicMaterial({color:0xff9a5a,transparent:true,opacity:.5});
  j.features.forEach(f=>{const cs=f.geometry.type==='LineString'?[f.geometry.coordinates]:f.geometry.coordinates;cs.forEach(line=>{const pts=[];let prev=null;
    for(const [lo,la] of line){if(prev!=null&&Math.abs(lo-prev)>180){if(pts.length>1)plates.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts.slice()),m));pts.length=0}pts.push(ll(la,lo,1.0025));prev=lo}
    if(pts.length>1)plates.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),m))})})}).catch(()=>{});

/* ---------- labels (HTML boven de bol) ---------- */
const labels=[];const labRoot=document.createElement('div');labRoot.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:650;overflow:hidden';stage.appendChild(labRoot);
const LABCSS='position:absolute;transform:translate(-50%,-50%);font:700 11px/1.1 Archivo,sans-serif;color:#fff;text-shadow:0 0 3px #000,0 0 3px #000,0 0 6px #000;white-space:nowrap;display:none';
function addLabel(txt,pos,maxD,owner,css=''){const el=document.createElement('div');el.style.cssText=LABCSS+css;el.innerHTML=txt;labRoot.appendChild(el);const L={el,pos,maxD,owner,on:!!filt[owner]};labels.push(L);return L}
function dropLabels(owner){for(let i=labels.length-1;i>=0;i--)if(labels[i].owner===owner){labels[i].el.remove();labels.splice(i,1)}}

/* ---------- thuis ---------- */
const homeG=new THREE.Group();scene.add(homeG);
function setHome(h){homeG.clear();const p=ll(h.lat,h.lon,1.002);homeG.position.copy(p);homeG.quaternion.setFromUnitVectors(new THREE.Vector3(0,0,1),p.clone().normalize());   // groep staat op de plek, schaalt mee met de afstand
  homeG.add(new THREE.Mesh(new THREE.SphereGeometry(.009,16,12),new THREE.MeshBasicMaterial({color:0xff6a2b})));
  homeG.add(new THREE.Mesh(new THREE.RingGeometry(.014,.018,40),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.85,side:THREE.DoubleSide})))}

/* scherpe satellietfoto (Esri) voor een gebied, als je daar dichtbij komt: het wereldbeeld is daar te grof */
const patches={};
function detailPatch(key,latS,latN,lonW,lonE,z){if(patches[key])return;patches[key]=1;
  const lon2x=lo=>Math.floor((lo+180)/360*2**z),lat2y=la=>{const r=la*D;return Math.floor((1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z)};
  const x0=lon2x(lonW),x1=lon2x(lonE),y0=lat2y(latN),y1=lat2y(latS),nx=x1-x0+1,ny=y1-y0+1;
  const mc=document.createElement('canvas');mc.width=nx*256;mc.height=ny*256;const mx=mc.getContext('2d');
  const yLat=y=>{const n=Math.PI-2*Math.PI*y/2**z;return Math.atan(Math.sinh(n))/D};
  const N=yLat(y0),S=yLat(y1+1),W=x0/2**z*360-180,E=(x1+1)/2**z*360-180;
  Promise.all(Array.from({length:nx*ny},(_,k)=>new Promise(ok=>{const im=new Image();im.crossOrigin='anonymous';const tx=x0+k%nx,ty=y0+(k/nx|0);
    im.onload=()=>{mx.drawImage(im,(tx-x0)*256,(ty-y0)*256);ok()};im.onerror=ok;im.src=`https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/${z}/${ty}/${tx}`}))).then(()=>{
    // van mercator naar gewone lengte/breedte: rij voor rij overzetten
    const H=mc.height,ec=document.createElement('canvas');ec.width=mc.width;ec.height=H;const ex=ec.getContext('2d');
    const merc=la=>{const r=la*D;return(1-Math.log(Math.tan(r)+1/Math.cos(r))/Math.PI)/2*2**z};
    for(let j=0;j<H;j++){const la=N-(j+.5)/H*(N-S),sy=(merc(la)-y0)*256;ex.drawImage(mc,0,Math.max(0,Math.min(H-1,sy)),mc.width,1,0,j,mc.width,1)}
    const t=new THREE.CanvasTexture(ec);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();
    const m=new THREE.ShaderMaterial({uniforms:{map:{value:t},sun:{value:sunDir}},transparent:true,
      vertexShader:'varying vec2 vUv;varying vec3 vN;void main(){vUv=uv;vN=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:`uniform sampler2D map;uniform vec3 sun;varying vec2 vUv;varying vec3 vN;void main(){float d=dot(normalize(vN),sun);
        vec3 c=texture2D(map,vUv).rgb*(.3+.95*smoothstep(-.05,.5,d))*mix(.28,1.,smoothstep(-.12,.18,d));float e=min(min(vUv.x,1.-vUv.x),min(vUv.y,1.-vUv.y));gl_FragColor=vec4(c,smoothstep(0.,.14,e));
        #include <colorspace_fragment>
      }`});
    const mesh=new THREE.Mesh(new THREE.SphereGeometry(1.0004,48,48,(W+180)*D,(E-W)*D,(90-N)*D,(N-S)*D),m);scene.add(mesh)})}
setHome(R.home);
camera.position.copy(ll(R.home.lat,R.home.lon,3.1));

/* ---------- lagen ---------- */
const G={st:new THREE.Group(),to:new THREE.Group(),li:new THREE.Group(),fi:new THREE.Group(),eq:new THREE.Group(),nl:new THREE.Group(),ts:new THREE.Group()};
Object.values(G).forEach(g=>scene.add(g));
const stG=G.st,eqG=G.eq;
const pick=[],spin=[],pulse=[],funnels=[],tsFronts=[];
let STORMS=[],QUAKES=[],NLQ=[],TORN=[],FIRES=[],LIGHT=[];
const filt=Object.assign({st:true,to:true,li:true,fi:true,eq:true,nl:true,ts:true},store.get('radar-3df2',{}));
let T3=Infinity;   // tijdbalk: alles van na dit moment verbergen

function clearGroup(g){g.traverse(o=>{o.geometry?.dispose();if(o.material){o.material.map?.dispose();o.material.dispose()}});g.clear()}
const unpick=type=>pick.splice(0,pick.length,...pick.filter(o=>o.userData.type!==type));
function canvasTex(w,h,draw){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'));const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;return t}
const SWIRL=canvasTex(128,128,x=>{x.translate(64,64);
  for(let a=0;a<3;a++){x.rotate(Math.PI*2/3);x.beginPath();for(let t=0;t<1;t+=.02){const r=6+t*54,an=t*4.2;x.lineTo(Math.cos(an)*r,Math.sin(an)*r)}
    x.strokeStyle='rgba(255,255,255,.95)';x.lineWidth=7;x.lineCap='round';x.stroke()}
  x.beginPath();x.arc(0,0,7,0,7);x.fillStyle='#fff';x.fill()});
/* warmtevlek voor de bevingen in Nederland: rood midden, geel naar de rand (zoals een schudkaart) */
const HEATTEX=canvasTex(128,128,x=>{const g=x.createRadialGradient(64,64,0,64,64,64);
  g.addColorStop(0,'rgba(165,15,21,.95)');g.addColorStop(.22,'rgba(232,56,42,.85)');g.addColorStop(.48,'rgba(255,122,61,.6)');g.addColorStop(.74,'rgba(255,209,102,.32)');g.addColorStop(1,'rgba(255,243,176,0)');
  x.fillStyle=g;x.fillRect(0,0,128,128)});
const alt=k=>1.008+Math.min(k||20,160)/160*.06;

/* ---------- orkanen en cyclonen ---------- */
async function loadStorms(){src('st','Orkanen (NASA EONET)','wait','laden…');
  try{const d=await (await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?category=severeStorms&status=open')).json();
    STORMS=(d.events||[]).map(e=>{const pts=(e.geometry||[]).filter(g=>g.type==='Point').map(g=>({lat:g.coordinates[1],lon:g.coordinates[0],t:Date.parse(g.date),k:/kts/i.test(g.magnitudeUnit||'')?g.magnitudeValue:null}));
      return{name:tNL(e.title),pts,last:pts.at(-1),url:e.sources?.[0]?.url||e.link}}).filter(s=>s.pts.length);
  }catch(e){STORMS=[];$('l3st').innerHTML='<li class="err">Stormdata kon niet geladen worden.</li>';src('st','Orkanen (NASA EONET)','bad','niet bereikbaar');return}
  src('st','Orkanen (NASA EONET)','','opgehaald '+hmT(Date.now()));
  clearGroup(stG);unpick('st');spin.length=0;dropLabels('st');
  STORMS.forEach((s,si)=>{
    const P=s.pts.map(p=>ll(p.lat,p.lon,alt(p.k)));s.P=P;
    for(let j=1;j<P.length;j++){const c=cat(s.pts[j].k)[2];
      const tb=new THREE.Mesh(new THREE.TubeGeometry(new THREE.LineCurve3(P[j-1],P[j]),1,.0034,6,false),new THREE.MeshBasicMaterial({color:c}));tb.userData.tt=s.pts[j].t;stG.add(tb)}
    s.pts.forEach((p,j)=>{const top=P[j],c=cat(p.k)[2];
      const g=new THREE.BufferGeometry().setFromPoints([ll(p.lat,p.lon,1.001),top]);const ln=new THREE.Line(g,new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.35}));ln.userData.tt=p.t;stG.add(ln);
      const dot=new THREE.Mesh(new THREE.SphereGeometry(.0055,10,8),new THREE.MeshBasicMaterial({color:c}));dot.position.copy(top);
      dot.userData={type:'st',s:si,p:j,t:p.t};stG.add(dot);pick.push(dot)});
    const lp=s.last,c=cat(lp.k),sz=.04+CATS.indexOf(c)*.007,top=P.at(-1);
    const sw=new THREE.Mesh(new THREE.PlaneGeometry(sz*2,sz*2),new THREE.MeshBasicMaterial({map:SWIRL,color:c[2],transparent:true,depthWrite:false,side:THREE.DoubleSide}));
    sw.position.copy(top);sw.lookAt(top.clone().multiplyScalar(2));sw.userData={type:'st',s:si,p:s.pts.length-1,t:s.pts[0].t,swirl:true};s.sw=sw;stG.add(sw);pick.push(sw);spin.push(sw);
    addLabel(esc(s.name),top,6,'st','transform:translate(-50%,-260%);font-size:12px;color:#ffe2b8');
  });
  $('l3st').innerHTML=STORMS.length?STORMS.map((s,i)=>{const c=cat(s.last.k),d=Math.round(km(R.home.lat,R.home.lon,s.last.lat,s.last.lon));
    return`<li tabindex="0" data-st="${i}"><span class="tag" style="background:${c[2]}">${s.last.k?Math.round(s.last.k*1.852)+' km/u':'actief'}</span><span><b>${esc(s.name)}</b><span class="m">${c[1]} · ${d.toLocaleString('nl-NL')} km van ${esc(R.home.n)}</span></span><span class="m">${dayT(s.last.t)}<a class="ze" href="${zeUrl(s.last.lat,s.last.lon,5)}" target="_blank" rel="noopener">Zoom Earth ↗</a></span></li>`}).join('')
    :'<li>Op dit moment geen actieve orkanen, cyclonen of tropische stormen.</li>';
  if(window.GO3==='stormen'&&STORMS.length){window.GO3=null;const s=STORMS.slice().sort((a,b)=>(b.last.k||0)-(a.last.k||0))[0];setTimeout(()=>fly(s.last.lat,s.last.lon,2.4),400)}
  applyTime();applyFilter();
}

/* ---------- tornado's (NWS, alleen VS) ---------- */
function makeFunnel(T,i){
  const g=new THREE.Group(),n=ll(T.lat,T.lon).normalize();g.position.copy(n);g.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),n);
  const H=.03,prof=[];for(let k=0;k<=24;k++){const y=k/24;prof.push(new THREE.Vector2(.0007+.0105*Math.pow(y,2.3)+.002*y,y*H))}
  const fm=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{time:UNI.time},
    vertexShader:`varying vec2 vUv;uniform float time;void main(){vUv=uv;vec3 p=position;float y=uv.y;p.x+=sin(y*3.+time*.7)*.0022*(1.-y);p.z+=cos(y*2.4+time*.5)*.0016*(1.-y);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader:`varying vec2 vUv;uniform float time;void main(){float a=vUv.x*6.2831,y=vUv.y;
      float s=sin(a*3.+y*26.-time*7.)*.5+.5,s2=sin(a*7.-y*44.-time*11.)*.5+.5,s3=sin(a*2.+y*9.-time*3.)*.5+.5;
      float dens=.45+.35*s+.2*s2;float al=dens*smoothstep(0.,.07,y)*(.92-.25*y)*(.75+.25*s3);
      vec3 col=mix(vec3(.34,.33,.35),vec3(.78,.76,.74),s2*.55+y*.25);gl_FragColor=vec4(col,al);}`});
  g.add(new THREE.Mesh(new THREE.LatheGeometry(prof,48),fm));
  // wolkenbasis boven de trechter, draait langzaam
  const wall=new THREE.Mesh(new THREE.CircleGeometry(.034,48),new THREE.MeshBasicMaterial({map:SWIRL,color:0x3a3a40,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));
  wall.rotation.x=-Math.PI/2;wall.position.y=H*1.02;g.add(wall);
  const wall2=new THREE.Mesh(new THREE.CircleGeometry(.05,48),new THREE.MeshBasicMaterial({map:HEATTEX,color:0x202024,transparent:true,opacity:.75,depthWrite:false,side:THREE.DoubleSide}));
  wall2.rotation.x=-Math.PI/2;wall2.position.y=H*1.05;g.add(wall2);
  // stofwolk onderaan
  const dust=new THREE.Mesh(new THREE.CircleGeometry(.009,32),new THREE.MeshBasicMaterial({map:HEATTEX,color:0x8a6a48,transparent:true,opacity:.9,depthWrite:false,side:THREE.DoubleSide}));
  dust.rotation.x=-Math.PI/2;dust.position.y=.0012;g.add(dust);
  const hit=new THREE.Mesh(new THREE.SphereGeometry(.012,8,6),new THREE.MeshBasicMaterial({visible:false}));hit.position.y=H*.5;hit.userData={type:'to',i,t:T.t};g.add(hit);pick.push(hit);
  g.userData={wall,t:T.t};funnels.push(g);return g}
function polyOnSphere(poly,color,r=1.0096){
  const grp=new THREE.Group(),pts=poly.map(([lo,la])=>ll(la,lo,r));
  grp.add(new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color,transparent:true,opacity:.95})));
  const tri=THREE.ShapeUtils.triangulateShape(poly.map(([lo,la])=>new THREE.Vector2(lo,la)),[]),g=new THREE.BufferGeometry().setFromPoints(pts);g.setIndex(tri.flat());
  grp.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({color,transparent:true,opacity:.28,side:THREE.DoubleSide,depthWrite:false})));return grp}
async function loadTornado(){src('to',"Tornado's (NWS)",'wait','laden…');let ok=true;
  try{const d=await (await fetch('https://api.weather.gov/alerts/active?event=Tornado%20Warning',{headers:{Accept:'application/geo+json'}})).json();
    TORN=(d.features||[]).filter(f=>f.geometry?.type==='Polygon').map(f=>{const ring=f.geometry.coordinates[0].slice(0,-1),c=ring.reduce((a,[lo,la])=>[a[0]+lo/ring.length,a[1]+la/ring.length],[0,0]);
      return{id:f.id,name:f.properties.headline||'Tornadowaarschuwing',area:f.properties.areaDesc,exp:Date.parse(f.properties.expires),t:Date.parse(f.properties.sent),lat:c[1],lon:c[0],poly:ring}})}
  catch(e){TORN=[];ok=false}
  src('to',"Tornado's (NWS)",ok?'':'bad',ok?`${TORN.length} waarschuwing${TORN.length===1?'':'en'} · ${hmT(Date.now())}`:'niet bereikbaar');
  drawTornado()}
function drawTornado(){clearGroup(G.to);unpick('to');funnels.length=0;dropLabels('to');
  const list=TORN;
  list.forEach((T,i)=>{G.to.add(polyOnSphere(T.poly,0xff3b30));G.to.add(makeFunnel(T,i))});
  $('l3to').innerHTML=list.length?list.map((T,i)=>`<li tabindex="0" data-to="${i}"><span class="tag" style="background:#ff3b30">waarschuwing</span><span><b>${esc(T.area)}</b><span class="m">tot ${hmT(T.exp)} (jouw tijd)</span></span><span class="m">${hmT(T.t)}</span></li>`).join('')
    :'<li style="cursor:default">Nu geen tornadowaarschuwingen in de VS.</li>';
  applyFilter()}

/* ---------- onweer: bliksem van de laatste 10 minuten (Meteosat MTG, Lightning Imager) ---------- */
const liMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:UNI,
  vertexShader:`attribute float ph;attribute float it;uniform float time,scale;varying float vF;varying float vI;
    void main(){float c=fract(time*(.18+ph*.35)+ph*13.);float f=exp(-c*30.)+.6*exp(-abs(c-.07)*70.);vF=f;vI=it;
    vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min((2.2+16.*f)*(.7+it)*scale*3./-mv.z,(5.+30.*f)*scale);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`varying float vF;varying float vI;void main(){float d=length(gl_PointCoord-.5);float core=smoothstep(.5,.0,d);
    vec3 col=mix(vec3(.62,.5,1.),vec3(1.,1.,1.),clamp(vF*1.3,0.,1.));gl_FragColor=vec4(col,core*core*(.35+.25*vI+1.2*vF));}`});
const bolts=[];
async function loadLightning(){src('li','Onweer (EUMETSAT)','wait','laden…');
  const im=new Image();im.crossOrigin='anonymous';
  im.onerror=()=>{src('li','Onweer (EUMETSAT)','bad','niet bereikbaar');$('l3li').innerHTML='<p class="note err">Bliksemdata kon niet geladen worden.</p>'};
  im.onload=()=>{const W=512,H=512,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0,W,H);
    const p=x.getImageData(0,0,W,H).data;LIGHT=[];
    for(let y=0;y<H;y++)for(let xx=0;xx<W;xx++){const i=(y*W+xx)*4;if(p[i+3]<30)continue;
      LIGHT.push({lat:80-160*(y+.5)/H,lon:-80+160*(xx+.5)/W,it:Math.min(1,(1-p[i+1]/255)*1.4+p[i+3]/255*.3)})}
    clearGroup(G.li);bolts.length=0;
    const pos=[],ph=[],it=[];LIGHT.forEach(L=>{const v=ll(L.lat,L.lon,1.0105);pos.push(v.x,v.y,v.z);ph.push(Math.random());it.push(L.it)});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('ph',new THREE.Float32BufferAttribute(ph,1));g.setAttribute('it',new THREE.Float32BufferAttribute(it,1));
    G.li.add(new THREE.Points(g,liMat));
    for(let k=0;k<6;k++){const b=new THREE.Line(new THREE.BufferGeometry().setFromPoints(Array.from({length:9},()=>new THREE.Vector3())),new THREE.LineBasicMaterial({color:0xeae6ff,transparent:true,opacity:0,blending:THREE.AdditiveBlending,depthWrite:false}));b.userData.life=0;G.li.add(b);bolts.push(b)}
    // samenvatting: hoeveel en hoe dichtbij
    let best=null;LIGHT.forEach(L=>{const d=km(R.home.lat,R.home.lon,L.lat,L.lon);if(!best||d<best.d)best={d,L}});
    $('l3li').innerHTML=LIGHT.length?`<div style="display:flex;gap:14px;align-items:flex-end"><div><div class="big3">${LIGHT.length.toLocaleString('nl-NL')}</div><span class="m note" style="margin:0">plekken met bliksem</span></div>
      <div><div class="big3">${Math.round(best.d).toLocaleString('nl-NL')} km</div><span class="note" style="margin:0">dichtstbij, ${dirNL(bearing(R.home.lat,R.home.lon,best.L.lat,best.L.lon))} van ${esc(R.home.n)}</span></div></div>
      <button class="btn" id="liGo" type="button" style="margin-top:8px">Naar de dichtstbijzijnde bui</button>
      <p class="note">Laatste 10 minuten, gemeten vanuit de ruimte door de bliksemcamera van de nieuwe Meteosat. Ziet Europa, Afrika en de Atlantische Oceaan; Amerika en Azië niet.</p>`
      :'<p class="note">Op dit moment geen bliksem boven Europa en Afrika.</p>';
    if(best)$('liGo').onclick=()=>{if(!filt.li){filt.li=true;applyFilter()}focus(best.L.lat,best.L.lon,1.0,1.4)};
    src('li','Onweer (EUMETSAT)','','laatste 10 min · '+hmT(Date.now()));applyFilter()};
  im.src='https://view.eumetsat.int/geoserver/ows?service=WMS&request=GetMap&version=1.3.0&layers=mtg_fd:li_afa&styles=&crs=EPSG:4326&bbox=-80,-80,80,80&width=1024&height=1024&format=image/png&transparent=true&_='+Math.floor(Date.now()/3e5)}
function fireBolt(b){if(!LIGHT.length)return;const L=LIGHT[Math.random()*LIGHT.length|0];const n=ll(L.lat,L.lon).normalize();
  const c=camera.position.clone().normalize();if(n.dot(c)<.2)return;
  const t1=new THREE.Vector3(0,1,0).cross(n).normalize(),t2=n.clone().cross(t1),a=b.geometry.attributes.position;let off1=0,off2=0;
  for(let k=0;k<9;k++){const f=k/8,r=1.0105-f*.0098;off1+=(Math.random()-.5)*.0016;off2+=(Math.random()-.5)*.0016;
    const v=n.clone().multiplyScalar(r).add(t1.clone().multiplyScalar(off1)).add(t2.clone().multiplyScalar(off2));a.setXYZ(k,v.x,v.y,v.z)}
  a.needsUpdate=true;b.geometry.computeBoundingSphere();b.userData.life=1}

/* ---------- bosbranden: hittepunten van gisteren (VIIRS NOAA-20) + benoemde branden (NASA EONET) ---------- */
const fiMat=new THREE.ShaderMaterial({transparent:true,depthWrite:false,blending:THREE.AdditiveBlending,uniforms:{time:UNI.time,scale:UNI.scale,fade:{value:1}},
  vertexShader:`attribute float ph;attribute float it;uniform float time,scale;varying float vF;varying float vI;
    void main(){float f=.75+.25*sin(time*(4.+ph*5.)+ph*40.)*sin(time*2.3+ph*17.);vF=f;vI=it;
    vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=min((2.4+2.6*it)*f*scale*3./-mv.z,7.*scale);gl_Position=projectionMatrix*mv;}`,
  fragmentShader:`uniform float fade;varying float vF;varying float vI;void main(){if(fade<.01)discard;float d=length(gl_PointCoord-.5);float core=smoothstep(.5,0.,d);
    vec3 col=mix(vec3(1.,.28,.04),vec3(1.,.82,.35),core*vF*(.4+.6*vI));gl_FragColor=vec4(col,core*(.55+.45*vI)*vF*fade);}`});
async function loadFires(){src('fi','Bosbranden (NASA)','wait','laden…');
  const im=new Image();im.crossOrigin='anonymous';
  im.onerror=()=>src('fi','Bosbranden (NASA)','bad','niet bereikbaar');
  im.onload=()=>{const W=4096,H=2048,c=document.createElement('canvas');c.width=W;c.height=H;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
    // elk rood bolletje in het beeld = één brand; aan elkaar vastzittende bolletjes worden één grotere brand
    const p=x.getImageData(0,0,W,H).data,seen=new Uint8Array(W*H),st=[];
    const pos=[],ph=[],it=[];let n=0;
    const put=(px,py,s)=>{n++;const v=ll(90-180*(py+.5)/H,-180+360*(px+.5)/W,1.0097);pos.push(v.x,v.y,v.z);ph.push(Math.random());it.push(s)};
    for(let i0=0;i0<W*H;i0++){if(seen[i0]||p[i0*4+3]<=60)continue;let sx=0,sy=0;const bl=[];st.push(i0);seen[i0]=1;
      while(st.length){const i=st.pop(),px=i%W,py=(i/W)|0;sx+=px;sy+=py;bl.push(i);
        for(const j of [i-1,i+1,i-W,i+W])if(j>=0&&j<W*H&&!seen[j]&&p[j*4+3]>60&&Math.abs(j%W-px)<=1){seen[j]=1;st.push(j)}}
      // los bolletje = één brand; grote vlek (veel branden tegen elkaar) = één punt per ~bolletje
      if(bl.length<=20)put(sx/bl.length,sy/bl.length,.35);else for(let k=0;k<bl.length;k+=14){const i=bl[k];put(i%W,(i/W)|0,.7)}}
    G.fi.children.filter(o=>o.isPoints).forEach(o=>{o.geometry.dispose();G.fi.remove(o)});
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setAttribute('ph',new THREE.Float32BufferAttribute(ph,1));g.setAttribute('it',new THREE.Float32BufferAttribute(it,1));
    G.fi.add(new THREE.Points(g,fiMat));FIRES.hot=n;fireList();src('fi','Bosbranden (NASA)','',`hittepunten ${dayT(Date.now()-864e5)}`)};
  im.src='https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_NOAA20_Thermal_Anomalies_375m_All&CRS=EPSG:4326&BBOX=-90,-180,90,180&WIDTH=4096&HEIGHT=2048&FORMAT=image/png&TRANSPARENT=true&TIME='+yday(1);
  try{const d=await (await fetch('https://eonet.gsfc.nasa.gov/api/v3/events?category=wildfires&status=open&days=20')).json();
    const UNIT={acres:[0.404686,'ha']};
    FIRES.named=(d.events||[]).filter(e=>!/^(Prescribed Fire|RX)\b/i.test(e.title)&&!/\bRX\b/.test(e.title)).map(e=>{const g=(e.geometry||[]).at(-1);if(!g||g.type!=='Point')return null;
      const u=UNIT[g.magnitudeUnit];return{name:tNL(e.title),lat:g.coordinates[1],lon:g.coordinates[0],t:Date.parse(g.date),size:g.magnitudeValue?(u?Math.round(g.magnitudeValue*u[0]).toLocaleString('nl-NL')+' '+u[1]:g.magnitudeValue+' '+g.magnitudeUnit):''}}).filter(Boolean).sort((a,b)=>b.t-a.t)}
  catch(e){FIRES.named=[]}
  fireList()}
function fireList(){const n=FIRES.named||[];
  $('l3fi').innerHTML=(FIRES.hot!=null?`<li style="cursor:default;grid-template-columns:1fr"><span><span class="big3">${FIRES.hot.toLocaleString('nl-NL')}</span> <span class="m">plekken met vuur, gisteren gezien door satelliet NOAA-20. Ook landbouwbranden en fakkels van industrie tellen mee. Zoom in of klik op een brand om het verloop van de laatste 7 dagen te zien.</span></span></li>`:'')+
    (n.length?n.slice(0,25).map((f,i)=>`<li tabindex="0" data-fi="${i}"><span class="tag" style="background:#e8572a">brand</span><span><b>${esc(f.name)}</b><span class="m">${f.size?f.size+' · ':''}${Math.round(km(R.home.lat,R.home.lon,f.lat,f.lon)).toLocaleString('nl-NL')} km van ${esc(R.home.n)}</span></span><span class="m">${dayT(f.t)}<a class="ze" href="${zeUrl(f.lat,f.lon,9,'fires')}" target="_blank" rel="noopener">Zoom Earth ↗</a></span></li>`).join('')
      :'<li style="cursor:default">Geen benoemde natuurbranden in de NASA-lijst.</li>')}

/* brandverloop: van dichtbij de hittepunten van de laatste 7 dagen, elke dag een eigen kleur (geel = vandaag, donkerrood = 6 dagen terug),
   over een scherpe satellietfoto. Zo zie je welke kant een brand op trekt. Bron: NASA VIIRS (NOAA-20 en NOAA-21), 375 m per punt. */
const FAGE=[[255,255,215],[255,222,90],[255,172,50],[250,124,40],[226,78,35],[186,46,30],[140,26,26]];
const FD={};let fdBusy=false;
function fireDetail(lat,lon,force){const ka=Math.max(-80,Math.min(80,Math.round(lat/4)*4)),ko=Math.round(lon/4)*4,key=ka+','+ko;
  if(FD[key]||(fdBusy&&!force))return;FD[key]=1;fdBusy=true;
  const hl=3.5,hw=Math.min(15,3.5/Math.cos(ka*D)),S=ka-hl,N=ka+hl,W=ko-hw,E=ko+hw,PW=2048,PH=2048;
  detailPatch('fd'+key,S,N,W,E,8);
  const one=(d,sat)=>new Promise(ok=>{const im=new Image();im.crossOrigin='anonymous';im.onload=()=>ok({d,im});im.onerror=()=>ok(null);
    im.src=`https://gibs.earthdata.nasa.gov/wms/epsg4326/best/wms.cgi?SERVICE=WMS&REQUEST=GetMap&VERSION=1.3.0&LAYERS=VIIRS_${sat}_Thermal_Anomalies_375m_All&CRS=EPSG:4326&BBOX=${S},${W},${N},${E}&WIDTH=${PW}&HEIGHT=${PH}&FORMAT=image/png&TRANSPARENT=true&TIME=${yday(d)}`});
  const jobs=[];for(let d=6;d>=0;d--)for(const s of ['NOAA20','NOAA21'])jobs.push(one(d,s));
  Promise.all(jobs).then(rs=>{fdBusy=false;
    const tc=document.createElement('canvas');tc.width=PW;tc.height=PH;const tx=tc.getContext('2d',{willReadFrequently:true});
    const oc=document.createElement('canvas');oc.width=PW;oc.height=PH;const ox=oc.getContext('2d'),od=ox.createImageData(PW,PH),o=od.data;let hits=0;
    for(const r of rs){if(!r)continue;tx.clearRect(0,0,PW,PH);tx.drawImage(r.im,0,0,PW,PH);const p=tx.getImageData(0,0,PW,PH).data,c=FAGE[r.d];
      for(let i=0;i<PW*PH;i++){if(p[i*4+3]<=60)continue;hits++;const j=i*4;o[j]=c[0];o[j+1]=c[1];o[j+2]=c[2];o[j+3]=255}}
    if(!hits)return;ox.putImageData(od,0,0);
    const t=new THREE.CanvasTexture(oc);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=renderer.capabilities.getMaxAnisotropy();
    const m=new THREE.Mesh(new THREE.SphereGeometry(1.0012,64,64,(W+180)*D,(E-W)*D,(90-N)*D,(N-S)*D),new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false}));
    m.userData.fd=key;G.fi.add(m)})}
let fdT=0;
function fireAuto(now){const h=camera.position.length();fiMat.uniforms.fade.value=Math.min(1,Math.max(0,(h-1.1)/.2));
  if(!G.fi.visible||now-fdT<1200)return;fdT=now;
  if(h>1.45)return;const c=(controls.target.length()>.5?controls.target:camera.position).clone().normalize();
  let lon=Math.atan2(c.z,-c.x)/D-180;if(lon<-180)lon+=360;fireDetail(90-Math.acos(c.y)/D,lon)}

/* ---------- aardbevingen wereld (USGS) met schudkaart ---------- */
const MMI=[[255,255,255],[191,204,255],[160,230,255],[128,255,255],[122,255,147],[255,255,0],[255,200,0],[255,145,0],[255,0,0],[200,0,0]];   // USGS-kleuren MMI I..X
const OURS=[[255,250,220,0],[255,247,200,0],[255,243,176,0],[255,236,160,25],[255,214,102,150],[255,169,77,175],[255,122,61,195],[240,68,44,210],[200,30,30,225],[140,0,0,235]];
async function shakeMap(q,g){try{
  const d=await (await fetch(q.detail)).json(),sm=d.properties.products?.shakemap?.[0];if(!sm)return;
  const png=sm.contents['download/intensity_overlay.png']?.url,pgw=sm.contents['download/intensity_overlay.pngw']?.url;if(!png||!pgw)return;
  const w=(await (await fetch(pgw)).text()).trim().split(/\s+/).map(Number);
  const im=new Image();im.crossOrigin='anonymous';await new Promise((ok,no)=>{im.onload=ok;im.onerror=no;im.src=png});
  const c=document.createElement('canvas');c.width=im.width;c.height=im.height;const x=c.getContext('2d',{willReadFrequently:true});x.drawImage(im,0,0);
  const id=x.getImageData(0,0,c.width,c.height),p=id.data;
  for(let i=0;i<p.length;i+=4){if(p[i+3]<8){p[i+3]=0;continue}let bi=0,bd=1e9;for(let k=0;k<10;k++){const m=MMI[k],dd=(p[i]-m[0])**2+(p[i+1]-m[1])**2+(p[i+2]-m[2])**2;if(dd<bd){bd=dd;bi=k}}
    const o=OURS[bi],px=(i/4)%c.width,py=(i/4/c.width)|0,ed=Math.min(1,Math.min(px,c.width-px,py,c.height-py)/(Math.min(c.width,c.height)*.15));p[i]=o[0];p[i+1]=o[1];p[i+2]=o[2];p[i+3]=Math.round(o[3]*p[i+3]/255*ed)}
  x.putImageData(id,0,0);const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
  const lonW=w[4]-w[0]/2,latN=w[5]-w[3]/2,lonE=lonW+w[0]*im.width,latS=latN+w[3]*im.height;
  const geo=new THREE.SphereGeometry(1.0115,32,32,(lonW+180)*D,(lonE-lonW)*D,(90-latN)*D,(latN-latS)*D);
  const m=new THREE.Mesh(geo,new THREE.MeshBasicMaterial({map:t,transparent:true,depthWrite:false,side:THREE.DoubleSide}));m.userData.shake=true;g.add(m);q.shake=true;legend()}catch(e){}}
async function loadQuakes(){
  const per=$('eqPer').value;src('eq','Aardbevingen (USGS)','wait','laden…');
  try{const d=await (await fetch(`https://earthquake.usgs.gov/earthquakes/feed/v1.0/summary/4.5_${per}.geojson`)).json();
    QUAKES=d.features.map(f=>({mag:f.properties.mag,place:tNL(f.properties.place),t:f.properties.time,ts:!!f.properties.tsunami,url:f.properties.url,detail:f.properties.detail,types:f.properties.types||'',lat:f.geometry.coordinates[1],lon:f.geometry.coordinates[0],dep:Math.max(0,f.geometry.coordinates[2]||0)}))
      .sort((a,b)=>b.mag-a.mag);
  }catch(e){QUAKES=[];$('l3eq').innerHTML='<li class="err">USGS-data kon niet geladen worden.</li>';src('eq','Aardbevingen (USGS)','bad','niet bereikbaar');return}
  src('eq','Aardbevingen (USGS)','',QUAKES.length?'laatste '+hmT(Math.max(...QUAKES.map(q=>q.t))):'geen');
  clearGroup(eqG);unpick('eq');pulse.length=0;
  const span={day:864e5,week:7*864e5,month:30*864e5}[per];
  QUAKES.forEach((q,i)=>{
    const c=dcol(q.dep)[2],age=(Date.now()-q.t)/span,op=1-Math.min(.55,age*.55),r=1-q.dep/6371,pos=ll(q.lat,q.lon,r),surf=ll(q.lat,q.lon,1.001);
    const g=new THREE.Group();g.userData={lat:q.lat,lon:q.lon,t:q.t};
    const ball=new THREE.Mesh(new THREE.SphereGeometry(.0045*Math.pow(1.6,q.mag-4.5),16,12),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op}));
    ball.position.copy(pos);ball.userData={type:'eq',i,t:q.t};g.add(ball);pick.push(ball);
    if(q.dep>2)g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints([surf,pos]),new THREE.LineBasicMaterial({color:c,transparent:true,opacity:.55*op})));
    const ring=new THREE.Mesh(new THREE.RingGeometry(.006,.0085,28),new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:.8*op,side:THREE.DoubleSide,depthWrite:false}));
    ring.position.copy(surf);ring.lookAt(surf.clone().multiplyScalar(2));g.add(ring);
    if(Date.now()-q.t<864e5)pulse.push(ball);
    eqG.add(g);
    if(q.mag>=6&&/shakemap/.test(q.types))shakeMap(q,g)});
  $('l3eq').innerHTML=QUAKES.length?QUAKES.slice(0,60).map((q,i)=>`<li tabindex="0" data-eq="${i}"><span class="tag" style="background:${dcol(q.dep)[2]};color:#1a0a02">M ${nl(q.mag)}</span><span><b>${esc(q.place)}</b><span class="m">${Math.round(q.dep)} km diep${q.ts?' · <b style="color:var(--alarm)">tsunami-informatie</b>':''}${q.mag>=6&&/shakemap/.test(q.types)?' · schudkaart':''}</span></span><span class="m">${fmtT(q.t)}</span></li>`).join('')
    :'<li>Geen bevingen van M4,5 of zwaarder in deze periode.</li>';
  buildTsunami();applyTime();applyFilter();
}

/* ---------- tsunami: reistijd van de golf per uur (schatting, ~700 km/u over diepe oceaan) ---------- */
const TSV=700;
function ringPts(q,dk){const segs=[];let cur=[];for(let k=0;k<=240;k++){const[la,lo]=dest(q.lat,q.lon,k*1.5,dk);
    if(isWater(la,lo)){cur.push(ll(la,lo,1.0099))}else{if(cur.length>1)segs.push(cur);cur=[]}}
  if(cur.length>1)segs.push(cur);return segs}
function buildTsunami(){clearGroup(G.ts);tsFronts.length=0;dropLabels('ts');
  const tq=QUAKES.filter(q=>q.ts&&q.mag>=6.5).sort((a,b)=>b.t-a.t).slice(0,2);
  tq.forEach((q,qi)=>{const g=new THREE.Group();g.userData={t:q.t,lat:q.lat,lon:q.lon};
    for(let h=1;h<=6;h++){const m=new THREE.LineBasicMaterial({color:0xff8a55,transparent:true,opacity:(qi?.4:.75)-h*.06});
      ringPts(q,h*TSV).forEach(s=>g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(s),m)));
      if(qi<3){for(let b=0;b<360;b+=15){const[la,lo]=dest(q.lat,q.lon,(90+b)%360,h*TSV);if(isWater(la,lo)){addLabel(h+' u',ll(la,lo,1.0105),1.9,'ts','font-size:10px;color:#ffd2bd');break}}}}
    // golf die naar buiten loopt
    const fm=new THREE.LineBasicMaterial({color:0xffffff,transparent:true,opacity:.9,blending:THREE.AdditiveBlending,depthWrite:false});
    if(qi===0){const fr=new THREE.Group();fr.userData={q,mat:fm,ph:0};g.add(fr);tsFronts.push(fr)}
    G.ts.add(g)});
  applyFilter()}
let tsTick=0;
function updateFronts(t){if(t-tsTick<.05)return;tsTick=t;
  tsFronts.forEach(fr=>{if(!fr.parent?.visible)return;const ph=((t*.08+fr.userData.ph)%1),dk=40+ph*6*TSV;fr.children.forEach(o=>o.geometry.dispose());fr.clear();
    ringPts(fr.userData.q,dk).forEach(s=>fr.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(s),fr.userData.mat)));fr.userData.mat.opacity=.95*(1-ph)})}

/* ---------- bevingen Nederland (KNMI) ---------- */
async function loadNL(){src('nl','Bevingen NL (KNMI)','wait','laden…');
  const st=new Date(Date.now()-30*864e5).toISOString().slice(0,10);
  try{const tx=await (await fetch(`https://rdsa.knmi.nl/fdsnws/event/1/query?starttime=${st}&format=text&minlatitude=50.6&maxlatitude=54&minlongitude=2.8&maxlongitude=7.4`)).text();
    NLQ=tx.trim().split('\n').filter(l=>l&&l[0]!=='#').map(l=>{const f=l.split('|');return{t:Date.parse(f[1].replace(/\.\d+$/,'')+'Z'),lat:+f[2],lon:+f[3],dep:+f[4],mag:+f[10],place:f[12],ind:/induced|triggered/i.test(f[13])}})
      .filter(q=>isFinite(q.mag)&&isFinite(q.lat)).sort((a,b)=>b.t-a.t)}
  catch(e){NLQ=[];$('l3nl').innerHTML='<li class="err">KNMI-data kon niet geladen worden.</li>';src('nl','Bevingen NL (KNMI)','bad','niet bereikbaar');return}
  src('nl','Bevingen NL (KNMI)','',NLQ.length?'laatste '+fmtT(NLQ[0].t):'geen');
  clearGroup(G.nl);unpick('nl');dropLabels('nl');
  const named=new Set();
  NLQ.slice().sort((a,b)=>a.mag-b.mag).forEach(q=>{const i=NLQ.indexOf(q),g=new THREE.Group();g.userData={t:q.t,lat:q.lat,lon:q.lon};
    const rk=12*Math.pow(1.6,Math.max(.3,q.mag)),s=ll(q.lat,q.lon,1.0098);   // grootte van de vlek = kracht (geen echte afstand)
    const disc=new THREE.Mesh(new THREE.CircleGeometry(rk/6371,40),new THREE.MeshBasicMaterial({map:HEATTEX,transparent:true,depthWrite:false,opacity:Math.min(1,.55+q.mag*.18)}));
    disc.position.copy(s);disc.lookAt(s.clone().multiplyScalar(2));g.add(disc);
    const dot=new THREE.Mesh(new THREE.SphereGeometry(.0003+.00018*Math.max(.3,q.mag),12,8),new THREE.MeshBasicMaterial({color:q.mag>=2.5?0xa50f15:q.mag>=1.5?0xe8382a:0xff7a3d}));
    dot.position.copy(ll(q.lat,q.lon,1.0101));dot.userData={type:'nl',i,t:q.t};g.add(dot);pick.push(dot);
    G.nl.add(g)});
  const lab=[];NLQ.slice().sort((a,b)=>b.mag-a.mag).forEach(q=>{if(lab.length<7&&!lab.some(o=>o.place===q.place||km(o.lat,o.lon,q.lat,q.lon)<14)){lab.push(q);addLabel(esc(q.place),ll(q.lat,q.lon,1.0105),.7,'nl','transform:translate(-50%,-150%)')}});
  $('l3nl').innerHTML=(NLQ.length?`<li style="cursor:default;grid-template-columns:1fr"><button class="btn" id="nlGo" type="button">Inzoomen op Nederland</button></li>`+NLQ.map((q,i)=>`<li tabindex="0" data-nl="${i}"><span class="tag" style="background:${q.mag>=2.5?'#a50f15':q.mag>=1.5?'#e8382a':'#ff7a3d'}">M ${nl(q.mag)}</span><span><b>${esc(q.place)}</b><span class="m">${q.ind?'door mensen veroorzaakt (gaswinning, mijnbouw of aardwarmte)':'natuurlijk'}</span></span><span class="m">${fmtT(q.t)}</span></li>`).join('')
    :'<li>Geen bevingen in Nederland in de afgelopen 30 dagen.</li>');
  const ng=$('nlGo');if(ng)ng.onclick=()=>{if(!filt.nl){filt.nl=true;applyFilter()}detailPatch("nl",49.8,54.6,1.5,8.8,8);focus(53.05,6.1,1,.6,.4)};
  applyTime();applyFilter()}

/* ---------- filters, tijdbalk en legenda ---------- */
function applyFilter(){
  for(const k in G)G[k].visible=!!filt[k];
  document.querySelectorAll('.lay .chip').forEach(b=>b.setAttribute('aria-pressed',!!filt[b.dataset.f]));
  document.querySelectorAll('.p-3d .box[data-s]').forEach(s=>s.hidden=!filt[s.dataset.s]);
  labels.forEach(L=>L.on=!!filt[L.owner]);
  store.set('radar-3df2',filt);legend()}
document.querySelectorAll('.lay .chip').forEach(b=>b.onclick=()=>{filt[b.dataset.f]=!filt[b.dataset.f];applyFilter()});
$('eqPer').onchange=()=>{loadQuakes();$('t3').value=1000;applyTime()};
const setOpa=v=>{$('opa').value=v;U.op.value=+v;earthMat.transparent=+v<1;earthMat.needsUpdate=true};
$('opa').oninput=()=>setOpa($('opa').value);
$('spin').onchange=()=>{controls.autoRotate=$('spin').checked};controls.autoRotate=$('spin').checked;
function applyOpt3(){clouds.visible=opt3.wolk&&!!cloudMat.map;U.nightOn.value=opt3.nacht?1:0;plates.visible=opt3.breuk;
  $('oW').setAttribute('aria-pressed',opt3.wolk);$('oN').setAttribute('aria-pressed',opt3.nacht);$('oB').setAttribute('aria-pressed',opt3.breuk);store.set('radar-3do',opt3)}
$('oW').onclick=()=>{opt3.wolk=!opt3.wolk;applyOpt3()};$('oN').onclick=()=>{opt3.nacht=!opt3.nacht;applyOpt3()};$('oB').onclick=()=>{opt3.breuk=!opt3.breuk;applyOpt3()};
applyOpt3();

/* tijdbalk: schuif terug in de gekozen periode (bevingen en stormroutes) */
const perMs=()=>({day:864e5,week:7*864e5,month:30*864e5}[$('eqPer').value]);
function applyTime(){const v=+$('t3').value,now=Date.now(),S=now-perMs();
  T3=v>=1000?Infinity:S+v/1000*(now-S);
  $('t3t').textContent=v>=1000?'nu':fmtT(T3);
  const h=(now-T3)/36e5;$('t3r').textContent=v>=1000?'alles getoond':h<48?`${Math.round(h)} uur geleden`:`${Math.round(h/24)} dagen geleden`;
  STORMS.forEach(s=>{if(!s.sw)return;let j=-1;s.pts.forEach((p,k)=>{if(p.t<=T3)j=k});if(j<0)return;const c=cat(s.pts[j].k);s.sw.position.copy(s.P[j]);s.sw.lookAt(s.P[j].clone().multiplyScalar(2));s.sw.material.color.set(c[2]);s.sw.userData.p=j})}
$('t3').oninput=()=>{play3=null;$('play3').textContent='▶';applyTime()};
let play3=null;
$('play3').onclick=()=>{if(play3){play3=null;$('play3').textContent='▶';return}if(+$('t3').value>=1000)$('t3').value=0;play3={t0:performance.now(),v0:+$('t3').value};$('play3').textContent='❚❚'};

function legend(){const L=[];
  if(filt.st)L.push(`<div class="sec"><b>${ICON.st}Orkanen en cyclonen</b>${CATS.map(c=>`<span><i style="background:${c[2]}"></i>${c[1]}</span>`).join('')}</div>`);
  if(filt.to)L.push(`<div class="sec"><b>${ICON.to}Tornado's</b><span><i style="background:#ff3b30;border-radius:2px"></i>waarschuwingsgebied (NWS)</span><span>trechter = plek van de waarschuwing</span></div>`);
  if(filt.li)L.push(`<div class="sec"><b>${ICON.li}Onweer</b><span><i style="background:#b6a4ff;box-shadow:0 0 6px #fff"></i>bliksem laatste 10 minuten (flitst)</span></div>`);
  if(filt.fi)L.push(`<div class="sec"><b>${ICON.fi}Bosbranden</b><span><i style="background:#ff7a1a;box-shadow:0 0 6px #ffb347"></i>vuur gezien door satelliet (gisteren)</span><b style="margin-top:6px">Verloop van dichtbij</b><span class="ramp" style="background:linear-gradient(90deg,#8c1a1a,#ba2e1e,#e24e23,#fa7c28,#ffac32,#ffde5a,#ffffd7)"></span><span class="rl"><span>6 dagen terug</span><span>vandaag</span></span></div>`);
  if(filt.eq)L.push(`<div class="sec"><b>${ICON.eq}Aardbevingen, diepte</b>${DEPTH.map(c=>`<span><i style="background:${c[2]}"></i>${c[1]}</span>`).join('')}<br>Groter bolletje = zwaardere beving. Pulseert = afgelopen 24 uur.
    ${QUAKES.some(q=>q.shake)?`<span style="display:block;margin-top:4px">Schudkaart (USGS), hoe hard de grond schudde:</span><span class="ramp" style="background:${HEAT}"></span><span class="rl"><span>licht (IV)</span><span>sterk (VI)</span><span>zwaar (VIII+)</span></span>`:''}</div>`);
  if(filt.nl)L.push(`<div class="sec"><b>${ICON.nl}Bevingen Nederland</b><span class="ramp" style="background:${HEAT}"></span><span class="rl"><span>licht</span><span>zwaarder</span></span>Vlekken worden roder waar meer en zwaardere bevingen waren. Grootte = kracht, geen echte afstand.</div>`);
  if(filt.ts)L.push(`<div class="sec"><b>${ICON.ts}Tsunami</b><span><i style="background:transparent;border:2px solid #ff8a55"></i>waar een golf na 1, 2, 3… uur kan zijn</span><br>Eigen schatting (golf ~700 km/u over diepe zee) voor de twee laatste zware bevingen (M6,5+) met tsunami-informatie van USGS. Geen waarschuwing: kijk op tsunami.gov.</div>`);
  L.push(`<div class="sec"><span><i style="background:#ff9a5a;border-radius:2px;height:3px;width:16px"></i>breuklijn tussen aardplaten</span><span><i style="background:var(--alarm);border:2px solid #fff"></i>${esc(R.home.n)}</span></div>`);
  $('lg3').innerHTML=L.join('')}

/* ---------- vliegen naar een punt ---------- */
let flyAnim=null;
function animTo(T,P,minD){const a=controls.target.clone(),p0=camera.position.clone(),t0=performance.now();
  const d0=p0.clone().normalize(),d1=P.clone().normalize(),r0=p0.length(),r1=P.length();
  controls.minDistance=Math.min(controls.minDistance,minD);
  flyAnim=now=>{const t=Math.min(1,(now-t0)/1400),e=t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
    const dir=d0.clone().lerp(d1,e);if(dir.lengthSq()<1e-6)dir.copy(d1);dir.normalize();
    camera.position.copy(dir.multiplyScalar(r0+(r1-r0)*e+Math.sin(Math.PI*e)*Math.max(0,1.6-Math.min(r0,r1))*.6));
    controls.target.copy(a.clone().lerp(T,e));
    if(t>=1){flyAnim=null;controls.minDistance=minD}}}
function fly(lat,lon,dist=2.6){animTo(new THREE.Vector3(),ll(lat,lon,dist),1.03);$('whole').hidden=true}
function focus(lat,lon,r,z=1,k=1){const n=ll(lat,lon).normalize(),up=new THREE.Vector3(0,1,0);let t=up.clone().sub(n.clone().multiplyScalar(n.dot(up)));
  if(t.lengthSq()<1e-6)t.set(1,0,0);t.normalize();const T=n.clone().multiplyScalar(r);
  animTo(T,T.clone().add(n.clone().multiplyScalar(.2*z)).add(t.multiplyScalar(-.36*z*k)),.04);$('whole').hidden=false}
$('whole').onclick=()=>{const d=camera.position.clone().normalize();animTo(new THREE.Vector3(),d.multiplyScalar(2.8),1.03);$('whole').hidden=true};
document.querySelector('.p-3d').addEventListener('click',e=>{if(e.target.closest('a'))return;const li=e.target.closest('li[data-st],li[data-eq],li[data-nl],li[data-fi],li[data-to]');if(!li)return;const d=li.dataset;
  if(d.st){const s=STORMS[+d.st];focus(s.last.lat,s.last.lon,1.0)}
  else if(d.eq){const q=QUAKES[+d.eq];focus(q.lat,q.lon,1-q.dep/6371/2);if(q.dep>60&&+$('opa').value>.6)setOpa(.5)}
  else if(d.nl){const q=NLQ[+d.nl];detailPatch("nl",49.8,54.6,1.5,8.8,8);focus(q.lat,q.lon,1,.45,.4)}
  else if(d.fi){const f=FIRES.named[+d.fi];fireDetail(f.lat,f.lon,true);focus(f.lat,f.lon,1,.45,.6)}
  else if(d.to){const T=TORN[+d.to];detailPatch("to-"+T.id,T.lat-2.5,T.lat+2.5,T.lon-3.5,T.lon+3.5,8);focus(T.lat,T.lon,1,.55,.8)}
  document.body.classList.remove('showp')});
document.querySelector('.p-3d').addEventListener('keydown',e=>{if(e.key==='Enter'&&e.target.matches('li[tabindex]'))e.target.click()});

/* ---------- aanwijzen: tooltip ---------- */
const ray=new THREE.Raycaster(),mp=new THREE.Vector2(),tip=$('tip');
function tipFor(o){const u=o.userData;
  if(u.type==='eq'){const q=QUAKES[u.i];return`<b>M ${nl(q.mag)} · ${esc(q.place)}</b><small>${Math.round(q.dep)} km diep · ${fmtT(q.t)}${q.ts?' · tsunami-informatie':''}${q.shake?' · met schudkaart':''}</small>`}
  if(u.type==='nl'){const q=NLQ[u.i];return`<b>M ${nl(q.mag)} · ${esc(q.place)}</b><small>KNMI · ${fmtT(q.t)} · ${q.ind?'door mensen veroorzaakt':'natuurlijk'}</small>`}
  if(u.type==='to'){const T=TORN[u.i];return`<b>Tornadowaarschuwing</b><small>${esc(T.area)} · tot ${hmT(T.exp)}</small>`}
  const s=STORMS[u.s],p=s.pts[u.p],c=cat(p.k);return`<b>${esc(s.name)}</b><small>${c[1]}${p.k?' · '+Math.round(p.k*1.852)+' km/u':''} · ${fmtT(p.t)}</small>`}
canvas.addEventListener('pointermove',e=>{const r=canvas.getBoundingClientRect();mp.set((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1);ray.setFromCamera(mp,camera);
  const vis=o=>{for(let p=o;p;p=p.parent)if(!p.visible&&!(p===o&&o.userData.type==='to'))return false;return true};
  const hit=ray.intersectObjects(pick.filter(vis),false)[0];
  if(hit){tip.innerHTML=tipFor(hit.object);tip.style.display='block';tip.style.left=Math.min(r.width-270,e.clientX-r.left+14)+'px';tip.style.top=(e.clientY-r.top+14)+'px';canvas.style.cursor='pointer'}
  else{tip.style.display='none';canvas.style.cursor=''}});
canvas.addEventListener('pointerleave',()=>tip.style.display='none');
canvas.addEventListener('pointerdown',()=>{if(flyAnim)flyAnim=null});

/* ---------- tekenen ---------- */
let running=true,raf=0,lastBolt=0;const cam=new THREE.Vector3(),tmp=new THREE.Vector3(),scr=new THREE.Vector3();
const front=v=>tmp.copy(v).normalize().dot(cam)>-.08;
const late=u=>u.t>T3||u.tt>T3;
function frame(now){
  raf=requestAnimationFrame(frame);if(!running)return;
  const t=now/1000;UNI.time.value=t;
  if(flyAnim)flyAnim(now);
  if(play3){const v=Math.min(1000,play3.v0+(now-play3.t0)/15);$('t3').value=v;applyTime();if(v>=1000){play3=null;$('play3').textContent='▶'}}
  {const h0=camera.position.length()-1;controls.rotateSpeed=.5*Math.min(1,Math.max(.02,h0/1.3));controls.zoomSpeed=.8*Math.min(1,Math.max(.3,h0));cloudMat.opacity=.95*Math.min(1,Math.max(0,(h0-.03)/.14));
    if(!flyAnim){const show=h0<.6||controls.target.length()>.5,wb=$('whole');if(wb.hidden===show)wb.hidden=!show}}
  controls.update();fireAuto(now);
  cam.copy(camera.position).normalize();
  // achterkant van de aarde en alles na de tijdbalk verbergen
  for(const o of pick){if(o.userData.type==='to')continue;o.visible=front(o.position)&&!late(o.userData)}
  for(const g of [eqG,G.nl,G.ts])g.children.forEach(c=>{c.visible=!late(c.userData);if(!c.visible)return;const v=front(ll(c.userData.lat,c.userData.lon));c.children.forEach(o=>{if(o.userData.type!=='eq'&&o.userData.type!=='nl')o.visible=v})});
  stG.children.forEach(o=>{if(o.userData.type)return;if(o.geometry?.boundingSphere==null)o.geometry?.computeBoundingSphere();const c=o.geometry?.boundingSphere?.center;if(c)o.visible=front(c)&&!late(o.userData)});
  const dist=camera.position.distanceTo(controls.target);U.nf.value=Math.min(1,Math.max(0,(camera.position.length()-1.12)/.5));
  homeG.scale.setScalar(Math.min(1,Math.max(.06,camera.position.distanceTo(homeG.position)/1.6)));
  spin.forEach(s=>{s.rotateZ(-.02);s.scale.setScalar(Math.min(1,Math.max(.22,camera.position.distanceTo(s.position)/1.6)))});   // dichtbij kleiner
  pulse.forEach((b,i)=>b.scale.setScalar(1+.35*Math.max(0,Math.sin(t*3+i))));
  funnels.forEach(f=>{f.visible=front(f.position);f.userData.wall.rotation.z-=.01;f.scale.setScalar(Math.min(6,Math.max(1,camera.position.distanceTo(f.position)/.22)))});
  if(G.li.visible&&bolts.length){if(t-lastBolt>.11){lastBolt=t;const b=bolts.find(b=>b.userData.life<=0);if(b)fireBolt(b)}
    bolts.forEach(b=>{if(b.userData.life>0){b.userData.life-=.07;b.material.opacity=Math.max(0,b.userData.life)*(Math.random()>.3?1:.4)}})}
  if(G.ts.visible)updateFronts(t);
  // labels
  const w=canvas.clientWidth,h=canvas.clientHeight;
  for(const L of labels){const on=L.on!==false&&L.pos.dot(camera.position)>L.pos.lengthSq()*1.0005&&camera.position.distanceTo(L.pos)<L.maxD;
    if(!on){L.el.style.display='none';continue}scr.copy(L.pos).project(camera);L.el.style.display='block';L.el.style.left=(scr.x*.5+.5)*w+'px';L.el.style.top=(-scr.y*.5+.5)*h+'px'}
  renderer.render(scene,camera);
}
raf=requestAnimationFrame(frame);

window.G3={fly,home:h=>{setHome(h);loadStorms();loadLightning();fireList()},pause:()=>{running=false},resume:()=>{running=true;size()}};
applyFilter();
loadStorms();loadQuakes();loadNL();loadTornado();loadLightning();loadFires();
setInterval(()=>{if(!document.hidden&&running){loadStorms();loadQuakes();loadTornado();loadLightning()}},10*60000);
setInterval(()=>{if(!document.hidden&&running){loadNL();loadFires()}},60*60000);
