// Hermenegildo Games: guarda el menú y los juegos para jugar sin internet.
// Ahor-K Fighters tiene su propio sw.js y aquí no se toca.
const MENU={"v": "hgames-0101d", "f": ["index.html", "juegos.js", "manifest.webmanifest", "sin-zoom.js", "menu/adrian.webp", "menu/ahork-logo.webp", "menu/ahork.webp", "menu/ajedrez-logo.svg", "menu/ajedrez.webp", "menu/ajedrez2.webp", "menu/barlow-700.woff2", "menu/barlow-800.woff2", "menu/ceniza-logo.webp", "menu/ceniza0.webp", "menu/ceniza1.webp", "menu/ceniza2.webp", "menu/ceniza3.webp", "menu/escalador-logo.webp", "menu/escalador.webp", "menu/grandstander-900.woff2", "menu/icono-192.png", "menu/icono-512.png", "menu/icono-android.png", "menu/icono-apple.png", "menu/luchas.webp", "menu/m.webp", "menu/salitre-alto.webp", "menu/salitre-logo.webp", "menu/salitre.webp", "menu/sof_chewy.webp", "menu/sof_happy.webp", "menu/sof_n.webp", "menu/sof_open.webp", "menu/sof_wow.webp"]},JUEGOS={"sabor-perdido": {"v": "guiada-1231", "f": ["SVGLoader.js", "base.js", "food.js", "fuentes/grandstander-latin-700-normal.woff2", "fuentes/grandstander-latin-800-normal.woff2", "fuentes/grandstander-latin-900-normal.woff2", "fuentes/nunito-latin-700-normal.woff2", "fuentes/nunito-latin-800-normal.woff2", "fuentes/nunito-latin-900-normal.woff2", "game.js", "icono-192.png", "icono-512.png", "icono-android.png", "icono-apple.png", "icons.js", "index.html", "lana.js", "lana2.js", "mesa.js", "sound.js", "stage.js", "three.module.min.js", "wool.js"]}, "salitre": {"v": "138ec4f5ea", "f": ["assets/coche-DiQLm2EU.js", "assets/final-Hqz3TAbL.js", "assets/index-UU_FjKYP.css", "assets/index-CLa7z7BJ.js", "assets/menu-Bd47yXmZ.js", "assets/podium-ClitDuZc.js", "assets/race-CRN_KX9n.js", "assets/three-Br-pKXRU.js", "icono-192.png", "icono-512.png", "icono-apple.png", "index.html"]}, "escalador": {"v": "8c3f1d7f5a", "f": ["f/baloo.woff2", "f/chango.woff2", "icono.png", "img/ad0.webp", "img/ad1.webp", "img/ad2.webp", "img/ad3.webp", "img/ad4.webp", "img/ad5.webp", "img/ad6.webp", "img/atlas.webp", "img/atlas2.webp", "img/b_cua.webp", "img/b_ele.webp", "img/b_esc.webp", "img/b_gris.webp", "img/b_otra.webp", "img/b_peq.webp", "img/b_placa.webp", "img/b_seg.webp", "img/cera.webp", "img/cl0.webp", "img/cor.webp", "img/corv.webp", "img/dedos.webp", "img/dig.webp", "img/f0l.webp", "img/f0l1.webp", "img/f0l2.webp", "img/f0p.webp", "img/f0p1.webp", "img/f0p2.webp", "img/f1l.webp", "img/f1l1.webp", "img/f1l2.webp", "img/f1p.webp", "img/f1p1.webp", "img/f1p2.webp", "img/f2l.webp", "img/f2l1.webp", "img/f2l2.webp", "img/f2p.webp", "img/f2p1.webp", "img/f2p2.webp", "img/f3l.webp", "img/f3l1.webp", "img/f3l2.webp", "img/f3p.webp", "img/f3p1.webp", "img/f3p2.webp", "img/f4l.webp", "img/f4l1.webp", "img/f4l2.webp", "img/f4p.webp", "img/f4p1.webp", "img/f4p2.webp", "img/manaza.webp", "img/po0.webp", "img/po1.webp", "img/po2.webp", "img/po3.webp", "img/po4.webp", "img/po5.webp", "img/po6.webp", "img/puno.webp", "img/ta.webp", "img/titulo.webp", "img/w0.webp", "img/w0e.webp", "img/w1.webp", "img/w2.webp", "img/w3e.webp", "img/w4.webp", "img/w4e.webp", "index.html"]}, "ajedrez": {"v": "288f63b51d", "f": ["ciudad.webp", "config.json", "index.html", "motor/stockfish-19-lite-single.js", "motor/stockfish-19-lite-single.wasm"]}, "ceniza-y-carmin": {"v": "18400c79b1", "f": ["index.html"]}},PROPIOS=["ahork"];
const base=new URL('./',self.location).pathname,cm='marc-menu-'+MENU.v,cj=id=>'marc-'+id+'-'+JUEGOS[id].v;
const vale=()=>[cm,'marc-otros',...Object.keys(JUEGOS).map(cj)];
// Cloudflare redirige carpeta/index.html a carpeta/, y una copia redirigida no sirve sin internet: se pide la carpeta.
const trae=(u,cache)=>fetch(new Request(u.replace(/(^|\/)index\.html$/,'$1')||'./',{cache}));
self.addEventListener('install',e=>{self.skipWaiting();e.waitUntil(caches.open(cm).then(c=>Promise.all(MENU.f.map(async u=>{const r=await trae(u,'reload');if(!r.ok||r.redirected)throw 0;await c.put(u,r)}))))});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('marc-')&&!vale().includes(x)).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
let marcha=null;
async function di(m){for(const c of await self.clients.matchAll({includeUncontrolled:true}))c.postMessage(m)}
async function guarda(){
  const faltan=[];let total=0;
  for(const id in JUEGOS){const c=await caches.open(cj(id)),hay=new Set((await c.keys()).map(r=>new URL(r.url).pathname));
    for(const f of JUEGOS[id].f){total++;if(!hay.has(base+id+'/'+encodeURI(f)))faltan.push([c,id+'/'+f])}}
  let hechos=total-faltan.length,mal=0,ult=-1;
  const uno=async()=>{for(let x;x=faltan.shift();){try{const r=await trae(x[1],'no-cache');if(!r.ok||r.redirected)throw 0;await x[0].put(x[1],r);hechos++}catch(e){mal++}
    const p=Math.floor(hechos/total*100);if(p!=ult&&p<100){ult=p;di({t:'va',p})}}};
  await Promise.all([uno(),uno(),uno()]);di({t:mal?'no':'listo'})}
self.addEventListener('message',e=>{if(e.data=='guarda')e.waitUntil(marcha=marcha||guarda().finally(()=>marcha=null))});
const limite=(p,ms)=>new Promise((ok,ko)=>{setTimeout(ko,ms);p.then(ok,ko)});
self.addEventListener('fetch',e=>{
  const r=e.request,u=new URL(r.url);if(r.method!='GET'||r.headers.has('range')||u.origin!=location.origin||!u.pathname.startsWith(base))return;
  const ruta=u.pathname.slice(base.length),id=ruta.includes('/')?ruta.split('/')[0]:'';
  if(PROPIOS.includes(id)||ruta=='sw.js')return;
  if(JUEGOS[id]){const clave=ruta==id+'/'?id+'/index.html':ruta;
    e.respondWith(caches.open(cj(id)).then(c=>c.match(clave,{ignoreSearch:true})).then(m=>m||fetch(r)));return}
  if(!id||id=='menu'){ // el menú: primero la red, para ver siempre los juegos nuevos
    const clave=ruta||'index.html',copia=()=>caches.open(cm).then(c=>c.match(clave,{ignoreSearch:true}));
    e.respondWith(id=='menu'||ruta=='sin-zoom.js'?copia().then(m=>m||fetch(r)):limite(fetch(r,r.mode=='navigate'?{}:{cache:'no-cache'}),4000).catch(()=>copia().then(m=>m||fetch(r))));return}
  // juegos añadidos a mano: se guardan según se juega
  e.respondWith(fetch(r).then(x=>{if(x.ok&&x.type=='basic'&&!x.redirected){const y=x.clone();caches.open('marc-otros').then(c=>c.put(r,y))}return x}).catch(()=>caches.open('marc-otros').then(c=>c.match(r,{ignoreSearch:true})).then(m=>m||Response.error())));
});
