'use strict';
// Mede uma imagem para descobrir ícones e logotipos escuros com fundo transparente.
// Roda dentro da própria aba: se um site mandar uma imagem maliciosa, só aquela aba sofre.
var PenumbraImagem = (() => {
  const prontos = new Map();
  let ativos = 0;
  const espera = [];

  // No máximo 4 análises ao mesmo tempo.
  async function comVaga(fn) {
    if (ativos >= 4) await new Promise((ok) => espera.push(ok));
    ativos++;
    try { return await fn(); } finally { ativos--; espera.shift()?.(); }
  }

  function analisar(src) {
    if (src.length > 350000) return Promise.resolve(null); // imagem embutida grande demais para ser ícone
    if (!prontos.has(src)) {
      if (prontos.size > 300) prontos.delete(prontos.keys().next().value);
      prontos.set(src, comVaga(() => medir(src)).catch(() => null));
    }
    return prontos.get(src);
  }

  async function carregar(src) {
    const dados = /^(data|blob):/.test(src) ? src : await PenumbraPonte.enviar({ tipo: 'buscar', url: src, responseType: 'data-url' });
    const img = new Image();
    img.src = dados;
    await img.decode();
    return img;
  }

  async function medir(src) {
    const img = await carregar(src);
    const w0 = img.naturalWidth || 64, h0 = img.naturalHeight || 64;
    if (w0 * h0 > 16e6) return null;
    const k = Math.min(1, 96 / Math.max(w0, h0));
    const w = Math.max(1, Math.round(w0 * k)), h = Math.max(1, Math.round(h0 * k));
    const ctx = new OffscreenCanvas(w, h).getContext('2d', { willReadFrequently: true });
    ctx.drawImage(img, 0, 0, w, h);
    const d = ctx.getImageData(0, 0, w, h).data;
    const opaco = (x, y) => x < 0 || y < 0 || x >= w || y >= h || d[(y * w + x) * 4 + 3] >= 110;
    let vis = 0, transp = 0, escuro = 0, colorido = 0, claro = 0, borda = 0, bordaEscura = 0;
    let r = 0, g = 0, b = 0, alfa = 0, somaV = 0, somaV2 = 0;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4;
      const al = d[i + 3] / 255; // a cor média leva em conta a transparência
      r += d[i] * al; g += d[i + 1] * al; b += d[i + 2] * al; alfa += al;
      if (d[i + 3] < 40) { transp++; continue; }
      if (d[i + 3] < 110) continue;
      const v = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      vis++;
      somaV += v; somaV2 += v * v;
      if (Math.max(d[i], d[i + 1], d[i + 2]) - Math.min(d[i], d[i + 1], d[i + 2]) > 90) colorido++;
      if (v < 0.36) escuro++; else if (v > 0.72) claro++;
      if (!(opaco(x - 1, y) && opaco(x + 1, y) && opaco(x, y - 1) && opaco(x, y + 1))) { borda++; if (v < 0.36) bordaEscura++; }
    }
    if (!vis) return null;
    return {
      media: { r: r / alfa, g: g / alfa, b: b / alfa, a: alfa / (w * h) }, variacao: Math.sqrt(Math.max(0, somaV2 / vis - (somaV / vis) ** 2)), w: w0, h: h0,
      transp: transp / (w * h), escuro: escuro / vis, colorido: colorido / vis, claro: claro / vis, bordaEscura: borda ? bordaEscura / borda : 0
    };
  }
  return { analisar };
})();
