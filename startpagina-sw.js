/* Service worker van de startpagina (scope: alleen startpagina.html, zodat de Weerwijzer-app zijn eigen service worker houdt).
   1. Offline: de pagina, het icoon en het lettertype worden bewaard; eerst netwerk (dan zie je altijd de nieuwste versie), anders de bewaarde kopie.
   2. Surfmelding: melding als de surfscore in Fish Hoek 7/10 of hoger is, hooguit één keer per dag.
      De pagina stuurt de score als hij open is; als geïnstalleerde app checkt Chrome (Android) ook op de achtergrond (periodicsync).
   Verhoog C bij elke wijziging aan de lijst SHELL. */
const C='startpagina-v1',META='startpagina-meta',FONTS='startpagina-fonts';
const SHELL=['startpagina.html','startpagina.webmanifest','startpagina-32.png','startpagina-192.png','startpagina-512.png','startpagina-apple.png'];
const SURF={spot:'Fish Hoek',lat:-34.1375,lon:18.4325,off:295,tz:'Africa/Johannesburg',min:7};

self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(SHELL)));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n.startsWith('startpagina-')&&![C,META,FONTS].includes(n)).map(n=>caches.delete(n)))).then(()=>self.clients.claim()))});

self.addEventListener('fetch',e=>{
  const q=e.request;if(q.method!=='GET')return;
  const u=new URL(q.url);
  if(u.origin===location.origin){
    e.respondWith(fetch(q).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(q,cp))}return r})
      .catch(()=>caches.match(q,{ignoreSearch:true}).then(r=>r||caches.match('startpagina.html'))));
    return}
  if(u.host==='fonts.googleapis.com'||u.host==='fonts.gstatic.com'){
    e.respondWith(caches.open(FONTS).then(c=>c.match(q).then(hit=>{
      const net=fetch(q).then(r=>{c.put(q,r.clone());return r}).catch(()=>hit);
      return hit||net})))}
});

/* zelfde formule als surfInfo() in startpagina.html: houd ze gelijk */
const angDiff=(a,b)=>{const d=Math.abs(((+a-b)%360+360)%360);return d>180?360-d:d};
const DIRS=['N','NNO','NO','ONO','O','OZO','ZO','ZZO','Z','ZZW','ZW','WZW','W','WNW','NW','NNW'];
const dirName=d=>DIRS[Math.round(((+d%360)+360)%360/22.5)%16];
function score(m,f){
  const h=+m.wave_height,per=+m.wave_period,ws=+f.wind_speed_10m,d=angDiff(+f.wind_direction_10m,SURF.off);
  let s=5;
  if(h<.3)s-=4;else if(h<.6)s-=1;else if(h<=1.8)s+=2;else if(h<=2.5)s+=1;else if(h>3.5)s-=2;
  if(per>=11)s+=2;else if(per>=8)s+=1;else if(per<6)s-=1;
  if(ws<8)s+=1;else if(d<=50)s+=ws<30?2:0;else if(d>=130)s-=ws>25?3:ws>12?2:1;else if(ws>25)s-=1;
  s=Math.max(1,Math.min(10,s));
  const wt=ws<8?'windstil':d<=50?'aflandig':d>=130?'aanlandig':'zijwind';
  return{s,lbl:s>=8?'Top surfweer':'Goed surfweer',body:`Golven ${String(h.toFixed(1)).replace('.',',')} m, ${Math.round(per)} s · ${wt} ${dirName(f.wind_direction_10m)} ${Math.round(ws)} km/u`}}

const today=()=>new Date().toLocaleDateString('en-CA',{timeZone:SURF.tz});
async function notify(v){
  if(!v||v.s<SURF.min||self.Notification&&Notification.permission!=='granted')return;
  const meta=await caches.open(META),last=await meta.match('surf-last').then(r=>r?r.text():'');
  if(last===today())return;
  await self.registration.showNotification(`Surf in ${SURF.spot}: ${v.s}/10`,{body:`${v.lbl} · ${v.body}`,icon:'startpagina-192.png',badge:'startpagina-192.png',tag:'surf',data:{url:'startpagina.html'}});
  await meta.put('surf-last',new Response(today()));
}
async function check(){
  const get=u=>fetch(u).then(r=>{if(!r.ok)throw new Error(r.status);return r.json()});
  const [m,f]=await Promise.all([
    get(`https://marine-api.open-meteo.com/v1/marine?latitude=${SURF.lat}&longitude=${SURF.lon}&current=wave_height,wave_period&timezone=auto`),
    get(`https://api.open-meteo.com/v1/forecast?latitude=${SURF.lat}&longitude=${SURF.lon}&current=wind_speed_10m,wind_direction_10m,is_day&wind_speed_unit=kmh&timezone=auto`)]);
  if(+f.current.is_day!==1)return;
  await notify(score(m.current,f.current));
}
self.addEventListener('periodicsync',e=>{if(e.tag==='surf')e.waitUntil(check().catch(()=>{}))});
/* de pagina stuurt {type:'surf', s, lbl, body} na het ophalen van de surfdata */
self.addEventListener('message',e=>{const d=e.data;if(d&&d.type==='surf')e.waitUntil(notify(d).catch(()=>{}))});

self.addEventListener('notificationclick',e=>{e.notification.close();const url=new URL((e.notification.data||{}).url||'startpagina.html',self.registration.scope).href;
  e.waitUntil(clients.matchAll({type:'window',includeUncontrolled:true}).then(l=>{for(const c of l){if(c.url.startsWith(url)&&'focus' in c)return c.focus()}return clients.openWindow(url)}))});
