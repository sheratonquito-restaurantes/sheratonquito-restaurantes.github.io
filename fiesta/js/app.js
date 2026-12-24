/* Fiesta Anual · Hotel Sheraton Quito
   Pantalla principal (bienvenida con QR, ruletas, nominaciones) y páginas del celular (registro y voto). */
'use strict';

/* =========================================================
   Utilidades
   ========================================================= */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const azarInt = n => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const nuevoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const nuevoCodigo = () => { const c = 'abcdefghjkmnpqrstuvwxyz23456789'; let s = ''; for (let i = 0; i < 10; i++) s += c[azarInt(c.length)]; return s; };
const normal = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/\s+/g, ' ').trim();
const iniciales = s => String(s || '?').trim().split(/\s+/).slice(0, 2).map(p => p[0] || '').join('').toUpperCase();
const capitalizar = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase()
  .replace(/(^|[\s-])(\p{L})/gu, (m, a, b) => a + b.toUpperCase())
  .replace(/\s(De|Del|La|Las|Los|Y)(?=\s)/g, m => m.toLowerCase());
const Q = new URLSearchParams(location.search);
/* Logos oficiales del hotel: ya están publicados en el sitio del catálogo (misma página web) */
const LOGO_HOTEL = { blanco: '../assets/logos/sheraton-blanco.png', negro: '../assets/logos/sheraton-negro.png' };

const LS = {
  get(k, def) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); if (typeof Nube !== 'undefined') Nube.alGuardar(k); return true; } catch (e) { aviso('No se pudo guardar: la memoria del navegador está llena (usa fotos más pequeñas).', true); return false; } }
};

const IDB = {
  abrir() { return new Promise((ok, mal) => { const r = indexedDB.open('fiesta-anual', 1); r.onupgradeneeded = () => r.result.createObjectStore('archivos'); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }); },
  async poner(k, v) { const db = await this.abrir(); return new Promise((ok, mal) => { const tx = db.transaction('archivos', 'readwrite'); tx.objectStore('archivos').put(v, k); tx.oncomplete = () => ok(); tx.onerror = () => mal(tx.error); }); },
  async leer(k) { const db = await this.abrir(); return new Promise((ok, mal) => { const r = db.transaction('archivos').objectStore('archivos').get(k); r.onsuccess = () => ok(r.result); r.onerror = () => mal(r.error); }); },
  async borrar(k) { const db = await this.abrir(); return new Promise(ok => { const tx = db.transaction('archivos', 'readwrite'); tx.objectStore('archivos').delete(k); tx.oncomplete = () => ok(); }); }
};

function aviso(texto, error = false, ms = 3500) {
  const caja = $('#avisos'); if (!caja) return;
  const d = document.createElement('div'); d.className = 'aviso' + (error ? ' error' : ''); d.textContent = texto;
  caja.append(d); setTimeout(() => d.remove(), ms);
}

function descargar(nombre, contenido, tipo) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([contenido], { type: tipo }));
  a.download = nombre; document.body.append(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
}

/* Reduce una imagen para guardarla en el navegador */
function reducirImagen(archivo, { lado = 360, cuadrada = true, png = false } = {}) {
  return new Promise((ok, mal) => {
    const img = new Image();
    img.onload = () => {
      let w = img.naturalWidth, h = img.naturalHeight, sx = 0, sy = 0, sw = w, sh = h, cw, ch;
      if (cuadrada) { const m = Math.min(w, h); sx = (w - m) / 2; sy = (h - m) / 2; sw = sh = m; cw = ch = Math.min(lado, m); }
      else { const f = Math.min(1, lado / Math.max(w, h)); cw = Math.round(w * f); ch = Math.round(h * f); }
      const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      cv.getContext('2d').drawImage(img, sx, sy, sw, sh, 0, 0, cw, ch);
      URL.revokeObjectURL(img.src);
      ok(png ? cv.toDataURL('image/png') : cv.toDataURL('image/jpeg', 0.84));
    };
    img.onerror = () => mal(new Error('No se pudo leer la imagen'));
    img.src = URL.createObjectURL(archivo);
  });
}

/* =========================================================
   Temática visual
   ========================================================= */
let temaActual = null;
function aplicarTema(id) {
  const t = TEMAS[id] || TEMAS.gala; temaActual = t;
  const r = document.documentElement.style;
  r.setProperty('--fondo', t.fondo); r.setProperty('--fg', t.fg); r.setProperty('--suave', t.suave);
  r.setProperty('--acento', t.acento); r.setProperty('--acento2', t.acento2);
  r.setProperty('--tarjeta', t.tarjeta); r.setProperty('--borde', t.borde);
  r.setProperty('--fuente-titulo', t.fuenteTitulo);
  document.body.classList.toggle('neon', !!t.neon);
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = t.rueda[0];

  // decoración flotante
  const deco = $('#deco'); deco.innerHTML = '';
  const cant = document.body.classList.contains('movil') ? 10 : 22;
  for (let i = 0; i < cant; i++) {
    const s = document.createElement('span');
    s.className = 'flota' + (t.decoModo === 'caer' ? ' caer' : '');
    s.textContent = t.deco[i % t.deco.length];
    s.style.left = (Math.random() * 100) + 'vw';
    s.style.fontSize = (2 + Math.random() * 3.5) + 'vmin';
    s.style.animationDuration = (14 + Math.random() * 18) + 's';
    s.style.animationDelay = (-Math.random() * 30) + 's';
    deco.append(s);
  }
  // adornos especiales
  const ad = $('#adorno'); ad.innerHTML = '';
  if (t.adorno === 'banderines') {
    const b = document.createElement('div'); b.className = 'banderines';
    for (let i = 0; i < 26; i++) { const x = document.createElement('i'); x.style.background = t.rueda[i % t.rueda.length]; x.style.animationDelay = (-i * 0.3) + 's'; b.append(x); }
    ad.append(b);
  } else if (t.adorno === 'zigzag') {
    ad.innerHTML = '<div class="zigzag"></div><div class="zigzag arriba"></div>';
  } else if (t.adorno === 'focos') {
    ad.innerHTML = '<div class="foco" style="left:5vw"></div><div class="foco" style="right:5vw;animation-delay:-4.5s"></div>';
  } else if (t.adorno === 'luces') {
    const b = document.createElement('div'); b.className = 'luces';
    for (let i = 0; i < 30; i++) { const x = document.createElement('i'); const c = t.rueda[i % t.rueda.length]; x.style.background = c; x.style.color = c; x.style.animationDelay = (-Math.random() * 1.4) + 's'; b.append(x); }
    ad.append(b);
  } else if (t.adorno === 'brillos') {
    for (let i = 0; i < 26; i++) { const x = document.createElement('i'); x.className = 'brillo'; x.style.left = Math.random() * 100 + 'vw'; x.style.top = Math.random() * 100 + 'vh'; x.style.animationDelay = (-Math.random() * 2) + 's'; x.style.transform = `scale(${0.4 + Math.random()})`; ad.append(x); }
  }
}

/* =========================================================
   Código QR (librería qrcode-generator; si no carga, imagen de respaldo)
   ========================================================= */
function qrSVG(texto) {
  if (typeof qrcode !== 'function') {
    return `<img alt="Código QR" src="https://api.qrserver.com/v1/create-qr-code/?size=600x600&margin=0&data=${encodeURIComponent(texto)}">`;
  }
  const q = qrcode(0, 'M'); q.addData(texto); q.make();
  const n = q.getModuleCount(); let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (q.isDark(r, c)) d += `M${c},${r}h1v1h-1z`;
  return `<svg viewBox="0 0 ${n} ${n}" shape-rendering="crispEdges" role="img" aria-label="Código QR"><path d="${d}" fill="#111"/></svg>`;
}

/* =========================================================
   Confeti
   ========================================================= */
const Confeti = (() => {
  let cv, cx, piezas = [], anim = null;
  function cuadro() {
    const W = cv.width, H = cv.height; cx.clearRect(0, 0, W, H);
    const ahora = performance.now(); piezas = piezas.filter(p => p.y < H + 40 && ahora - p.nace < p.vida);
    for (const p of piezas) {
      p.vx *= 0.99; p.vy = p.vy * 0.99 + 0.32; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
      cx.save(); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
      if (p.f) { cx.beginPath(); cx.arc(0, 0, p.t / 2, 0, Math.PI * 2); cx.fill(); }
      else cx.fillRect(-p.t / 2, -p.t / 4, p.t, p.t / 2 * Math.abs(Math.cos(p.rot * 2)) + 2);
      cx.restore();
    }
    anim = piezas.length ? requestAnimationFrame(cuadro) : null;
  }
  return {
    lanzar(colores, cantidad = 260) {
      cv = cv || $('#confeti'); if (!cv) return; cx = cx || cv.getContext('2d');
      cv.width = innerWidth; cv.height = innerHeight;
      const W = cv.width, H = cv.height;
      for (let i = 0; i < cantidad; i++) {
        const izq = i % 2 === 0;
        piezas.push({
          x: izq ? -10 : W + 10, y: H * (0.65 + Math.random() * 0.3),
          vx: (izq ? 1 : -1) * (6 + Math.random() * 14), vy: -(12 + Math.random() * 16),
          t: 8 + Math.random() * 10, c: colores[i % colores.length], rot: Math.random() * 6, vr: (Math.random() - .5) * 0.4,
          f: Math.random() < 0.25, vida: 6000, nace: performance.now()
        });
      }
      for (let i = 0; i < cantidad / 2; i++) {
        piezas.push({ x: Math.random() * W, y: -20 - Math.random() * H * 0.4, vx: (Math.random() - .5) * 4, vy: 2 + Math.random() * 3,
          t: 8 + Math.random() * 10, c: colores[i % colores.length], rot: Math.random() * 6, vr: (Math.random() - .5) * 0.3, f: Math.random() < 0.25, vida: 7000, nace: performance.now() });
      }
      if (!anim) anim = requestAnimationFrame(cuadro);
    }
  };
})();
const festejar = () => Confeti.lanzar([...temaActual.rueda, temaActual.acento, '#ffffff']);

/* =========================================================
   Ruleta (dibujada en canvas)
   ========================================================= */
function colorTexto(hex) {
  const h = hex.replace('#', ''); if (h.length < 6) return '#fff';
  const [r, g, b] = [0, 2, 4].map(i => parseInt(h.substr(i, 2), 16) / 255);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 0.6 ? '#141414' : '#ffffff';
}
class Rueda {
  constructor(canvas) {
    this.cv = canvas; this.cx = canvas.getContext('2d'); this.rot = 0; this.items = []; this.luz = 0;
    this.onTick = null; this.logo = null;
    this.ro = new ResizeObserver(() => this.dibujar()); this.ro.observe(canvas);
  }
  poner(items) { this.items = items; this.dibujar(); }
  ponerLogo(src) { if (!src) { this.logo = null; return; } const i = new Image(); i.onload = () => { this.logo = i; this.dibujar(); }; i.src = src; }
  medir() {
    const r = this.cv.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * dpr);
    if (w && this.cv.width !== w) { this.cv.width = w; this.cv.height = w; }
    return w;
  }
  indice() {
    const n = this.items.length; if (!n) return -1;
    const s = 2 * Math.PI / n; let a = (-this.rot) % (2 * Math.PI); if (a < 0) a += 2 * Math.PI;
    return Math.min(n - 1, Math.floor(a / s));
  }
  dibujar() {
    const W = this.medir(); if (!W) return;
    const c = this.cx, t = temaActual, cx = W / 2, cy = W / 2, R = W / 2 * 0.93, n = this.items.length;
    c.clearRect(0, 0, W, W);
    c.beginPath(); c.arc(cx, cy, W / 2 * 0.995, 0, Math.PI * 2); c.fillStyle = t.acento; c.fill();
    c.beginPath(); c.arc(cx, cy, W / 2 * 0.955, 0, Math.PI * 2); c.fillStyle = 'rgba(0,0,0,.35)'; c.fill();
    if (n) {
      const s = 2 * Math.PI / n, pal = t.rueda;
      for (let i = 0; i < n; i++) {
        const a0 = -Math.PI / 2 + this.rot + i * s;
        let col = pal[i % pal.length];
        if (i === n - 1 && n > 1 && (n - 1) % pal.length === 0) col = pal[Math.floor(pal.length / 2)];
        this.items[i]._c = col;
        c.beginPath(); c.moveTo(cx, cy); c.arc(cx, cy, R, a0, a0 + s); c.closePath(); c.fillStyle = col; c.fill();
        if (n <= 150) { c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = Math.max(1, W / 700); c.stroke(); }
      }
      const fs = Math.min(R * 0.075, s * R * 0.62 * 0.75);
      if (fs >= W / 120) {
        c.textAlign = 'right'; c.textBaseline = 'middle';
        c.font = `700 ${fs}px Montserrat, 'Segoe UI', sans-serif`;
        for (let i = 0; i < n; i++) {
          const a = -Math.PI / 2 + this.rot + (i + 0.5) * s;
          c.save(); c.translate(cx, cy); c.rotate(a);
          c.fillStyle = colorTexto(this.items[i]._c);
          let txt = this.items[i].nombre; const max = R * 0.66;
          if (c.measureText(txt).width > max) { while (txt.length > 3 && c.measureText(txt + '…').width > max) txt = txt.slice(0, -1); txt += '…'; }
          c.fillText(txt, R * 0.94, 0); c.restore();
        }
      }
    } else {
      c.beginPath(); c.arc(cx, cy, R, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,.08)'; c.fill();
    }
    // focos del aro
    const nl = 28;
    for (let k = 0; k < nl; k++) {
      const a = k * 2 * Math.PI / nl, x = cx + Math.cos(a) * W / 2 * 0.975, y = cy + Math.sin(a) * W / 2 * 0.975;
      const on = (k + this.luz) % 2 === 0;
      c.beginPath(); c.arc(x, y, W * 0.0085, 0, Math.PI * 2);
      c.fillStyle = on ? '#ffffff' : t.acento2; c.shadowColor = on ? '#fff' : 'transparent'; c.shadowBlur = on ? W * 0.02 : 0; c.fill();
    }
    c.shadowBlur = 0;
    // centro
    const rc = R * 0.17;
    c.beginPath(); c.arc(cx, cy, rc, 0, Math.PI * 2); c.fillStyle = t.acento; c.fill();
    c.lineWidth = W * 0.012; c.strokeStyle = '#fff'; c.stroke();
    if (this.logo) {
      c.save(); c.beginPath(); c.arc(cx, cy, rc * 0.86, 0, Math.PI * 2); c.fillStyle = '#fff'; c.fill(); c.clip();
      const L = this.logo, f = Math.min(rc * 1.5 / L.width, rc * 1.5 / L.height);
      c.drawImage(L, cx - L.width * f / 2, cy - L.height * f / 2, L.width * f, L.height * f); c.restore();
    } else {
      c.font = `${rc * 1.05}px 'Segoe UI Emoji', 'Apple Color Emoji', sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText(t.emoji, cx, cy + rc * 0.06);
    }
  }
  girarA(idx, ms = 7000) {
    return new Promise(listo => {
      const n = this.items.length, s = 2 * Math.PI / n, TAU = 2 * Math.PI;
      const destino = -(idx + 0.15 + Math.random() * 0.7) * s;
      const vueltas = 6 + azarInt(3);
      const k = Math.ceil((this.rot + TAU * vueltas - destino) / TAU);
      const fin = destino + TAU * k, ini = this.rot, t0 = performance.now();
      let ultimo = this.indice();
      const paso = (ahora) => {
        const x = Math.min(1, (ahora - t0) / ms), e = 1 - Math.pow(1 - x, 4);
        this.rot = ini + (fin - ini) * e;
        const i = this.indice();
        if (i !== ultimo) { ultimo = i; this.luz++; this.onTick && this.onTick(i); }
        this.dibujar();
        if (x < 1) requestAnimationFrame(paso);
        else { this.rot = ((this.rot % TAU) + TAU) % TAU; listo(); }
      };
      requestAnimationFrame(paso);
    });
  }
}

/* =========================================================
   Arranque según la dirección
   ========================================================= */
const ES_ADMIN = window.FIESTA_ADMIN === true || /\/admin(\/|\/index\.html)?$/.test(location.pathname);
document.addEventListener('DOMContentLoaded', () => {
  if (Q.has('r')) paginaRegistro();
  else if (Q.has('v')) paginaVoto();
  else if (ES_ADMIN) {
    // Primero solo la portada; el ingreso queda en un botón discreto abajo a la derecha.
    portadaSola();
    const sincronizada = Nube.sincronizarInicio();
    const seguir = () => sincronizada.finally(() => { cerrarPortadaSola(); Acceso.entrar(() => Pantalla.iniciar()); });
    if (Acceso.sesion()) { seguir(); return; }
    const b = document.createElement('button');
    b.className = 'pt-ingresar'; b.textContent = '🔒 Ingresar'; b.title = 'Ingresar a la administración';
    b.onclick = () => { b.disabled = true; seguir(); };
    document.body.append(b);
  }
  else paginaPublica();
});

/* =========================================================
   GUARDADO EN LA NUBE: panel para conectar esta computadora
   ========================================================= */
function respaldoLocal() {
  const cfgL = LS.get('fiesta.config', null);
  return { app: 'fiesta-anual', version: 2, cfg: cfgL, datos: cfgL ? LS.get('fiesta.datos.' + cfgL.codigo, null) : null, usuarios: LS.get('fiesta.usuarios', []) };
}
function panelNube(c) {
  const R = Nube.repo();
  const hayLocal = () => !!(localStorage.getItem('fiesta.config') || localStorage.getItem('fiesta.usuarios'));
  const anioHoy = String(new Date().getFullYear());
  const hacer = async (paso, clave, anio, modo, desde) => {
    try {
      if ((modo === 'bajar' || modo === 'base') && hayLocal()) descargar('fiesta-respaldo-de-esta-computadora.json', JSON.stringify(respaldoLocal(), null, 1), 'application/json');
      paso.innerHTML = '<p class="ayuda">' + ({ solo: 'Conectando…', subir: 'Guardando…', bajar: 'Trayendo la fiesta guardada…', base: 'Preparando el año nuevo…' }[modo]) + '</p>';
      await Nube.conectar(clave, anio, modo, desde, { abrir: true });
      aviso({ solo: 'Listo ✔ Conectado. Ahora crea los usuarios en ⚙️ → Usuarios', subir: 'Listo ✔ Todo quedó guardado', bajar: 'Listo ✔ Se cargó la fiesta guardada', base: `Listo ✔ ${anio} empieza con la base de ${desde}` }[modo]);
      setTimeout(() => location.reload(), 1500);
    } catch (er) { paso.innerHTML = errorNube(er); }
  };
  const errorNube = er => `<p class="ayuda" style="color:#ff8a80;font-weight:600">⚠ ${esc(er.message)}</p>`;
  const opciones = (paso, clave, r) => {
    const anterior = r.anios.filter(a => a < r.anio).pop() || r.anios.filter(a => a !== r.anio).pop();
    let html = `<p class="ayuda">Años guardados: <b>${r.anios.length ? r.anios.map(esc).join(', ') : 'ninguno todavía'}</b>.</p>
      <p class="ayuda">📅 <b>Año abierto para todos:</b> ${r.abierto ? esc(r.abierto) : 'ninguno todavía'}. Solo el Administrador lo elige aquí; todas las computadoras trabajan y guardan en ese año y se cambian solas cuando lo cambias.</p>
      <div class="campo"><label for="nbAnio">Año de la fiesta (opcional: si no lo cambias se usa ${esc(r.anio)})</label>
        <input type="number" class="txt" id="nbAnio" min="2020" max="2100" value="${esc(r.anio)}" style="max-width:140px"></div>`;
    if (!r.vacia) {
      html += `<p class="ayuda">Ya está guardada la fiesta de <b>${esc(r.anio)}</b>.</p>
        <div class="acciones"><button class="bt oro" data-m="bajar">⬇ Usar lo guardado de ${esc(r.anio)}${hayLocal() ? ' (antes se descarga una copia de esta computadora)' : ''}</button>
        ${hayLocal() ? '<button class="bt rojo" data-m="subir">⬆ Reemplazar con lo de esta computadora</button>' : ''}</div>`;
    } else {
      html += `<p class="ayuda">Todavía no hay nada guardado para <b>${esc(r.anio)}</b>.</p>
        <p class="ayuda"><b>✔ Solo conectar</b>: esta computadora queda conectada sin subir nada. Después creas los usuarios (⚙️ → Usuarios) y
        quien preparó la fiesta entra con <b>su usuario y contraseña</b> en su computadora: la página sube sola lo que preparó.</p><div class="acciones">
        <button class="bt oro" data-m="solo">✔ Solo conectar (no subir nada)</button>
        ${hayLocal() ? `<button class="bt" data-m="subir">⬆ Subir lo de esta computadora</button>` : ''}
        ${anterior ? `<button class="bt ${hayLocal() ? '' : 'oro'}" data-m="base" data-desde="${esc(anterior)}">📋 Empezar ${esc(r.anio)} con la base de ${esc(anterior)}</button>` : ''}
        </div>`;
    }
    paso.innerHTML = html;
    $('#nbAnio', paso).onchange = async e => {
      const a = String(e.target.value).trim(); if (!/^\d{4}$/.test(a)) return;
      paso.innerHTML = '<p class="ayuda">Revisando…</p>';
      try { opciones(paso, clave, await Nube.revisar(clave, a)); } catch (er) { paso.innerHTML = ''; aviso(er.message, true); }
    };
    paso.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
      const m = b.dataset.m, anio = r.anio;
      if (m === 'subir' && !r.vacia && !confirm(`Se reemplazará lo guardado de ${anio} por lo de esta computadora (los registros y votos se suman). ¿Continuar?`)) return;
      hacer(paso, clave, anio, m, b.dataset.desde);
    });
  };
  const pintar = () => {
    if (Nube.activa()) {
      const e = Nube.estado(), ult = Nube.ultimoGuardado();
      c.innerHTML = `<p class="etiqueta-ok">✔ Esta computadora guarda todo, en la fiesta de <b>${esc(Nube.anio())}</b> (año abierto para todos).</p>
        ${Nube.esperandoFiesta() ? `<p class="ayuda">⏳ Todavía nadie subió la fiesta de ${esc(Nube.anio())}. Crea los usuarios en ⚙️ → Usuarios; quien la preparó entra con su usuario y contraseña en su computadora y se sube sola. Aquí aparecerá automáticamente. (Los usuarios ya se guardan.)</p>` : ''}
        <p class="ayuda">Se guarda solo unos segundos después de cada cambio, y también con el botón 💾 de la barra de abajo (o Ctrl+S).
        ${ult ? 'Último guardado: ' + new Date(ult).toLocaleString('es-EC') + '.' : ''} ${e === 'error' ? '<br><b style="color:#ff8a80">⚠ ' + esc(Nube.error()) + '</b>' : ''}</p>
        <div class="acciones"><button class="bt oro" id="nbSubir">💾 Guardar ahora</button>
          <button class="bt" id="nbAnio">📅 Cambiar de año / año nuevo</button>
          <button class="bt rojo" id="nbDesc">Desconectar esta computadora</button></div><div id="nbPaso"></div>`;
      $('#nbSubir', c).onclick = async () => { const ok = await Nube.subirAhora(); aviso(ok ? 'Guardado ✔' : 'No se pudo guardar: ' + Nube.error(), !ok); pintar(); };
      $('#nbAnio', c).onclick = async () => {
        const paso = $('#nbPaso', c), clave = JSON.parse(localStorage.getItem('fiesta.nube') || '{}').clave;
        if (Nube.sinGuardar()) { const ok = await Nube.subirAhora(); if (!ok) { aviso('Primero hay que guardar los cambios pendientes', true); return; } }
        paso.innerHTML = '<p class="ayuda">Revisando…</p>';
        try { const sig = String(Math.max(Number(Nube.anio()) + 1, Number(anioHoy))); opciones(paso, clave, await Nube.revisar(clave, sig)); }
        catch (er) { paso.innerHTML = ''; aviso(er.message, true); }
      };
      $('#nbDesc', c).onclick = () => {
        if (!confirm('¿Desconectar esta computadora del guardado? Lo que ya está guardado NO se borra.')) return;
        Nube.desconectar(); pintar();
      };
      return;
    }
    c.innerHTML = `<div class="campo"><label for="nbClave">Clave de guardado (la misma en todas las computadoras, mínimo 10 caracteres)</label>
        <input type="password" class="txt" id="nbClave" autocomplete="off"></div>
      <div class="acciones"><button class="bt oro" id="nbCon">💾 Conectar</button></div>
      <div id="nbPaso"></div>`;
    $('#nbCon', c).onclick = async () => {
      const clave = $('#nbClave', c).value, paso = $('#nbPaso', c);
      paso.innerHTML = '<p class="ayuda">Revisando…</p>';
      let r; try { r = await Nube.revisar(clave, anioHoy); } catch (er) { paso.innerHTML = errorNube(er); return; }
      if (!r.primeraVez) { opciones(paso, clave, r); return; }
      paso.innerHTML = `<p class="ayuda"><b>Primera vez:</b> hace falta el permiso de guardado (token) para que la página pueda guardar.
        Se pega una sola vez: queda guardado cifrado. Después, en cualquier computadora basta con entrar con usuario y contraseña.
        Cómo crearlo: ver la guía (LEEME.md).</p>
        <div class="campo"><label for="nbTok">Permiso de guardado (token, empieza con github_pat_)</label>
          <input type="password" class="txt" id="nbTok" autocomplete="off"></div>
        <div class="acciones"><button class="bt oro" id="nbConf">✔ Configurar el guardado</button></div><div id="nbPaso2"></div>`;
      $('#nbConf', paso).onclick = async () => {
        const p2 = $('#nbPaso2', paso); p2.innerHTML = '<p class="ayuda">Probando el permiso…</p>';
        try { await Nube.configurar(clave, $('#nbTok', paso).value); $('#nbTok', paso).value = '';
          p2.innerHTML = '<p class="etiqueta-ok">✔ Permiso aceptado. Último paso: elige qué guardar 👇</p><div id="nbPaso3"></div>';
          opciones($('#nbPaso3', p2), clave, await Nube.revisar(clave, anioHoy)); }
        catch (er) { p2.innerHTML = errorNube(er); }
      };
    };
  };
  pintar();
}

/* =========================================================
   ACCESO: usuarios con contraseña (Administrador / Operador), guardados cifrados en este navegador
   ========================================================= */
const Acceso = (() => {
  const CLAVE_U = 'fiesta.usuarios', CLAVE_S = 'fiesta.sesion';
  const ROLES = { admin: 'Administrador', operador: 'Operador' };
  const hex = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  async function derivar(clave, salHex) {
    const sal = new Uint8Array(salHex.match(/../g).map(h => parseInt(h, 16)));
    const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(clave), 'PBKDF2', false, ['deriveBits']);
    return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 210000 }, k, 256));
  }
  const norm = u => String(u || '').trim().toLowerCase();
  const usuarios = () => { const l = LS.get(CLAVE_U, []); return Array.isArray(l) ? l : []; };
  const guardar = l => LS.set(CLAVE_U, l);

  function validar({ nombre, usuario, clave, rol }) {
    if (String(nombre || '').trim().length < 2) throw new Error('Escribe el nombre de la persona');
    if (!/^[^\s]{3,60}$/.test(norm(usuario))) throw new Error('El usuario o correo debe tener al menos 3 caracteres y sin espacios');
    if (String(clave || '').length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres');
    if (!ROLES[rol]) throw new Error('Elige el tipo de usuario');
  }
  async function crearUsuario(datos) {
    validar(datos);
    const l = usuarios();
    if (l.some(u => u.usuario === norm(datos.usuario))) throw new Error('Ya existe un usuario con ese nombre o correo');
    const sal = hex(crypto.getRandomValues(new Uint8Array(16)));
    const u = { id: nuevoId(), nombre: datos.nombre.trim(), usuario: norm(datos.usuario), rol: datos.rol, sal, hash: await derivar(datos.clave, sal), creado: Date.now() };
    l.push(u); guardar(l); return u;
  }
  async function cambiarClave(id, clave) {
    if (String(clave || '').length < 6) throw new Error('La contraseña debe tener al menos 6 caracteres');
    const l = usuarios(), u = l.find(x => x.id === id); if (!u) throw new Error('Usuario no encontrado');
    u.sal = hex(crypto.getRandomValues(new Uint8Array(16))); u.hash = await derivar(clave, u.sal); guardar(l);
  }
  function sesion() {
    let s = null; try { s = JSON.parse(sessionStorage.getItem(CLAVE_S) || 'null'); } catch (e) { s = null; }
    if (!s) return null;
    const u = usuarios().find(x => x.id === s.id && x.hash === s.h);
    return u ? { id: u.id, nombre: u.nombre, usuario: u.usuario, rol: u.rol } : null;
  }
  const esAdmin = () => sesion()?.rol === 'admin';
  function salir() { sessionStorage.removeItem(CLAVE_S); location.reload(); }
  function abrirSesion(u) { sessionStorage.setItem(CLAVE_S, JSON.stringify({ id: u.id, h: u.hash })); }

  function cargarRespaldo(archivo) {
    return archivo.text().then(t => {
      const j = JSON.parse(t);
      if (j.app !== 'fiesta-anual' || !j.cfg) throw new Error('El archivo no es un respaldo de esta página');
      if (!Array.isArray(j.usuarios) || !j.usuarios.length) throw new Error('Ese respaldo no trae usuarios: crea el administrador aquí');
      LS.set('fiesta.config', j.cfg); guardar(j.usuarios);
      if (j.datos && j.cfg.codigo) LS.set('fiesta.datos.' + j.cfg.codigo, j.datos);
    });
  }

  function entrar(continuar) {
    localStorage.removeItem('fiesta.pin'); // el PIN de la versión anterior ya no se usa
    if (sesion() && Nube.activa()) { continuar(); return; }
    document.body.classList.add('movil'); prepararMovil('sheraton');
    const e = $('#escena');
    if (!Nube.activa()) {
      // computadora no conectada: si el guardado en GitHub ya existe, se entra con los usuarios de GitHub
      e.innerHTML = '<div class="mv"><div class="ev">Administración de la fiesta</div><h1 class="titulo">Un momento…</h1><p>Revisando la fiesta guardada.</p></div>';
      Nube.hayUsuariosGuardados().catch(() => false).then(hay => {
        enGitHub = hay;
        if (!hay && sesion()) { document.body.classList.remove('movil'); e.innerHTML = ''; $('.mv-logo')?.remove(); continuar(); return; }
        if (hay) sessionStorage.removeItem(CLAVE_S);       // la sesión con usuarios viejos de esta computadora ya no vale
        pintarIngreso(continuar, !hay && !usuarios().some(u => u.rol === 'admin'));
      });
      return;
    }
    pintarIngreso(continuar, !usuarios().some(u => u.rol === 'admin'));
  }
  let enGitHub = false;
  function pintarIngreso(continuar, primera) {
    const e = $('#escena');
    const terminar = (u) => { abrirSesion(u); document.body.classList.remove('movil'); e.innerHTML = ''; $('.mv-logo')?.remove(); continuar(); };
    if (primera) {
      e.innerHTML = `<div class="mv">
        <div class="ev">Administración de la fiesta</div>
        <h1 class="titulo">Primer ingreso</h1>
        <p>En esta computadora todavía no hay usuarios. Crea el usuario <b>Administrador</b>; después podrás crear los demás usuarios desde ⚙️ → Usuarios.</p>
        <form class="tarj" id="fAcc" autocomplete="off">
          <label for="aNom">Tu nombre</label><input id="aNom" maxlength="60" required>
          <label for="aUsu">Usuario o correo</label><input id="aUsu" maxlength="60" required autocapitalize="none" autocomplete="username">
          <label for="aCla">Contraseña (mínimo 6 caracteres)</label><input id="aCla" type="password" required autocomplete="new-password">
          <label for="aCla2">Repite la contraseña</label><input id="aCla2" type="password" required autocomplete="new-password">
          <button class="btn">Crear administrador y entrar</button>
        </form>
        <p>¿Ya tienes la fiesta preparada en otra computadora?</p>
        <label class="btn sec" style="cursor:pointer">📂 Cargar respaldo<input type="file" accept=".json,application/json" id="aResp" hidden></label>
        ${Nube.activa() ? '' : '<button class="btn sec" id="bNube">💾 Traer la fiesta guardada</button><div class="tarj cfg-nube" id="pNube" hidden></div>'}</div>`;
      const bN = $('#bNube'); if (bN) bN.onclick = () => { bN.hidden = true; const p = $('#pNube'); p.hidden = false; panelNube(p); };
      $('#fAcc').onsubmit = async ev => {
        ev.preventDefault();
        if ($('#aCla').value !== $('#aCla2').value) { aviso('Las dos contraseñas no coinciden', true); return; }
        try { terminar(await crearUsuario({ nombre: $('#aNom').value, usuario: $('#aUsu').value, clave: $('#aCla').value, rol: 'admin' })); }
        catch (er) { aviso(er.message, true); }
      };
      $('#aResp').onchange = async ev => {
        const a = ev.target.files[0]; if (!a) return;
        try { await cargarRespaldo(a); aviso('Respaldo cargado ✔ Ahora ingresa con tu usuario.'); setTimeout(() => location.reload(), 1200); }
        catch (er) { aviso(er.message, true, 6000); }
      };
      setTimeout(() => $('#aNom')?.focus(), 50);
      return;
    }
    e.innerHTML = `<div class="mv">
      <div class="ev">Administración de la fiesta</div>
      <h1 class="titulo">Ingresar</h1>
      ${enGitHub ? '<p>Entra con el <b>usuario y contraseña que te dio el Administrador</b>: esta computadora se conecta sola y guarda todo.</p>' : ''}
      <form class="tarj" id="fAcc">
        <label for="aUsu">Usuario o correo</label><input id="aUsu" maxlength="60" required autocapitalize="none" autocomplete="username">
        <label for="aCla">Contraseña</label><input id="aCla" type="password" required autocomplete="current-password">
        <button class="btn" id="bIn">Entrar</button>
      </form>
      <button class="enlace" id="bOlvide">Olvidé mi contraseña</button>
      ${Nube.activa() || enGitHub || !usuarios().length ? '' : '<button class="enlace" id="bNube">💾 Conectar esta computadora al guardado</button><div class="tarj cfg-nube" id="pNube" hidden></div>'}</div>`;
    { const bN = $('#bNube'); if (bN) bN.onclick = () => { bN.hidden = true; const p = $('#pNube'); p.hidden = false; panelNube(p); }; }
    setTimeout(() => $('#aUsu')?.focus(), 50);
    $('#fAcc').onsubmit = async ev => {
      ev.preventDefault();
      const b = $('#bIn'); b.disabled = true; b.textContent = 'Verificando…';
      const usu = $('#aUsu').value, cla = $('#aCla').value;
      if (!Nube.activa()) {
        // computadora todavía no conectada: con el usuario y la contraseña se conecta sola a GitHub
        b.textContent = 'Buscando la fiesta guardada…';
        try {
          const clave = await Nube.claveDeUsuario(usu, cla);
          if (clave) {
            const r = await Nube.revisar(clave);
            const tengoFiesta = !!localStorage.getItem('fiesta.config');
            let modo = 'bajar';
            if (r.vacia && tengoFiesta) {
              modo = confirm(`Todavía no está guardada la fiesta de ${r.anio}.\n\n¿Subir la fiesta preparada en esta computadora (configuración, nominaciones, fotos, lista del Excel y registros)?`) ? 'unirse' : 'bajar';
            }
            if (tengoFiesta)
              descargar('fiesta-respaldo-de-esta-computadora.json', JSON.stringify(respaldoLocal(), null, 1), 'application/json');
            b.textContent = modo === 'unirse' ? 'Guardando tu fiesta…' : 'Trayendo la fiesta…';
            await Nube.conectar(clave, r.anio, modo);
            const u2 = usuarios().find(x => x.usuario === norm(usu));
            if (u2 && await derivar(cla, u2.sal) === u2.hash) {
              abrirSesion(u2);
              aviso(modo === 'unirse' ? 'Listo ✔ Tu fiesta quedó guardada' : 'Listo ✔ Esta computadora ya guarda todo');
              setTimeout(() => location.reload(), 1200); return;
            }
          }
        } catch (er) { aviso(er.message, true, 9000); b.disabled = false; b.textContent = 'Entrar'; return; }
      }
      const u = !enGitHub && usuarios().find(x => x.usuario === norm(usu));
      const ok = u && await derivar(cla, u.sal) === u.hash;
      if (ok) { terminar(u); return; }
      await new Promise(r => setTimeout(r, 1200));
      b.disabled = false; b.textContent = 'Entrar'; $('#aCla').value = '';
      aviso(enGitHub ? 'Usuario o contraseña incorrectos. Usa el usuario que te creó el Administrador.' : 'Usuario o contraseña incorrectos', true, 6000);
    };
    $('#bOlvide').onclick = () => {
      if (!confirm('Pide a un Administrador que te asigne una contraseña nueva (⚙️ → Usuarios).\n\nSi nadie puede entrar, ¿quieres BORRAR toda la fiesta guardada en esta computadora (configuración, usuarios, nominaciones, fotos) para empezar de cero?')) return;
      if (!confirm('¿Seguro? Esto no se puede deshacer.')) return;
      Object.keys(localStorage).filter(k => k.startsWith('fiesta.') && k !== 'fiesta.dev').forEach(k => localStorage.removeItem(k));
      sessionStorage.clear(); location.reload();
    };
  }
  return { entrar, sesion, esAdmin, salir, usuarios, guardar, crearUsuario, cambiarClave, ROLES };
})();

/* Dirección pública sin parámetros: no muestra nada de administración */
/* Portada de bienvenida sola (lo primero que se ve al abrir la página): logo, hotel y nombre de la fiesta */
let tPortadaSola = null;
function portadaSola() {
  const c = LS.get('fiesta.config', null) || {};
  aplicarTema(TEMAS[c.tema] ? c.tema : 'sheraton');
  const logo = c.logo || (c.logoHotel === false ? '' : LOGO_HOTEL.blanco);
  document.body.classList.add('solo-portada');
  $('#escena').innerHTML = `
    <section class="portada">
      <div class="pt-halo"><i></i><i></i></div>
      ${logo ? `<img class="pt-logo" src="${esc(logo)}" alt="Sheraton Quito Hotel">` : '<div class="pt-logo pt-emoji">✨</div>'}
      <div class="pt-sub">${esc(c.subtitulo || 'Hotel Sheraton Quito')}</div>
      <h1 class="titulo pt-titulo">${esc(c.evento || 'Fiesta Anual 2026')}</h1>
    </section>`;
  clearInterval(tPortadaSola);
  setTimeout(() => { if (tPortadaSola) festejar(); }, 900);
  tPortadaSola = setInterval(() => { if (!document.hidden) festejar(); }, 9000);
}
function cerrarPortadaSola() {
  clearInterval(tPortadaSola); tPortadaSola = null;
  document.body.classList.remove('solo-portada');
  $('.pt-ingresar')?.remove(); $('#escena').innerHTML = '';
}
function paginaPublica() { portadaSola(); }

/* =========================================================
   PANTALLA PRINCIPAL (la que se proyecta)
   ========================================================= */
const Pantalla = (() => {
  const CLAVE_CFG = 'fiesta.config';
  const base = () => ({
    evento: 'Fiesta Anual 2026', subtitulo: 'Hotel Sheraton Quito', logo: '', logoHotel: true, tema: 'sheraton',
    mensaje: 'Escanea el código QR con tu celular y regístrate para participar en los sorteos 🎁',
    capacidad: 50, pedirArea: false, codigo: nuevoCodigo(), firebase: '',
    musica: { activa: true, volumen: 0.5, fuente: 'tema', efectos: true },
    flujo: { ruleta1: true, ruleta2: true, nominaciones: true },
    ruleta1: { titulo: 'Sorteo de bienvenida', modo: 'tercero', posicion: 3, premio: 'Premio sorpresa' },
    ruleta2: { titulo: 'Gran sorteo', modo: 'primero', posicion: 3, premio: 'Gran premio', nombres: [], excluirGanadores: true },
    nominaciones: [
      { id: nuevoId(), titulo: 'El mejor amigo', descripcion: '¿Quién es el mejor amigo del hotel?',
        candidatos: [1, 2, 3].map(i => ({ id: nuevoId() + i, nombre: 'Candidato ' + i, foto: '' })) }
    ],
    cierre: { titulo: '¡Gracias por celebrar con nosotros!', texto: 'Feliz Navidad y próspero Año Nuevo ✨' },
    paginas: []   // páginas adicionales: { id, icono, titulo, subtitulo, texto, estilo, auto, fotos:[{id,foto,nombre}], despues }
  });
  const fusionar = (b, g) => {
    if (!g || typeof g !== 'object' || Array.isArray(g)) return b;
    for (const k of Object.keys(b)) {
      if (!(k in g)) continue;
      if (b[k] && typeof b[k] === 'object' && !Array.isArray(b[k])) b[k] = fusionar(b[k], g[k]);
      else if (typeof g[k] === typeof b[k] || b[k] === null) b[k] = g[k];
    }
    return b;
  };

  let cfg, datos, conexion = null, estadoCon = 'conectando';
  const vistos = new Set();
  const rondas = {};            // estado del giro actual de cada ruleta (en memoria)
  let pantalla = 'bienvenida', rueda = null, girando = false, revelando = false, ultimoNuevo = null;
  const escena = () => $('#escena');

  /* ---------- guardar / cargar ---------- */
  const guardarCfg = () => LS.set(CLAVE_CFG, cfg);
  const cargarDatos = () => {
    const d = LS.get('fiesta.datos.' + cfg.codigo, {});
    return {
      regs: d.regs || {}, borrados: d.borrados || [], votos: d.votos || {}, resultados: d.resultados || {},
      ganadores: Object.assign({ ruleta1: [], ruleta2: [] }, d.ganadores || {})
    };
  };
  let tGuardar = null;
  const guardarDatos = () => { clearTimeout(tGuardar); tGuardar = setTimeout(() => LS.set('fiesta.datos.' + cfg.codigo, datos), 300); };

  const logoActual = () => cfg.logo || (cfg.logoHotel ? LOGO_HOTEL.blanco : '');
  const listaRegs = () => Object.values(datos.regs).sort((a, b) => a.ts - b.ts);

  /* ---------- direcciones para los QR ---------- */
  const urlBase = () => location.origin + location.pathname.replace(/admin\/?(index\.html)?$/, '');
  function urlRegistro() {
    const p = new URLSearchParams({ r: cfg.codigo, e: cfg.evento, t: cfg.tema });
    if (cfg.pedirArea) p.set('a', '1');
    const fb = Conexion.limpiarFirebase(cfg.firebase); if (fb) p.set('b', fb);
    return urlBase() + '?' + p.toString();
  }
  function urlVoto(nom) {
    const p = new URLSearchParams({ v: cfg.codigo, c: nom.id, q: nom.titulo, o: nom.candidatos.map(c => c.nombre.replace(/\|/g, '/')).join('|'), t: cfg.tema, e: cfg.evento });
    const fb = Conexion.limpiarFirebase(cfg.firebase); if (fb) p.set('b', fb);
    return urlBase() + '?' + p.toString();
  }

  /* ---------- conexión en vivo ---------- */
  function conectar() {
    if (conexion) conexion.cerrar();
    vistos.clear();
    conexion = Conexion.escuchar({ codigo: cfg.codigo, firebase: cfg.firebase }, recibir, e => { estadoCon = e; pintarEstado(); });
  }
  function recibir(ev) {
    if (vistos.has(ev.id)) return; vistos.add(ev.id);
    const ts = Number(ev.ts) || Date.now();
    if (ev.tipo === 'reg') {
      const nombre = capitalizar(String(ev.nombre || '').slice(0, 70));
      const dev = String(ev.dev || ev.id).slice(0, 40);
      if (!nombre || datos.borrados.includes(ev.id)) return;
      const previo = datos.regs[dev];
      if (previo && previo.ts >= ts) return;
      datos.regs[dev] = { dev, id: ev.id, nombre, area: String(ev.area || '').slice(0, 50), ts };
      guardarDatos();
      const reciente = Date.now() - ts < 120000;
      if (!previo && reciente) { ultimoNuevo = dev; if (pantalla === 'bienvenida') Musica.registro(); }
      if (pantalla === 'bienvenida') actualizarBienvenida(!previo && reciente ? datos.regs[dev] : null);
    } else if (ev.tipo === 'voto') {
      const cat = String(ev.cat || ''), opt = Number(ev.opt), dev = String(ev.dev || '').slice(0, 40);
      if (!cat || !dev || !Number.isInteger(opt) || opt < 0 || opt > 60) return;
      if (datos.resultados[cat]) return; // votación ya cerrada
      const tabla = datos.votos[cat] = datos.votos[cat] || {};
      if (tabla[dev] && tabla[dev].ts >= ts) return;
      tabla[dev] = { opt, ts }; guardarDatos();
      if (pantalla === 'nom:' + cat) actualizarVotos(cat);
    }
  }

  /* ---------- flujo de pantallas ---------- */
  // pantallas fijas en orden (sin las páginas adicionales)
  function flujoBase() {
    const f = ['portada', 'bienvenida'];
    if (cfg.flujo.ruleta1) f.push('ruleta1');
    if (cfg.flujo.ruleta2) f.push('ruleta2');
    if (cfg.flujo.nominaciones) cfg.nominaciones.forEach(n => f.push('nom:' + n.id));
    return f;
  }
  // cada página adicional va justo después de la pantalla que eligieron; si esa pantalla no está, va antes del cierre
  function flujo() {
    const base = flujoBase(), pags = cfg.paginas || [], f = [];
    base.forEach(p => { f.push(p); pags.filter(x => x.despues === p).forEach(x => f.push('pag:' + x.id)); });
    pags.filter(x => !base.includes(x.despues)).forEach(x => f.push('pag:' + x.id));
    f.push('fin');
    return f;
  }
  function nombrePantalla(p) {
    if (p === 'portada') return '✨ Portada (logo)';
    if (p === 'bienvenida') return '🏠 Bienvenida y registro';
    if (p === 'ruleta1') return '🎡 ' + cfg.ruleta1.titulo;
    if (p === 'ruleta2') return '🎡 ' + cfg.ruleta2.titulo;
    if (p === 'fin') return '🎉 Cierre y resumen';
    if (p.startsWith('pag:')) { const g = (cfg.paginas || []).find(x => 'pag:' + x.id === p); return (g && g.icono || '📄') + ' ' + (g ? g.titulo || 'Página' : 'Página'); }
    const n = cfg.nominaciones.find(x => 'nom:' + x.id === p); return '🏆 ' + (n ? n.titulo : 'Nominación');
  }
  function ir(p) {
    if (girando || revelando) return;
    cerrarCapa();
    if (!flujo().includes(p)) p = 'portada';
    pantalla = p; localStorage.setItem('fiesta.pantalla', p);
    render();
  }
  const mover = d => { const f = flujo(), i = f.indexOf(pantalla); ir(f[Math.max(0, Math.min(f.length - 1, i + d))]); };

  function render() {
    const e = escena(); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = 'aparecer .5s ease-out';
    if (rueda) { rueda.ro.disconnect(); rueda = null; }
    if (pantalla === 'portada') renderPortada();
    else if (pantalla === 'bienvenida') renderBienvenida();
    else if (pantalla === 'ruleta1' || pantalla === 'ruleta2') renderRuleta(pantalla);
    else if (pantalla.startsWith('nom:')) renderNom(pantalla.slice(4));
    else if (pantalla.startsWith('pag:')) renderPagina(pantalla.slice(4));
    else renderFin();
  }
  let tRender = null;
  const renderLuego = () => { clearTimeout(tRender); tRender = setTimeout(() => { if (!girando && !revelando) render(); }, 350); };

  /* ---------- 0) Portada: solo el logo y el nombre de la fiesta ---------- */
  let tPortada = null;
  function renderPortada() {
    clearInterval(tPortada);
    const logo = logoActual();
    escena().innerHTML = `
      <section class="portada">
        <div class="pt-halo"><i></i><i></i></div>
        ${logo ? `<img class="pt-logo" src="${logo}" alt="Sheraton Quito Hotel">` : `<div class="pt-logo pt-emoji">${temaActual.emoji || '✨'}</div>`}
        <div class="pt-sub">${esc(cfg.subtitulo)}</div>
        <h1 class="titulo pt-titulo">${esc(cfg.evento)}</h1>
      </section>`;
    setTimeout(() => { if (pantalla === 'portada') festejar(); }, 900);
    tPortada = setInterval(() => { if (pantalla !== 'portada') { clearInterval(tPortada); return; } if (!document.hidden) festejar(); }, 9000);
  }

  /* ---------- 1) Bienvenida ---------- */
  function renderBienvenida() {
    escena().innerHTML = `
      <section class="bv">
        <div class="bv-izq">
          ${logoActual() ? `<img class="bv-logo" src="${logoActual()}" alt="">` : ''}
          <div class="bv-sub">${esc(cfg.subtitulo)}</div>
          <h1 class="titulo bv-titulo">${esc(cfg.evento)}</h1>
          <p class="bv-msg">${esc(cfg.mensaje)}</p>
          <div class="bv-bienvenida" id="bvNuevo"></div>
          <div class="chips" id="bvChips"></div>
        </div>
        <div class="bv-der">
          <div class="contador"><span class="num" id="bvNum">0</span><span class="de" id="bvDe"> / ${cfg.capacidad}</span><div class="lbl">registrados</div></div>
          <div class="barra"><i id="bvBarra" style="width:0%"></i></div>
          <div class="qr-caja">${qrSVG(urlRegistro())}</div>
          <div class="qr-txt">📱 Escanea con la cámara de tu celular</div>
          <div id="bvCont"></div>
        </div>
      </section>`;
    actualizarBienvenida(null, true);
  }
  let llenoAnunciado = false;
  function actualizarBienvenida(nuevo, inicial = false) {
    const regs = listaRegs(), n = regs.length, cap = Math.max(1, cfg.capacidad | 0);
    const num = $('#bvNum'); if (!num) return;
    num.textContent = n;
    $('#bvBarra').style.width = Math.min(100, n / cap * 100) + '%';
    $('#bvChips').innerHTML = regs.slice().reverse().slice(0, 60)
      .map(r => `<span class="chip${nuevo && r.dev === nuevo.dev ? ' nuevo' : ''}">${esc(r.nombre)}</span>`).join('');
    if (nuevo) $('#bvNuevo').innerHTML = `<span class="nuevo">¡Bienvenido/a, <span class="acento">${esc(nuevo.nombre.split(' ')[0])}</span>! 🎉</span>`;
    const lleno = n >= cap;
    const siguiente = flujo()[1];
    $('#bvCont').innerHTML = lleno && siguiente !== 'fin'
      ? `<button class="btn gigante latido" data-acc="siguiente">¡Ya estamos todos! Continuar ▶</button>` : '';
    if (lleno && !llenoAnunciado && !inicial) { llenoAnunciado = true; Musica.lleno(); festejar(); }
    if (inicial) llenoAnunciado = lleno;
  }

  /* ---------- 2) Ruletas ---------- */
  const ronda = clave => rondas[clave] = rondas[clave] || { giros: [], terminado: false, rot: 0 };
  function posGanador(rc) { return rc.modo === 'primero' ? 1 : rc.modo === 'tercero' ? 3 : Math.max(1, Math.min(50, rc.posicion | 0 || 1)); }
  function textoModo(rc) {
    const p = posGanador(rc);
    if (p === 1) return '🎯 El primer nombre que salga gana';
    if (p === 3 && rc.modo === 'tercero') return '🥉 Mejor de 3: los 2 primeros quedan eliminados, ¡el 3.º gana!';
    return `🎯 Los ${p - 1} primeros quedan eliminados, ¡el ${p}.º en salir gana!`;
  }
  function participantes(clave) {
    let lista;
    if (clave === 'ruleta1') lista = listaRegs().map(r => ({ id: r.dev, nombre: r.nombre }));
    else {
      const cuenta = {};
      lista = cfg.ruleta2.nombres.map(n => { const k = normal(n); cuenta[k] = (cuenta[k] || 0) + 1; return { id: 'n:' + k + ':' + cuenta[k], nombre: n }; });
    }
    const yaGanaron = new Set(datos.ganadores[clave].map(g => g.id));
    lista = lista.filter(p => !yaGanaron.has(p.id));
    if (clave === 'ruleta2' && cfg.ruleta2.excluirGanadores) {
      const r1 = new Set(datos.ganadores.ruleta1.map(g => normal(g.nombre)));
      lista = lista.filter(p => !r1.has(normal(p.nombre)));
    }
    const salieron = new Set(ronda(clave).giros.map(g => g.id));
    return lista.filter(p => !salieron.has(p.id));
  }
  function renderRuleta(clave) {
    const rc = cfg[clave], r = ronda(clave), pos = posGanador(rc), parts = participantes(clave);
    if (!parts.length && !r.giros.length) {
      escena().innerHTML = `<section class="vacio"><div>
        <h1 class="titulo rl-titulo">${esc(rc.titulo)}</h1>
        <p>${clave === 'ruleta1' ? 'Todavía no hay personas registradas.<br>Vuelve a la bienvenida para que escaneen el QR.' : 'No hay nombres cargados.<br>Sube el Excel en ⚙️ Configuración → Ruleta 2.'}</p>
        <button class="btn" data-acc="config" data-tab="${clave === 'ruleta1' ? 'registrados' : 'ruleta2'}">⚙️ Abrir configuración</button>
      </div></section>`;
      return;
    }
    const pasos = [];
    for (let i = 1; i <= pos; i++) {
      const g = r.giros[i - 1];
      const cls = g ? (g.gana ? 'gana' : 'elim') : '';
      const etq = i === pos ? '🏆 Ganador' : `❌ Eliminado ${i}`;
      pasos.push(`<div class="paso ${cls}"><div class="n">${etq}</div><div class="q">${g ? esc(g.nombre) : '—'}</div></div>`);
    }
    if (r.terminado && r.giros.length < pos) { // ganó antes por quedar uno solo
      pasos.length = 0;
      r.giros.forEach((g, i) => pasos.push(`<div class="paso ${g.gana ? 'gana' : 'elim'}"><div class="n">${g.gana ? '🏆 Ganador' : '❌ Eliminado ' + (i + 1)}</div><div class="q">${esc(g.nombre)}</div></div>`));
    }
    const ganadores = datos.ganadores[clave];
    escena().innerHTML = `
      <section class="rl">
        <div class="rueda-caja"><div class="puntero"></div><canvas id="cvRueda"></canvas></div>
        <div class="rl-panel">
          <h1 class="titulo rl-titulo">${esc(rc.titulo)}</h1>
          <div class="modo">${textoModo(rc)}</div>
          <div class="premio">🎁 <input id="inPremio" value="${esc(rc.premio)}" placeholder="Escribe el premio…" aria-label="Premio"></div>
          <div class="actual" id="rlActual">${r.terminado ? '🏆 ' + esc(r.giros[r.giros.length - 1].nombre) : '&nbsp;'}</div>
          <div class="pasos">${pasos.join('')}</div>
          <div class="rl-info">👥 ${parts.length} participante${parts.length === 1 ? '' : 's'} en la ruleta</div>
          <div class="rl-acciones">
            ${r.terminado
              ? `<button class="btn" data-acc="otroPremio" data-clave="${clave}">🎁 Sortear otro premio</button><button class="btn sec" data-acc="siguiente">Continuar ▶</button>`
              : `<button class="btn gigante latido" id="btGirar" data-acc="girar" data-clave="${clave}">🎡 ¡GIRAR!</button>`}
          </div>
          ${ganadores.length ? `<div class="ganadores-lista">🏆 Ganadores: ${ganadores.map(g => `<span class="chip">${esc(g.nombre)}${g.premio ? ' · ' + esc(g.premio) : ''}</span>`).join('')}</div>` : ''}
        </div>
      </section>`;
    $('#inPremio').addEventListener('input', e => { rc.premio = e.target.value; guardarCfg(); });
    $('#inPremio').addEventListener('keydown', e => e.stopPropagation());
    rueda = new Rueda($('#cvRueda'));
    rueda.rot = r.rot; rueda.ponerLogo(cfg.logo || (cfg.logoHotel ? LOGO_HOTEL.negro : ''));
    rueda.poner(parts);
    rueda.onTick = i => { Musica.tic(); const a = $('#rlActual'); if (a && rueda.items[i]) a.textContent = rueda.items[i].nombre; };
  }
  async function girar(clave) {
    if (girando || !rueda) return;
    const r = ronda(clave); if (r.terminado) return;
    const parts = rueda.items;
    if (!parts.length) { aviso('No hay participantes en la ruleta', true); return; }
    girando = true;
    const bt = $('#btGirar'); if (bt) { bt.disabled = true; bt.classList.remove('latido'); bt.textContent = '🎡 Girando…'; }
    const idx = azarInt(parts.length);
    await rueda.girarA(idx, 6500 + azarInt(1500));
    r.rot = rueda.rot;
    const elegido = parts[idx], pos = posGanador(cfg[clave]);
    const gana = r.giros.length + 1 >= pos || parts.length === 1;
    r.giros.push({ id: elegido.id, nombre: elegido.nombre, gana });
    girando = false;
    if (gana) {
      r.terminado = true;
      datos.ganadores[clave].push({ id: elegido.id, nombre: elegido.nombre, premio: cfg[clave].premio, ts: Date.now() });
      guardarDatos();
      Musica.fanfarria(); festejar(); setTimeout(festejar, 1200);
      renderRuleta(clave);
      mostrarCapa({ icono: '🏆', etq: '¡Ganador/a!', nombre: elegido.nombre, extra: cfg[clave].premio ? '🎁 ' + cfg[clave].premio : '',
        botones: `<button class="btn" data-acc="cerrarCapa">Cerrar</button><button class="btn sec" data-acc="otroPremio" data-clave="${clave}">🎁 Otro premio</button><button class="btn sec" data-acc="siguiente">Continuar ▶</button>` });
    } else {
      Musica.eliminado();
      renderRuleta(clave);
      const quedan = pos - r.giros.length;
      mostrarCapa({ clase: 'elim', icono: '❌', etq: `Eliminado/a ${r.giros.length}`, nombre: elegido.nombre,
        extra: quedan === 1 ? '¡El próximo nombre que salga gana! 🏆' : `Faltan ${quedan} giros para el ganador`, auto: 3200,
        botones: `<button class="btn" data-acc="cerrarCapa">Seguir ▶</button>` });
    }
  }
  function otroPremio(clave) {
    rondas[clave] = { giros: [], terminado: false, rot: rueda ? rueda.rot : 0 };
    cerrarCapa(); if (pantalla !== clave) ir(clave); else renderRuleta(clave);
    setTimeout(() => { const i = $('#inPremio'); if (i) { i.focus(); i.select(); } }, 300);
  }

  /* ---------- ventana grande (ganador / eliminado) ---------- */
  let capaTimer = null;
  function mostrarCapa({ clase = '', icono, etq, nombre, extra = '', foto = '', botones = '', auto = 0 }) {
    cerrarCapa();
    const d = document.createElement('div'); d.className = 'capa ' + clase; d.id = 'capa';
    d.innerHTML = `<div class="capa-caja">
      ${foto ? `<img src="${foto}" alt="" style="width:min(32vmin,60vw);aspect-ratio:1;border-radius:50%;object-fit:cover;border:1vmin solid var(--acento);box-shadow:0 0 60px var(--acento)">` : `<div class="icono">${icono}</div>`}
      <div class="etq">${esc(etq)}</div><div class="nombre">${esc(nombre)}</div><div class="extra">${esc(extra)}</div>
      <div class="botones">${botones}</div></div>`;
    document.body.append(d);
    if (auto) capaTimer = setTimeout(cerrarCapa, auto);
  }
  function cerrarCapa() { clearTimeout(capaTimer); const c = $('#capa'); if (c) c.remove(); }

  /* ---------- 3) Nominaciones ---------- */
  function conteo(nom) {
    const c = nom.candidatos.map(() => 0);
    Object.values(datos.votos[nom.id] || {}).forEach(v => { if (v.opt < c.length) c[v.opt]++; });
    return { c, total: c.reduce((a, b) => a + b, 0) };
  }
  function ganadorNom(res) { return res.desempate != null ? res.desempate : res.ganadores.length === 1 ? res.ganadores[0] : null; }
  function tarjetaCand(c, i, res) {
    let cls = '', extra = '';
    if (res) {
      const g = ganadorNom(res);
      cls = g === i ? 'gana' : (g == null && res.ganadores.includes(i)) ? 'foco' : 'pierde';
      const pct = res.total ? Math.round(res.conteo[i] / res.total * 100) : 0;
      extra = `<div class="res">${res.conteo[i]} voto${res.conteo[i] === 1 ? '' : 's'} · ${pct}%<div class="b"><i style="width:${pct}%"></i></div></div>`;
    }
    const foto = c.foto ? `<img class="foto" src="${c.foto}" alt="">` : `<div class="foto">${esc(iniciales(c.nombre))}</div>`;
    return `<div class="cand ${cls}" data-i="${i}">${foto}<div class="nm">${esc(c.nombre)}</div>${extra}</div>`;
  }
  function renderNom(id) {
    const i = cfg.nominaciones.findIndex(n => n.id === id), nom = cfg.nominaciones[i];
    if (!nom) { ir('bienvenida'); return; }
    const res = datos.resultados[id], { total } = conteo(nom), n = nom.candidatos.length;
    const g = res ? ganadorNom(res) : null;
    let lado;
    if (!res) {
      lado = `<div class="qr-caja">${qrSVG(urlVoto(nom))}</div>
        <div class="qr-txt" style="text-align:center">📱 Escanea y vota</div>
        <div class="votos"><div class="num" id="nomVotos">${total}</div><div class="lbl">votos</div></div>
        <button class="btn gigante latido" data-acc="revelar" data-id="${id}">🥁 Revelar ganador</button>`;
    } else {
      lado = `<div class="votos"><div class="num">${res.total}</div><div class="lbl">votos en total</div></div>
        ${g == null ? `<div class="banner">¡Empate!</div><button class="btn" data-acc="desempatar" data-id="${id}">🎲 Desempatar al azar</button>` : `<div class="banner">🏆 ${esc(nom.candidatos[g].nombre)}</div>`}
        <button class="btn ${g == null ? 'sec' : ''}" data-acc="siguiente">Continuar ▶</button>
        <button class="btn sec" style="font-size:12px" data-acc="reabrir" data-id="${id}">↺ Volver a abrir la votación</button>`;
    }
    escena().innerHTML = `
      <section class="nom">
        <div class="nom-cab"><div>
          <div class="n">Nominación ${i + 1} de ${cfg.nominaciones.length}</div>
          <h1 class="titulo">${esc(nom.titulo)}</h1>
          ${nom.descripcion ? `<p>${esc(nom.descripcion)}</p>` : ''}
        </div></div>
        <div class="nom-cuerpo">
          <div class="cands ${n > 8 ? 'muchisimos' : n > 4 ? 'muchos' : ''}" id="cands">${nom.candidatos.map((c, k) => tarjetaCand(c, k, res)).join('')}</div>
          <aside class="nom-lado">${lado}</aside>
        </div>
      </section>`;
  }
  function actualizarVotos(id) { const nom = cfg.nominaciones.find(n => n.id === id), el = $('#nomVotos'); if (nom && el) el.textContent = conteo(nom).total; }
  async function resaltarHasta(destino, opciones, seg) {
    const cards = $$('#cands .cand');
    const t0 = performance.now(); let k = 0, actual = -1;
    while (performance.now() - t0 < seg * 1000) {
      const prog = (performance.now() - t0) / (seg * 1000);
      let sig; do { sig = opciones[azarInt(opciones.length)]; } while (opciones.length > 1 && sig === actual);
      actual = sig; cards.forEach((c, j) => c.classList.toggle('foco', j === actual));
      await new Promise(r => setTimeout(r, 90 + prog * prog * 420)); k++;
    }
    cards.forEach((c, j) => c.classList.toggle('foco', j === destino));
  }
  async function revelar(id) {
    if (revelando) return;
    const nom = cfg.nominaciones.find(n => n.id === id); if (!nom) return;
    const { c, total } = conteo(nom);
    if (!total) { aviso('Todavía no hay votos para esta nominación', true); return; }
    revelando = true;
    const max = Math.max(...c), ganadores = c.map((v, i) => v === max ? i : -1).filter(i => i >= 0);
    const res = { conteo: c, total, ganadores, desempate: null, ts: Date.now() };
    datos.resultados[id] = res; guardarDatos(); // cierra la votación
    const lado = $('.nom-lado'); if (lado) lado.innerHTML = '<div class="banner">🥁 Y el ganador es…</div>';
    Musica.redoble(3.4);
    await resaltarHasta(ganadores[0], nom.candidatos.map((_, i) => i), 3.4);
    revelando = false;
    renderNom(id);
    const g = ganadorNom(res);
    Musica.fanfarria(); festejar(); setTimeout(festejar, 1100);
    if (g != null) mostrarCapa({ icono: '🏆', foto: nom.candidatos[g].foto, etq: nom.titulo, nombre: nom.candidatos[g].nombre,
      extra: `${res.conteo[g]} de ${res.total} votos`, botones: `<button class="btn" data-acc="cerrarCapa">Ver resultados</button><button class="btn sec" data-acc="siguiente">Continuar ▶</button>` });
    else aviso('¡Hay empate! Puedes desempatar al azar.');
  }
  async function desempatar(id) {
    const res = datos.resultados[id], nom = cfg.nominaciones.find(n => n.id === id);
    if (!res || !nom || revelando) return;
    revelando = true;
    const elegido = res.ganadores[azarInt(res.ganadores.length)];
    Musica.redoble(2.4);
    await resaltarHasta(elegido, res.ganadores, 2.4);
    res.desempate = elegido; guardarDatos(); revelando = false;
    renderNom(id); Musica.fanfarria(); festejar();
    mostrarCapa({ icono: '🏆', foto: nom.candidatos[elegido].foto, etq: nom.titulo, nombre: nom.candidatos[elegido].nombre, extra: 'Ganó el desempate',
      botones: `<button class="btn" data-acc="cerrarCapa">Ver resultados</button><button class="btn sec" data-acc="siguiente">Continuar ▶</button>` });
  }

  /* ---------- Páginas adicionales (con los colores y letras de la temática elegida) ---------- */
  function ganadoresHastaAhora() {
    const items = [];
    ['ruleta1', 'ruleta2'].forEach(k => datos.ganadores[k].forEach(g => items.push({ a: g.premio || cfg[k].titulo, b: g.nombre })));
    cfg.nominaciones.forEach(n => { const r = datos.resultados[n.id]; if (r) { const g = ganadorNom(r); if (g != null && n.candidatos[g]) items.push({ a: n.titulo, b: n.candidatos[g].nombre, foto: n.candidatos[g].foto }); } });
    return items;
  }
  function renderPagina(id) {
    const pg = (cfg.paginas || []).find(x => x.id === id);
    if (!pg) { ir('bienvenida'); return; }
    const lineas = String(pg.texto || '').split('\n').map(x => x.trim()).filter(Boolean);
    let auto = '';
    if (pg.auto === 'nominaciones') auto = cfg.nominaciones.map((n, i) => `<div class="pg-it"><span class="pg-num">${i + 1}</span><div><b>${esc(n.titulo)}</b>${n.descripcion ? `<small>${esc(n.descripcion)}</small>` : ''}</div></div>`).join('');
    else if (pg.auto === 'ganadores') { const it = ganadoresHastaAhora(); auto = it.length ? it.map(x => `<div class="pg-it"><span class="pg-num">🏆</span><div><small>${esc(x.a)}</small><b>${esc(x.b)}</b></div></div>`).join('') : '<p class="pg-vacio">Aún no hay ganadores</p>'; }
    const texto = !lineas.length ? '' : pg.estilo === 'texto'
      ? `<div class="pg-texto">${lineas.map(l => `<p>${esc(l)}</p>`).join('')}</div>`
      : `<div class="pg-lista">${lineas.map((l, i) => `<div class="pg-it"><span class="pg-num">${i + 1}</span><div><b>${esc(l)}</b></div></div>`).join('')}</div>`;
    const fotos = (pg.fotos || []).filter(f => f.foto || f.nombre);
    escena().innerHTML = `<section class="pg">
      ${logoActual() ? `<img class="pg-logo" src="${logoActual()}" alt="">` : ''}
      ${pg.icono ? `<div class="pg-icono">${esc(pg.icono)}</div>` : ''}
      ${pg.subtitulo ? `<div class="bv-sub">${esc(pg.subtitulo)}</div>` : ''}
      <h1 class="titulo pg-titulo">${esc(pg.titulo || '')}</h1>
      ${texto}
      ${auto ? `<div class="pg-lista">${auto}</div>` : ''}
      ${fotos.length ? `<div class="pg-fotos ${fotos.length > 6 ? 'muchas' : ''}">${fotos.map(f => `<figure>${f.foto ? `<img src="${f.foto}" alt="">` : `<div class="pg-sinfoto">${esc((f.nombre || '?').trim().charAt(0).toUpperCase())}</div>`}${f.nombre ? `<figcaption>${esc(f.nombre)}</figcaption>` : ''}</figure>`).join('')}</div>` : ''}
    </section>`;
    festejar();
  }

  /* ---------- 4) Cierre ---------- */
  function renderFin() {
    const items = [];
    ['ruleta1', 'ruleta2'].forEach(k => datos.ganadores[k].forEach(g => items.push({ a: g.premio || cfg[k].titulo, b: g.nombre })));
    cfg.nominaciones.forEach(n => { const r = datos.resultados[n.id]; if (r) { const g = ganadorNom(r); if (g != null && n.candidatos[g]) items.push({ a: n.titulo, b: n.candidatos[g].nombre }); } });
    escena().innerHTML = `<section class="fin">
      ${logoActual() ? `<img class="bv-logo" style="align-self:center" src="${logoActual()}" alt="">` : ''}
      <h1 class="titulo">${esc(cfg.cierre.titulo)}</h1>
      <p>${esc(cfg.cierre.texto)}</p>
      ${items.length ? `<div class="resumen">${items.map(x => `<div class="it"><div class="a">${esc(x.a)}</div><div class="b">🏆 ${esc(x.b)}</div></div>`).join('')}</div>` : ''}
    </section>`;
    festejar();
  }

  /* ---------- botones (todos usan data-acc) ---------- */
  document.addEventListener('click', e => {
    if (!document.body.classList.contains('pantalla')) return;
    if (!e.target.closest('.menu-pantallas, [data-acc="menu"]')) alternarMenu(false);
    const b = e.target.closest('[data-acc]'); if (!b) return;
    Musica.desbloquear(); arrancarMusicaSiToca();
    const acc = b.dataset.acc;
    if (acc === 'siguiente') mover(1);
    else if (acc === 'anterior') mover(-1);
    else if (acc === 'girar') girar(b.dataset.clave);
    else if (acc === 'otroPremio') otroPremio(b.dataset.clave);
    else if (acc === 'revelar') revelar(b.dataset.id);
    else if (acc === 'desempatar') desempatar(b.dataset.id);
    else if (acc === 'reabrir' && !Acceso.esAdmin()) aviso('Solo un Administrador puede volver a abrir la votación', true);
    else if (acc === 'reabrir') { if (confirm('¿Volver a abrir la votación? Se borra el resultado y se siguen contando los votos.')) { delete datos.resultados[b.dataset.id]; guardarDatos(); renderNom(b.dataset.id); } }
    else if (acc === 'cerrarCapa') cerrarCapa();
    else if (acc === 'config') abrirConfig(b.dataset.tab);
    else if (acc === 'guardar') guardarAhora();
    else if (acc === 'salir') { if (confirm('¿Cerrar la sesión?')) Acceso.salir(); }
    else if (acc === 'menu') alternarMenu();
    else if (acc === 'ir') { alternarMenu(false); ir(b.dataset.p); }
    else if (acc === 'musica') alternarMusica();
    else if (acc === 'completa') pantallaCompleta();
  });

  function accionPrincipal() {
    if ($('#capa')) { cerrarCapa(); return; }
    if (pantalla === 'ruleta1' || pantalla === 'ruleta2') {
      const r = ronda(pantalla); if (!r.terminado) girar(pantalla);
    } else if (pantalla.startsWith('nom:')) {
      const id = pantalla.slice(4); if (!datos.resultados[id]) revelar(id);
    } else if (pantalla === 'portada') {
      Musica.fanfarria(); mover(1);
    } else if (pantalla === 'bienvenida') {
      if (listaRegs().length >= cfg.capacidad) mover(1);
    }
  }
  function teclado() {
    document.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && (e.key === 's' || e.key === 'S')) { e.preventDefault(); guardarAhora(); return; }
      if ($('.cfg')) { if (e.key === 'Escape') cerrarConfig(); return; }
      if (['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName)) return;
      Musica.desbloquear(); arrancarMusicaSiToca();
      if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); accionPrincipal(); }
      else if (e.key === 'ArrowRight' || e.key === 'PageDown') mover(1);
      else if (e.key === 'ArrowLeft' || e.key === 'PageUp') mover(-1);
      else if (e.key === 'f' || e.key === 'F') pantallaCompleta();
      else if (e.key === 'm' || e.key === 'M') alternarMusica();
      else if (e.key === 'c' || e.key === 'C') abrirConfig();
      else if (e.key === 'Escape') cerrarCapa();
    });
  }
  async function guardarAhora() {
    if (!Nube.activa()) {
      if (Acceso.esAdmin()) { abrirConfig('conexion'); aviso('Conecta aquí el guardado'); }
      else aviso('Sal (🚪) y vuelve a entrar con el usuario que te dio el Administrador para que esta computadora guarde', true, 6000);
      return;
    }
    const ok = await Nube.subirAhora(); pintarEstado();
    aviso(ok ? 'Guardado ✔' : 'No se pudo guardar: ' + Nube.error(), !ok, 6000);
  }
  function pantallaCompleta() {
    if (document.fullscreenElement) document.exitFullscreen(); else document.documentElement.requestFullscreen().catch(() => {});
  }

  /* ---------- música ---------- */
  let musicaPendiente = true;
  function arrancarMusicaSiToca() {
    if (!musicaPendiente) return; musicaPendiente = false;
    if (cfg.musica.activa) Musica.iniciar(temaActual.musica);
    pintarEstado();
  }
  function alternarMusica() {
    musicaPendiente = false;
    cfg.musica.activa = !Musica.sonando(); guardarCfg();
    if (cfg.musica.activa) Musica.iniciar(temaActual.musica); else Musica.detener();
    pintarEstado();
  }
  function reiniciarMusica() { if (Musica.sonando()) Musica.iniciar(temaActual.musica); }

  /* ---------- barra de control ---------- */
  function crearDock() {
    const d = document.createElement('div'); d.className = 'dock'; d.id = 'dock';
    d.innerHTML = `<span class="estado" title="Conexión con los celulares"><i class="punto" id="pEstado"></i><span id="tEstado"></span></span>
      <button data-acc="anterior" title="Pantalla anterior (←)">◀</button>
      <button data-acc="menu" title="Ir a una pantalla">☰</button>
      <button data-acc="siguiente" title="Pantalla siguiente (→)">▶</button>
      <button data-acc="musica" id="bMusica" title="Música (M)">🔇</button>
      <button data-acc="completa" title="Pantalla completa (F)">⛶</button>
      <button data-acc="guardar" id="nEstado" class="guardar"></button>
      <button data-acc="config" title="Configuración (C)">⚙️</button>
      <span class="estado" title="${esc(Acceso.ROLES[Acceso.sesion()?.rol] || '')}">👤 ${esc(Acceso.sesion()?.nombre || '')}</span>
      <button data-acc="salir" title="Cerrar sesión">🚪</button>`;
    document.body.append(d);
    let t = null;
    const mostrar = () => {
      d.classList.add('visible'); document.body.classList.remove('sin-cursor');
      clearTimeout(t); t = setTimeout(() => { if (!d.matches(':hover') && !$('.menu-pantallas')) { d.classList.remove('visible'); document.body.classList.add('sin-cursor'); } }, 3000);
    };
    document.addEventListener('mousemove', mostrar); document.addEventListener('touchstart', mostrar, { passive: true });
    mostrar();
  }
  function alternarMenu(forzar) {
    const m = $('.menu-pantallas');
    if (m || forzar === false) { m && m.remove(); return; }
    const d = document.createElement('div'); d.className = 'menu-pantallas';
    d.innerHTML = flujo().map(p => `<button data-acc="ir" data-p="${esc(p)}" class="${p === pantalla ? 'activo' : ''}">${esc(nombrePantalla(p))}</button>`).join('');
    document.body.append(d);
  }
  function pintarEstado() {
    const p = $('#pEstado'), t = $('#tEstado'), m = $('#bMusica');
    if (p) { p.className = 'punto ' + estadoCon; t.textContent = { enlinea: 'En línea', conectando: 'Conectando…', error: 'Sin conexión' }[estadoCon] || ''; }
    if (m) m.textContent = Musica.sonando() ? '🔊' : '🔇';
    const n = $('#nEstado');
    if (n) {
      const e = Nube.estado();
      const t = { apagada: ['💾 Guardar', 'Esta computadora todavía no guarda: clic para ver qué hacer'],
        pendiente: ['💾 Guardar', 'Hay cambios sin guardar: clic para guardarlos ahora (Ctrl+S)'],
        guardando: ['💾 Guardando…', 'Guardando'],
        guardado: ['✔ Guardado ' + Nube.anio(), 'Todo está guardado, en la fiesta de ' + Nube.anio()],
        error: ['⚠ No se guardó', 'No se pudo guardar: ' + Nube.error() + '. Clic para reintentar.'] }[e] || ['💾', ''];
      n.textContent = t[0]; n.title = t[1];
      n.className = 'guardar ' + e;
    }
  }

  /* ---------- cambios que llegan de otras computadoras ---------- */
  function cambioNube(doc) {
    if (doc === 'usuarios') {
      // el Administrador cambió los usuarios: si este usuario ya no existe o cambió su contraseña, debe volver a entrar
      if (!Acceso.sesion()) { aviso('Tu acceso cambió: vuelve a entrar con el usuario que te dio el Administrador', true, 5000); setTimeout(() => location.reload(), 2500); return; }
      if ($('.cfg')) { const t = pestana; cerrarConfig(); abrirConfig(t); }
      renderLuego(); return;
    }
    if (doc === 'anio') { aviso('📅 El Administrador abrió la fiesta de ' + Nube.anio() + '. Cargando…', false, 4000); setTimeout(() => location.reload(), 2500); return; }
    if (doc === 'config') {
      const antes = cfg.codigo;
      cfg = fusionar(base(), LS.get(CLAVE_CFG, null));
      aplicarTema(cfg.tema);
      if (cfg.codigo !== antes) { datos = cargarDatos(); Object.keys(rondas).forEach(k => delete rondas[k]); conectar(); }
      const enc = document.activeElement && document.activeElement.closest && document.activeElement.closest('.cfg');
      if ($('.cfg') && !enc) pintarPestana();
      renderLuego();
    } else if (doc === 'datos_' + cfg.codigo) {
      datos = cargarDatos(); renderLuego();
      if ($('.cfg') && pestana === 'registrados') pintarPestana();
    }
  }

  /* =========================================================
     CONFIGURACIÓN
     ========================================================= */
  const PESTANAS = [
    ['general', '🏠 General'], ['tema', '🎨 Temática'], ['musica', '🎵 Música'], ['ruleta1', '🎡 Ruleta 1 · Registrados'],
    ['ruleta2', '🎡 Ruleta 2 · Excel'], ['nominaciones', '🏆 Nominaciones'], ['paginas', '📄 Páginas adicionales'], ['registrados', '👥 Registrados'],
    ['conexion', '📶 Conexión'], ['usuarios', '🔐 Usuarios'], ['respaldo', '💾 Respaldo']
  ];
  const SOLO_ADMIN = ['conexion', 'usuarios', 'respaldo'];
  const pestanasVisibles = () => PESTANAS.filter(([k]) => Acceso.esAdmin() || !SOLO_ADMIN.includes(k));
  let pestana = 'general';
  function abrirConfig(tab) {
    cerrarConfig(); alternarMenu(false);
    if (tab) pestana = tab;
    if (!pestanasVisibles().some(([k]) => k === pestana)) pestana = 'general';
    const d = document.createElement('div'); d.className = 'cfg';
    d.innerHTML = `<div class="cfg-caja">
      <nav class="cfg-menu"><h2>⚙️ Configuración</h2>
        ${pestanasVisibles().map(([k, t]) => `<button data-tab="${k}">${t}</button>`).join('')}
        <button class="cerrar" data-cerrar>Listo ✓</button></nav>
      <section class="cfg-cont" id="cfgCont"></section></div>`;
    document.body.append(d);
    d.addEventListener('click', e => {
      if (e.target === d || e.target.closest('[data-cerrar]')) { cerrarConfig(); return; }
      const t = e.target.closest('[data-tab]'); if (t && t.closest('.cfg-menu')) { pestana = t.dataset.tab; pintarPestana(); }
    });
    d.addEventListener('input', alCambiar); d.addEventListener('change', alCambiar);
    pintarPestana();
  }
  function cerrarConfig() { const c = $('.cfg'); if (c) { c.remove(); if (!girando && !revelando) render(); } }

  const leerRuta = (ruta) => ruta.split('.').reduce((o, k) => o?.[k], cfg);
  function ponerRuta(ruta, v) { const ks = ruta.split('.'), ult = ks.pop(); ks.reduce((o, k) => o[k], cfg)[ult] = v; }
  const campo = (etq, ruta, tipo = 'text', extra = '') => `<div class="campo"><label>${etq}</label><input type="${tipo}" data-k="${ruta}" value="${esc(leerRuta(ruta))}" ${extra}></div>`;
  const check = (etq, ruta) => `<label class="check"><input type="checkbox" data-k="${ruta}" ${leerRuta(ruta) ? 'checked' : ''}> ${etq}</label>`;

  function alCambiar(e) {
    const el = e.target, ruta = el.dataset.k;
    if (!ruta) return;
    const vivo = ['text', 'url', 'number', 'range'].includes(el.type);
    if (vivo !== (e.type === 'input')) return; // cada control se guarda una sola vez
    let v = el.type === 'checkbox' ? el.checked : el.type === 'number' || el.type === 'range' ? Number(el.value) : el.value;
    if (ruta === 'capacidad') v = Math.max(1, v | 0);
    ponerRuta(ruta, v); guardarCfg();
    if (ruta === 'musica.volumen') Musica.configurar({ volumen: v });
    if (ruta === 'musica.efectos') Musica.configurar({ efectos: v });
    if (ruta === 'musica.fuente') { Musica.configurar({ fuente: v }); reiniciarMusica(); }
    if (ruta === 'musica.activa') { if (v) Musica.iniciar(temaActual.musica); else Musica.detener(); pintarEstado(); }
    if (ruta === 'firebase') { clearTimeout(alCambiar.t); alCambiar.t = setTimeout(conectar, 900); }
    if (ruta.endsWith('.modo') || ruta === 'logoHotel') pintarPestana();
    if (ruta.startsWith('ruleta')) { const k = ruta.split('.')[0]; if (rondas[k] && !rondas[k].giros.length) delete rondas[k]; }
  }

  function pintarPestana() {
    if (!pestanasVisibles().some(([k]) => k === pestana)) pestana = 'general';
    $$('.cfg-menu [data-tab]').forEach(b => b.classList.toggle('activo', b.dataset.tab === pestana));
    const c = $('#cfgCont'); if (!c) return;
    const f = {
      general: tabGeneral, tema: tabTema, musica: tabMusica, ruleta1: () => tabRuleta('ruleta1'), ruleta2: () => tabRuleta('ruleta2'),
      nominaciones: tabNominaciones, paginas: tabPaginas, registrados: tabRegistrados, conexion: tabConexion, usuarios: tabUsuarios, respaldo: tabRespaldo
    }[pestana];
    c.onclick = c.oninput = c.onchange = null;
    c.innerHTML = ''; f(c); c.scrollTop = 0;
  }

  function tabGeneral(c) {
    c.innerHTML = `<h3>General</h3><p class="ayuda">Textos de la pantalla de bienvenida y el orden de la fiesta.</p>
      ${campo('Nombre del evento', 'evento')}
      ${campo('Subtítulo (arriba del nombre)', 'subtitulo')}
      ${campo('Mensaje de bienvenida', 'mensaje')}
      <div class="fila">${campo('¿Para cuántas personas es? (meta de registros)', 'capacidad', 'number', 'min="1" max="5000"')}</div>
      ${check('Pedir también el área / departamento al registrarse', 'pedirArea')}
      ${check('Usar el logo oficial del hotel (Sheraton Quito)', 'logoHotel')}
      <div class="campo"><span class="lbl">Otro logo (opcional: si subes uno, reemplaza al del hotel en la bienvenida, la ruleta y el cierre)</span>
        <div class="acciones">${logoActual() ? `<img class="logo-prev" src="${logoActual()}" alt="">` : ''}
          <label class="bt">📁 Elegir imagen<input type="file" accept="image/*" id="fLogo" hidden></label>
          ${cfg.logo ? '<button class="bt rojo" id="bQuitarLogo">Quitar este logo</button>' : ''}</div></div>
      <h3 style="margin-top:26px">Orden de la fiesta</h3>
      <p class="ayuda">Bienvenida → Ruleta 1 → Ruleta 2 → Nominaciones → Cierre. Desmarca lo que no vayas a usar. Para poner pantallas tuyas en medio, usa 📄 Páginas adicionales.</p>
      ${check('Ruleta 1: con las personas registradas por QR', 'flujo.ruleta1')}
      ${check('Ruleta 2: con la lista del Excel', 'flujo.ruleta2')}
      ${check('Nominaciones con votación por QR', 'flujo.nominaciones')}
      <h3 style="margin-top:26px">Pantalla de cierre</h3>
      ${campo('Título', 'cierre.titulo')}${campo('Texto', 'cierre.texto')}`;
    $('#fLogo', c).onchange = async e => {
      const a = e.target.files[0]; if (!a) return;
      try { cfg.logo = await reducirImagen(a, { lado: 500, cuadrada: false, png: true }); guardarCfg(); pintarPestana(); } catch (er) { aviso(er.message, true); }
    };
    const q = $('#bQuitarLogo', c); if (q) q.onclick = () => { cfg.logo = ''; guardarCfg(); pintarPestana(); };
  }

  function tabTema(c) {
    c.innerHTML = `<h3>Temática</h3><p class="ayuda">Cambia colores, letras, adornos, colores de la ruleta y la música de fondo. Se aplica al instante en la pantalla y en los celulares.</p>
      <div class="temas">${Object.entries(TEMAS).map(([k, t]) => `
        <button class="tema-op ${cfg.tema === k ? 'activo' : ''}" data-tema="${k}">
          <div class="prev" style="background:${t.fondo};color:${t.fg}"><span>${t.emoji}</span><b style="font-family:${t.fuenteTitulo};color:${t.acento}">${esc(t.nombre)}</b></div>
          <div class="tx">${esc(t.desc)}</div></button>`).join('')}</div>`;
    c.onclick = e => {
      const b = e.target.closest('[data-tema]'); if (!b) return;
      cfg.tema = b.dataset.tema; guardarCfg(); aplicarTema(cfg.tema); reiniciarMusica(); pintarPestana();
    };
  }

  function tabMusica(c) {
    c.innerHTML = `<h3>Música y sonidos</h3>
      <p class="ayuda">Cada temática trae su propia música generada automáticamente (sin derechos de autor). También puedes poner tu propia canción en MP3.
      Por seguridad del navegador, la música empieza con el primer clic o tecla en la pantalla.</p>
      ${check('Música de fondo encendida', 'musica.activa')}
      <div class="campo"><label>Volumen de la música</label><input type="range" min="0" max="1" step="0.05" data-k="musica.volumen" value="${cfg.musica.volumen}"></div>
      <div class="campo"><label>¿Qué música suena?</label>
        <select data-k="musica.fuente">
          <option value="tema" ${cfg.musica.fuente === 'tema' ? 'selected' : ''}>La música de la temática (${esc(temaActual.nombre)})</option>
          <option value="archivo" ${cfg.musica.fuente === 'archivo' ? 'selected' : ''}>Mi propia canción (archivo MP3)</option>
        </select></div>
      <div class="acciones">
        <label class="bt">📁 Subir canción (MP3)<input type="file" accept="audio/*" id="fMusica" hidden></label>
        <span id="estMusica" class="${Musica.tieneArchivo() ? 'etiqueta-ok' : 'ayuda'}">${Musica.tieneArchivo() ? '✔ Hay una canción cargada' : 'No hay canción propia cargada'}</span>
        ${Musica.tieneArchivo() ? '<button class="bt rojo peq" id="bQuitarMus">Quitar canción</button>' : ''}
      </div>
      <div class="acciones"><button class="bt oro" id="bProbar">▶ Probar música</button><button class="bt" id="bParar">■ Detener</button></div>
      ${check('Efectos de sonido (ruleta, redoble, fanfarria, aplausos)', 'musica.efectos')}
      <div class="acciones"><button class="bt" id="bFx1">🔔 Probar registro</button><button class="bt" id="bFx2">🥁 Probar redoble</button><button class="bt" id="bFx3">🎺 Probar fanfarria</button><button class="bt" id="bFx4">❌ Probar eliminado</button></div>`;
    $('#fMusica', c).onchange = async e => {
      const a = e.target.files[0]; if (!a) return;
      try { await IDB.poner('musica', a); Musica.ponerArchivo(a); cfg.musica.fuente = 'archivo'; Musica.configurar({ fuente: 'archivo' }); guardarCfg(); aviso('Canción cargada ✔'); pintarPestana(); }
      catch (er) { aviso('No se pudo guardar la canción: ' + er.message, true); }
    };
    const q = $('#bQuitarMus', c); if (q) q.onclick = async () => { await IDB.borrar('musica'); Musica.ponerArchivo(null); cfg.musica.fuente = 'tema'; Musica.configurar({ fuente: 'tema' }); guardarCfg(); reiniciarMusica(); pintarPestana(); };
    $('#bProbar', c).onclick = () => { musicaPendiente = false; cfg.musica.activa = true; guardarCfg(); Musica.iniciar(temaActual.musica); pintarEstado(); pintarPestana(); };
    $('#bParar', c).onclick = () => { cfg.musica.activa = false; guardarCfg(); Musica.detener(); pintarEstado(); pintarPestana(); };
    $('#bFx1', c).onclick = () => Musica.registro();
    $('#bFx2', c).onclick = () => Musica.redoble(2);
    $('#bFx3', c).onclick = () => Musica.fanfarria();
    $('#bFx4', c).onclick = () => Musica.eliminado();
  }

  function tabRuleta(clave) {
    const c = $('#cfgCont'), rc = cfg[clave], es2 = clave === 'ruleta2';
    const gan = datos.ganadores[clave];
    c.innerHTML = `<h3>${es2 ? 'Ruleta 2 · Lista del Excel' : 'Ruleta 1 · Personas registradas'}</h3>
      <p class="ayuda">${es2 ? 'Participan todos los nombres de la lista que subas (Excel .xlsx o .csv). Se toma la columna "Nombre" (y "Apellido" si existe); si no hay encabezados, la primera columna.' : 'Participan las personas que se registraron con el QR de la bienvenida.'}</p>
      ${campo('Título de la ruleta', clave + '.titulo')}
      <div class="campo"><label>¿Quién gana?</label>
        <select data-k="${clave}.modo">
          <option value="primero" ${rc.modo === 'primero' ? 'selected' : ''}>El primer nombre que salga gana</option>
          <option value="tercero" ${rc.modo === 'tercero' ? 'selected' : ''}>Mejor de 3: el 1.º y 2.º quedan eliminados, el 3.º gana</option>
          <option value="posicion" ${rc.modo === 'posicion' ? 'selected' : ''}>Otro orden: elegir en qué giro sale el ganador</option>
        </select></div>
      ${rc.modo === 'posicion' ? campo('El ganador es el nombre que salga en el giro número… (los anteriores quedan eliminados)', clave + '.posicion', 'number', 'min="1" max="50"') : ''}
      ${campo('Premio (también se puede cambiar en la misma pantalla de la ruleta)', clave + '.premio')}
      ${es2 ? `
        <div class="campo"><span class="lbl">Lista de nombres</span>
          <div class="acciones"><label class="bt oro">📊 Subir Excel o CSV<input type="file" accept=".xlsx,.xlsm,.csv,.txt,.xls" id="fExcel" hidden></label>
          <span class="ayuda" id="cuentaNom" style="margin:0">${rc.nombres.length} nombres cargados</span></div>
          <textarea data-lista="1" placeholder="O escribe / pega un nombre por línea">${esc(rc.nombres.join('\n'))}</textarea></div>
        ${check('No incluir a quienes ya ganaron en la Ruleta 1', 'ruleta2.excluirGanadores')}` : `<p class="ayuda">Ahora hay <b>${listaRegs().length}</b> personas registradas.</p>`}
      <h3 style="margin-top:22px">Ganadores de esta ruleta</h3>
      <p class="ayuda">Quien ya ganó no vuelve a entrar a esta ruleta.</p>
      <div class="lista-reg">${gan.length ? gan.map(g => `<div><span>🏆 ${esc(g.nombre)} <small>${esc(g.premio || '')}</small></span></div>`).join('') : '<div><span class="ayuda" style="margin:0">Todavía no hay ganadores</span></div>'}</div>
      <div class="acciones" style="margin-top:12px">${gan.length ? `<button class="bt rojo" id="bBorrarGan">Borrar ganadores de esta ruleta</button>` : ''}</div>`;
    if (es2) {
      const ta = $('textarea[data-lista]', c);
      ta.addEventListener('input', () => {
        rc.nombres = ta.value.split(/\r?\n/).map(s => s.trim()).filter(Boolean); guardarCfg();
        $('#cuentaNom').textContent = rc.nombres.length + ' nombres cargados'; delete rondas.ruleta2;
      });
      $('#fExcel', c).onchange = async e => {
        const a = e.target.files[0]; if (!a) return;
        try {
          const nombres = await LectorExcel.leerArchivo(a);
          if (!nombres.length) { aviso('No se encontraron nombres en el archivo', true); return; }
          rc.nombres = nombres; guardarCfg(); delete rondas.ruleta2;
          aviso(`✔ ${nombres.length} nombres cargados desde ${a.name}`); tabRuleta(clave);
        } catch (er) { aviso(er.message, true, 6000); }
      };
    }
    const bb = $('#bBorrarGan', c);
    if (bb) bb.onclick = () => { if (confirm('¿Borrar la lista de ganadores de esta ruleta? Podrán volver a participar.')) { datos.ganadores[clave] = []; delete rondas[clave]; guardarDatos(); tabRuleta(clave); } };
  }

  const SUGERENCIAS = ['El mejor amigo', 'El alma de la fiesta', 'El más puntual', 'El mejor compañero', 'El más chistoso', 'El mejor bailarín', 'Colaborador del año', 'La sonrisa del hotel', 'El más servicial', 'El mejor vestido de la noche'];
  function tabNominaciones(c) {
    const noms = cfg.nominaciones;
    c.innerHTML = `<h3>Nominaciones</h3>
      <p class="ayuda">Cada nominación es una pantalla con los candidatos (nombre y foto) y un QR para votar desde el celular. Al dar clic en "Revelar ganador" se cierra la votación y aparece el ganador. Se muestran en este orden.</p>
      <div class="sugerencias">${SUGERENCIAS.map(s => `<button class="bt peq" data-sug="${esc(s)}">＋ ${esc(s)}</button>`).join('')}</div>
      ${noms.map((n, i) => {
        const vot = conteo(n).total, res = datos.resultados[n.id];
        return `<div class="caja-nom" data-nid="${n.id}">
          <div class="cab"><b style="color:#d4af37">${i + 1}.</b><input class="txt" data-nk="titulo" value="${esc(n.titulo)}" placeholder="Título de la nominación">
            <button class="bt peq" data-n="arriba" title="Subir">↑</button><button class="bt peq" data-n="abajo" title="Bajar">↓</button><button class="bt peq rojo" data-n="borrar" title="Eliminar">🗑</button></div>
          <div class="campo"><input type="text" data-nk="descripcion" value="${esc(n.descripcion)}" placeholder="Descripción (opcional)"></div>
          ${n.candidatos.map(cd => `<div class="cand-ed" data-cid="${cd.id}">
              <label class="ft" title="Subir foto">${cd.foto ? `<img src="${cd.foto}" alt="">` : '📷 Foto'}<input type="file" accept="image/*" hidden data-foto="1"></label>
              <input class="txt" data-ck="nombre" value="${esc(cd.nombre)}" placeholder="Nombre del candidato">
              <span>${cd.foto ? '<button class="bt peq" data-c="sinfoto">Quitar foto</button>' : ''} <button class="bt peq rojo" data-c="borrar">✕</button></span></div>`).join('')}
          <div class="acciones"><button class="bt" data-n="cand">＋ Candidato</button>
            <span class="ayuda" style="margin:0">🗳️ ${vot} votos ${res ? '· <b style="color:#4ade80">resultado revelado</b>' : ''}</span>
            ${vot || res ? '<button class="bt peq rojo" data-n="reiniciar">Reiniciar votos</button>' : ''}</div>
        </div>`;
      }).join('')}
      <button class="bt oro" data-n="nueva">＋ Nueva nominación</button>`;

    const buscar = el => { const caja = el.closest('[data-nid]'); return caja ? cfg.nominaciones.find(n => n.id === caja.dataset.nid) : null; };
    c.oninput = e => {
      const el = e.target, nom = buscar(el); if (!nom) return;
      if (el.dataset.nk) { nom[el.dataset.nk] = el.value; guardarCfg(); }
      if (el.dataset.ck) { const cd = nom.candidatos.find(x => x.id === el.closest('[data-cid]').dataset.cid); cd.nombre = el.value; guardarCfg(); }
    };
    c.onchange = async e => {
      const el = e.target; if (!el.dataset.foto) return;
      const nom = buscar(el), cd = nom.candidatos.find(x => x.id === el.closest('[data-cid]').dataset.cid), a = el.files[0];
      if (!a) return;
      try { cd.foto = await reducirImagen(a, { lado: 320 }); guardarCfg(); tabNominaciones(c); } catch (er) { aviso(er.message, true); }
    };
    c.onclick = e => {
      const s = e.target.closest('[data-sug]');
      if (s) { cfg.nominaciones.push({ id: nuevoId(), titulo: s.dataset.sug, descripcion: '', candidatos: [1, 2, 3].map(i => ({ id: nuevoId() + i, nombre: 'Candidato ' + i, foto: '' })) }); guardarCfg(); tabNominaciones(c); c.scrollTop = c.scrollHeight; return; }
      const b = e.target.closest('[data-n],[data-c]'); if (!b) return;
      const nom = buscar(b), lista = cfg.nominaciones, i = nom ? lista.indexOf(nom) : -1;
      const a = b.dataset.n || b.dataset.c;
      if (b.dataset.n === 'nueva') { lista.push({ id: nuevoId(), titulo: 'Nueva nominación', descripcion: '', candidatos: [1, 2, 3].map(k => ({ id: nuevoId() + k, nombre: 'Candidato ' + k, foto: '' })) }); }
      else if (a === 'arriba' && i > 0) [lista[i - 1], lista[i]] = [lista[i], lista[i - 1]];
      else if (a === 'abajo' && i < lista.length - 1) [lista[i + 1], lista[i]] = [lista[i], lista[i + 1]];
      else if (a === 'borrar' && b.dataset.n) { if (!confirm(`¿Eliminar la nominación "${nom.titulo}"?`)) return; lista.splice(i, 1); }
      else if (a === 'cand') { if (nom.candidatos.length >= 12) { aviso('Máximo 12 candidatos por nominación', true); return; } nom.candidatos.push({ id: nuevoId(), nombre: 'Candidato ' + (nom.candidatos.length + 1), foto: '' }); }
      else if (a === 'reiniciar') { if (!confirm('¿Borrar todos los votos y el resultado de esta nominación?')) return; delete datos.votos[nom.id]; delete datos.resultados[nom.id]; guardarDatos(); }
      else if (b.dataset.c) {
        const cd = nom.candidatos.find(x => x.id === b.closest('[data-cid]').dataset.cid);
        if (a === 'sinfoto') cd.foto = '';
        if (a === 'borrar') { if (nom.candidatos.length <= 2) { aviso('Cada nominación necesita al menos 2 candidatos', true); return; } nom.candidatos.splice(nom.candidatos.indexOf(cd), 1); }
      } else return;
      guardarCfg(); tabNominaciones(c);
    };
  }

  const PLANTILLAS_PAG = [
    { icono: '🏆', titulo: 'Estas son las nominaciones', subtitulo: 'Esta noche premiamos a', auto: 'nominaciones', texto: '' },
    { icono: '🎉', titulo: 'Nuestros ganadores', subtitulo: 'Felicitaciones', auto: 'ganadores', texto: '' },
    { icono: '🍽️', titulo: 'Programa de la noche', subtitulo: '', auto: '', texto: '19:00 Bienvenida\n20:00 Cena\n21:00 Sorteos y nominaciones\n22:00 ¡A bailar!' },
    { icono: '🙏', titulo: 'Gracias a nuestro equipo', subtitulo: '', auto: '', texto: '', estilo: 'texto' }
  ];
  function tabPaginas(c) {
    const pags = cfg.paginas || (cfg.paginas = []);
    const opcionesPos = sel => {
      const base = flujoBase().map(p => [p, nombrePantalla(p)]);
      base.push(['fin', '— Antes del cierre (al final) —']);
      return base.map(([k, t]) => `<option value="${esc(k)}" ${k === sel ? 'selected' : ''}>Después de: ${esc(t)}</option>`).join('');
    };
    c.innerHTML = `<h3>Páginas adicionales</h3>
      <p class="ayuda">Agrega las pantallas que quieras (por ejemplo "Estas son las nominaciones", el programa de la noche o un agradecimiento) y elige en qué parte de la fiesta aparecen. Usan automáticamente los colores, letras y adornos de la temática elegida, y salen en el menú ☰ de la pantalla.</p>
      <div class="sugerencias">${PLANTILLAS_PAG.map((p, i) => `<button class="bt peq" data-plant="${i}">＋ ${esc(p.icono + ' ' + p.titulo)}</button>`).join('')}</div>
      ${pags.map((g, i) => `<div class="caja-nom" data-pid="${g.id}">
        <div class="cab"><b style="color:#d4af37">${i + 1}.</b>
          <input class="txt" data-pk="icono" value="${esc(g.icono || '')}" placeholder="🙂" style="max-width:60px;flex:0 0 60px;text-align:center" title="Ícono o emoji">
          <input class="txt" data-pk="titulo" value="${esc(g.titulo || '')}" placeholder="Título de la página">
          <button class="bt peq" data-p="ver" title="Ver en la pantalla">👁 Ver</button>
          <button class="bt peq" data-p="arriba" title="Subir">↑</button><button class="bt peq" data-p="abajo" title="Bajar">↓</button><button class="bt peq rojo" data-p="borrar" title="Eliminar">🗑</button></div>
        <div class="campo"><label>¿Dónde aparece?</label><select data-pk="despues">${opcionesPos(g.despues)}</select></div>
        <div class="campo"><label>Texto pequeño arriba del título (opcional)</label><input type="text" data-pk="subtitulo" value="${esc(g.subtitulo || '')}"></div>
        <div class="campo"><label>Contenido (cada línea es un punto)</label><textarea data-pk="texto" class="pg-ed" placeholder="Escribe aquí lo que quieras mostrar">${esc(g.texto || '')}</textarea></div>
        <div class="fila">
          <div class="campo"><label>Mostrar el contenido como</label><select data-pk="estilo">
            <option value="lista" ${g.estilo !== 'texto' ? 'selected' : ''}>Tarjetas numeradas</option>
            <option value="texto" ${g.estilo === 'texto' ? 'selected' : ''}>Párrafos de texto</option></select></div>
          <div class="campo"><label>Agregar automáticamente</label><select data-pk="auto">
            <option value="" ${!g.auto ? 'selected' : ''}>Nada</option>
            <option value="nominaciones" ${g.auto === 'nominaciones' ? 'selected' : ''}>La lista de nominaciones</option>
            <option value="ganadores" ${g.auto === 'ganadores' ? 'selected' : ''}>Los ganadores hasta ese momento</option></select></div>
        </div>
        <div class="lbl" style="margin:6px 0">Fotos (opcional, hasta 12)</div>
        ${(g.fotos || []).map(f => `<div class="cand-ed" data-fid="${f.id}">
          <label class="ft" title="Subir foto">${f.foto ? `<img src="${f.foto}" alt="">` : '📷 Foto'}<input type="file" accept="image/*" hidden data-pfoto="1"></label>
          <input class="txt" data-fk="nombre" value="${esc(f.nombre || '')}" placeholder="Nombre o leyenda">
          <span><button class="bt peq rojo" data-f="borrar">✕</button></span></div>`).join('')}
        <div class="acciones"><button class="bt" data-p="foto">＋ Foto</button></div>
      </div>`).join('')}
      <button class="bt oro" data-p="nueva">＋ Nueva página</button>`;

    const buscar = el => { const caja = el.closest('[data-pid]'); return caja ? pags.find(x => x.id === caja.dataset.pid) : null; };
    const nueva = (base = {}) => ({ id: nuevoId(), icono: '📄', titulo: 'Nueva página', subtitulo: '', texto: '', estilo: 'lista', auto: '', fotos: [], despues: 'fin', ...base });
    c.oninput = e => {
      const el = e.target, pg = buscar(el); if (!pg) return;
      if (el.dataset.pk && el.tagName !== 'SELECT') { pg[el.dataset.pk] = el.value; guardarCfg(); }
      if (el.dataset.fk) { const f = pg.fotos.find(x => x.id === el.closest('[data-fid]').dataset.fid); f.nombre = el.value; guardarCfg(); }
    };
    c.onchange = async e => {
      const el = e.target, pg = buscar(el); if (!pg) return;
      if (el.tagName === 'SELECT' && el.dataset.pk) { pg[el.dataset.pk] = el.value; guardarCfg(); return; }
      if (!el.dataset.pfoto) return;
      const f = pg.fotos.find(x => x.id === el.closest('[data-fid]').dataset.fid), a = el.files[0]; if (!a) return;
      try { f.foto = await reducirImagen(a, { lado: 360 }); guardarCfg(); tabPaginas(c); } catch (er) { aviso(er.message, true); }
    };
    c.onclick = e => {
      const pl = e.target.closest('[data-plant]');
      if (pl) { const b = PLANTILLAS_PAG[+pl.dataset.plant]; pags.push(nueva({ ...b, despues: b.auto === 'nominaciones' ? (cfg.flujo.ruleta2 ? 'ruleta2' : cfg.flujo.ruleta1 ? 'ruleta1' : 'bienvenida') : 'fin' })); guardarCfg(); tabPaginas(c); c.scrollTop = c.scrollHeight; return; }
      const b = e.target.closest('[data-p],[data-f]'); if (!b) return;
      const pg = buscar(b), i = pg ? pags.indexOf(pg) : -1, a = b.dataset.p || b.dataset.f;
      if (a === 'nueva') { pags.push(nueva()); guardarCfg(); tabPaginas(c); c.scrollTop = c.scrollHeight; return; }
      if (a === 'ver') { pantalla = 'pag:' + pg.id; localStorage.setItem('fiesta.pantalla', pantalla); cerrarConfig(); return; }
      if (a === 'arriba' && i > 0) [pags[i - 1], pags[i]] = [pags[i], pags[i - 1]];
      else if (a === 'abajo' && i < pags.length - 1) [pags[i + 1], pags[i]] = [pags[i], pags[i + 1]];
      else if (a === 'borrar' && b.dataset.p) { if (!confirm(`¿Eliminar la página "${pg.titulo}"?`)) return; pags.splice(i, 1); }
      else if (a === 'foto') { pg.fotos = pg.fotos || []; if (pg.fotos.length >= 12) { aviso('Máximo 12 fotos por página', true); return; } pg.fotos.push({ id: nuevoId(), foto: '', nombre: '' }); }
      else if (a === 'borrar' && b.dataset.f) { pg.fotos = pg.fotos.filter(x => x.id !== b.closest('[data-fid]').dataset.fid); }
      else return;
      guardarCfg(); tabPaginas(c);
    };
  }

  function tabRegistrados(c) {
    const regs = listaRegs();
    c.innerHTML = `<h3>Personas registradas (${regs.length} de ${cfg.capacidad})</h3>
      <p class="ayuda">Llegan solas cuando escanean el QR. Aquí puedes agregar a alguien a mano (por ejemplo si no tiene celular) o quitar registros repetidos.</p>
      <div class="acciones"><input class="txt" id="inManual" placeholder="Nombre y apellido" style="max-width:340px"><button class="bt oro" id="bManual">＋ Agregar</button><button class="bt" id="bPrueba">🧪 Agregar personas de prueba</button></div>
      <div class="lista-reg">${regs.length ? regs.map((r, i) => `<div><span>${i + 1}. ${esc(r.nombre)}${r.area ? `<small>${esc(r.area)}</small>` : ''}</span><button class="bt peq rojo" data-quitar="${esc(r.dev)}">Quitar</button></div>`).join('') : '<div><span class="ayuda" style="margin:0">Aún no hay registros</span></div>'}</div>
      <div class="acciones" style="margin-top:14px"><button class="bt" id="bCsv">⬇ Descargar lista (Excel CSV)</button>${regs.length ? '<button class="bt rojo" id="bVaciar">Borrar todos los registros</button>' : ''}</div>`;
    const agregar = () => {
      const v = capitalizar($('#inManual').value); if (v.length < 2) return;
      recibir({ id: nuevoId(), tipo: 'reg', dev: 'manual-' + nuevoId(), nombre: v, ts: Date.now() }); tabRegistrados(c);
      setTimeout(() => $('#inManual')?.focus(), 0);
    };
    $('#bManual', c).onclick = agregar;
    $('#bPrueba', c).onclick = () => {
      const nom = ['Ana', 'Luis', 'María', 'Carlos', 'Sofía', 'Jorge', 'Paola', 'Diego', 'Lucía', 'Andrés', 'Valeria', 'Pablo', 'Camila', 'Javier', 'Daniela', 'Marco', 'Gabriela', 'Fernando', 'Elena', 'Ricardo'];
      const ape = ['Andrade', 'Torres', 'Salazar', 'Mena', 'Villacís', 'Cevallos', 'Herrera', 'Ortiz', 'Paredes', 'Lara', 'Ruiz', 'Espinosa', 'Mora', 'Castro', 'Vega', 'León'];
      const falta = Math.max(5, Math.min(60, cfg.capacidad - listaRegs().length));
      for (let i = 0; i < falta; i++) recibir({ id: nuevoId() + i, tipo: 'reg', dev: 'prueba-' + nuevoId() + i, nombre: nom[azarInt(nom.length)] + ' ' + ape[azarInt(ape.length)] + ' (prueba)', ts: Date.now() - 600000 });
      aviso(`🧪 Se agregaron ${falta} personas de prueba. Bórralas antes de la fiesta con "Borrar todos los registros".`, false, 6000);
      tabRegistrados(c);
    };
    $('#inManual', c).onkeydown = e => { if (e.key === 'Enter') agregar(); };
    c.onclick = e => {
      const q = e.target.closest('[data-quitar]'); if (!q) return;
      const r = datos.regs[q.dataset.quitar]; if (!r) return;
      datos.borrados.push(r.id); delete datos.regs[q.dataset.quitar]; delete rondas.ruleta1; guardarDatos(); tabRegistrados(c);
    };
    $('#bCsv', c).onclick = () => {
      const filas = [['N', 'Nombre', 'Área', 'Hora']].concat(regs.map((r, i) => [i + 1, r.nombre, r.area || '', new Date(r.ts).toLocaleString('es-EC')]));
      descargar('registrados-fiesta.csv', '\uFEFF' + filas.map(f => f.map(x => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\r\n'), 'text/csv;charset=utf-8');
    };
    const v = $('#bVaciar', c);
    if (v) v.onclick = () => {
      if (!confirm(`¿Borrar los ${regs.length} registros? Esto no se puede deshacer.`)) return;
      regs.forEach(r => datos.borrados.push(r.id)); datos.regs = {}; delete rondas.ruleta1; guardarDatos(); tabRegistrados(c);
    };
  }

  function tabConexion(c) {
    const fb = Conexion.limpiarFirebase(cfg.firebase);
    c.innerHTML = `<h3>💾 Guardado</h3>
      <p class="ayuda">Guarda la configuración, las fotos, la lista del Excel, los usuarios, los registros y los ganadores en línea, <b>cifrados</b> con la clave de guardado y separados por año. Así todas las computadoras ven lo mismo y cada año sirve de base para el siguiente.</p>
      <div id="cNube"></div>
      <h3 style="margin-top:26px">Conexión con los celulares</h3>
      <p class="ayuda">Los registros y votos viajan desde los celulares hasta esta pantalla por internet.
      <b>Sin configurar nada</b> funciona con dos servidores públicos gratuitos (EMQX y HiveMQ) y los datos viajan cifrados.
      Si quieres un servicio propio del hotel, usa <b>Firebase</b> (gratis, de Google): crea un proyecto, activa "Realtime Database" y pega aquí su dirección.
      Los pasos están en el archivo LEEME.md.</p>
      <p>Estado: <i class="punto ${estadoCon}"></i> ${{ enlinea: 'En línea', conectando: 'Conectando…', error: 'Sin conexión' }[estadoCon]} · usando <b>${fb ? 'Firebase' : 'servidores públicos (cifrado)'}</b></p>
      <div class="campo"><label>Dirección de Firebase Realtime Database (opcional)</label>
        <input type="url" data-k="firebase" value="${esc(cfg.firebase)}" placeholder="https://mi-fiesta-default-rtdb.firebaseio.com"></div>
      <div class="acciones"><button class="bt" id="bProbarFb">Probar Firebase</button><span id="resFb"></span></div>
      <h3 style="margin-top:22px">Código del evento</h3>
      <p class="ayuda">Identifica esta fiesta. Los QR lo llevan dentro. Si empiezas un evento nuevo, los registros y votos empiezan desde cero (la configuración se mantiene) y los QR cambian.</p>
      <p style="font-family:Consolas,monospace;font-size:20px;color:#f3d77a">${esc(cfg.codigo)}</p>
      <div class="acciones"><button class="bt rojo" id="bNuevoEv">Empezar evento nuevo (desde cero)</button>
        <a class="bt" href="${esc(urlRegistro())}" target="_blank" rel="noopener">📱 Abrir la página de registro (prueba)</a></div>`;
    panelNube($('#cNube', c));
    $('#bProbarFb', c).onclick = async () => {
      const r = $('#resFb'), f = Conexion.limpiarFirebase(cfg.firebase);
      if (!f) { r.className = 'etiqueta-mal'; r.textContent = 'La dirección no parece de Firebase (debe terminar en firebaseio.com o firebasedatabase.app)'; return; }
      r.className = 'ayuda'; r.textContent = 'Probando…';
      try {
        const resp = await fetch(`https://${f}/fiesta/${cfg.codigo}.json?shallow=true`);
        if (resp.ok) { r.className = 'etiqueta-ok'; r.textContent = '✔ Conexión correcta'; conectar(); }
        else { r.className = 'etiqueta-mal'; r.textContent = resp.status === 401 ? '✖ Firebase no da permiso: revisa las reglas (ver LEEME.md)' : '✖ Error ' + resp.status; }
      } catch (er) { r.className = 'etiqueta-mal'; r.textContent = '✖ No se pudo conectar'; }
    };
    $('#bNuevoEv', c).onclick = () => {
      if (!confirm('¿Empezar un evento nuevo? Los registros, votos y ganadores actuales dejarán de verse (la configuración se mantiene) y los QR cambiarán.')) return;
      cfg.codigo = nuevoCodigo(); guardarCfg(); datos = cargarDatos();
      Object.keys(rondas).forEach(k => delete rondas[k]); conectar(); tabConexion(c); aviso('Evento nuevo creado ✔');
    };
  }

  function tabUsuarios(c) {
    const yo = Acceso.sesion(), lista = Acceso.usuarios(), admins = lista.filter(u => u.rol === 'admin').length;
    c.innerHTML = `<h3>Usuarios</h3>
      <p class="ayuda"><b>Administrador:</b> puede cambiar toda la configuración y crear usuarios.<br>
      <b>Operador:</b> prepara y maneja la fiesta (General, Temática, Música, Ruletas, Nominaciones, Registrados). No ve Conexión, Usuarios ni Respaldo.<br>
      Las contraseñas se guardan cifradas en esta computadora. Para llevar los usuarios a otra computadora usa 💾 Respaldo.</p>
      <div class="lista-reg">${lista.map(u => `<div data-uid="${u.id}">
          <span>${u.rol === 'admin' ? '🛡️' : '🎛️'} <b>${esc(u.nombre)}</b> <small>${esc(u.usuario)} · ${Acceso.ROLES[u.rol]}${u.id === yo.id ? ' · (tú)' : ''}</small></span>
          <span style="display:flex;gap:6px;flex-wrap:wrap;justify-content:flex-end">
            <button class="bt peq" data-u="clave">🔑 Contraseña</button>
            ${u.id === yo.id ? '' : `<button class="bt peq" data-u="rol">${u.rol === 'admin' ? 'Hacer Operador' : 'Hacer Administrador'}</button><button class="bt peq rojo" data-u="borrar">Eliminar</button>`}
          </span></div>`).join('')}</div>
      <h3 style="margin-top:24px">Nuevo usuario</h3>
      <div class="fila">
        <div class="campo"><label>Nombre</label><input type="text" id="uNom" maxlength="60" placeholder="Ej.: María Pérez"></div>
        <div class="campo"><label>Usuario o correo</label><input type="text" id="uUsu" maxlength="60" autocapitalize="none" placeholder="Ej.: maria.perez@sheratonquito.com"></div>
      </div>
      <div class="fila">
        <div class="campo"><label>Tipo de usuario</label><select id="uRol"><option value="operador">Operador (prepara y maneja la fiesta)</option><option value="admin">Administrador (puede cambiar todo)</option></select></div>
        <div class="campo"><label>Contraseña (mínimo 6)</label><input type="password" id="uCla" autocomplete="new-password"></div>
      </div>
      <button class="bt oro" id="bCrearU">＋ Crear usuario</button>`;
    $('#bCrearU', c).onclick = async () => {
      try {
        await Acceso.crearUsuario({ nombre: $('#uNom').value, usuario: $('#uUsu').value, clave: $('#uCla').value, rol: $('#uRol').value });
        aviso('Usuario creado ✔'); tabUsuarios(c);
      } catch (er) { aviso(er.message, true); }
    };
    c.onclick = async e => {
      const b = e.target.closest('[data-u]'); if (!b) return;
      const id = b.closest('[data-uid]').dataset.uid, l = Acceso.usuarios(), u = l.find(x => x.id === id); if (!u) return;
      if (b.dataset.u === 'clave') {
        const fila = b.closest('[data-uid]');
        if ($('.cambio-clave', fila)) return;
        const f = document.createElement('div'); f.className = 'cambio-clave'; f.style.cssText = 'border:0;padding:6px 0 0;gap:8px;justify-content:flex-start';
        f.innerHTML = '<input class="txt" type="password" placeholder="Nueva contraseña (mínimo 6)" autocomplete="new-password" style="max-width:260px"><button class="bt oro peq">Guardar</button>';
        fila.style.flexWrap = 'wrap'; fila.append(f); $('input', f).focus();
        $('button', f).onclick = async () => {
          try { await Acceso.cambiarClave(id, $('input', f).value); aviso('Contraseña cambiada ✔'); if (id === yo.id) { const n = Acceso.usuarios().find(x => x.id === id); sessionStorage.setItem('fiesta.sesion', JSON.stringify({ id, h: n.hash })); } tabUsuarios(c); }
          catch (er) { aviso(er.message, true); }
        };
        return;
      }
      if (b.dataset.u === 'rol') {
        if (u.rol === 'admin' && admins <= 1) { aviso('Debe quedar al menos un Administrador', true); return; }
        u.rol = u.rol === 'admin' ? 'operador' : 'admin';
      }
      if (b.dataset.u === 'borrar') {
        if (u.rol === 'admin' && admins <= 1) { aviso('Debe quedar al menos un Administrador', true); return; }
        if (!confirm(`¿Eliminar al usuario ${u.nombre}?`)) return;
        l.splice(l.indexOf(u), 1);
      }
      Acceso.guardar(l); tabUsuarios(c);
    };
  }

  function tabRespaldo(c) {
    c.innerHTML = `<h3>Respaldo</h3>
      <p class="ayuda">La configuración se guarda en <b>este navegador</b>. Si vas a proyectar desde otra computadora, descarga el respaldo aquí y cárgalo allá.
      (La canción MP3 propia no va en el respaldo: vuelve a subirla en la otra computadora.)</p>
      <div class="acciones"><button class="bt oro" id="bExp">⬇ Descargar respaldo</button>
        <label class="bt">⬆ Cargar respaldo<input type="file" accept=".json,application/json" id="fImp" hidden></label></div>
      <h3 style="margin-top:22px">Restablecer</h3>
      <p class="ayuda">Vuelve todo a como venía de fábrica (temática, textos, nominaciones…).</p>
      <button class="bt rojo" id="bReset">Restablecer todo</button>`;
    $('#bExp', c).onclick = () => descargar('fiesta-respaldo.json', JSON.stringify({ app: 'fiesta-anual', version: 2, cfg, datos, usuarios: Acceso.usuarios() }, null, 1), 'application/json');
    $('#fImp', c).onchange = async e => {
      const a = e.target.files[0]; if (!a) return;
      try {
        const j = JSON.parse(await a.text());
        if (j.app !== 'fiesta-anual' || !j.cfg) throw new Error('El archivo no es un respaldo de esta página');
        cfg = fusionar(base(), j.cfg); guardarCfg();
        if (j.datos) LS.set('fiesta.datos.' + cfg.codigo, j.datos);
        if (Array.isArray(j.usuarios) && j.usuarios.some(u => u.rol === 'admin')) {
          Acceso.guardar(j.usuarios);
          if (!Acceso.sesion()) { aviso('Respaldo cargado ✔ Ingresa con un usuario del respaldo.'); setTimeout(() => location.reload(), 1500); return; }
        }
        datos = cargarDatos(); Object.keys(rondas).forEach(k => delete rondas[k]);
        aplicarTema(cfg.tema); conectar(); aviso('Respaldo cargado ✔'); pintarPestana();
      } catch (er) { aviso(er.message, true); }
    };
    $('#bReset', c).onclick = () => {
      if (!confirm('¿Restablecer toda la configuración? Se perderán textos, nominaciones, fotos y la lista del Excel.')) return;
      const codigo = cfg.codigo; cfg = base(); cfg.codigo = codigo; guardarCfg(); aplicarTema(cfg.tema); reiniciarMusica(); pintarPestana();
    };
  }

  /* ---------- inicio ---------- */
  async function iniciar() {
    document.body.classList.add('pantalla');
    const previa = LS.get(CLAVE_CFG, null);
    if (previa && !('logoHotel' in previa) && previa.tema === 'gala') previa.tema = 'sheraton'; // configuraciones de la 1.ª versión
    cfg = fusionar(base(), previa);
    guardarCfg();
    datos = cargarDatos();
    aplicarTema(cfg.tema);
    Musica.configurar({ volumen: cfg.musica.volumen, efectos: cfg.musica.efectos, fuente: cfg.musica.fuente });
    try { const blob = await IDB.leer('musica'); if (blob) Musica.ponerArchivo(blob); } catch (e) { /* sin IndexedDB */ }
    crearDock(); teclado(); conectar();
    Nube.escuchar(cambioNube, () => pintarEstado());
    document.addEventListener('pointerdown', e => { if (!e.target.closest('#bMusica, .cfg')) { Musica.desbloquear(); arrancarMusicaSiToca(); } });
    pantalla = localStorage.getItem('fiesta.pantalla') || 'portada';
    if (!flujo().includes(pantalla)) pantalla = 'portada';
    render();
    window.addEventListener('resize', () => { if (rueda) rueda.dibujar(); });
    window.addEventListener('storage', e => { if (e.key === CLAVE_CFG) { cfg = fusionar(base(), LS.get(CLAVE_CFG, null)); aplicarTema(cfg.tema); renderLuego(); } });
    if (!localStorage.getItem('fiesta.visto')) {
      localStorage.setItem('fiesta.visto', '1');
      setTimeout(() => aviso('👋 Mueve el mouse para ver los controles (abajo a la derecha). ⚙️ abre la configuración.', false, 7000), 800);
    }
  }

  return { iniciar };
})();

/* =========================================================
   PÁGINAS DEL CELULAR
   ========================================================= */
function idDispositivo() {
  let d = localStorage.getItem('fiesta.dev');
  if (!d) { d = 'd' + nuevoId() + nuevoId(); localStorage.setItem('fiesta.dev', d); }
  return d;
}
function prepararMovil(tema) {
  document.body.classList.add('movil');
  aplicarTema(TEMAS[tema] ? tema : 'sheraton');
  if (!$('.mv-logo')) {
    const img = document.createElement('img'); img.className = 'mv-logo'; img.alt = 'Sheraton Quito Hotel'; img.src = LOGO_HOTEL.blanco;
    img.onerror = () => img.remove();
    $('#escena').before(img);
  }
}
const AREAS = ['Alimentos y Bebidas', 'Cocina', 'Ama de Llaves', 'Recepción / Front Office', 'Reservas', 'Ventas y Eventos', 'Mantenimiento', 'Seguridad', 'Finanzas', 'Recursos Humanos', 'Sistemas / IT', 'Lavandería', 'Spa y Gimnasio', 'Administración'];

function paginaRegistro() {
  const codigo = Q.get('r') || '', evento = Q.get('e') || 'Fiesta Anual', pideArea = Q.get('a') === '1', fb = Q.get('b') || '';
  prepararMovil(Q.get('t'));
  const e = $('#escena');
  if (!/^[a-z0-9]{6,24}$/.test(codigo)) { e.innerHTML = `<div class="mv"><h1 class="titulo">Código no válido</h1><p>Vuelve a escanear el QR de la pantalla.</p></div>`; return; }
  const clave = 'fiesta.reg.' + codigo;

  const listo = (nombre) => {
    e.innerHTML = `<div class="mv">
      <div class="ev">${esc(evento)}</div>
      <div class="grande">🎉</div>
      <h1 class="titulo">¡Ya estás participando!</h1>
      <div class="nombre-ok">${esc(nombre)}</div>
      <p>Mira la pantalla grande: tu nombre ya aparece ahí. ¡Suerte en los sorteos! 🍀</p>
      <button class="enlace" id="bCorregir">¿Tu nombre está mal escrito? Corregir</button></div>`;
    $('#bCorregir').onclick = () => formulario(nombre);
  };
  const formulario = (previo = '') => {
    e.innerHTML = `<div class="mv">
      <div class="ev">${esc(evento)}</div>
      <h1 class="titulo">¡Bienvenido/a!</h1>
      <p>Regístrate para entrar a la ruleta de premios 🎁</p>
      <form class="tarj" id="fReg" autocomplete="on">
        <label for="inNom">Tu nombre y apellido</label>
        <input id="inNom" name="name" autocomplete="name" maxlength="60" required placeholder="Ej.: María Pérez" value="${esc(previo)}">
        ${pideArea ? `<label for="inArea">Tu área</label><input id="inArea" list="lAreas" maxlength="50" placeholder="Ej.: Cocina"><datalist id="lAreas">${AREAS.map(a => `<option value="${esc(a)}">`).join('')}</datalist>` : ''}
        <button class="btn" id="bReg">Registrarme ✨</button>
      </form></div>`;
    $('#fReg').onsubmit = async ev => {
      ev.preventDefault();
      const nombre = capitalizar($('#inNom').value);
      if (nombre.replace(/[^\p{L}]/gu, '').length < 3) { aviso('Escribe tu nombre completo, por favor', true); return; }
      const b = $('#bReg'); b.disabled = true; b.textContent = 'Enviando…';
      const msg = { id: nuevoId(), tipo: 'reg', dev: idDispositivo(), nombre, area: pideArea ? ($('#inArea').value || '').trim() : '', ts: Date.now() };
      try {
        await Conexion.enviar(msg, { codigo, firebase: fb });
        LS.set(clave, { nombre, ts: msg.ts }); listo(nombre);
      } catch (er) {
        b.disabled = false; b.textContent = 'Intentar otra vez';
        aviso('No se pudo enviar. Revisa tu internet (Wi-Fi o datos) e inténtalo otra vez.', true, 5000);
      }
    };
  };
  const previo = LS.get(clave, null);
  if (previo) listo(previo.nombre); else formulario();
}

function paginaVoto() {
  const codigo = Q.get('v') || '', cat = Q.get('c') || '', titulo = Q.get('q') || 'Nominación', evento = Q.get('e') || '', fb = Q.get('b') || '';
  const opciones = (Q.get('o') || '').split('|').map(s => s.trim()).filter(Boolean);
  prepararMovil(Q.get('t'));
  const e = $('#escena');
  if (!/^[a-z0-9]{6,24}$/.test(codigo) || !cat || opciones.length < 2) { e.innerHTML = `<div class="mv"><h1 class="titulo">Enlace no válido</h1><p>Vuelve a escanear el QR de la pantalla.</p></div>`; return; }
  const clave = 'fiesta.voto.' + codigo + '.' + cat;

  const listo = (i) => {
    e.innerHTML = `<div class="mv"><div class="ev">${esc(evento)}</div><div class="grande">🗳️</div>
      <h1 class="titulo">¡Gracias por votar!</h1><p>Tu voto en <b>${esc(titulo)}</b> fue para:</p>
      <div class="nombre-ok">${esc(opciones[i] || '')}</div>
      <p>El ganador se revela en la pantalla grande 🥁</p>
      <button class="enlace" id="bCambiar">Cambiar mi voto</button></div>`;
    $('#bCambiar').onclick = () => elegir(i);
  };
  const elegir = (sel = -1) => {
    e.innerHTML = `<div class="mv"><div class="ev">${esc(evento)}</div>
      <p>Vota por</p><h1 class="titulo">${esc(titulo)}</h1>
      <div class="tarj" id="ops">${opciones.map((o, i) => `<button class="op-voto ${i === sel ? 'sel' : ''}" data-i="${i}"><span class="av">${esc(iniciales(o))}</span>${esc(o)}</button>`).join('')}</div>
      <button class="btn" id="bVotar" ${sel < 0 ? 'disabled' : ''}>Enviar mi voto 🗳️</button></div>`;
    $('#ops').onclick = ev => {
      const b = ev.target.closest('[data-i]'); if (!b) return;
      sel = +b.dataset.i; $$('.op-voto').forEach(x => x.classList.toggle('sel', x === b)); $('#bVotar').disabled = false;
    };
    $('#bVotar').onclick = async () => {
      if (sel < 0) return;
      const b = $('#bVotar'); b.disabled = true; b.textContent = 'Enviando…';
      try {
        await Conexion.enviar({ id: nuevoId(), tipo: 'voto', dev: idDispositivo(), cat, opt: sel, ts: Date.now() }, { codigo, firebase: fb });
        LS.set(clave, { opt: sel }); listo(sel);
      } catch (er) {
        b.disabled = false; b.textContent = 'Intentar otra vez';
        aviso('No se pudo enviar el voto. Revisa tu internet e inténtalo otra vez.', true, 5000);
      }
    };
  };
  const previo = LS.get(clave, null);
  if (previo) listo(previo.opt); else elegir();
}
