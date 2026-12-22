/* Música de fondo generada en el navegador (sin archivos ni derechos de autor) y efectos de sonido */
'use strict';

const Musica = (() => {
  let ctx = null, salida, musGain, sfxGain, ruido;
  let timer = null, sonando = false, estilo = null, paso = 0, compas = 0, proxTiempo = 0, melodia = [];
  let audioEl = null, fuente = 'tema', volumen = 0.5, efectos = true, urlArchivo = null;

  const ESCALAS = { mayor: [0, 2, 4, 5, 7, 9, 11], menor: [0, 2, 3, 5, 7, 8, 10] };
  const hz = m => 440 * Math.pow(2, (m - 69) / 12);

  function asegurar() {
    if (!ctx) {
      ctx = new (window.AudioContext || window.webkitAudioContext)();
      const comp = ctx.createDynamicsCompressor();
      comp.threshold.value = -14; comp.ratio.value = 4;
      salida = ctx.createGain(); salida.gain.value = 0.9;
      musGain = ctx.createGain(); musGain.gain.value = 0.32 * volumen;
      sfxGain = ctx.createGain(); sfxGain.gain.value = 0.8;
      musGain.connect(comp); sfxGain.connect(comp); comp.connect(salida); salida.connect(ctx.destination);
      ruido = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
      const d = ruido.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  /* ---------- instrumentos básicos ---------- */
  function env(g, t, ataque, pico, caida) {
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(Math.max(pico, 0.0002), t + ataque);
    g.gain.exponentialRampToValueAtTime(0.0001, t + ataque + caida);
  }
  function osc(tipo, f, t, dur, destino, vol, ataque = 0.01, detune = 0) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.setValueAtTime(f, t); o.detune.value = detune;
    env(g, t, ataque, vol, dur);
    o.connect(g); g.connect(destino); o.start(t); o.stop(t + ataque + dur + 0.05);
    return o;
  }
  function golpeRuido(t, dur, vol, tipoFiltro, frec, destino, q = 1) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruido; s.loop = true; f.type = tipoFiltro; f.frequency.value = frec; f.Q.value = q;
    env(g, t, 0.003, vol, dur);
    s.connect(f); f.connect(g); g.connect(destino);
    s.start(t, Math.random() * 0.5); s.stop(t + dur + 0.05);
  }
  const bat = {
    k(t, v, d) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.14); env(g, t, 0.003, 0.9 * v, 0.32); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.4); },
    s(t, v, d) { golpeRuido(t, 0.13, 0.35 * v, 'bandpass', 1900, d, 0.7); osc('triangle', 190, t, 0.07, d, 0.2 * v); },
    h(t, v, d) { golpeRuido(t, 0.045, 0.18 * v, 'highpass', 7500, d); },
    m(t, v, d) { golpeRuido(t, 0.05, 0.09 * v, 'highpass', 5500, d); },
    c(t, v, d) { for (let i = 0; i < 3; i++) golpeRuido(t + i * 0.011, 0.06, 0.3 * v, 'bandpass', 1300, d, 1.2); },
    g(t, v, d) { for (let i = 0; i < 4; i++) golpeRuido(t + i * 0.018, 0.016, 0.12 * v, 'bandpass', 3600, d, 2); },
    t(t, v, d) { const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.12); env(g, t, 0.003, 0.45 * v, 0.2); o.connect(g); g.connect(d); o.start(t); o.stop(t + 0.3); }
  };

  function nota(inst, t, m, dur, vol, d) {
    const f = hz(m);
    switch (inst) {
      case 'acordeon': {
        const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 2600; filtro.connect(d);
        osc('square', f, t, dur, filtro, vol * 0.35, 0.02, -7); osc('square', f, t, dur, filtro, vol * 0.35, 0.02, 7);
        osc('sawtooth', f / 2, t, dur, filtro, vol * 0.15, 0.02); break;
      }
      case 'organo': { osc('square', f, t, dur, d, vol * 0.22, 0.01); osc('sine', f * 2, t, dur, d, vol * 0.25, 0.01); break; }
      case 'metal': case 'trompeta': {
        const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.Q.value = 2;
        filtro.frequency.setValueAtTime(700, t); filtro.frequency.linearRampToValueAtTime(inst === 'metal' ? 2200 : 3200, t + 0.08);
        filtro.connect(d);
        osc('sawtooth', f, t, dur, filtro, vol * 0.5, 0.04, -4); osc('sawtooth', f, t, dur, filtro, vol * 0.35, 0.05, 5); break;
      }
      case 'campana': { osc('sine', f, t, 1.4, d, vol * 0.6, 0.002); osc('sine', f * 2.76, t, 0.6, d, vol * 0.2, 0.002); osc('sine', f * 5.4, t, 0.25, d, vol * 0.08, 0.002); break; }
      case 'tambor': { osc('sine', f, t, 0.5, d, vol * 0.6, 0.003); osc('sine', f * 2.02, t, 0.3, d, vol * 0.25, 0.003); osc('triangle', f * 3.9, t, 0.12, d, vol * 0.1, 0.003); break; }
      case 'marimba': { osc('sine', f, t, 0.35, d, vol * 0.7, 0.002); osc('sine', f * 4, t, 0.08, d, vol * 0.2, 0.002); break; }
      case 'sinte': {
        const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 2200; filtro.connect(d);
        osc('sawtooth', f, t, Math.min(dur, 0.4), filtro, vol * 0.4, 0.005, -8); osc('square', f, t, Math.min(dur, 0.4), filtro, vol * 0.25, 0.005, 8); break;
      }
      case 'pulso': { osc('triangle', f, t, 0.18, d, vol * 0.5, 0.003); osc('square', f, t, 0.08, d, vol * 0.08, 0.003); break; }
      case 'pad': {
        const filtro = ctx.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 1200; filtro.connect(d);
        osc('sawtooth', f, t, dur, filtro, vol * 0.12, 0.35, -10); osc('triangle', f, t, dur, filtro, vol * 0.25, 0.35, 10); break;
      }
      case 'bajo': { osc('triangle', f, t, Math.min(dur, 0.5), d, vol * 0.9, 0.005); osc('sine', f, t, Math.min(dur, 0.5), d, vol * 0.5, 0.005); break; }
      default: { osc('triangle', f, t, Math.min(dur, 0.9), d, vol * 0.6, 0.004); osc('sine', f * 2, t, 0.4, d, vol * 0.15, 0.004); }
    }
  }

  /* ---------- generador de melodía (se repite en frases de 8 compases) ---------- */
  function azar(semilla) { let a = semilla >>> 0; return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  function grado(e, g, base) { const esc = ESCALAS[e.escala]; const oct = Math.floor(g / 7); return base + oct * 12 + esc[((g % 7) + 7) % 7]; }
  function generarMelodia(e, semilla) {
    const r = azar(semilla), compases = [];
    let pos = 7;
    const hacer = (c) => {
      const raizAc = e.prog[c % e.prog.length], notas = [];
      const posiciones = [...e.melodia].map((ch, i) => ch !== '.' ? i : -1).filter(i => i >= 0);
      posiciones.forEach((p, j) => {
        if (r() < 0.12 && j > 0) return; // silencios para respirar
        const fuerte = p % 4 === 0;
        if (fuerte) {
          const tonos = [raizAc, raizAc + 2, raizAc + 4, raizAc + 7, raizAc + 9];
          pos = tonos.reduce((a, b) => Math.abs(b - pos) < Math.abs(a - pos) ? b : a);
        } else {
          pos += [-2, -1, -1, 1, 1, 2][Math.floor(r() * 6)];
        }
        pos = Math.max(3, Math.min(13, pos));
        const sig = posiciones[j + 1] ?? e.pasos;
        notas.push({ p, g: pos, largo: Math.min(sig - p, 4) });
      });
      return notas;
    };
    for (let c = 0; c < 4; c++) compases.push(hacer(c));
    for (let c = 0; c < 3; c++) compases.push(compases[c]);
    compases.push(hacer(7));
    return compases;
  }

  /* ---------- reproductor por pasos ---------- */
  function programarPaso(t) {
    const e = estilo, dp = 60 / e.bpm / 4;
    let tt = t;
    if (e.swing && paso % 4 === 2) tt += dp * e.swing;
    const ac = e.prog[compas % e.prog.length];
    for (const [inst, patron] of Object.entries(e.ritmo || {})) {
      const ch = patron[paso];
      if (ch && ch !== '.') bat[inst](tt, ch === 'X' ? 1 : 0.75, musGain);
    }
    const bch = e.bajo && e.bajo[paso];
    if (bch && bch !== '.') {
      let g = ac;
      if (e.caminar) g = [ac, ac + 2, ac + 4, ac + 5][(paso / 4) | 0];
      else if (bch === 'o') g = ac + 4;
      let m = grado(e, g, e.raiz - 12);
      if (bch === '8') m += 12;
      nota('bajo', tt, m, dp * 3, 0.5, musGain);
    }
    if (e.acordes && e.acordes[paso] !== '.') {
      [0, 2, 4].forEach(i => nota('pulso', tt, grado(e, ac + i, e.raiz), dp * 2, 0.16, musGain));
    }
    if (e.pad && paso === 0) {
      const tonos = e.septimas ? [0, 2, 4, 6] : [0, 2, 4];
      tonos.forEach(i => nota('pad', tt, grado(e, ac + i, e.raiz), dp * e.pasos * 0.95, 0.5, musGain));
    }
    const notas = melodia[compas % melodia.length].filter(n => n.p === paso);
    notas.forEach(n => nota(e.lead, tt, grado(e, n.g, e.raiz + 12), dp * n.largo * 0.9, e.volLead || 0.4, musGain));
  }
  function bucle() {
    if (!sonando || !ctx) return;
    const dp = 60 / estilo.bpm / 4;
    while (proxTiempo < ctx.currentTime + 0.15) {
      programarPaso(proxTiempo);
      proxTiempo += dp; paso++;
      if (paso >= estilo.pasos) { paso = 0; compas++; }
    }
  }

  function detenerTodo() {
    sonando = false;
    if (timer) { clearInterval(timer); timer = null; }
    if (audioEl) { audioEl.pause(); }
  }

  return {
    configurar(op) {
      if (op.volumen != null) { volumen = op.volumen; if (musGain) musGain.gain.value = 0.32 * volumen; if (audioEl) audioEl.volume = volumen; }
      if (op.efectos != null) efectos = op.efectos;
      if (op.fuente) fuente = op.fuente;
    },
    ponerArchivo(blob) {
      if (urlArchivo) URL.revokeObjectURL(urlArchivo);
      urlArchivo = blob ? URL.createObjectURL(blob) : null;
      if (!audioEl) { audioEl = new Audio(); audioEl.loop = true; }
      audioEl.src = urlArchivo || '';
      audioEl.volume = volumen;
    },
    tieneArchivo: () => !!urlArchivo,
    sonando: () => sonando,
    iniciar(nombreEstilo) {
      detenerTodo();
      asegurar();
      if (fuente === 'archivo' && urlArchivo) {
        sonando = true; audioEl.volume = volumen; audioEl.currentTime = 0;
        audioEl.play().catch(() => { sonando = false; });
        return;
      }
      estilo = ESTILOS_MUSICA[nombreEstilo] || ESTILOS_MUSICA.lounge;
      melodia = generarMelodia(estilo, nombreEstilo.length * 7919 + 17);
      paso = 0; compas = 0; proxTiempo = ctx.currentTime + 0.08; sonando = true;
      musGain.gain.cancelScheduledValues(ctx.currentTime);
      musGain.gain.setValueAtTime(0.32 * volumen, ctx.currentTime);
      timer = setInterval(bucle, 25); bucle();
    },
    detener: detenerTodo,
    /* baja la música unos segundos para que se escuchen los efectos */
    agachar(seg = 4) {
      if (audioEl && sonando && fuente === 'archivo') {
        audioEl.volume = volumen * 0.25; clearTimeout(audioEl._t);
        audioEl._t = setTimeout(() => { audioEl.volume = volumen; }, seg * 1000);
      }
      if (!ctx) return;
      const t = ctx.currentTime;
      musGain.gain.cancelScheduledValues(t);
      musGain.gain.setValueAtTime(musGain.gain.value, t);
      musGain.gain.linearRampToValueAtTime(0.32 * volumen * 0.2, t + 0.2);
      musGain.gain.setValueAtTime(0.32 * volumen * 0.2, t + seg);
      musGain.gain.linearRampToValueAtTime(0.32 * volumen, t + seg + 1.2);
    },
    /* ---------- efectos ---------- */
    tic() {
      if (!efectos) return; asegurar();
      const t = ctx.currentTime; osc('square', 1700, t, 0.02, sfxGain, 0.12, 0.001); golpeRuido(t, 0.02, 0.15, 'highpass', 4000, sfxGain);
    },
    registro() {
      if (!efectos) return; asegurar();
      const t = ctx.currentTime; nota('campana', t, 84, 0.5, 0.35, sfxGain); nota('campana', t + 0.12, 91, 0.6, 0.3, sfxGain);
    },
    redoble(seg = 3) {
      if (!efectos) return; asegurar(); this.agachar(seg + 2.5);
      const t0 = ctx.currentTime;
      for (let x = 0; x < seg; x += 0.045) {
        const v = 0.08 + 0.35 * (x / seg);
        golpeRuido(t0 + x, 0.06, v, 'bandpass', 1800 + Math.random() * 300, sfxGain, 0.8);
      }
      golpeRuido(t0 + seg, 1.6, 0.5, 'highpass', 5000, sfxGain);
      bat.k(t0 + seg, 1, sfxGain);
    },
    fanfarria() {
      if (!efectos) return; asegurar(); this.agachar(5);
      const t = ctx.currentTime;
      [[67, 0], [72, 0.16], [76, 0.32], [79, 0.48]].forEach(([m, d]) => nota('trompeta', t + d, m, 0.16, 0.5, sfxGain));
      [72, 76, 79, 84].forEach(m => nota('trompeta', t + 0.66, m, 1.6, 0.35, sfxGain));
      bat.k(t + 0.66, 1, sfxGain); golpeRuido(t + 0.66, 1.8, 0.35, 'highpass', 6000, sfxGain);
      // aplausos
      for (let i = 0; i < 260; i++) golpeRuido(t + 0.8 + Math.random() * 3.2, 0.02, 0.05 + Math.random() * 0.07, 'bandpass', 900 + Math.random() * 1600, sfxGain, 1.5);
    },
    eliminado() {
      if (!efectos) return; asegurar(); this.agachar(3);
      const t = ctx.currentTime;
      [[63, 0, 0.3], [62, 0.32, 0.3], [61, 0.64, 0.3]].forEach(([m, d, l]) => nota('metal', t + d, m - 12, l, 0.5, sfxGain));
      const o = osc('sawtooth', hz(48), t + 0.96, 1.1, sfxGain, 0.3, 0.03);
      const lfo = ctx.createOscillator(), lg = ctx.createGain(); lfo.frequency.value = 6; lg.gain.value = 18;
      lfo.connect(lg); lg.connect(o.detune); lfo.start(t + 0.96); lfo.stop(t + 2.2);
    },
    lleno() {
      if (!efectos) return; asegurar();
      const t = ctx.currentTime;
      [72, 76, 79, 84, 88].forEach((m, i) => nota('campana', t + i * 0.1, m, 0.8, 0.35, sfxGain));
    },
    desbloquear: () => asegurar()
  };
})();
