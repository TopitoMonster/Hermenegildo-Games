// Evita que la web se amplíe al tocar dos veces seguidas. Lo cargan el menú y los juegos (menos Ahor-K, que lleva lo suyo).
// En iPhone touch-action no basta en elementos con posición absoluta (bugs.webkit.org/show_bug.cgi?id=218015):
// se anula el segundo toque y se repite su clic a mano, para no perder toques rápidos. Pellizcar y desplazar siguen igual.
(()=>{
  const s=document.createElement('style');s.textContent='html,body{touch-action:manipulation}';document.head.prepend(s);
  let ini=null,ult=null;
  addEventListener('touchstart',e=>{const t=e.changedTouches[0];ini=e.touches.length==1?{x:t.clientX,y:t.clientY,t:e.timeStamp}:null},{passive:true,capture:true});
  addEventListener('touchend',e=>{
    const t=e.changedTouches[0],a=ini,u=ult;ini=ult=null;
    if(!a||e.touches.length||e.timeStamp-a.t>500||Math.hypot(t.clientX-a.x,t.clientY-a.y)>10)return; // arrastre, pellizco o toque largo
    ult={x:t.clientX,y:t.clientY,t:e.timeStamp};
    if(!u||ult.t-u.t>500||Math.hypot(ult.x-u.x,ult.y-u.y)>120||!e.cancelable||e.defaultPrevented)return;
    const d=e.target;if(!d.closest||d.closest('input,textarea,select,label,video,audio,summary,[contenteditable]'))return;
    e.preventDefault();
    const h=document.elementFromPoint(ult.x,ult.y);
    if(!h||!(d.contains(h)||h.contains(d))||h.closest(':disabled'))return;
    h.dispatchEvent(new MouseEvent('click',{bubbles:true,cancelable:true,composed:true,view:window,detail:1,clientX:ult.x,clientY:ult.y,screenX:t.screenX,screenY:t.screenY}));
  },{passive:false});
})();
