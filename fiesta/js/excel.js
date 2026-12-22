/* Lector de listas de nombres desde Excel (.xlsx) o CSV, sin librerías externas */
'use strict';

const LectorExcel = (() => {
  async function descomprimir(bytes) {
    const ds = new DecompressionStream('deflate-raw');
    const flujo = new Blob([bytes]).stream().pipeThrough(ds);
    return new Uint8Array(await new Response(flujo).arrayBuffer());
  }

  async function leerZip(buffer) {
    const dv = new DataView(buffer), u8 = new Uint8Array(buffer), archivos = {};
    let fin = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 70000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { fin = i; break; }
    }
    if (fin < 0) throw new Error('El archivo no es un Excel .xlsx válido');
    const total = dv.getUint16(fin + 10, true);
    let p = dv.getUint32(fin + 16, true);
    const dec = new TextDecoder();
    for (let n = 0; n < total; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const metodo = dv.getUint16(p + 10, true), tamC = dv.getUint32(p + 20, true);
      const largoNombre = dv.getUint16(p + 28, true), largoExtra = dv.getUint16(p + 30, true), largoCom = dv.getUint16(p + 32, true);
      const local = dv.getUint32(p + 42, true);
      const nombre = dec.decode(u8.subarray(p + 46, p + 46 + largoNombre));
      archivos[nombre] = { metodo, tamC, local };
      p += 46 + largoNombre + largoExtra + largoCom;
    }
    return async (nombre) => {
      const a = archivos[nombre]; if (!a) return null;
      const ln = dv.getUint16(a.local + 26, true), le = dv.getUint16(a.local + 28, true);
      const ini = a.local + 30 + ln + le, datos = u8.subarray(ini, ini + a.tamC);
      const crudo = a.metodo === 8 ? await descomprimir(datos) : datos;
      return dec.decode(crudo);
    };
  }

  function colANum(ref) { let n = 0; for (const ch of ref.replace(/[0-9]/g, '')) n = n * 26 + (ch.charCodeAt(0) - 64); return n - 1; }

  async function leerXlsx(buffer) {
    const leer = await leerZip(buffer);
    const xml = t => new DOMParser().parseFromString(t, 'application/xml');
    const compartidos = [];
    const ss = await leer('xl/sharedStrings.xml');
    if (ss) xml(ss).querySelectorAll('si').forEach(si => compartidos.push([...si.getElementsByTagName('t')].map(t => t.textContent).join('')));
    // primera hoja según el libro
    let rutaHoja = 'xl/worksheets/sheet1.xml';
    const libro = await leer('xl/workbook.xml'), rels = await leer('xl/_rels/workbook.xml.rels');
    if (libro && rels) {
      const hoja = xml(libro).getElementsByTagName('sheet')[0];
      const rid = hoja && (hoja.getAttribute('r:id') || hoja.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id'));
      const rel = [...xml(rels).getElementsByTagName('Relationship')].find(r => r.getAttribute('Id') === rid);
      if (rel) { const t = rel.getAttribute('Target'); rutaHoja = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); }
    }
    const hojaTxt = await leer(rutaHoja);
    if (!hojaTxt) throw new Error('No se encontró la primera hoja del Excel');
    const filas = [];
    xml(hojaTxt).querySelectorAll('sheetData > row').forEach(row => {
      const fila = [];
      row.querySelectorAll('c').forEach((c, idx) => {
        const ref = c.getAttribute('r'), col = ref ? colANum(ref) : idx, tipo = c.getAttribute('t');
        let val = '';
        if (tipo === 's') val = compartidos[+((c.getElementsByTagName('v')[0] || {}).textContent)] ?? '';
        else if (tipo === 'inlineStr') val = [...c.getElementsByTagName('t')].map(t => t.textContent).join('');
        else val = (c.getElementsByTagName('v')[0] || {}).textContent ?? '';
        fila[col] = String(val).trim();
      });
      filas.push(fila);
    });
    return filas;
  }

  function leerCsv(texto) {
    const lineas = texto.replace(/^\uFEFF/, '').split(/\r?\n/).filter(l => l.trim() !== '');
    if (!lineas.length) return [];
    const sep = [';', '\t', ','].sort((a, b) => lineas[0].split(b).length - lineas[0].split(a).length)[0];
    return lineas.map(l => l.split(sep).map(c => c.replace(/^"|"$/g, '').replace(/""/g, '"').trim()));
  }

  /* Toma la tabla y devuelve la lista de nombres */
  function extraerNombres(filas) {
    filas = filas.filter(f => f && f.some(c => c));
    if (!filas.length) return [];
    const enc = filas[0].map(c => (c || '').toLowerCase());
    const busca = re => enc.findIndex(c => re.test(c));
    let iNom = busca(/nombre|name|colaborador|empleado|participante/), iApe = busca(/apellido/);
    const tieneEncabezado = iNom >= 0 || iApe >= 0;
    if (iNom >= 0 && iNom === iApe) iApe = -1; // "Nombres y apellidos" en una sola columna
    const cuerpo = tieneEncabezado ? filas.slice(1) : filas;
    if (!tieneEncabezado) iNom = filas[0].findIndex(c => c);
    const nombres = cuerpo.map(f => {
      const a = (f[iNom] || '').trim(), b = iApe >= 0 ? (f[iApe] || '').trim() : '';
      return [a, b].filter(Boolean).join(' ').replace(/\s+/g, ' ');
    }).filter(n => n && !/^\d+([.,]\d+)?$/.test(n));
    return nombres;
  }

  async function leerArchivo(archivo) {
    const n = archivo.name.toLowerCase();
    if (n.endsWith('.xls')) throw new Error('Formato .xls antiguo: abre el archivo en Excel y guárdalo como .xlsx o .csv');
    if (n.endsWith('.xlsx') || n.endsWith('.xlsm')) return extraerNombres(await leerXlsx(await archivo.arrayBuffer()));
    return extraerNombres(leerCsv(await archivo.text()));
  }

  return { leerArchivo };
})();
