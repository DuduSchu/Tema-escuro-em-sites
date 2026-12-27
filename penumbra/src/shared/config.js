'use strict';
// Configurações usadas pelo painel, pelo segundo plano e pelas páginas.
var PenumbraConfig = (() => {
  const PADRAO = {
    enabled: true,        // liga/desliga geral
    tone: 35,             // 0 = cinza, 100 = preto
    text: 60,             // brilho do texto (0 a 100)
    warmth: 0,            // filtro de luz azul (0 a 60)
    dim: 18,              // quanto suavizar imagens muito brancas (0 a 40)
    strong: false,        // contraste reforçado (7:1 em vez de 4,5:1)
    respectDark: true,    // não mexer em sites que já são escuros
    schedule: 'always',   // 'always' | 'system' | 'time'
    from: '18:00',
    to: '07:00',
    sites: {}             // { 'site.com': { mode: 'on' | 'off', reveal: ['seletor'] } }
  };

  const num = (v, min, max, d) => (typeof v === 'number' && isFinite(v) ? Math.min(max, Math.max(min, v)) : d);
  const hora = (v, d) => (/^([01]\d|2[0-3]):[0-5]\d$/.test(v) ? v : d);

  // Aceita qualquer coisa vinda do armazenamento e devolve valores válidos.
  function normalizar(bruto) {
    const c = { ...PADRAO, ...(bruto || {}) };
    c.tone = num(c.tone, 0, 100, PADRAO.tone);
    c.text = num(c.text, 0, 100, PADRAO.text);
    c.warmth = num(c.warmth, 0, 60, PADRAO.warmth);
    c.dim = num(c.dim, 0, 40, PADRAO.dim);
    if (!['always', 'system', 'time'].includes(c.schedule)) c.schedule = 'always';
    c.from = hora(c.from, PADRAO.from);
    c.to = hora(c.to, PADRAO.to);
    if (!c.sites || typeof c.sites !== 'object') c.sites = {};
    return c;
  }

  const ler = async () => normalizar((await browser.storage.local.get('config')).config);

  // Grava uma mudança por vez, para dois ajustes rápidos não se atropelarem.
  let fila = Promise.resolve();
  function alterar(fn) {
    const tarefa = fila.then(async () => {
      const c = await ler();
      fn(c);
      await browser.storage.local.set({ config: c });
      return c;
    });
    fila = tarefa.catch(() => {});
    return tarefa;
  }

  const site = (c, host) => (Object.hasOwn(c.sites, host) ? c.sites[host] : {});

  function definirSite(c, host, mudancas) {
    const s = { ...site(c, host), ...mudancas };
    if (!s.mode) delete s.mode;
    if (!s.reveal || !s.reveal.length) delete s.reveal;
    if (Object.keys(s).length) c.sites[host] = s;
    else delete c.sites[host];
  }

  function dentroDoHorario(c, agora = new Date()) {
    if (c.schedule !== 'time') return true;
    const min = (t) => t.split(':').reduce((h, m) => h * 60 + Number(m), 0);
    const a = min(c.from), b = min(c.to), n = agora.getHours() * 60 + agora.getMinutes();
    if (a === b) return true; // mesmo horário = dia inteiro
    return a <= b ? n >= a && n < b : n >= a || n < b; // cobre horários que passam da meia-noite
  }

  return { PADRAO, normalizar, ler, alterar, site, definirSite, dentroDoHorario };
})();
