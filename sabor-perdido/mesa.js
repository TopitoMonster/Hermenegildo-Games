// Cortes: parte la comida por donde pasa el cuchillo
// ---------- trozos: cortes geométricos sobre la foto de la comida ----------
const esSvg=u=>u.startsWith('data:image/svg'),fotos=new Map;
const im=u=>{if(!u||esSvg(u))return null;let i=fotos.get(u);if(!i){if(fotos.size>160)fotos.clear();i=new Image;i.src=u;fotos.set(u,i)}return i.complete&&i.naturalWidth?i:null};
const CUADRO=()=>({p:[[0,0],[1,0],[1,1],[0,1]],x:0,y:0,r:0,b:[.1,.1,.9,.9]});
const mascaras=new WeakMap;function mascara(i){let m=mascaras.get(i);if(!m){const c=cnv(64,64),x=c.getContext('2d',{willReadFrequently:true});x.drawImage(i,0,0,64,64);const d=x.getImageData(0,0,64,64).data;m=new Uint8Array(4096);for(let k=0;k<4096;k++)m[k]=d[k*4+3]>90?1:0;mascaras.set(i,m)}return m}
const dentro=(p,x,y)=>{let c=false;for(let i=0,j=p.length-1;i<p.length;j=i++){const[a,b]=p[i],[d,e]=p[j];if((b>y)!=(e>y)&&x<(d-a)*(y-b)/(e-b)+a)c=!c}return c};
function mide(i,p){const m=mascara(i);let n=0,x0=1,y0=1,x1=0,y1=0;for(let k=0;k<4096;k++)if(m[k]){const x=(k%64+.5)/64,y=((k>>6)+.5)/64;if(dentro(p,x,y)){n++;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y)}}return{n,b:[x0,y0,x1,y1]}}
// parte un polígono convexo por la recta a-b
function parte(p,a,b){const nx=-(b[1]-a[1]),ny=b[0]-a[0],l=Math.hypot(nx,ny)||1,d=p.map(q=>((q[0]-a[0])*nx+(q[1]-a[1])*ny)/l),A=[],B=[];for(let i=0;i<p.length;i++){const j=(i+1)%p.length;if(d[i]>=0)A.push(p[i]);if(d[i]<=0)B.push(p[i]);if(d[i]*d[j]<0){const t=d[i]/(d[i]-d[j]),q=[p[i][0]+(p[j][0]-p[i][0])*t,p[i][1]+(p[j][1]-p[i][1])*t];A.push(q);B.push(q)}}return A.length>2&&B.length>2?[A,B,[nx/l,ny/l]]:null}
const mezcla=(c,k,q=0)=>{const n=parseInt(c.slice(1,7),16),f=v=>Math.round(k>=0?v+(255-v)*k:v*(1+k));return`rgba(${f(n>>16)},${f(n>>8&255)},${f(n&255)},${1-q})`};
// un trozo con su cara de corte de fieltro y su grosor
function trozo(i,S,col,p){const c=cnv(S,S),x=c.getContext('2d'),ruta=()=>{x.beginPath();p.forEach(([a,b],n)=>n?x.lineTo(a*S,b*S):x.moveTo(a*S,b*S));x.closePath()};x.save();ruta();x.clip();x.drawImage(i,0,0,S,S);x.restore();x.globalCompositeOperation='source-atop';x.lineCap='round';
 const borde=(u,v)=>[0,1].some(k=>[0,1].some(q=>Math.abs(u[k]-q)<.002&&Math.abs(v[k]-q)<.002)),L=p.map((u,n)=>[u,p[(n+1)%p.length]]).filter(([u,v])=>!borde(u,v));
 for(const[w,s,da]of[[.115,mezcla(col,-.28),[]],[.095,mezcla(col,.34),[]],[.014,'#fffbeccc',[S*.03,S*.026]]]){x.setLineDash(da);x.lineWidth=S*w;x.strokeStyle=s;for(const[u,v]of L){const o=w<.02?.026:0;let nx=-(v[1]-u[1]),ny=v[0]-u[0];const l=Math.hypot(nx,ny)||1;nx/=l;ny/=l;const g=p.reduce((a,q)=>[a[0]+q[0]/p.length,a[1]+q[1]/p.length],[0,0]);if((g[0]-u[0])*nx+(g[1]-u[1])*ny<0){nx=-nx;ny=-ny}x.beginPath();x.moveTo((u[0]+nx*o)*S,(u[1]+ny*o)*S);x.lineTo((v[0]+nx*o)*S,(v[1]+ny*o)*S);x.stroke()}}
 const k=cnv(S,S),y=k.getContext('2d');y.drawImage(c,0,0);y.globalCompositeOperation='source-in';y.fillStyle=mezcla(col,-.45);y.fillRect(0,0,S,S);return{a:c,k}}
const pinTrozo=(x,t,S)=>{for(const d of[.036,.024,.012])x.drawImage(t.k,-S/2,-S/2+S*d,S,S);x.drawImage(t.a,-S/2,-S/2,S,S)};
// encuadre para que todos los trozos quepan en la foto
function encaja(pz){let x0=9,y0=9,x1=-9,y1=-9;for(const q of pz){x0=Math.min(x0,q.b[0]+q.x);x1=Math.max(x1,q.b[2]+q.x);y0=Math.min(y0,q.b[1]+q.y);y1=Math.max(y1,q.b[3]+q.y+.04)}const s=Math.min(1,.94/Math.max(x1-x0,y1-y0));return{s,ox:.5-(x0+x1)/2*s,oy:Math.min(.5-(y0+y1)/2*s,.95-y1*s+.0)}}
const lista=async f=>{for(let n=0;n<400;n++){const u=f(),i=im(u);if(i)return i;await new Promise(r=>setTimeout(r,30))}throw Error('foto')};
function artP(it,G){const S=G?560:300,b={...it,has:it.has.filter(h=>h!='t'),cut:0,pz:0,nh:1},key=['z',S,kf(b),...it.pz.map(q=>[...q.p.flat(),q.x,q.y,q.r].map(v=>v.toFixed(2)))].join('|');let u=cache.get(key);if(u)return u;u=vacia(key,S,S);cache.set(key,u);
 lista(()=>art(b,G)).then(i=>{const c=cnv(S,S),x=c.getContext('2d'),e=encaja(it.pz);for(const q of it.pz){const t=trozo(i,S,it.burnt?'#5a4238':F[it.id][2],q.p),cx=(q.b[0]+q.b[2])/2,cy=(q.b[1]+q.b[3])/2;x.save();x.translate((e.ox+(cx+q.x)*e.s)*S,(e.oy+(cy+q.y)*e.s)*S);x.rotate(q.r);x.scale(e.s,e.s);x.translate((.5-cx)*S,(.5-cy)*S);pinTrozo(x,t,S);x.restore()}const l=c.toDataURL();cache.set(key,l);onBaked(u,l,key)}).catch(()=>{});return u}
const trozoEn=(pz,u,v)=>{const e=encaja(pz);let m=9,j=0;pz.forEach((q,i)=>{const d=Math.hypot(e.ox+((q.b[0]+q.b[2])/2+q.x)*e.s-u,e.oy+((q.b[1]+q.b[3])/2+q.y)*e.s-v);if(d<m){m=d;j=i}});return j};
