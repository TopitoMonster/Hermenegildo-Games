// La lista del menú. Para añadir un juego: mete su carpeta aquí al lado y copia una ficha.
// gesto (opcional): 'mece' balancea la figura; 'luz' alterna dos fondos. Sin gesto, el rótulo y el fondo se acercan un poco cuando le toca.
// Lo mínimo es: { carpeta:'mi-juego', nombre:'Mi juego', lema:'Carreras', color:'#2a6', fondo:'mi-juego/portada.jpg' }
const JUEGOS = [
  { carpeta: 'sabor-perdido', nombre: 'Sofiane y el caso del sabor perdido', rotulo: '<i>Sofiane</i>y el caso del sabor perdido', lema: 'Cocina y da de comer', color: '#c8503c',
    fondo: ['menu/sof_n.webp', 'menu/sof_open.webp', 'menu/sof_chewy.webp', 'menu/sof_happy.webp', 'menu/sof_wow.webp'],
    pasos: [[0, 4], [420, 1], [800, 2], [1000, 1], [1160, 2], [1360, 3], [2000, 0]], letra: 'color:#fff6e2;text-shadow:0 2px 0 #d8402c,0 4px 0 #d8402c,0 6px 0 #a82a18,0 9px 14px #0008;transform:rotate(-3deg);transform-origin:0 50%',
    estilo: { tam: '150%', pos: '6% 24%', velo: 'linear-gradient(90deg,#3a1810d0,#3a181000 62%)', posh: '50% 40%' } },
  { carpeta: 'salitre', nombre: 'Salitre', lema: 'Carreras de costa', color: '#0d1322',
    fondo: 'menu/salitre.webp', logo: 'menu/salitre-logo.webp', anchologo: 'min(38%,280px)',
    estilo: { tam: 'cover', pos: '0% 55%', posh: '50% 50%', alta: 'url("menu/salitre-alto.webp")', velo: 'linear-gradient(270deg,#0d1322e6 18%,#0d132200 58%)' } },
  { carpeta: 'escalador', nombre: 'Adrián Peris: escalador de mundos', lema: 'Escala y huye de la cera', color: '#2f7d5c',
    fondo: 'menu/escalador.webp', logo: 'menu/escalador-logo.webp', anchologo: 'min(56%,330px)', gesto: 'mece',
    figuras: [{ img: 'menu/adrian.webp', css: 'left:3%' }], estilo: { alto: '112%', altoh: '96%', pos: '50% 60%', velo: 'linear-gradient(270deg,#0f2a1fd0,#0f2a1f00 66%)' } },
  { carpeta: 'ajedrez', nombre: 'Ajedrez', lema: '1 contra 1 y 4 jugadores', color: '#121029',
    gesto: 'luz', fondo: ['menu/ajedrez.webp', 'menu/ajedrez2.webp'], logo: 'menu/ajedrez-logo.svg', anchologo: 'min(52%,320px)',
    estilo: { tam: '78%', pos: '128% 34%', tamh: 'auto 104%', posh: '56% 0', velo: 'linear-gradient(90deg,#121029 24%,#12102900 46%)' } },
  { carpeta: 'ahork', nombre: 'Ahor-K Fighters', lema: 'Lucha en horizontal', color: '#1a0509',
    fondo: 'menu/ahork.webp', logo: 'menu/ahork-logo.webp', anchologo: 'min(48%,310px)',
    gesto: 'duelo', duelo: { hoja: 'menu/luchas.webp', cuantos: 21, letras: {9: 21, 14: 22, 18: 23}, css: 'left:-3%' }, estilo: { alto: '100%', altoh: '62%', pos: '50% 78%' } },
  { carpeta: 'ceniza-y-carmin', nombre: 'Ceniza y Carmín', lema: 'Detective en la Onda de 1954', color: '#000',
    fondo: ['menu/ceniza0.webp', 'menu/ceniza1.webp', 'menu/ceniza2.webp', 'menu/ceniza3.webp'], logo: 'menu/ceniza-logo.webp', anchologo: 'min(44%,300px,19vh)',
    pasos: [[0, 1], [110, 2], [220, 3], [330, 0], [440, 1], [550, 2], [660, 3], [770, 0], [880, 1], [990, 2], [1100, 3], [1210, 0]],
    estilo: { tam: 'cover', pos: '50% 22%', posh: '63% 0', tamh: 'auto 100%', foco: '64% 40%' } },
];
