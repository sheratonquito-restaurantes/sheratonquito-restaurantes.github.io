/* Guardado en la nube (Firebase Realtime Database).
   Guarda la configuración, los usuarios y los registros/votos de la fiesta para que todas las
   computadoras vean lo mismo. Todo viaja y se guarda CIFRADO (AES-GCM) con la "clave de la nube":
   en Firebase solo hay texto ilegible, guardado en una ruta que también sale de esa clave.
   Esta computadora recuerda la dirección y la clave en localStorage ('fiesta.nube'). */
'use strict';

const Nube = (() => {
  const CLAVE_CONF = 'fiesta.nube', CLAVE_EST = 'fiesta.nube.estado';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const DISPOSITIVO = (() => {
    let d = sessionStorage.getItem('fiesta.nube.disp');
    if (!d) { d = Math.random().toString(36).slice(2, 12); sessionStorage.setItem('fiesta.nube.disp', d); }
    return d;
  })();

  /* ---------- utilidades ---------- */
  const leerLS = (k, def) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : def; } catch (e) { return def; } };
  const canon = v => Array.isArray(v) ? '[' + v.map(canon).join(',') + ']'
    : v && typeof v === 'object' ? '{' + Object.keys(v).sort().map(k => JSON.stringify(k) + ':' + canon(v[k])).join(',') + '}' : JSON.stringify(v ?? null);
  const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36) + ':' + s.length; };
  const aB64 = bytes => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000)); return btoa(s); };
  const deB64 = t => { const s = atob(t), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  function limpiarUrl(texto) {
    const t = String(texto || '').trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '').toLowerCase();
    return /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)$/.test(t) ? t : '';
  }

  /* ---------- documentos que se sincronizan ---------- */
  // nombre en la nube  <->  clave en localStorage
  const docDeClave = k => k === 'fiesta.config' ? 'config' : k === 'fiesta.usuarios' ? 'usuarios'
    : k.startsWith('fiesta.datos.') ? 'datos_' + k.slice(13).replace(/[^\w-]/g, '') : null;
  const claveDeDoc = d => d === 'config' ? 'fiesta.config' : d === 'usuarios' ? 'fiesta.usuarios'
    : d.startsWith('datos_') ? 'fiesta.datos.' + d.slice(6) : null;

  /* ---------- estado y claves ---------- */
  let conf = leerLS(CLAVE_CONF, null);           // { url, clave }
  let est = leerLS(CLAVE_EST, {});               // { doc: { t, h } } lo último que se sincronizó
  let llaves = null, es = null, alCambiar = () => {}, alEstado = () => {}, estado = 'apagada';
  const guardarEst = () => { try { localStorage.setItem(CLAVE_EST, JSON.stringify(est)); } catch (e) {} };
  const activa = () => !!(conf && conf.url && conf.clave);

  async function derivar(clave) {
    const ruta = [...new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode('sq-fiesta-ruta:' + clave)))]
      .map(x => x.toString(16).padStart(2, '0')).join('').slice(0, 40);
    const base = await crypto.subtle.importKey('raw', enc.encode(clave), 'PBKDF2', false, ['deriveKey']);
    const llave = await crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('sq-fiesta-nube-v1'), iterations: 150000 },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
    return { ruta, llave };
  }
  async function preparar() { if (!llaves && activa()) llaves = await derivar(conf.clave); return llaves; }
  const urlDoc = (url, ruta, doc) => `https://${url}/nube/${ruta}${doc ? '/' + doc : ''}.json`;

  async function cifrar(obj, llave) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, enc.encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return aB64(out);
  }
  async function descifrar(txt, llave) {
    const b = deB64(txt);
    return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, llave, b.slice(12))));
  }

  /* ---------- leer / escribir en Firebase ---------- */
  async function leerTodo(url, k) {
    const r = await fetch(urlDoc(url, k.ruta), { cache: 'no-store' });
    if (r.status === 401 || r.status === 403) throw new Error('Firebase no da permiso: revisa las reglas de la base de datos (LEEME.md)');
    if (!r.ok) throw new Error('Firebase respondió ' + r.status);
    const j = await r.json() || {};
    const docs = {};
    for (const [doc, v] of Object.entries(j)) {
      if (!v || !v.c) continue;
      try { docs[doc] = { t: Number(v.t) || 0, obj: await descifrar(v.c, k.llave) }; }
      catch (e) { throw new Error('La clave de la nube no es la correcta'); }
    }
    return docs;
  }
  async function escribir(url, k, doc, obj, t) {
    const r = await fetch(urlDoc(url, k.ruta, doc), { method: 'PUT', body: JSON.stringify({ t, por: DISPOSITIVO, c: await cifrar(obj, k.llave) }) });
    if (!r.ok) throw new Error('No se pudo guardar en la nube (' + r.status + ')');
  }

  /* ---------- unir registros y votos de dos computadoras ---------- */
  function unirDatos(a, b) {
    a = a || {}; b = b || {};
    const borrados = [...new Set([...(a.borrados || []), ...(b.borrados || [])])];
    const fuera = new Set(borrados), regs = {};
    for (const r of [...Object.values(a.regs || {}), ...Object.values(b.regs || {})]) {
      if (!r || fuera.has(r.id)) continue;
      if (!regs[r.dev] || regs[r.dev].ts < r.ts) regs[r.dev] = r;
    }
    const votos = {};
    for (const fuente of [a.votos || {}, b.votos || {}]) for (const [cat, tabla] of Object.entries(fuente)) {
      const t = votos[cat] = votos[cat] || {};
      for (const [dev, v] of Object.entries(tabla || {})) if (!t[dev] || t[dev].ts < v.ts) t[dev] = v;
    }
    const nuevo = (Number(b.tg) || 0) > (Number(a.tg) || 0) ? b : a;     // resultados y ganadores: los más recientes
    return { regs, borrados, votos, resultados: nuevo.resultados || {}, ganadores: nuevo.ganadores || {}, tg: Number(nuevo.tg) || 0 };
  }

  /* ---------- aplicar lo que llega de la nube a esta computadora ---------- */
  function aplicarLocal(doc, obj, t) {
    const k = claveDeDoc(doc); if (!k) return false;
    const json = JSON.stringify(obj);
    try { localStorage.setItem(k, json); } catch (e) { return false; }
    est[doc] = { t, h: hash(json) }; guardarEst();
    return true;
  }
  // Compara un documento de la nube con el local y decide quién gana. Devuelve true si cambió lo local.
  async function conciliar(doc, remoto) {
    const k = claveDeDoc(doc); if (!k) return false;
    const localTxt = localStorage.getItem(k), local = localTxt ? JSON.parse(localTxt) : null;
    const mio = est[doc] || { t: 0, h: '' };
    if (doc.startsWith('datos_')) {
      if (!remoto) { if (local) pendientes.add(doc); return false; }
      const unido = unirDatos(local, remoto.obj), txt = JSON.stringify(unido);
      const cambioLocal = !local || canon(unido) !== canon(unirDatos(local, null));
      tgDe[doc] = unido.tg;
      sessionStorage.setItem('fiesta.nube.firma.' + doc, hash(JSON.stringify([unido.resultados, unido.ganadores])));
      if (cambioLocal) aplicarLocal(doc, unido, Math.max(remoto.t, mio.t)); else { est[doc] = { t: remoto.t, h: hash(txt) }; guardarEst(); }
      if (canon(unido) !== canon(unirDatos(remoto.obj, null))) pendientes.add(doc);   // la nube no tiene todo: subir lo unido
      return cambioLocal;
    }
    if (!remoto) { if (local) pendientes.add(doc); return false; }
    const localCambiado = localTxt && hash(localTxt) !== mio.h;      // se editó aquí sin subirse todavía
    if (remoto.t > mio.t && !(localCambiado && mio.t > remoto.t)) {
      if (localTxt === JSON.stringify(remoto.obj)) { est[doc] = { t: remoto.t, h: hash(localTxt) }; guardarEst(); return false; }
      return aplicarLocal(doc, remoto.obj, remoto.t);
    }
    if (localCambiado) pendientes.add(doc);
    return false;
  }

  /* ---------- subir cambios locales ---------- */
  const pendientes = new Set();
  const tgDe = {};   // hora del último cambio de resultados/ganadores de cada fiesta (la página no la guarda)
  let tSubir = null, subiendo = false;
  function programarSubida(ms = 900) { clearTimeout(tSubir); tSubir = setTimeout(subir, ms); }
  async function subir() {
    if (!activa() || subiendo || !pendientes.size) return;
    subiendo = true;
    try {
      const k = await preparar();
      for (const doc of [...pendientes]) {
        pendientes.delete(doc);
        const txt = localStorage.getItem(claveDeDoc(doc)); if (!txt) continue;
        const t = Date.now();
        await escribir(conf.url, k, doc, JSON.parse(txt), t);
        est[doc] = { t, h: hash(txt) }; guardarEst();
      }
      ponerEstado('enlinea');
    } catch (e) {
      ponerEstado('error'); programarSubida(6000);
    } finally { subiendo = false; if (pendientes.size) programarSubida(); }
  }
  // La página avisa cada vez que guarda algo en localStorage
  function alGuardar(clave) {
    if (!activa()) return;
    const doc = docDeClave(clave); if (!doc) return;
    const txt = localStorage.getItem(clave);
    if (txt && est[doc] && est[doc].h === hash(txt)) return;   // nada nuevo
    pendientes.add(doc);
    if (doc.startsWith('datos_')) {                              // marcar cuándo cambiaron resultados o ganadores
      try {
        const d = JSON.parse(txt), firma = hash(JSON.stringify([d.resultados || {}, d.ganadores || {}]));
        const previa = sessionStorage.getItem('fiesta.nube.firma.' + doc);
        if (previa !== null && previa !== firma) tgDe[doc] = Date.now();
        sessionStorage.setItem('fiesta.nube.firma.' + doc, firma);
        const tg = Math.max(Number(d.tg) || 0, tgDe[doc] || 0);
        if (tg !== (Number(d.tg) || 0)) { d.tg = tg; localStorage.setItem(clave, JSON.stringify(d)); }
        tgDe[doc] = tg;
      } catch (e) {}
    }
    programarSubida();
  }

  function ponerEstado(e) { if (estado !== e) { estado = e; alEstado(e); } }

  /* ---------- al abrir la página: traer lo más nuevo antes de pedir el usuario ---------- */
  async function sincronizarInicio() {
    if (!activa()) return;
    try {
      const k = await preparar();
      const docs = await Promise.race([leerTodo(conf.url, k), new Promise((_, no) => setTimeout(() => no(new Error('tiempo')), 9000))]);
      const todos = new Set([...Object.keys(docs), ...Object.keys(localStorage).map(docDeClave).filter(Boolean)]);
      for (const doc of todos) await conciliar(doc, docs[doc] || null);
      // al abrir, la firma de resultados parte de lo que ya hay
      for (const doc of todos) if (doc.startsWith('datos_')) {
        const d = leerLS(claveDeDoc(doc), {}); tgDe[doc] = Number(d.tg) || 0; sessionStorage.setItem('fiesta.nube.firma.' + doc, hash(JSON.stringify([d.resultados || {}, d.ganadores || {}])));
      }
      ponerEstado('enlinea'); programarSubida(300);
    } catch (e) { ponerEstado('error'); console.warn('Nube:', e.message); }
  }

  /* ---------- escuchar cambios de otras computadoras ---------- */
  async function escuchar(onCambio, onEstado) {
    alCambiar = onCambio || alCambiar; alEstado = onEstado || alEstado;
    if (!activa()) { ponerEstado('apagada'); return; }
    const k = await preparar();
    if (es) es.close();
    es = new EventSource(urlDoc(conf.url, k.ruta));
    const manejar = async m => {
      let d; try { d = JSON.parse(m.data); } catch (e) { return; }
      if (!d) return;
      const ruta = (d.path || '/').split('/').filter(Boolean);
      let lote = {};
      if (ruta.length === 0) lote = d.data || {};
      else if (ruta.length === 1) lote = { [ruta[0]]: d.data };
      else { try { const r = await fetch(urlDoc(conf.url, k.ruta, ruta[0]), { cache: 'no-store' }); lote = { [ruta[0]]: await r.json() }; } catch (e) { return; } }
      if (m.type === 'patch' && ruta.length === 0) lote = d.data || {};
      for (const [doc, v] of Object.entries(lote)) {
        if (!v || !v.c || v.por === DISPOSITIVO) continue;
        let obj; try { obj = await descifrar(v.c, k.llave); } catch (e) { continue; }
        if (await conciliar(doc, { t: Number(v.t) || 0, obj })) alCambiar(doc);
      }
      if (pendientes.size) programarSubida();
    };
    es.addEventListener('put', e => { ponerEstado('enlinea'); manejar(e); });
    es.addEventListener('patch', manejar);
    es.addEventListener('keep-alive', () => ponerEstado('enlinea'));
    es.addEventListener('cancel', () => ponerEstado('error'));
    es.onerror = () => ponerEstado(es.readyState === EventSource.CLOSED ? 'error' : 'conectando');
  }

  /* ---------- conectar esta computadora por primera vez ---------- */
  // Devuelve { vacia: bool } sin cambiar nada todavía.
  async function revisar(url, clave) {
    const u = limpiarUrl(url);
    if (!u) throw new Error('La dirección no es de Firebase (debe terminar en firebaseio.com o firebasedatabase.app)');
    if (String(clave || '').length < 10) throw new Error('La clave de la nube debe tener al menos 10 caracteres');
    const k = await derivar(clave), docs = await leerTodo(u, k);
    return { url: u, k, docs, vacia: !docs.config && !docs.usuarios };
  }
  // modo 'subir': lo de esta computadora pasa a la nube.  modo 'bajar': lo de la nube reemplaza lo de aquí.
  async function conectar({ url, clave }, modo) {
    const r = await revisar(url, clave);
    if (modo === 'subir') {
      for (const k of Object.keys(localStorage)) {
        const doc = docDeClave(k); if (!doc) continue;
        const txt = localStorage.getItem(k), t = Date.now();
        let obj = JSON.parse(txt);
        if (doc.startsWith('datos_') && r.docs[doc]) obj = unirDatos(obj, r.docs[doc].obj);
        await escribir(r.url, r.k, doc, obj, t);
        est[doc] = { t, h: hash(JSON.stringify(obj)) };
      }
    } else {
      for (const k of Object.keys(localStorage)) if (docDeClave(k)) localStorage.removeItem(k);
      est = {};
      for (const [doc, v] of Object.entries(r.docs)) {
        const k = claveDeDoc(doc); if (!k) continue;
        const txt = JSON.stringify(v.obj); localStorage.setItem(k, txt); est[doc] = { t: v.t, h: hash(txt) };
      }
    }
    guardarEst();
    conf = { url: r.url, clave }; llaves = r.k;
    localStorage.setItem(CLAVE_CONF, JSON.stringify(conf));
  }
  function desconectar() {
    if (es) es.close(); es = null; conf = null; llaves = null; est = {};
    localStorage.removeItem(CLAVE_CONF); localStorage.removeItem(CLAVE_EST); ponerEstado('apagada');
  }

  return {
    activa, url: () => conf?.url || '', estado: () => estado,
    alGuardar, sincronizarInicio, escuchar, revisar, conectar, desconectar, subirAhora: subir, limpiarUrl
  };
})();
