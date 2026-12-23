/* Guardado en GitHub (en el mismo repositorio de la página).
   La configuración, las fotos, la lista del Excel, los usuarios, los registros y los ganadores se guardan
   como archivos CIFRADOS (AES-GCM) en la carpeta  fiesta/guardado/<año>/  del repositorio. Cada año queda
   guardado y sirve de base para el siguiente.
   - Para leer y escribir hace falta la "clave de guardado" (la misma en todas las computadoras).
   - El permiso de escritura de GitHub (token) lo pega una sola vez el Administrador; se guarda en el
     repositorio cifrado con la clave de guardado.
   - La clave de guardado también queda guardada cifrada para cada usuario (con su contraseña): en cualquier
     computadora basta con entrar con usuario y contraseña y la página se conecta y trae todo sola.
   Esta computadora recuerda la clave en localStorage ('fiesta.nube'). */
'use strict';

const Nube = (() => {
  const CLAVE_CONF = 'fiesta.nube', CLAVE_EST = 'fiesta.nube.estado';
  const enc = new TextEncoder(), dec = new TextDecoder();
  const API = 'https://api.github.com';

  /* ---------- dónde está el repositorio ---------- */
  const REPO = (() => {
    const h = location.hostname, m = h.match(/^([a-z0-9-]+)\.github\.io$/i);
    const carpeta = location.pathname.replace(/\/admin(\/.*)?$/, '/').replace(/\/[^/]*\.html$/, '/').replace(/^\/|\/$/g, '');
    if (m) return { duenio: m[1], repo: h.toLowerCase(), rama: 'main', base: (carpeta ? carpeta + '/' : '') + 'guardado' };
    return { duenio: 'sheratonquito-restaurantes', repo: 'sheratonquito-restaurantes.github.io', rama: 'main', base: 'fiesta/guardado' };
  })();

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
  const deB64 = t => { const s = atob(String(t).replace(/\s/g, '')), b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; };
  const espera = ms => new Promise(r => setTimeout(r, ms));

  /* ---------- documentos que se guardan ---------- */
  const docDeClave = k => k === 'fiesta.config' ? 'config' : k === 'fiesta.usuarios' ? 'usuarios'
    : k.startsWith('fiesta.datos.') ? 'datos_' + k.slice(13).replace(/[^\w-]/g, '') : null;
  const claveDeDoc = d => d === 'config' ? 'fiesta.config' : d === 'usuarios' ? 'fiesta.usuarios'
    : d.startsWith('datos_') ? 'fiesta.datos.' + d.slice(6) : null;
  // los usuarios sirven para todos los años; lo demás va en la carpeta del año
  const rutaDoc = (doc, anio) => doc === 'usuarios' ? `${REPO.base}/usuarios.json` : `${REPO.base}/${anio}/${doc}.json`;
  const NOMBRES = { config: 'configuración', usuarios: 'usuarios' };

  /* ---------- estado ---------- */
  let conf = leerLS(CLAVE_CONF, null);           // { clave, anio }
  let est = leerLS(CLAVE_EST, {});               // { doc: { t, h, sha } } lo último guardado/leído
  let llave = null, token = null, alCambiar = () => {}, alEstado = () => {}, estado = 'apagada';
  let ultimoGuardado = leerLS('fiesta.nube.ultimo', 0), ultimoCommit = '';
  const guardarEst = () => { try { localStorage.setItem(CLAVE_EST, JSON.stringify(est)); } catch (e) {} };
  const activa = () => !!(conf && conf.clave && conf.anio);
  const anioActual = () => conf?.anio || String(new Date().getFullYear());

  /* ---------- cifrado ---------- */
  async function derivar(clave) {
    const base = await crypto.subtle.importKey('raw', enc.encode(clave), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt: enc.encode('sq-fiesta-guardado-v1'), iterations: 150000 },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
  }
  async function cifrar(obj, k) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, enc.encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return aB64(out);
  }
  async function descifrar(txt, k) {
    const b = deB64(txt);
    return JSON.parse(dec.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12))));
  }

  /* ---------- GitHub ---------- */
  async function gh(ruta, { metodo = 'GET', cuerpo, tok = token } = {}) {
    const h = { Accept: 'application/vnd.github+json' };
    if (tok) h.Authorization = 'Bearer ' + tok;
    const r = await fetch(API + ruta, { method: metodo, headers: h, body: cuerpo ? JSON.stringify(cuerpo) : undefined, cache: 'no-store' });
    if (r.status === 404) return null;
    if (r.status === 403 && tok) {
      let m = ''; try { m = (await r.json()).message || ''; } catch (e) {}
      if (/fine-grained/i.test(m) && /forbid/i.test(m)) throw new Error('La organización ' + REPO.duenio + ' no permite permisos "Fine-grained". En GitHub: organización → Settings → Personal access tokens → permitir "fine-grained personal access tokens" (o usa un token "classic" con el permiso "repo").');
      throw new Error('No deja guardar con ese permiso (token). Revisa: 1) Resource owner = ' + REPO.duenio + ', 2) el repositorio ' + REPO.repo + ' está elegido, 3) Contents = Read and write, 4) la organización lo aprobó (organización → Settings → Personal access tokens → Pending requests).' + (m ? ' GitHub dice: "' + m + '"' : ''));
    }
    if (r.status === 401) throw new Error('El permiso de guardado (token) no sirve: puede haber vencido. Un Administrador debe pegar uno nuevo.');
    if (r.status === 403 && !tok) throw new Error('Demasiadas consultas; intenta en unos minutos');
    if (r.status === 409 || r.status === 422) { const e = new Error('conflicto'); e.conflicto = true; throw e; }
    if (!r.ok) throw new Error('El guardado respondió con error ' + r.status);
    return r.status === 204 ? {} : r.json();
  }
  const rutaApi = p => `/repos/${REPO.duenio}/${REPO.repo}/contents/${p.split('/').map(encodeURIComponent).join('/')}`;
  async function leerArchivo(p, tok = token) {                 // { sha, json } o null
    const info = await gh(rutaApi(p) + `?ref=${REPO.rama}`, { tok });
    if (!info || Array.isArray(info)) return null;
    let texto;
    if (info.content && info.encoding === 'base64') texto = dec.decode(deB64(info.content));
    else { const b = await gh(`/repos/${REPO.duenio}/${REPO.repo}/git/blobs/${info.sha}`, { tok }); texto = dec.decode(deB64(b.content)); }
    return { sha: info.sha, json: JSON.parse(texto) };
  }
  async function escribirArchivo(p, json, sha, mensaje) {
    const r = await gh(rutaApi(p), { metodo: 'PUT', cuerpo: { message: mensaje, content: aB64(enc.encode(JSON.stringify(json))), sha: sha || undefined, branch: REPO.rama } });
    // con un permiso que no alcanza al repositorio GitHub responde 404 al escribir
    if (!r || !r.content) throw new Error('No deja guardar en ' + REPO.repo + ' con ese permiso (token). Revisa: Resource owner = ' + REPO.duenio + ', el repositorio elegido, Contents = Read and write, y que la organización lo haya aprobado (organización → Settings → Personal access tokens → Pending requests).');
    return r.content.sha;
  }
  async function listar(p) { const l = await gh(rutaApi(p) + `?ref=${REPO.rama}`); return Array.isArray(l) ? l : []; }

  /* ---------- acceso: token guardado cifrado en el repositorio ---------- */
  const RUTA_ACCESO = () => `${REPO.base}/acceso.json`;
  async function leerAccesoPublico() {
    // sin token todavía: se lee sin permiso (el repositorio es público)
    let a = null;
    try {
      const r = await fetch(`https://raw.githubusercontent.com/${REPO.duenio}/${REPO.repo}/${REPO.rama}/${RUTA_ACCESO()}?t=${Date.now()}`, { cache: 'no-store' });
      if (r.ok) a = await r.json();
    } catch (e) { /* se intenta por la API */ }
    if (!a) { try { const f = await leerArchivo(RUTA_ACCESO(), null); a = f && f.json; } catch (e) { a = null; } }
    return a;
  }
  async function abrirAcceso(clave) {
    const k = await derivar(clave);
    const a = await leerAccesoPublico();
    if (!a) return { k, tok: null, existe: false };
    let tok;
    try { tok = (await descifrar(a.c, k)).token; } catch (e) { throw new Error('La clave de guardado no es la correcta'); }
    return { k, tok, existe: true, anio: /^\d{4}$/.test(String(a.anio || '')) ? String(a.anio) : '' };
  }
  async function probarToken(tok) {
    const r = await fetch(`${API}/repos/${REPO.duenio}/${REPO.repo}`, { headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + tok }, cache: 'no-store' });
    if (r.status === 401) throw new Error('El permiso de guardado (token) no es válido o venció');
    if (!r.ok) throw new Error('El permiso (token) no tiene acceso al repositorio ' + REPO.repo);
    const j = await r.json();
    if (j.permissions && !j.permissions.push) throw new Error('El permiso (token) solo deja leer; necesita "Contents: Read and write"');
  }
  async function preparar() {
    if (llave && token) return;
    const a = await abrirAcceso(conf.clave);
    if (!a.existe) throw new Error('Todavía no se configuró el guardado');
    llave = a.k; token = a.tok;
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
    const nuevo = (Number(b.tg) || 0) > (Number(a.tg) || 0) ? b : a;
    return { regs, borrados, votos, resultados: nuevo.resultados || {}, ganadores: nuevo.ganadores || {}, tg: Number(nuevo.tg) || 0 };
  }

  /* ---------- leer todo lo del año ---------- */
  function revisarSolo(docs) {
    if (conf && conf.solo && docs.config) { delete conf.solo; localStorage.setItem(CLAVE_CONF, JSON.stringify(conf)); }
  }
  async function leerTodo(anio) {
    const docs = {};
    const traer = async (doc, p) => {
      const f = await leerArchivo(p); if (!f || !f.json || !f.json.c) return;
      let obj; try { obj = await descifrar(f.json.c, llave); } catch (e) { return; }
      docs[doc] = { t: Number(f.json.t) || 0, por: f.json.por, sha: f.sha, obj };
    };
    await traer('usuarios', rutaDoc('usuarios', anio));
    for (const f of await listar(`${REPO.base}/${anio}`)) {
      const m = f.type === 'file' && f.name.match(/^(config|datos_[\w-]+)\.json$/);
      if (m) await traer(m[1], f.path);
    }
    return docs;
  }

  /* ---------- aplicar a esta computadora lo que viene de GitHub ---------- */
  function aplicarLocal(doc, obj, t, sha) {
    const k = claveDeDoc(doc); if (!k) return false;
    const json = JSON.stringify(obj);
    try { localStorage.setItem(k, json); } catch (e) { return false; }
    est[doc] = { t, h: hash(json), sha }; guardarEst();
    return true;
  }
  function conciliar(doc, remoto) {
    const k = claveDeDoc(doc); if (!k) return false;
    const localTxt = localStorage.getItem(k), local = localTxt ? JSON.parse(localTxt) : null;
    const mio = est[doc] || { t: 0, h: '' };
    if (remoto) mio.sha = remoto.sha;
    if (doc.startsWith('datos_')) {
      if (!remoto) { if (local) pendientes.add(doc); return false; }
      const unido = unirDatos(local, remoto.obj);
      const cambioLocal = !local || canon(unido) !== canon(unirDatos(local, null));
      tgDe[doc] = unido.tg;
      sessionStorage.setItem('fiesta.nube.firma.' + doc, hash(JSON.stringify([unido.resultados, unido.ganadores])));
      if (cambioLocal) aplicarLocal(doc, unido, Math.max(remoto.t, mio.t), remoto.sha);
      else { est[doc] = { t: remoto.t, h: hash(localTxt), sha: remoto.sha }; guardarEst(); }
      if (canon(unido) !== canon(unirDatos(remoto.obj, null))) pendientes.add(doc);
      return cambioLocal;
    }
    if (!remoto) { if (local) pendientes.add(doc); return false; }
    const localCambiado = !!localTxt && hash(localTxt) !== mio.h;
    if (remoto.t > mio.t) {
      if (localTxt && canon(local) === canon(remoto.obj)) { est[doc] = { t: remoto.t, h: hash(localTxt), sha: remoto.sha }; guardarEst(); return false; }
      return aplicarLocal(doc, remoto.obj, remoto.t, remoto.sha);
    }
    est[doc] = Object.assign({}, mio, { sha: remoto.sha }); guardarEst();
    if (localCambiado) pendientes.add(doc);
    return false;
  }

  /* ---------- guardar en GitHub ---------- */
  const pendientes = new Set(leerLS('fiesta.nube.pendientes', []));
  const tgDe = {};
  const recordarPendientes = () => { try { localStorage.setItem('fiesta.nube.pendientes', JSON.stringify([...pendientes])); } catch (e) {} };
  let tSubir = null, subiendo = false;
  function programarSubida(ms) { recordarPendientes(); clearTimeout(tSubir); tSubir = setTimeout(subir, ms); ponerEstado(estado === 'error' ? 'error' : 'pendiente'); }
  async function subir() {
    if (!activa() || !pendientes.size) { if (activa() && estado !== 'error') ponerEstado('guardado'); return true; }
    if (subiendo) { programarSubida(1500); return false; }
    subiendo = true; ponerEstado('guardando');
    try {
      await preparar();
      for (const doc of [...pendientes]) {
        if (conf.solo && doc !== 'usuarios') { pendientes.delete(doc); continue; }
        const k = claveDeDoc(doc), txt = localStorage.getItem(k);
        if (!txt) { pendientes.delete(doc); continue; }
        const p = rutaDoc(doc, conf.anio), t = Date.now();
        let obj = JSON.parse(txt), sha = est[doc]?.sha;
        for (let intento = 0; ; intento++) {
          try {
            const nuevoSha = await escribirArchivo(p, { v: 1, t, por: DISPOSITIVO, c: await cifrar(obj, llave) }, sha,
              `Fiesta ${conf.anio}: guardar ${NOMBRES[doc] || 'registros y ganadores'}`);
            est[doc] = { t, h: hash(JSON.stringify(obj)), sha: nuevoSha };
            if (JSON.stringify(obj) !== txt) localStorage.setItem(k, JSON.stringify(obj));
            break;
          } catch (e) {
            if (!e.conflicto || intento >= 3) throw e;
            // otra computadora guardó antes: se trae lo de GitHub y se vuelve a intentar
            const f = await leerArchivo(p); sha = f?.sha;
            if (f && doc.startsWith('datos_')) { try { obj = unirDatos(obj, await descifrar(f.json.c, llave)); } catch (e2) {} }
            await espera(400 * (intento + 1));
          }
        }
        pendientes.delete(doc); guardarEst(); recordarPendientes();
      }
      try { await actualizarLlaves(); } catch (e) { console.warn('Accesos de usuarios:', e.message); }
      ultimoGuardado = Date.now(); localStorage.setItem('fiesta.nube.ultimo', String(ultimoGuardado));
      ponerEstado('guardado');
      return true;
    } catch (e) {
      console.warn('Guardado:', e.message); ultimoError = e.message;
      ponerEstado('error'); clearTimeout(tSubir); tSubir = setTimeout(subir, 30000);
      return false;
    } finally { subiendo = false; }
  }
  let ultimoError = '';
  // La página avisa cada vez que guarda algo en localStorage
  function alGuardar(clave) {
    if (!activa()) return;
    const doc = docDeClave(clave); if (!doc) return;
    if (conf.solo && doc !== 'usuarios') return;
    const txt = localStorage.getItem(clave);
    if (txt && est[doc] && est[doc].h === hash(txt)) return;
    pendientes.add(doc);
    if (doc.startsWith('datos_')) {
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
    // la configuración se guarda sola 20 s después del último cambio; los registros cada 2 minutos
    programarSubida(doc.startsWith('datos_') ? 120000 : 20000);
  }
  function ponerEstado(e) { if (estado !== e) { estado = e; alEstado(e); } }

  /* ---------- al abrir la página: traer lo más nuevo antes de pedir el usuario ---------- */
  async function sincronizarInicio() {
    if (!activa()) return;
    try {
      await Promise.race([preparar(), espera(12000).then(() => { throw new Error('tiempo'); })]);
      const abierto = await anioAbierto();
      if (abierto && abierto !== conf.anio) await cambiarAnio(abierto);
      const docs = await leerTodo(conf.anio); revisarSolo(docs);
      const todos = new Set([...Object.keys(docs), ...Object.keys(localStorage).map(docDeClave).filter(Boolean)]);
      for (const doc of todos) conciliar(doc, docs[doc] || null);
      for (const doc of todos) if (doc.startsWith('datos_')) {
        const d = leerLS(claveDeDoc(doc), {}); tgDe[doc] = Number(d.tg) || 0;
        sessionStorage.setItem('fiesta.nube.firma.' + doc, hash(JSON.stringify([d.resultados || {}, d.ganadores || {}])));
      }
      ponerEstado(pendientes.size ? 'pendiente' : 'guardado');
      if (pendientes.size) programarSubida(3000);
      else actualizarLlaves().catch(e => console.warn('Accesos de usuarios:', e.message));
    } catch (e) { ultimoError = e.message; ponerEstado('error'); console.warn('Guardado:', e.message); }
  }

  /* ---------- el Administrador abrió otro año: esta computadora se cambia sola ---------- */
  async function anioAbierto() {
    const f = await leerArchivo(RUTA_ACCESO());
    const a = f && f.json && String(f.json.anio || '');
    return /^\d{4}$/.test(a) ? a : '';
  }
  async function cambiarAnio(nuevo) {
    if (pendientes.size) await subir();                    // lo pendiente se guarda en el año anterior
    for (const k of Object.keys(localStorage)) { const d = docDeClave(k); if (d && d !== 'usuarios') localStorage.removeItem(k); }
    for (const d of Object.keys(est)) if (d !== 'usuarios') delete est[d];
    pendientes.clear(); recordarPendientes();
    conf.anio = nuevo; delete conf.solo; localStorage.setItem(CLAVE_CONF, JSON.stringify(conf));
    const docs = await leerTodo(nuevo);
    for (const [doc, v] of Object.entries(docs)) aplicarLocal(doc, v.obj, v.t, v.sha);
    guardarEst();
  }

  /* ---------- revisar cada 30 s si otra computadora guardó algo ---------- */
  let tRevisar = null;
  async function escuchar(onCambio, onEstado) {
    alCambiar = onCambio || alCambiar; alEstado = onEstado || alEstado;
    if (!activa()) { ponerEstado('apagada'); return; }
    alEstado(estado);
    const revisar = async () => {
      if (document.hidden || subiendo) return;
      try {
        await preparar();
        const l = await gh(`/repos/${REPO.duenio}/${REPO.repo}/commits?sha=${REPO.rama}&path=${encodeURIComponent(REPO.base)}&per_page=1`);
        const ultimo = Array.isArray(l) && l[0] ? l[0].sha : '';
        if (ultimo === ultimoCommit) return;
        const primera = !ultimoCommit; ultimoCommit = ultimo;
        if (primera) return;
        const abierto = await anioAbierto();
        if (abierto && abierto !== conf.anio) { await cambiarAnio(abierto); alCambiar('anio'); return; }
        const docs = await leerTodo(conf.anio); revisarSolo(docs);
        for (const [doc, r] of Object.entries(docs)) {
          if (r.por === DISPOSITIVO && est[doc]?.sha === r.sha) continue;
          if (conciliar(doc, r)) alCambiar(doc);
        }
        if (pendientes.size) programarSubida(3000);
      } catch (e) { /* se reintenta en la próxima vuelta */ }
    };
    clearInterval(tRevisar); tRevisar = setInterval(revisar, 30000); revisar();
    window.addEventListener('beforeunload', ev => { if (pendientes.size) { subir(); ev.preventDefault(); ev.returnValue = ''; } });
  }

  /* ---------- conectar esta computadora ---------- */
  // Revisa la clave. Devuelve { primeraVez, anios, docs del año, ... } sin cambiar nada.
  async function revisar(clave, anio) {
    if (String(clave || '').length < 10) throw new Error('La clave de guardado debe tener al menos 10 caracteres');
    const a = await abrirAcceso(clave);
    if (!a.existe) return { primeraVez: true };
    llave = a.k; token = a.tok;
    const anios = (await listar(REPO.base)).filter(f => f.type === 'dir' && /^\d{4}$/.test(f.name)).map(f => f.name).sort();
    // el año lo decide el Administrador ("año abierto", anotado en acceso.json); todas las computadoras usan ese
    const elegido = anio || a.anio || anios[anios.length - 1] || String(new Date().getFullYear());
    const docs = await leerTodo(elegido);
    return { primeraVez: false, anios, anio: elegido, abierto: a.anio || '', docs, vacia: !docs.config };
  }
  // Primera vez: el Administrador pega el permiso de GitHub (token); queda guardado cifrado en el repositorio.
  async function configurar(clave, tok) {
    if (String(clave || '').length < 10) throw new Error('La clave de guardado debe tener al menos 10 caracteres');
    tok = String(tok || '').trim();
    if (!/^(github_pat_|ghp_)[A-Za-z0-9_]{20,}$/.test(tok)) throw new Error('Eso no parece un permiso de guardado (token): empieza con github_pat_');
    await probarToken(tok);
    const k = await derivar(clave);
    const previo = await leerArchivo(RUTA_ACCESO(), tok);
    if (previo) {
      try { await descifrar(previo.json.c, k); } catch (e) { throw new Error('Ya existe un guardado con otra clave de guardado. Usa esa clave.'); }
    }
    token = tok; llave = k;
    await escribirArchivo(RUTA_ACCESO(), { v: 1, c: await cifrar({ token: tok, creado: Date.now() }, k), u: previo?.json?.u || {} }, previo?.sha, 'Fiesta: configurar el guardado (cifrado)');
    localStorage.removeItem(CLAVE_LLAVES);
  }

  /* ---------- entrar con usuario y contraseña en cualquier computadora ----------
     En acceso.json, por cada usuario: { s: sal de su contraseña, w: clave de guardado cifrada con su contraseña }.
     El nombre del usuario no se guarda (solo una huella). */
  const CLAVE_LLAVES = 'fiesta.nube.llaves';
  const hexDe = b => [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('');
  const idUsuario = async u => hexDe(await crypto.subtle.digest('SHA-256', enc.encode('sq-fiesta-usuario-v1:' + String(u || '').trim().toLowerCase()))).slice(0, 32);
  async function hashContrasena(pass, salHex) {      // igual que en Acceso (app.js)
    const sal = new Uint8Array(salHex.match(/../g).map(h => parseInt(h, 16)));
    const k = await crypto.subtle.importKey('raw', enc.encode(pass), 'PBKDF2', false, ['deriveBits']);
    return hexDe(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: sal, iterations: 210000 }, k, 256));
  }
  async function llaveDeUsuario(hashHex) {
    const b = await crypto.subtle.digest('SHA-256', enc.encode('sq-fiesta-llave-usuario-v1:' + hashHex));
    return crypto.subtle.importKey('raw', b, { name: 'AES-GCM' }, false, ['encrypt', 'decrypt']);
  }
  // Pone al día las llaves de todos los usuarios (al crear, borrar o cambiar contraseñas). Solo escribe si cambió algo.
  async function actualizarLlaves() {
    if (!activa()) return;
    const lista = leerLS('fiesta.usuarios', []);
    if (!Array.isArray(lista) || !lista.length) return;
    const quiero = {};
    for (const u of lista) if (u && u.usuario && u.sal && u.hash) quiero[await idUsuario(u.usuario)] = u.sal;
    const firma = canon(quiero);
    if (localStorage.getItem(CLAVE_LLAVES) === firma) return;
    await preparar();
    const f = await leerArchivo(RUTA_ACCESO());
    if (!f) return;
    const u = {};
    for (const x of lista) {
      if (!x || !x.usuario || !x.sal || !x.hash) continue;
      const id = await idUsuario(x.usuario), previo = f.json.u && f.json.u[id];
      u[id] = previo && previo.s === x.sal ? previo : { s: x.sal, w: await cifrar({ clave: conf.clave }, await llaveDeUsuario(x.hash)) };
    }
    if (canon(Object.fromEntries(Object.entries(f.json.u || {}).map(([k, v]) => [k, v.s]))) !== firma) {
      await escribirArchivo(RUTA_ACCESO(), Object.assign({}, f.json, { u }), f.sha, 'Fiesta: actualizar accesos de usuarios (cifrado)');
    }
    localStorage.setItem(CLAVE_LLAVES, firma);
  }
  // ¿Hay usuarios guardados en GitHub? (para mostrar "Ingresar" en una computadora nueva)
  async function hayUsuariosGuardados() {
    const a = await Promise.race([leerAccesoPublico(), espera(6000).then(() => null)]);
    return !!(a && a.u && Object.keys(a.u).length);
  }
  // Con usuario y contraseña devuelve la clave de guardado (o null si no corresponde)
  async function claveDeUsuario(usuario, pass) {
    const a = await leerAccesoPublico();
    const e = a && a.u && a.u[await idUsuario(usuario)];
    if (!e) return null;
    try { return (await descifrar(e.w, await llaveDeUsuario(await hashContrasena(pass, e.s)))).clave || null; } catch (er) { return null; }
  }
  // modo 'subir': lo de esta computadora pasa a GitHub.  'bajar': lo de GitHub reemplaza lo de aquí.
  // 'base': empieza el año nuevo copiando la configuración del año indicado en desde.
  async function conectar(clave, anio, modo, desde, opciones = {}) {
    const r = await revisar(clave, anio);
    if (r.primeraVez) throw new Error('Primero hay que configurar el guardado');
    est = {};
    const conservar = modo === 'subir' || modo === 'unirse' || modo === 'solo';
    for (const k of Object.keys(localStorage)) if (!conservar && docDeClave(k)) localStorage.removeItem(k);
    if (modo === 'solo') {
      // el Administrador solo conecta: no sube la fiesta de esta computadora, solo los usuarios
      if (r.docs.usuarios) aplicarLocal('usuarios', r.docs.usuarios.obj, r.docs.usuarios.t, r.docs.usuarios.sha);
      else if (localStorage.getItem('fiesta.usuarios')) pendientes.add('usuarios');
      for (const [doc, v] of Object.entries(r.docs)) if (doc !== 'usuarios') aplicarLocal(doc, v.obj, v.t, v.sha);
    } else if (modo === 'unirse') {
      // quien preparó la fiesta: sube su configuración y registros, y toma los usuarios de GitHub
      for (const k of Object.keys(localStorage)) { const doc = docDeClave(k); if (doc && doc !== 'usuarios') pendientes.add(doc); }
      for (const [doc, v] of Object.entries(r.docs)) est[doc] = { t: 0, h: '', sha: v.sha };
      if (r.docs.usuarios) aplicarLocal('usuarios', r.docs.usuarios.obj, r.docs.usuarios.t, r.docs.usuarios.sha);
    } else if (modo === 'subir') {
      // subir una fiesta NUNCA reemplaza los usuarios que ya están guardados: esos solo se cambian en ⚙️ → Usuarios
      for (const k of Object.keys(localStorage)) { const doc = docDeClave(k); if (doc && !(doc === 'usuarios' && r.docs.usuarios)) pendientes.add(doc); }
      for (const [doc, v] of Object.entries(r.docs)) est[doc] = { t: 0, h: '', sha: v.sha };
      if (r.docs.usuarios) aplicarLocal('usuarios', r.docs.usuarios.obj, r.docs.usuarios.t, r.docs.usuarios.sha);
      for (const [doc, v] of Object.entries(r.docs)) if (doc.startsWith('datos_')) {
        const k = claveDeDoc(doc); localStorage.setItem(k, JSON.stringify(unirDatos(leerLS(k, null), v.obj)));
      }
    } else if (modo === 'bajar') {
      for (const [doc, v] of Object.entries(r.docs)) aplicarLocal(doc, v.obj, v.t, v.sha);
    } else if (modo === 'base') {
      const viejo = await leerTodo(desde);
      if (viejo.usuarios) aplicarLocal('usuarios', viejo.usuarios.obj, viejo.usuarios.t, viejo.usuarios.sha);
      if (viejo.config) {
        const c = viejo.config.obj;
        c.codigo = Math.random().toString(36).slice(2, 12);                  // QR nuevos para el año nuevo
        if (c.evento) c.evento = String(c.evento).replace(/\b(19|20)\d{2}\b/, anio);
        localStorage.setItem('fiesta.config', JSON.stringify(c)); pendientes.add('config');
      }
    }
    conf = { clave, anio: anio || r.anio };
    if (modo === 'solo' && !r.docs.config) conf.solo = true;
    if (opciones.abrir || modo === 'solo' || modo === 'base') {
      // se anota el año en uso para que las demás computadoras entren directo a ese año
      try { const f = await leerArchivo(RUTA_ACCESO()); if (f && f.json.anio !== conf.anio) await escribirArchivo(RUTA_ACCESO(), Object.assign({}, f.json, { anio: conf.anio }), f.sha, 'Fiesta: año en uso ' + conf.anio); }
      catch (e) { console.warn('Año en uso:', e.message); }
    }
    localStorage.setItem(CLAVE_CONF, JSON.stringify(conf));
    guardarEst(); recordarPendientes();
    if (pendientes.size) { if (!(await subir())) throw new Error(ultimoError || 'No se pudo guardar en GitHub'); }
    else { try { await actualizarLlaves(); } catch (e) { console.warn('Accesos de usuarios:', e.message); } }
  }
  function desconectar() {
    clearInterval(tRevisar); conf = null; llave = null; token = null; est = {}; pendientes.clear();
    ['fiesta.nube', 'fiesta.nube.estado', 'fiesta.nube.pendientes', 'fiesta.nube.ultimo', CLAVE_LLAVES].forEach(k => localStorage.removeItem(k));
    ponerEstado('apagada');
  }

  return {
    activa, anio: anioActual, estado: () => estado, ultimoGuardado: () => ultimoGuardado, error: () => ultimoError,
    sinGuardar: () => pendientes.size, repo: () => REPO, esperandoFiesta: () => !!(conf && conf.solo),
    alGuardar, sincronizarInicio, escuchar, revisar, configurar, conectar, desconectar, subirAhora: subir,
    hayUsuariosGuardados, claveDeUsuario, actualizarLlaves
  };
})();
