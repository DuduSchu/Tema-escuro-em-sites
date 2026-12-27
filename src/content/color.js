'use strict';
// Matemática de cores: ler, comparar contraste (WCAG) e clarear/escurecer sem trocar o matiz (OKLCH).
var PenumbraCor = (() => {
  const limitar = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const paraLinear = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
  const deLinear = (v) => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);

  function linearDeOklab(L, a, b) {
    const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
    const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
    const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
    return [
      4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
      -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
      -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s
    ];
  }
  function oklab({ r, g, b }) {
    const [R, G, B] = [r, g, b].map((v) => paraLinear(v / 255));
    const l = Math.cbrt(0.4122214708 * R + 0.5363325363 * G + 0.0514459929 * B);
    const m = Math.cbrt(0.2119034982 * R + 0.6806995451 * G + 0.1073969566 * B);
    const s = Math.cbrt(0.0883024619 * R + 0.2817188376 * G + 0.6299787005 * B);
    return [
      0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
      1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
      0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s
    ];
  }
  function deOklab(L, a, b, alfa = 1) {
    // Reduz a saturação até a cor caber no que o monitor mostra.
    for (let k = 1; k >= 0; k -= 0.1) {
      const lin = linearDeOklab(L, a * k, b * k);
      if (k < 0.05 || lin.every((v) => v >= -0.002 && v <= 1.002)) {
        const [r, g, bb] = lin.map((v) => Math.round(deLinear(limitar(v)) * 255));
        return { r, g, b: bb, a: alfa };
      }
    }
  }
  function linearDeLab(L, a, b) {
    const fy = (L + 16) / 116, fx = fy + a / 500, fz = fy - b / 200;
    const f = (t) => (t ** 3 > 0.008856 ? t ** 3 : (116 * t - 16) / 903.3);
    const X = 0.9642956764 * f(fx), Y = L > 8 ? fy ** 3 : L / 903.3, Z = 0.8251046025 * f(fz);
    return [
      3.1341359569 * X - 1.617386036 * Y - 0.4906619462 * Z,
      -0.9787955566 * X + 1.9162544096 * Y + 0.0334427312 * Z,
      0.0719554001 * X - 0.2289767599 * Y + 1.405386036 * Z
    ];
  }

  const cache = new Map();
  // Lê as cores no formato que o Firefox devolve em getComputedStyle.
  function ler(txt) {
    if (!txt) return null;
    if (cache.has(txt)) return cache.get(txt);
    let cor = null;
    const m = /^([a-z-]+)\((.*)\)$/i.exec(txt.trim());
    if (m) {
      let partes = m[2].split(/[\s,/]+/).filter(Boolean);
      let fn = m[1].toLowerCase();
      if (fn === 'color') fn = partes.shift();
      const n = partes.map((p) => (p === 'none' ? 0 : p.endsWith('%') ? parseFloat(p) / 100 : parseFloat(p)));
      const alfa = n.length > 3 ? limitar(n[3]) : 1;
      const deLin = (lin) => {
        const [r, g, b] = lin.map((v) => Math.round(deLinear(limitar(v)) * 255));
        return { r, g, b, a: alfa };
      };
      const polar = () => [n[0], n[1] * Math.cos((n[2] * Math.PI) / 180), n[1] * Math.sin((n[2] * Math.PI) / 180)];
      if (n.slice(0, 3).some((v) => !isFinite(v))) cor = null;
      else if (fn === 'rgb' || fn === 'rgba') cor = { r: n[0], g: n[1], b: n[2], a: alfa };
      else if (fn === 'srgb' || fn === 'display-p3') cor = { r: limitar(n[0]) * 255, g: limitar(n[1]) * 255, b: limitar(n[2]) * 255, a: alfa };
      else if (fn === 'srgb-linear') cor = deLin(n.slice(0, 3));
      else if (fn === 'oklab') cor = deLin(linearDeOklab(n[0], n[1], n[2]));
      else if (fn === 'oklch') cor = deLin(linearDeOklab(...polar()));
      else if (fn === 'lab') cor = deLin(linearDeLab(n[0], n[1], n[2]));
      else if (fn === 'lch') cor = deLin(linearDeLab(...polar()));
    } else if (/^#[0-9a-f]{6}$/i.test(txt)) {
      const v = parseInt(txt.slice(1), 16);
      cor = { r: v >> 16, g: (v >> 8) & 255, b: v & 255, a: 1 };
    } else if (txt === 'transparent') cor = { r: 0, g: 0, b: 0, a: 0 };
    if (cache.size > 3000) cache.clear();
    cache.set(txt, cor);
    return cor;
  }

  const lum = ({ r, g, b }) => 0.2126 * paraLinear(r / 255) + 0.7152 * paraLinear(g / 255) + 0.0722 * paraLinear(b / 255);
  const contraste = (a, b) => {
    const x = lum(a), y = lum(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  };
  // Mistura "frente" sobre "fundo" respeitando a transparência.
  const sobre = (f, b) => ({
    r: f.r * f.a + b.r * (1 - f.a), g: f.g * f.a + b.g * (1 - f.a), b: f.b * f.a + b.b * (1 - f.a), a: 1
  });
  // O mesmo efeito do filtro "invert(1) hue-rotate(180deg)".
  function inverter({ r, g, b, a }) {
    const [x, y, z] = [255 - r, 255 - g, 255 - b];
    const f = (i, j, k) => limitar(i * x + j * y + k * z, 0, 255);
    return { r: f(-0.574, 1.43, 0.144), g: f(0.426, 0.43, 0.144), b: f(0.426, 1.43, -0.856), a };
  }
  const hex = (c) => '#' + [c.r, c.g, c.b].map((v) => Math.round(limitar(v, 0, 255)).toString(16).padStart(2, '0')).join('');
  const croma = (c) => { const [, a, b] = oklab(c); return Math.hypot(a, b); };

  // Muda só a claridade até alcançar o contraste pedido; o matiz (azul, vermelho...) é preservado.
  function ajustar(cor, fundo, alvo) {
    const [L, a, b] = oklab(cor);
    // Fundo escuro pede cor clara. Em fundo colorido médio (faixa vermelha, verde), texto claro continua claro.
    const branco = contraste({ r: 255, g: 255, b: 255 }, fundo);
    const clarear = lum(fundo) < 0.18 || (lum(cor) > lum(fundo) && branco >= Math.min(alvo, 2.9));
    let ini = L, fim = clarear ? 1 : 0;
    if (contraste(deOklab(fim, a, b), fundo) < alvo) return deOklab(fim, 0, 0);
    for (let i = 0; i < 12; i++) {
      const meio = (ini + fim) / 2;
      if (contraste(deOklab(meio, a, b), fundo) >= alvo) fim = meio; else ini = meio;
    }
    return deOklab(fim, a, b);
  }

  // Tom do fundo: 0 = cinza suave, 100 = preto.
  const fundoDoTom = (t) => hex(deOklab(0.345 * (1 - t / 100) ** 0.75, 0, -0.006 * (1 - t / 100)));
  const textoDoBrilho = (t) => hex(deOklab(0.8 + 0.17 * (t / 100), 0.001, 0.003));

  return { ler, lum, contraste, sobre, inverter, hex, croma, ajustar, fundoDoTom, textoDoBrilho };
})();
