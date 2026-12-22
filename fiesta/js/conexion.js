/* Conexión en vivo entre los celulares y la pantalla.
   - Firebase (recomendado): si en Configuración se pega la dirección de una Realtime Database.
   - Sin configurar nada: servidores MQTT públicos y gratuitos (EMQX y HiveMQ). Se usan los dos a la vez
     por seguridad y los datos viajan CIFRADOS (AES-GCM) con una clave que sale del código del evento,
     así nadie que no tenga el QR puede leer los nombres ni los votos.
   - BroadcastChannel: para probar en el mismo navegador (otra pestaña).
   Cada mensaje es un objeto { id, tipo: 'reg' | 'voto', ... }. */
'use strict';

const Conexion = (() => {
  const FB_OK = /^[a-z0-9-]+(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)$/i;
  const SERVIDORES = ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  const enc = new TextEncoder(), dec = new TextDecoder();

  function limpiarFirebase(texto) {
    if (!texto) return '';
    const t = String(texto).trim().replace(/^https?:\/\//i, '').replace(/\/.*$/, '');
    return FB_OK.test(t) ? t.toLowerCase() : '';
  }

  /* ---------- clave y canal a partir del código del evento ---------- */
  const cacheClaves = {};
  async function claves(codigo) {
    if (cacheClaves[codigo]) return cacheClaves[codigo];
    const h = async s => new Uint8Array(await crypto.subtle.digest('SHA-256', enc.encode(s)));
    const hex = b => [...b].map(x => x.toString(16).padStart(2, '0')).join('');
    const t = await h('sheraton-fiesta-canal:' + codigo), k = await h('sheraton-fiesta-clave:' + codigo);
    const llave = await crypto.subtle.importKey('raw', k, 'AES-GCM', false, ['encrypt', 'decrypt']);
    return (cacheClaves[codigo] = { canal: 'sqfiesta/' + hex(t).slice(0, 24), llave });
  }
  async function cifrar(obj, llave) {
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, llave, enc.encode(JSON.stringify(obj))));
    const out = new Uint8Array(12 + c.length); out.set(iv); out.set(c, 12); return out;
  }
  async function descifrar(bytes, llave) {
    const p = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bytes.slice(0, 12) }, llave, bytes.slice(12));
    return JSON.parse(dec.decode(p));
  }

  /* ---------- cliente MQTT 3.1.1 mínimo sobre WebSocket ---------- */
  function largo(n) { const b = []; do { let x = n % 128; n = Math.floor(n / 128); if (n > 0) x |= 128; b.push(x); } while (n > 0); return b; }
  function texto(s) { const b = enc.encode(s); return [b.length >> 8, b.length & 255, ...b]; }
  function paquete(cab, cuerpo) { return new Uint8Array([cab, ...largo(cuerpo.length), ...cuerpo]); }

  class ClienteMQTT {
    constructor(url) { this.url = url; this.ws = null; this.buf = new Uint8Array(0); this.pid = 1; this.esperas = {}; this.onMensaje = null; this.onCierre = null; this.ping = null; }
    conectar(ms = 7000) {
      return new Promise((ok, mal) => {
        let listo = false;
        const ws = this.ws = new WebSocket(this.url, 'mqtt'); ws.binaryType = 'arraybuffer';
        const t = setTimeout(() => { if (!listo) { mal(new Error('tiempo')); try { ws.close(); } catch (e) {} } }, ms);
        ws.onopen = () => {
          const id = 'sq' + Math.random().toString(36).slice(2, 12);
          ws.send(paquete(0x10, [...texto('MQTT'), 4, 0x02, 0, 40, ...texto(id)]));
        };
        ws.onmessage = ev => {
          const nuevo = new Uint8Array(ev.data), b = new Uint8Array(this.buf.length + nuevo.length);
          b.set(this.buf); b.set(nuevo, this.buf.length); this.buf = b;
          while (this.buf.length >= 2) {
            let mult = 1, rest = 0, i = 1, byte;
            do { if (i >= this.buf.length) return; byte = this.buf[i++]; rest += (byte & 127) * mult; mult *= 128; } while (byte & 128);
            if (this.buf.length < i + rest) return;
            const tipo = this.buf[0], cuerpo = this.buf.slice(i, i + rest);
            this.buf = this.buf.slice(i + rest);
            if ((tipo >> 4) === 2) { // CONNACK
              if (cuerpo[1] === 0) { listo = true; clearTimeout(t); this.ping = setInterval(() => { try { ws.send(new Uint8Array([0xC0, 0])); } catch (e) {} }, 25000); ok(); }
              else { clearTimeout(t); mal(new Error('rechazado')); }
            } else if ((tipo >> 4) === 3) { // PUBLISH
              const qos = (tipo >> 1) & 3, lt = (cuerpo[0] << 8) | cuerpo[1];
              const topico = dec.decode(cuerpo.slice(2, 2 + lt)); let p = 2 + lt;
              if (qos > 0) { const id = (cuerpo[p] << 8) | cuerpo[p + 1]; p += 2; ws.send(new Uint8Array([0x40, 2, id >> 8, id & 255])); }
              this.onMensaje && this.onMensaje(topico, cuerpo.slice(p));
            } else if ((tipo >> 4) === 4) { // PUBACK
              const id = (cuerpo[0] << 8) | cuerpo[1]; if (this.esperas[id]) { this.esperas[id](); delete this.esperas[id]; }
            }
          }
        };
        ws.onclose = () => { clearInterval(this.ping); if (!listo) { clearTimeout(t); mal(new Error('cerrado')); } else this.onCierre && this.onCierre(); };
        ws.onerror = () => {};
      });
    }
    suscribir(topico) { const id = this.pid++; this.ws.send(paquete(0x82, [id >> 8, id & 255, ...texto(topico), 0])); }
    publicar(topico, datos, retener = true, ms = 7000) {
      return new Promise((ok, mal) => {
        const id = this.pid++ & 0xffff || 1;
        const t = setTimeout(() => { delete this.esperas[id]; mal(new Error('sin respuesta')); }, ms);
        this.esperas[id] = () => { clearTimeout(t); ok(); };
        this.ws.send(paquete(0x32 | (retener ? 1 : 0), [...texto(topico), id >> 8, id & 255, ...datos]));
      });
    }
    cerrar() { clearInterval(this.ping); this.onCierre = null; try { this.ws.send(new Uint8Array([0xE0, 0])); this.ws.close(); } catch (e) {} }
  }

  const topicoDe = (canal, ev) => `${canal}/${ev.tipo}/${String(ev.cat || '-').replace(/[^\w-]/g, '')}/${String(ev.dev || ev.id).replace(/[^\w-]/g, '')}`;

  /* ---------- enviar (celular) ---------- */
  async function enviar(ev, { codigo, firebase }) {
    try { const bc = new BroadcastChannel('fiesta-' + codigo); bc.postMessage(ev); bc.close(); } catch (e) { /* sin soporte */ }
    const fb = limpiarFirebase(firebase);
    if (fb) {
      let error = null;
      for (let intento = 0; intento < 3; intento++) {
        try {
          const r = await fetch(`https://${fb}/fiesta/${codigo}.json`, { method: 'POST', body: JSON.stringify(ev) });
          if (r.ok) return true; error = new Error('Respuesta ' + r.status);
        } catch (e) { error = e; }
        await new Promise(res => setTimeout(res, 900 * (intento + 1)));
      }
      throw error;
    }
    const { canal, llave } = await claves(codigo);
    const datos = await cifrar(ev, llave), topico = topicoDe(canal, ev);
    const unServidor = async (url) => {
      const c = new ClienteMQTT(url);
      try { await c.conectar(); await c.publicar(topico, datos, true); } finally { c.cerrar(); }
    };
    for (let intento = 0; intento < 2; intento++) {
      const res = await Promise.allSettled(SERVIDORES.map(unServidor));
      if (res.some(r => r.status === 'fulfilled')) return true;
    }
    throw new Error('No se pudo enviar');
  }

  /* ---------- escuchar (pantalla). onEstado recibe 'conectando' | 'enlinea' | 'error' ---------- */
  function escuchar({ codigo, firebase }, onEvento, onEstado = () => {}) {
    const fb = limpiarFirebase(firebase);
    let cerrado = false, bc = null, es = null;
    const clientes = [], vivos = new Set();
    const entregar = obj => { if (obj && typeof obj === 'object' && obj.id && obj.tipo) onEvento(obj); };
    try { bc = new BroadcastChannel('fiesta-' + codigo); bc.onmessage = m => entregar(m.data); } catch (e) { /* sin soporte */ }
    onEstado('conectando');

    if (fb) {
      es = new EventSource(`https://${fb}/fiesta/${codigo}.json`);
      const manejar = (m) => {
        let d; try { d = JSON.parse(m.data); } catch (e) { return; }
        if (!d) return;
        const ruta = (d.path || '/').split('/').filter(Boolean);
        if (ruta.length === 0) { if (d.data && typeof d.data === 'object') Object.values(d.data).forEach(entregar); }
        else if (ruta.length === 1) { if (m.type === 'patch' && d.data) Object.values(d.data).forEach(entregar); else entregar(d.data); }
      };
      es.addEventListener('put', e => { onEstado('enlinea'); manejar(e); });
      es.addEventListener('patch', manejar);
      es.addEventListener('keep-alive', () => onEstado('enlinea'));
      es.addEventListener('cancel', () => onEstado('error'));
      es.addEventListener('auth_revoked', () => onEstado('error'));
      es.onerror = () => { if (!cerrado) onEstado(es.readyState === EventSource.CLOSED ? 'error' : 'conectando'); };
    } else {
      const estado = () => onEstado(vivos.size ? 'enlinea' : 'conectando');
      const arrancar = async (url, espera = 0) => {
        if (cerrado) return;
        await new Promise(r => setTimeout(r, espera));
        if (cerrado) return;
        const { canal, llave } = await claves(codigo);
        const c = new ClienteMQTT(url); clientes.push(c);
        c.onMensaje = async (topico, bytes) => { try { entregar(await descifrar(bytes, llave)); } catch (e) { /* ajeno o dañado */ } };
        c.onCierre = () => { vivos.delete(url); estado(); clientes.splice(clientes.indexOf(c), 1); arrancar(url, 3000); };
        try { await c.conectar(); vivos.add(url); estado(); c.suscribir(canal + '/#'); }
        catch (e) { clientes.splice(clientes.indexOf(c), 1); if (!vivos.size) onEstado('error'); arrancar(url, 5000); }
      };
      SERVIDORES.forEach(u => arrancar(u));
    }
    return {
      cerrar() {
        cerrado = true;
        try { es && es.close(); } catch (e) {}
        try { bc && bc.close(); } catch (e) {}
        clientes.forEach(c => c.cerrar());
      }
    };
  }

  return { enviar, escuchar, limpiarFirebase };
})();
