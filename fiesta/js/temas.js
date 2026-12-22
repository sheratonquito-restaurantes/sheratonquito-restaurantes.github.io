/* Temáticas de la fiesta: colores, letras, adornos, colores de la ruleta y estilo de música */
'use strict';

const TEMAS = {
  sheraton: {
    nombre: 'Sheraton Quito', emoji: '✨', desc: 'Identidad del hotel: negro, beige y dorado',
    fuenteTitulo: "'Playfair Display', Georgia, serif",
    fondo: 'repeating-conic-gradient(from 0deg at 50% 50%, rgba(201,169,110,.045) 0deg 4deg, transparent 4deg 15deg), radial-gradient(ellipse at 50% 30%, #2a241c 0%, #141210 55%, #0b0a09 100%)',
    fg: '#ede8e2', suave: '#b9b1a5', acento: '#c9a96e', acento2: '#e3cc9c',
    tarjeta: 'rgba(237,232,226,.06)', borde: 'rgba(201,169,110,.45)',
    deco: ['✨', '🥂', '⭐', '✨', '🍾'], decoModo: 'subir', adorno: 'brillos',
    rueda: ['#111111', '#c9a96e', '#2a241c', '#ede8e2', '#1b1916', '#e3cc9c'],
    musica: 'lounge'
  },
  gala: {
    nombre: 'Gala Sheraton', emoji: '🥂', desc: 'Elegante, azul noche y dorado',
    fuenteTitulo: "'Playfair Display', Georgia, serif",
    fondo: 'radial-gradient(ellipse at 50% 0%, #1c3a6e 0%, #0b1d3a 45%, #050b18 100%)',
    fg: '#f7f1e3', suave: '#c9c2b0', acento: '#d4af37', acento2: '#8fb3ff',
    tarjeta: 'rgba(255,255,255,.06)', borde: 'rgba(212,175,55,.35)',
    deco: ['✨', '🥂', '⭐', '✨', '🍾'], decoModo: 'subir', adorno: 'brillos',
    rueda: ['#0f2a55', '#d4af37', '#16386f', '#b8932a', '#1d4687', '#e6c55a'],
    musica: 'lounge'
  },
  oscares: {
    nombre: 'Noche de los Óscares', emoji: '🏆', desc: 'Alfombra roja, negro y oro',
    fuenteTitulo: "'Cinzel', 'Times New Roman', serif",
    fondo: 'radial-gradient(ellipse at 20% -10%, rgba(255,215,120,.35) 0%, transparent 40%), radial-gradient(ellipse at 80% -10%, rgba(255,215,120,.3) 0%, transparent 40%), linear-gradient(180deg, #0a0a0a 0%, #000 70%, #3a0508 100%)',
    fg: '#fbf3d5', suave: '#bfb38a', acento: '#e7c35a', acento2: '#c1121f',
    tarjeta: 'rgba(231,195,90,.07)', borde: 'rgba(231,195,90,.45)',
    deco: ['⭐', '🏆', '🎬', '✨', '🌟'], decoModo: 'subir', adorno: 'focos',
    rueda: ['#141414', '#c9a13b', '#2a2a2a', '#e7c35a', '#7a0c12', '#a8861f'],
    musica: 'orquesta'
  },
  vallenata: {
    nombre: 'Fiesta Vallenata', emoji: '🪗', desc: 'Acordeón, caja y guacharaca',
    fuenteTitulo: "'Bebas Neue', 'Arial Black', sans-serif",
    fondo: 'radial-gradient(circle at 15% 20%, rgba(255,210,63,.35), transparent 35%), radial-gradient(circle at 85% 80%, rgba(230,57,70,.35), transparent 35%), linear-gradient(160deg, #0d2c6b 0%, #0a1f4d 60%, #07163a 100%)',
    fg: '#fffbea', suave: '#d9d2b3', acento: '#ffd23f', acento2: '#e63946',
    tarjeta: 'rgba(255,210,63,.08)', borde: 'rgba(255,210,63,.45)',
    deco: ['🪗', '🎶', '🌴', '🎵', '🥁'], decoModo: 'subir', adorno: 'zigzag',
    rueda: ['#ffd23f', '#0d47a1', '#e63946', '#fff3c4', '#1565c0', '#ff8f00'],
    musica: 'vallenato'
  },
  barrio: {
    nombre: 'Fiesta de Barrio', emoji: '🎈', desc: 'Banderines, colores y cumbia',
    fuenteTitulo: "'Bungee', 'Arial Black', sans-serif",
    fondo: 'linear-gradient(135deg, #ff3d7f 0%, #ff6a3d 45%, #ffb000 100%)',
    fg: '#ffffff', suave: '#fff1d6', acento: '#fff04d', acento2: '#00d9c0',
    tarjeta: 'rgba(0,0,0,.18)', borde: 'rgba(255,255,255,.5)',
    deco: ['🎈', '🎉', '🎊', '🌮', '🎶'], decoModo: 'subir', adorno: 'banderines',
    rueda: ['#00b4d8', '#ffd60a', '#ef476f', '#06d6a0', '#8338ec', '#fb5607'],
    musica: 'cumbia'
  },
  disco: {
    nombre: 'Disco Neón 80s', emoji: '🪩', desc: 'Bola disco, luces y neón',
    fuenteTitulo: "'Monoton', 'Arial Black', sans-serif",
    fondo: 'linear-gradient(transparent 0 calc(100% - 1px), rgba(255,43,214,.25) 0) 0 0/100% 60px, linear-gradient(90deg, transparent 0 calc(100% - 1px), rgba(0,240,255,.18) 0) 0 0/60px 100%, radial-gradient(ellipse at 50% 120%, #ff2bd6 0%, #3b0a7a 35%, #12002b 70%)',
    fg: '#fdf4ff', suave: '#d9b8f0', acento: '#ff2bd6', acento2: '#00f0ff',
    tarjeta: 'rgba(255,43,214,.08)', borde: 'rgba(0,240,255,.5)', neon: true,
    deco: ['🪩', '✨', '🕺', '💃', '🎧'], decoModo: 'subir', adorno: 'luces',
    rueda: ['#ff2bd6', '#1a0440', '#00f0ff', '#3b0a7a', '#ffe600', '#7b2ff7'],
    musica: 'disco'
  },
  navidad: {
    nombre: 'Navidad Mágica', emoji: '🎄', desc: 'Nieve, campanas y luces',
    fuenteTitulo: "'Mountains of Christmas', Georgia, serif",
    fondo: 'radial-gradient(ellipse at 50% 0%, #1d6b4b 0%, #0d3b2a 50%, #06231a 100%)',
    fg: '#fffdf5', suave: '#cfe3d6', acento: '#f4d58d', acento2: '#e8343a',
    tarjeta: 'rgba(255,255,255,.07)', borde: 'rgba(244,213,141,.45)',
    deco: ['❄️', '❅', '❆', '⭐', '🎁'], decoModo: 'caer', adorno: 'luces',
    rueda: ['#b3001b', '#f4d58d', '#0b6e4f', '#fffdf5', '#e8343a', '#145c3e'],
    musica: 'campanas'
  },
  tropical: {
    nombre: 'Noche Tropical', emoji: '🌴', desc: 'Playa, palmeras y calipso',
    fuenteTitulo: "'Pacifico', 'Brush Script MT', cursive",
    fondo: 'linear-gradient(180deg, #ff7e5f 0%, #feb47b 22%, #2bb5b0 55%, #0a6c7a 100%)',
    fg: '#ffffff', suave: '#fff4e0', acento: '#ffd166', acento2: '#ef476f',
    tarjeta: 'rgba(0,40,50,.22)', borde: 'rgba(255,255,255,.5)',
    deco: ['🌴', '🍍', '🌺', '🥥', '🍹'], decoModo: 'subir', adorno: 'ninguno',
    rueda: ['#06d6a0', '#ffd166', '#ef476f', '#118ab2', '#ff9f1c', '#2ec4b6'],
    musica: 'calipso'
  },
  mexicana: {
    nombre: 'Fiesta Mexicana', emoji: '🌵', desc: 'Papel picado y mariachi',
    fuenteTitulo: "'Rye', 'Rockwell', serif",
    fondo: 'radial-gradient(circle at 50% 30%, #d62839 0%, #9e1520 55%, #5e0b12 100%)',
    fg: '#fff8e7', suave: '#ffd9c2', acento: '#ffd60a', acento2: '#2ec4b6',
    tarjeta: 'rgba(0,0,0,.22)', borde: 'rgba(255,214,10,.5)',
    deco: ['🌵', '🎺', '🌶️', '🪅', '💀'], decoModo: 'subir', adorno: 'banderines',
    rueda: ['#ffd60a', '#006d77', '#ff4d6d', '#2ec4b6', '#f77f00', '#7209b7'],
    musica: 'mariachi'
  },
  gatsby: {
    nombre: 'Años 20 · Gatsby', emoji: '🎩', desc: 'Art déco, jazz y charleston',
    fuenteTitulo: "'Limelight', 'Playfair Display', serif",
    fondo: 'repeating-linear-gradient(45deg, rgba(212,175,55,.07) 0 2px, transparent 2px 26px), repeating-linear-gradient(-45deg, rgba(212,175,55,.07) 0 2px, transparent 2px 26px), radial-gradient(ellipse at 50% 30%, #1b2a2a 0%, #0a0a0a 70%)',
    fg: '#f6ecd2', suave: '#c7b98f', acento: '#d4af37', acento2: '#2a9d8f',
    tarjeta: 'rgba(212,175,55,.07)', borde: 'rgba(212,175,55,.55)',
    deco: ['🎩', '🍸', '🎷', '✨', '🪶'], decoModo: 'subir', adorno: 'brillos',
    rueda: ['#0a0a0a', '#d4af37', '#1e3d3a', '#f6ecd2', '#2a9d8f', '#8c6d1f'],
    musica: 'swing'
  },
  carnaval: {
    nombre: 'Carnaval', emoji: '🎭', desc: 'Máscaras, plumas y samba',
    fuenteTitulo: "'Righteous', 'Arial Black', sans-serif",
    fondo: 'linear-gradient(135deg, #5f0f9c 0%, #a3129b 45%, #ff006e 100%)',
    fg: '#ffffff', suave: '#ffd6f2', acento: '#ffbe0b', acento2: '#3affc8',
    tarjeta: 'rgba(0,0,0,.2)', borde: 'rgba(255,190,11,.55)',
    deco: ['🎭', '🎊', '🪇', '🎉', '🦜'], decoModo: 'subir', adorno: 'banderines',
    rueda: ['#ffbe0b', '#3a86ff', '#ff006e', '#3affc8', '#fb5607', '#8338ec'],
    musica: 'samba'
  },
  anionuevo: {
    nombre: 'Año Nuevo', emoji: '🎆', desc: 'Fuegos artificiales y brindis',
    fuenteTitulo: "'Playfair Display', Georgia, serif",
    fondo: 'radial-gradient(circle at 20% 25%, rgba(252,211,77,.18), transparent 25%), radial-gradient(circle at 80% 30%, rgba(147,197,253,.18), transparent 25%), linear-gradient(180deg, #0a0f2c 0%, #121a45 60%, #1e1b4b 100%)',
    fg: '#f8fafc', suave: '#c7cde0', acento: '#fcd34d', acento2: '#c0c7d6',
    tarjeta: 'rgba(255,255,255,.06)', borde: 'rgba(252,211,77,.45)',
    deco: ['🎆', '🥂', '✨', '🎇', '🍾'], decoModo: 'subir', adorno: 'brillos',
    rueda: ['#fcd34d', '#1e1b4b', '#e5e7eb', '#312e81', '#f59e0b', '#64748b'],
    musica: 'pop'
  }
};

/* Estilos de música generada (sin derechos de autor): ritmos de 16 pasos (12 en el vals).
   x = golpe, X = golpe fuerte, . = silencio.
   k bombo · s caja · h platillo · g guacharaca/güiro · c palmas · t tambor · m maraca */
const ESTILOS_MUSICA = {
  lounge:    { bpm: 88, pasos: 16, escala: 'mayor', raiz: 50, prog: [0, 5, 1, 4], septimas: true, swing: 0.3,
               ritmo: { k: 'x.........x.....', h: '..x...x...x...x.' },
               bajo: 'x.......x...o...', lead: 'piano', melodia: 'x.....x...x.x...', pad: true, volLead: 0.5 },
  orquesta:  { bpm: 72, pasos: 16, escala: 'mayor', raiz: 48, prog: [0, 5, 3, 4],
               ritmo: { t: 'X.......x.......' },
               bajo: 'x.......x.......', lead: 'metal', melodia: 'x.......x...x...', pad: true, volLead: 0.45 },
  vallenato: { bpm: 116, pasos: 16, escala: 'mayor', raiz: 55, prog: [0, 3, 4, 0],
               ritmo: { k: 'x.......x.......', t: '....x.x.....x.xx', g: 'x.xxx.xxx.xxx.xx' },
               bajo: 'x...o...x...o...', lead: 'acordeon', melodia: 'x.x.xx.x.x.xx.x.', volLead: 0.42 },
  cumbia:    { bpm: 96, pasos: 16, escala: 'menor', raiz: 57, prog: [0, 3, 4, 0],
               ritmo: { k: 'x.......x.......', g: 'x.xxx.xxx.xxx.xx', t: '...x..x....x..x.', s: '....x.......x...' },
               bajo: 'x..o....x..o....', lead: 'organo', melodia: 'x.x.x...x.x.x...', volLead: 0.4 },
  disco:     { bpm: 120, pasos: 16, escala: 'menor', raiz: 45, prog: [0, 5, 3, 4],
               ritmo: { k: 'x...x...x...x...', c: '....x.......x...', h: '..x...x...x...x.' },
               bajo: 'x.8.x.8.x.8.x.8.', lead: 'sinte', melodia: 'x..x..x.x..x..x.', acordes: '..x...x...x...x.', volLead: 0.35 },
  campanas:  { bpm: 100, pasos: 16, escala: 'mayor', raiz: 60, prog: [0, 3, 4, 0],
               ritmo: { k: 'x.......x.......', m: 'x.x.x.x.x.x.x.x.' },
               bajo: 'x.......o.......', lead: 'campana', melodia: 'x...x...x.x.x...', pad: true, volLead: 0.4 },
  calipso:   { bpm: 108, pasos: 16, escala: 'mayor', raiz: 53, prog: [0, 3, 4, 3],
               ritmo: { k: 'x.....x.x.....x.', s: '....x.......x...', m: 'xxxxxxxxxxxxxxxx' },
               bajo: 'x..o..x.x..o..x.', lead: 'tambor', melodia: 'x.xx.x.xx.x.x.x.', volLead: 0.45 },
  mariachi:  { bpm: 150, pasos: 12, escala: 'mayor', raiz: 55, prog: [0, 4, 4, 0],
               ritmo: { m: '....x...x...' },
               bajo: 'x...........', lead: 'trompeta', melodia: 'x...x.x.x...', acordes: '....x...x...', volLead: 0.4 },
  swing:     { bpm: 138, pasos: 16, escala: 'mayor', raiz: 53, prog: [0, 5, 1, 4], septimas: true, swing: 0.33,
               ritmo: { k: 'x...x...x...x...', s: '....x.......x...', h: 'x...x.x.x...x.x.' },
               bajo: 'x...x...x...x...', caminar: true, lead: 'trompeta', melodia: 'x..x..x...x.x...', acordes: '....x.......x...', volLead: 0.35 },
  samba:     { bpm: 102, pasos: 16, escala: 'mayor', raiz: 57, prog: [0, 4, 0, 4],
               ritmo: { k: 'x.......X.......', t: 'x..x..x...x..x..', m: 'xxxxxxxxxxxxxxxx', s: '..x...x...x.x...' },
               bajo: 'x.....o.x.....o.', lead: 'trompeta', melodia: 'x.x.x..x.x.x.x..', volLead: 0.35 },
  pop:       { bpm: 124, pasos: 16, escala: 'mayor', raiz: 52, prog: [0, 4, 5, 3],
               ritmo: { k: 'x...x...x...x...', c: '....x.......x...', h: '..x...x...x...x.' },
               bajo: '..x...x...x...x.', lead: 'piano', melodia: 'x..x..x...x..x..', pad: true, volLead: 0.4 }
};
