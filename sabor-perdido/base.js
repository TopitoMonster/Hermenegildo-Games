// Datos: ingredientes, recetas, letras
const rng=s=>()=>((s=Math.imul(s^s>>>15,s|1),s^=s+Math.imul(s^s>>>7,s|61),(s^s>>>14)>>>0)/4294967296);
const F={tomate:['Tomate','tpofhmjb','#dd3d2a'],
cebolla:['Cebolla','tpofhmjb','#e6cfe0'],
zanahoria:['Zanahoria','tpofhmjb','#ee8424'],
berenjena:['Berenjena','tpofhmjb','#c4ad84'],
calabacin:['Calabacín','tpofhmjb','#b9cf7e'],
pimiento:['Pimiento','tpofhmjb','#d4301f'],
patata:['Patata','tpofhmjb','#ecd08a'],
pepino:['Pepino','tmb','#b7d99a'],
cordero:['Cordero','tpofhj','#a65b4b'],
ternera:['Ternera','tpofhj','#8f4536'],
pollo:['Pollo','tpofhj','#dcb48c'],
kefta:['Kefta','pofhj','#7d4030'],
merguez:['Merguez','tpofhj','#9c2f20'],
pescado:['Pescado','tpofhj','#e3d8c4'],
sardina:['Sardinas','pofhj','#aab8bd'],
huevo:['Huevos','pofhj','#ffd45a'],
garbanzos:['Garbanzos','ofhmbj','#dfbb6f'],
lentejas:['Lentejas','ombj','#96612f'],
habas:['Habas','ofmbj','#9cb765'],
semola:['Sémola','oj','#f2d27a'],
arroz:['Arroz','oj','#f4efe2'],
bulgur:['Bulgur','oj','#c99a5b'],
fideos:['Fideos','ofj','#f0d28c'],
aceitunas:['Aceitunas','tmjo','#6e7a34'],
pita:['Pan pita','tphf','#e6c08a'],
filo:['Masa filo','thf','#f3deb2'],
masa:['Masa de pan','phf','#f3e3c0'],
nueces:['Nueces','tphmb','#a87443'],
pistachos:['Pistachos','tphmb','#8db04a'],
almendras:['Almendras','tphmbj','#d9b27a'],
miel:['Miel','','#f0a01c'],
te:['Té verde','o','#8a7a24'],
datiles:['Dátiles','tphmbj','#6b3a1e'],
higos:['Higos','tphmbj','#8f3a55'],
granada:['Granada','bmjt','#b8193a'],
naranja:['Naranja','bmtj','#f39320'],
limon:['Limón','tphmbj','#f2dc58'],
menta:['Menta','tmb','#4fae57'],
perejil:['Perejil','tmb','#3f9a45'],
sandia:['Sandía','tbmp','#e8394a'],
comino:['Comino','','#b5823b'],
pimenton:['Pimentón','','#b8321c'],
tahini:['Tahini','','#e2cb95'],
harissa:['Harissa','','#d9261a'],
azafran:['Azafrán','','#f2901a'],
canela:['Canela','','#9a5226'],
zaatar:['Zaatar','','#6f8a3a'],
sumac:['Sumac','','#8c1f36'],
calabaza:['Calabaza','tpofhmjbw','#e8892a'],
alcachofa:['Alcachofa','ofpjtw','#8ea35a'],
espinaca:['Espinacas','otjbw','#3f8a3c'],
ajo:['Ajo','tpofhmjw','#efe6d0'],
col:['Col','otjw','#a9cc7a'],
judias:['Judías verdes','ofjtw','#5da046'],
remolacha:['Remolacha','ohtmbjw','#8c1a4a'],
okra:['Okra','ofjtw','#6fa548'],
pasas:['Pasas','tmjb','#5a2c22'],
azahar:['Azahar','','#9fd4e8'],
sesamo:['Sésamo','','#ecd9a6'],
coco:['Coco','tbmc','#f4efe6'],
chocolate:['Chocolate','thb','#5a2e18'],
azucar:['Azúcar','','#ffffff'],
orejones:['Orejones','tmjb','#ee9430'],
jengibre:['Jengibre','tomjbw','#e0bd7a'],
uva:['Uvas','bctm','#7a3aa0'],
melocoton:['Melocotón','bctjph','#f6a05a'],
platano:['Plátano','bctfhp','#f4d654'],
mango:['Mango','bctm','#f7a92c'],
melon:['Melón','bct','#c9e08a'],
fresa:['Fresas','bctm','#e0304a'],
manzana:['Manzana','bctjhm','#d8412c'],
cereza:['Cerezas','bctm','#a8122c']};
const TAB=[['Huerta','tomate cebolla zanahoria berenjena calabacin pimiento patata pepino'],['Carne','cordero ternera pollo kefta merguez pescado sardina huevo'],['Grano','garbanzos lentejas habas semola arroz bulgur fideos aceitunas'],['Fruta','datiles higos granada naranja limon sandia menta perejil'],['Pan','pita masa filo nueces pistachos almendras miel te'],['Especias','comino harissa azafran canela pimenton zaatar sumac tahini']].map(([n,s])=>[n,s.split(' ')]);
const SP='comino harissa azafran canela pimenton zaatar sumac'.split(' ');
for(const i of'datiles higos granada naranja limon sandia menta'.split(' '))F[i][1]+='c';
for(const i of'tomate cebolla zanahoria berenjena calabacin pimiento patata cordero ternera pollo kefta merguez pescado sardina huevo garbanzos habas arroz fideos nueces almendras pistachos'.split(' '))F[i][1]+='w';
F.semola[1]+='h';SP.push('sesamo','azucar');
TAB.splice(1,0,['Verde','calabaza alcachofa espinaca ajo col judias remolacha okra'.split(' ')]);
TAB.splice(5,0,['Frutas','uva melocoton platano mango melon fresa manzana cereza'.split(' ')]);
TAB.splice(7,0,['Dulce','pasas orejones coco chocolate azucar azahar sesamo jengibre'.split(' ')]);TAB[4][0]='Fresco';
const D={falafel:['Falafel','Garbanzos al mortero y luego a la freidora.','Crujiente por fuera, tierno por dentro. Sin coartada.'],
hummus:['Hummus','Garbanzos a la olla y luego al mortero. En el plato, tahini.','Suave como un saxo a medianoche.'],
mutabal:['Mutabal','Berenjena a la parrilla y luego al mortero. En el plato, tahini.','Ahumado y profundo. Sabe a callejón con buena música.'],
shawarma:['Shawarma','Cordero, ternera o pollo a la parrilla y cortado. Con pan pita y tomate o cebolla.','Envuelto para llevar. La calle en una mano.'],
cuscus:['Cuscús','Sémola a la olla, más zanahoria y cordero, ternera o pollo cocinados.','Una montaña de grano dorado. Aquí come toda la escalera.'],
kefta:['Brochetas de kefta','Kefta a la parrilla, cebolla y comino.','Humo, comino y brasas. Se come de pie.'],
tajin:['Tajín de pollo','Pollo al tajín, con limón y aceitunas.','Se levanta la tapa y se calla la ciudad entera.'],
shakshuka:['Shakshuka','Tomate y pimiento cocinados, y un huevo cocinado.','Roja, burbujeante, con el amanecer en el centro.'],
fattoush:['Fattoush','Pan pita tostado (horno, parrilla o freidora), tomate, pepino y sumac.','Cruje como hojas secas bajo una gabardina.'],
tabule:['Tabulé','Bulgur a la olla, tomate, perejil y limón.','Verde y afilado. Un respiro entre dos sombras.'],
manakish:['Manakish','Masa de pan al horno y zaatar por encima.','Pan caliente y tomillo. Mejor que un informante.'],
mujaddara:['Mujaddara','Lentejas y arroz a la olla, con cebolla frita.','Humilde, oscura y con final crujiente.'],
harira:['Harira','Tomate, garbanzos y lentejas, todo a la olla.','Calienta hasta la gabardina.'],
kabsa:['Kabsa','Arroz a la olla, pollo al horno y azafrán.','Azafrán en el aire. Huele desde la otra estación.'],
pastela:['Pastela','Masa filo al horno, pollo cocinado, almendras y canela.','Dulce y salada. Doble vida, como todos aquí.'],
baklava:['Baklava','Masa filo al horno, nueces cortadas o majadas y miel.','Capas y más capas. Gran giro final.'],
sfenj:['Sfenj','Masa de pan a la freidora y un chorro de miel.','Rosquillas de barrio. Prueba número uno: ya no quedan.'],
temenia:['Té con menta','Té verde a la olla y menta en el plato.','Servido desde lo alto. Así se piensa mejor.'],
zaalouk:['Zaalouk','Berenjena al horno, tomate a la olla y ajo.','Berenjena que habla bajito y lo cuenta todo.'],
bamia:['Bamia','Okra y tomate a la olla, con cordero o ternera cocinados.','Guiso de portal: se huele tres pisos más arriba.'],
mahshi:['Mahshi de col','Col y arroz a la olla, y tomate.','Paquetitos bien cerrados. Aquí nadie canta.'],
fatayer:['Fatayer','Masa de pan al horno, espinacas cocinadas y cebolla.','Triángulos perfectos. El único misterio es cuántos quedan.'],
chermula:['Sardinas a la chermula','Sardinas a la parrilla, perejil, ajo y limón.','El gato ha pedido cita con el chef.'],
ful:['Ful medames','Habas a la olla, ajo y comino.','Desayuno de los que madrugan y de los que no han dormido.'],
koshari:['Koshari','Lentejas, arroz y fideos, todo a la olla.','Todo mezclado y todo en su sitio, como un buen sampleo.'],
maqluba:['Maqluba','Arroz a la olla, berenjena frita y pollo cocinado.','Se le da la vuelta a la olla y al caso.'],
lahmacun:['Lahmacun','Masa de pan al horno, kefta cocinada y tomate.','Fina, picante y enrollable. Llega antes que las noticias.'],
batata:['Batata harra','Patata a la freidora, ajo y harissa.','Pica, cruje y se acaba. En ese orden.'],
muhammara:['Muhammara','Pimiento a la parrilla y al mortero, con nueces.','Roja como un titular de última hora.'],
calabajin:['Tajín de calabaza','Calabaza al tajín, pasas y canela.','Dulce, lento y con especias. Una balada.'],
sayadieh:['Sayadieh','Pescado cocinado, arroz a la olla y cebolla frita.','Arroz de marineros. Atraca directo en el estómago.'],
bocata:['Bocata de merguez','Merguez a la parrilla, pan pita y patata frita.','Última parada de la noche. Siempre abierta.'],
basbousa:['Basbousa','Sémola al horno, almendras y miel.','Rombos dorados. Geometría al servicio del azúcar.'],
maamoul:['Maamoul','Masa de pan al horno, dátiles y pistachos.','Galletas de fiesta. El molde es la huella dactilar.'],
halva:['Halva','Tahini, azúcar y pistachos.','Se deshace en la boca, como una coartada mala.'],
naranjas:['Naranjas al azahar','Naranja cortada, canela y agua de azahar.','Postre limpio, final feliz.']};
const NEED={falafel:'garbanzos.m.f',hummus:'garbanzos.o.m tahini',mutabal:'berenjena.p.m tahini',shawarma:'cordero.p.t pita tomate',cuscus:'semola.o zanahoria.o ternera.p',kefta:'kefta.p cebolla comino',tajin:'pollo.j limon aceitunas',shakshuka:'tomate.o pimiento.p huevo.f',fattoush:'pita.h tomate pepino sumac',tabule:'bulgur.o tomate perejil limon',manakish:'masa.h zaatar',mujaddara:'lentejas.o arroz.o cebolla.f',harira:'tomate.o garbanzos.o lentejas.o',kabsa:'arroz.o pollo.h azafran',pastela:'filo.h pollo.o almendras canela',baklava:'filo.h nueces.t miel',sfenj:'masa.f miel',temenia:'te.o menta',
zaalouk:'berenjena.h tomate.o ajo',bamia:'okra.o tomate.o cordero.p',mahshi:'col.o arroz.o tomate',fatayer:'masa.h espinaca.o cebolla',chermula:'sardina.p perejil ajo limon',ful:'habas.o ajo comino',koshari:'lentejas.o arroz.o fideos.o',maqluba:'arroz.o berenjena.f pollo.h',lahmacun:'masa.h kefta.p tomate',batata:'patata.f ajo harissa',muhammara:'pimiento.p.m nueces',calabajin:'calabaza.j pasas canela',sayadieh:'pescado.p arroz.o cebolla.f',bocata:'merguez.p pita patata.f',basbousa:'semola.h almendras miel',maamoul:'masa.h datiles pistachos',halva:'tahini azucar pistachos',naranjas:'naranja.t canela azahar'};

const LT={R:'M8 0L70 0Q98 6 94 38Q92 60 74 68L108 126L66 132L46 84L44 128L4 132ZM42 28L58 27Q64 38 57 48L42 50Z',I:'M4 0L56-4L52 26L46 28L42 100L56 104L54 130L0 132L2 104L12 100L16 28L2 27Z',C:'M94 8L86 44Q58 26 47 58Q44 96 62 98Q78 98 88 84L102 112Q70 138 42 128Q4 114 6 62Q12 0 60-2Q82-2 94 8Z',O:'M52-4Q104-4 104 62Q100 130 50 132Q2 130 4 64Q6-2 52-4ZM52 34Q38 36 38 66Q40 96 52 96Q66 94 66 62Q64 34 52 34Z',F:'M6 0L96-8L88 28L46 31L45 50L82 46L75 78L45 81L48 128L4 134Z',L:'M8-2L50-6L44 92L96 86L92 124L2 132Z',W:'M-2 0L32-4L40 66L54 18L72 18L84 68L92-4L126-2L104 130L74 132L63 88L52 132L20 130Z',J:'M38-2L96-8L84 96Q78 134 40 132Q4 130 0 88L34 80Q38 98 46 94Q50 90 50 30L34 31Z',A:'M34-4L76-4L110 128L68 132L63 106L46 106L42 132L-2 128ZM54 34L62 78L46 78Z',Z:'M6 0L100-6L94 28L50 92L102 86L96 126L-2 134L6 100L50 34L8 37Z'};
const ICO={corona:'M0 70L-6 14L24 42L44-4L64 42L96 12L88 72Q44 84 0 70Z',llama:'M46-6Q86 26 90 62Q88 102 46 104Q2 102 2 62Q6 40 20 24Q26 42 34 46Q48 28 46-6Z',nota:'M34 2L98-10L96 72Q88 94 66 86Q58 66 80 62L82 24L50 32L48 88Q38 108 16 100Q8 80 32 76Z',tetera:'M26 34Q48 6 80 34Q104 64 88 100H22Q4 66 26 34ZM22 86Q-6 70-14 36L2 34Q8 56 24 62ZM88 44Q122 42 114 74Q108 90 90 88L92 76Q104 70 100 58L90 60ZM46 14Q42 2 53-2Q64 2 60 14Z',radio:'M-6 26H20V8H106V26H130V92H-6ZM30 18V26H96V18ZM30 58A19 19 0 1 0 30 59ZM112 58A19 19 0 1 0 112 59Z',lata:'M22 28H74V104H22ZM30 10H66V28H30ZM38-6H58V10H38Z'};
const PAL=[['#ff2e7e','#ffb02e'],['#ffd02e','#ff6a1f'],['#12c2b0','#3aa0ff'],['#ff6a1f','#ff2e7e'],['#a8dc3a','#12c2b0'],['#c35bff','#ff2e7e']];
const SPOT=[[96,196,1.12,-6],[232,186,1.08,3],[566,190,1.08,-4],[694,190,1.12,6],[196,66,.78,-8],[610,56,.82,8]],XIC=[['corona','llama'],['nota','lata'],['tetera','radio']];
Object.assign(LT,{B:'M4 0L66-4Q98 4 92 36Q90 52 78 60Q104 70 100 98Q94 130 62 130L6 134ZM42 24L42 48Q62 50 60 36Q58 24 42 24ZM42 74V104Q68 106 66 88Q64 74 42 74Z',E:'M6 0L94-8L90 28L46 30V50L82 46L78 78L46 80V98L96 92L92 126L4 134Z',T:'M-2 0L102-8L98 30L72 30L70 130L30 134L34 32L0 34Z',U:'M4 0L42-4L42 78Q44 98 54 96Q64 94 62 76L60-4L98-6L100 82Q96 134 50 134Q6 132 4 86Z',N:'M4 0L42-4L66 60V-4L102-6L98 130L62 132L38 66L40 130L2 134Z',M:'M-6 0L30-4L50 50L72-6L112-4L110 130L74 132L74 64L54 104L40 104L30 68V132L-8 134Z'});
Object.assign(ICO,{luna:'M56-6Q14 6 14 50Q16 98 66 102Q34 84 34 48Q34 14 56-6Z',cesta:'M2 40H98L86 102H14ZM14 38Q20-4 50-4T86 38H72Q68 14 50 14T28 38Z',micro:'M30 4Q50-10 70 4V52Q50 66 30 52ZM14 38H26Q26 72 50 72T74 38H86Q86 82 56 86V96H76V106H24V96H44V86Q14 82 14 38Z',vinilo:'M50-4A54 54 0 1 0 51-4ZM50 34A16 16 0 1 1 49 34Z',ancla:'M42 26A16 16 0 1 1 58 26V34H78V48H58V84Q78 80 82 62L72 60L92 42L104 66L94 64Q86 104 50 106Q14 104 6 64L-4 66L8 42L28 60L18 62Q22 80 42 84V48H22V34H42Z',barco:'M46-4H56V20L92 50H56V60H104L88 98H14L-4 60H46Z'});
XIC.push(['luna','cesta'],['vinilo','micro'],['barco','ancla']);
const ST={t:['Tabla',0,0,[56,66,54]],p:['Parrilla',0,0,[60,58,50]],o:['Olla',0,0,[60,43,50]],f:['Freidora',0,0,[60,48,48]],h:['Horno',0,0,[60,72,42]],m:['Mortero',0,0,[60,50,48]],b:['Batidora',0,0,[60,70,40]],j:['Tajín',0,0,[60,72,50]],w:['Wok',0,0,[60,48,50]],c:['Polos',0,0,[60,80,42]]};
const PL=[{n:'El callejón',w:'RICO'},{n:'La azotea',w:'FLOW'},{n:'El metro',w:'JAZZ'},{n:'El mercado nocturno',w:'LUNA'},{n:'El estudio',w:'BEAT'},{n:'El puerto',w:'BOOM'}];
const FIT=[["Gabardina"], ["Bomber"], ["Sudadera"], ["Chándal retro"], ["Traje a rayas"], ["Plumas"], ["Vaquera"], ["Baloncesto"], ["Chaqueta de chef"], ["Impermeable"], ["Franela"], ["Estrellas"]];
const GL=[["Pasta negra"],["Redondas"],["De sol"],["Aviador"],["Sin gafas"],["Carey"],["Corazones"],["3D"],["Gafas de ciclista"]];
const AC=[["Cadena de plata"],["Cadena gorda"],["Auriculares al cuello"],["Bufanda"],["Nada"],["Corbata"],["Pajarita"],["Medalla de campeón"],["Cámara de fotos"],["Collar de luces"]];
const KP=[['Azul y blanca','#2450bd','#f3f1ea','#2450bd'],['Terciopelo negro','#40405a','#40405a','#40405a'],['Punto blanco','#ece9df','#ece9df','#b9b4a6'],['Granate','#7a1a2c','#a8324a','#f2d9a0'],['Verde bosque','#1f5a45','#e8e2cf','#1f5a45'],['Tag de grafiti','#17171a','#17171a','spray'],['Naranja y negra','#e86a1a','#17171a','#e86a1a'],['Burdeos lisa','#5a1424','#5a1424','#5a1424'],['Celeste','#7ab4dc','#f3f1ea','#7ab4dc'],['Mostaza','#d8a02c','#5a3a14','#d8a02c'],['Rosa de noche','#d8487e','#26262b','#d8487e'],['Oro','#c8922c','#f0d27a','#f0d27a']];
const VAJ=[["Loza blanca"],["Azul de Fez"],["Negra mate"],["Pintada"],["Barro"],["Granada"],["Zigzag"],["Galaxia"],["Oro"]];
const BK='#0b0b0d';
const HAIR=[['Negro',BK,0],['Castaño','#3a2012','#a06a3a'],['Puntas azules',BK,'#2f8fff'],['Fuego','#5a120a','#ff6a1f'],['Platino','#a9a49a','#fff'],['Rosa neón','#6a1040','#ff6ab0']];
const BAR=[["Punto rojo"],["Punto verde"],["Marinera"],["Azulejo"],["Lunares"],["Neón"]];
const CATS=[['Hollín','#3d3d45','#ffd02e',0],['Naranja','#d8782a','#8adc5a',1],['Nieve','#e4e2dc','#3aa0ff',0],['Atigrado','#8b8478','#ffd02e',1],['Azul ruso','#6a7a90','#a8dc3a',0]];
const LUZ=[['Blanca','#fff6dc','#0000'],['Ámbar','#ffb02e','#5a340a26'],['Azul noche','#8ac4ff','#0a2a5a30'],['Rojo de revelado','#ff5a4a','#5a0a0a30'],['Verde neón','#8affb0','#0a4a2a28']];
const EFE=[['Clásico','chn'],['Estrellas','s'],['Corazones','h'],['Notas','n'],['Confeti','c'],['Gotas','d']];
const pic=(u,a='')=>`<img src="${u}" alt="" draggable="false" ${a}>`;
// ---------- libertad total: todo se puede meter en todo, y a veces sale una guarrada ----------
const RICO=new Set('espinaca.m miel.m azucar.m tahini.m azucar.p azucar.f azucar.h azucar.w azucar.o azucar.c chocolate.f chocolate.o datiles.f pasas.f pasas.c orejones.c miel.h miel.o miel.b miel.c azahar.b azahar.c tahini.b tahini.c te.c pita.w pita.j filo.p coco.h coco.p coco.w chocolate.c'.split(' '));
// Mezclas: it.mz son los otros ingredientes e it.mh lo que se le había hecho a cada uno ('q' = venía quemado)
const CARNE='cordero ternera pollo kefta merguez pescado sardina huevo'.split(' '),FRUTA='higos granada naranja sandia uva melocoton platano mango melon fresa manzana cereza chocolate'.split(' '),FUERTE='cebolla ajo pimiento berenjena patata col judias okra alcachofa lentejas aceitunas comino harissa pimenton'.split(' ');
const partes=i=>[[i.id,(i.has||[]).join('')],...(i.mz||[]).map((z,n)=>[z,(i.mh||[])[n]||''])];
// pasos que no tienen ni pies ni cabeza: ese ingrediente ahí no pinta nada, o venía ya batido o helado
const rarosDe=(id,h,mix)=>{const b=h.indexOf('b'),c=h.indexOf('c'),f=F[id];return h.filter((k,i)=>!'txq'.includes(k)&&(mix&&'mb'.includes(k)?CARNE.includes(id)||k=='b'&&'pita masa filo fideos arroz'.includes(id):!f[1].includes(k)&&!RICO.has(id+'.'+k)||b>=0&&i>b&&!'cbm'.includes(k)||b>=0&&i>b&&k=='m'&&!mix||c>=0&&i>c&&!'bm'.includes(k)))};
const raros=it=>rarosDe(it.id,it.has||[],!!it.mz);
const choca=it=>{const l=[it.id,...(it.mz||[])];return l.some(i=>FRUTA.includes(i))&&l.some(i=>CARNE.includes(i)||FUERTE.includes(i))};
const asco=it=>!it.d&&(raros(it).length>0||!!it.mz&&(choca(it)||partes(it).slice(1).some(([z,h])=>h.includes('q')||rarosDe(z,[...h],1).length>0)));
// de 1 (mala cara) a 3 (catástrofe)
const maldad=it=>{if(!asco(it))return 0;const p=partes(it);let s=0;for(const[z,h]of p){const r=rarosDe(z,[...h],!!it.mz);s+=r.length*.8;if(CARNE.includes(z)&&r.some(k=>'bcm'.includes(k)))s+=.7;if(h.includes('q'))s+=.5}if(it.mz&&choca(it))s+=p.some(([z])=>CARNE.includes(z))&&p.some(([z])=>FRUTA.includes(z))?2.4:1.1+(p.length>3?.7:0);if((it.has||[]).length>2)s+=.5;if(it.burnt)s+=.6;return s<=1?1:s<=2.3?2:3};
const ultimo=(h,s)=>{for(let i=h.length-1;i>=0;i--)if(s.includes(h[i]))return i;return-1};
// ¿se ven los trozos? Solo si después de cortar no se ha batido, helado, machacado ni mezclado
const trocea=it=>{const h=it.has||[];return ultimo(h,'bcmx')<=h.lastIndexOf('t')&&h.includes('t')};
const mediaC=l=>{let r=0,g=0,b=0;for(const c of l){const n=parseInt(c.slice(1,7),16);r+=n>>16;g+=n>>8&255;b+=n&255}const q=l.length,f=v=>Math.round(v/q).toString(16).padStart(2,'0');return'#'+f(r)+f(g)+f(b)};
// al mezclar, los colores se apagan: se les devuelve la viveza
const viva=(c,k=1.45)=>{const n=parseInt(c.slice(1,7),16),v=[n>>16,n>>8&255,n&255],m=v[0]*.3+v[1]*.55+v[2]*.15;return'#'+v.map(x=>Math.max(0,Math.min(255,Math.round(m+(x-m)*k+6))).toString(16).padStart(2,'0')).join('')};
const colorDe=it=>{const l=[it.id,...(it.mz||[])].map(i=>F[i][2]),c=l.length>1?viva(mediaC(l)):l[0];return asco(it)?mediaC([c,c,'#7a8a1c']):c};
// junta varios en uno solo; k es lo que se les hace a todos a la vez
function junta(l,k){const b=l.find(i=>!i.burnt&&!i.sp)||l.find(i=>!i.sp)||l[0],o={...b,has:[...(b.has||[])],mz:[],mh:[],sp:0,x:0};for(const i of l)for(const[n,[z,h]]of partes(i).entries()){if(i===b&&!n)continue;o.mz.push(z);o.mh.push(h.replace(k,'')+k+(i.burnt&&!b.burnt?'q':''))}o.mz=o.mz.slice(0,8);o.mh=o.mh.slice(0,8);delete o.pz;delete o.porc;if(k)o.has=o.has.filter(h=>h!=k).concat(k);return o}
const enLista=l=>[...new Set(l)].map(i=>F[i][0].toLowerCase()).join(', ').replace(/, ([^,]*)$/,' y $1');
// cómo se come: vaso, cuchara, tenedor o a mano
const cubierto=it=>{const h=it.has||[],u=ultimo(h,'bcmx'),U=h[u],hot=h.slice(u+1).some(k=>'pofhjw'.includes(k));return it.d?'ten':U=='b'?'vaso':U=='c'?(hot?'cuch':'mano'):'mx'.includes(U||'-')?(hot?'ten':'cuch'):'semola arroz bulgur lentejas miel tahini azucar'.split(' ').includes(it.id)&&!h.some(k=>'fph'.includes(k))||it.sp?'cuch':'ten'};
