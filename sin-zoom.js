// Evita que la web se amplíe sola al tocar rápido. Lo cargan el menú y los juegos (menos Ahor-K, que lleva lo suyo).
// En iPhone ni touch-action (bugs.webkit.org/show_bug.cgi?id=218015) ni el viewport bastan: se anula el segundo toque
// y se repite su clic a mano, para no perder toques rápidos. Desplazarse sigue igual.
(()=>{
  const s=document.createElement('style');s.textContent='html,body{touch-action:manipulation}';document.head.prepend(s);
  const m=document.querySelector('meta[name=viewport]'),vv=window.visualViewport;
  const base=m&&m.content.split(',').map(x=>x.trim()).filter(x=>x&&!/^(maximum-scale|minimum-scale|user-scalable)/.test(x)).join(',');
  const fija=x=>{if(m)m.content=base+',maximum-scale=1,user-scalable=no'+x};fija('');
  const ampliada=()=>!!vv&&vv.scale>1.02;
  // si aun así queda ampliada, cambiar el viewport la devuelve a su tamaño
  let dedos=0,espera=0;
  const vuelve=()=>{clearTimeout(espera);espera=setTimeout(()=>{if(dedos||!ampliada())return;fija(',minimum-scale=1');setTimeout(()=>fija(''),300)},350)};
  if(vv)vv.addEventListener('resize',vuelve);
  addEventListener('pageshow',vuelve);
  // pellizco de dos pulgares: no amplía, pero si ya está ampliada se deja para poder reducirla
  document.addEventListener('gesturestart',e=>{if(!ampliada())e.preventDefault()},{passive:false});
  const T=new Map;let ult=null;
  addEventListener('touchstart',e=>{dedos=e.touches.length;
    // se escucha en el propio elemento: si el juego lo redibuja con el dedo puesto, el touchend ya no llega a window
    e.target.addEventListener('touchend',fin,{passive:false});
    for(const t of e.changedTouches)T.set(t.identifier,{x:t.clientX,y:t.clientY,t:e.timeStamp,solo:dedos==1})},{passive:true,capture:true});
  addEventListener('touchcancel',e=>{dedos=e.touches.length;for(const t of e.changedTouches)T.delete(t.identifier);ult=null;vuelve()},{passive:true,capture:true});
  function fin(e){
    e.currentTarget.removeEventListener('touchend',fin);
    dedos=e.touches.length;vuelve();
    const t=e.changedTouches[0],a=T.get(t.identifier),u=ult;for(const x of e.changedTouches)T.delete(x.identifier);ult=null;
    if(!a)return;
    const mov=Math.hypot(t.clientX-a.x,t.clientY-a.y);
    if(e.timeStamp-a.t>800||mov>45)return; // arrastre o toque largo
    ult={x:t.clientX,y:t.clientY,t:e.timeStamp};
    // el tiempo cuenta desde que se suelta el primero hasta que se apoya el segundo
    if(!u||a.t-u.t>500||!e.cancelable||e.defaultPrevented)return;
    const d=e.target;if(!d.closest||d.closest('input,textarea,select,label,video,audio,summary,[contenteditable]'))return;
    e.preventDefault();
    if(!a.solo||dedos||mov>15||e.changedTouches.length>1)return; // aquí el navegador tampoco daría clic
    const h=document.elementFromPoint(t.clientX,t.clientY);
    if(!h||d.isConnected&&!(d.contains(h)||h.contains(d))||h.closest(':disabled'))return;
    h.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,composed:true,view:window,detail:1,clientX:t.clientX,clientY:t.clientY,screenX:t.screenX,screenY:t.screenY}));
  }
  vuelve();
})();
