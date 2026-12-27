'use strict';
// Coordena tudo dentro de cada página: decide se escurece, liga o motor e o guardião.
(() => {
  let raiz = document.documentElement;
  if (!(raiz instanceof HTMLHtmlElement) || /pdf|image\//.test(document.contentType)) return;
  if (globalThis.__penumbra) return;
  globalThis.__penumbra = true;

  const Cfg = PenumbraConfig, C = PenumbraCor, G = PenumbraGuardiao, Cache = PenumbraCache;
  const ehTopo = window.top === window;
  let config = null, host = location.hostname, fixes = null, estado = 'inicio', imprimindo = false;
  let base = null, proxyEmbutido = false;
  let guardado = null, folhaGuardada = null; // o que o cache sabe deste site
  let pai = { ativo: false, escuro: false }, idPai = -1; // situação da página que contém este quadro

  // O motor pede arquivos de outros domínios (CSS e imagens) por aqui.
  // (O motor procura em "window", que no Firefox não é o escopo global da extensão.)
  window.DarkReader = DarkReader;
  DarkReader.Plugins = { fetch: ({ url, responseType }) => PenumbraPonte.enviar({ tipo: 'buscar', url, responseType }) };
  document.addEventListener('__darkreader__inlineScriptsAllowed', () => { proxyEmbutido = true; });

  const corFundo = () => C.fundoDoTom(config.tone);
  const corTexto = () => C.textoDoBrilho(config.text);

  // Fundo escuro imediato, para não haver clarão branco enquanto o motor prepara o resto.
  function fundoProvisorio(ligar) {
    if (ligar && !base) {
      base = document.createElement('style');
      base.className = 'darkreader penumbra-base';
      base.textContent = `html,body{background-color:${corFundo()}!important}html{color-scheme:dark!important}`;
      (document.head || raiz).append(base);
    } else if (!ligar && base) { base.remove(); base = null; }
  }

  // ---------- O site já é escuro por conta própria? ----------
  function flutua(el) {
    for (let e = el; e && e !== document.body; e = e.parentElement) {
      if (getComputedStyle(e).position !== 'fixed') continue;
      const r = e.getBoundingClientRect();
      // Alguns aplicativos web ficam inteiros dentro de um bloco fixo; esse conta como fundo.
      return !(e.childElementCount && e.querySelectorAll('*').length > document.body.querySelectorAll('*').length * 0.6 && r.width >= innerWidth * 0.95);
    }
    return false;
  }
  // Devolve true, false ou null (ainda não dá para saber).
  function siteJaEscuro() {
    if (!document.body) return null;
    const folhas = [];
    // Desliga nossos estilos por um instante (sem repintar) para medir as cores originais.
    document.querySelectorAll('style.darkreader').forEach((s) => { if (s.sheet && !s.sheet.disabled) { s.sheet.disabled = true; folhas.push(s.sheet); } });
    // Sem isto, um site com transição de cor devolveria a nossa cor em vez da original.
    const pausa = document.createElement('style');
    pausa.textContent = '*,*::before,*::after{transition:none!important}';
    raiz.append(pausa);
    try {
      const canvasEscuro = /dark/.test(getComputedStyle(raiz).colorScheme) && !/light/.test(getComputedStyle(raiz).colorScheme);
      let padrao = canvasEscuro ? { r: 28, g: 27, b: 34, a: 1 } : { r: 255, g: 255, b: 255, a: 1 };
      // O navegador estende o fundo do <html> (ou do <body>) para a janela inteira.
      const tela = [raiz, document.body].map((e) => C.ler(getComputedStyle(e).backgroundColor)).find((c) => c && c.a > 0);
      if (tela) padrao = C.sobre(tela, padrao);
      let escuros = 0, claros = 0;
      const W = innerWidth, H = innerHeight;
      if (!W || !H) return null;
      for (let i = 1; i <= 6; i++) for (let j = 1; j <= 6; j++) {
        const pilha = document.elementsFromPoint((W * i) / 7, (H * j) / 7);
        if (pilha[0] && /^(IMG|VIDEO|CANVAS|IFRAME)$/.test(pilha[0].tagName)) continue;
        let cor = null;
        const camadas = [];
        for (const el of pilha.length ? pilha : [document.body, raiz]) {
          if (flutua(el)) continue; // cortina de janela, menu fixo: não é o fundo do site
          const cs = getComputedStyle(el), lida = C.ler(cs.backgroundColor);
          const c = lida && { ...lida, a: lida.a * Number(cs.opacity) };
          if (c && c.a > 0) camadas.push(c);
          if (c && c.a > 0.95) break;
        }
        cor = camadas.reduceRight((f, c) => C.sobre(c, f), padrao);
        if (C.lum(cor) < 0.09) escuros++; else claros++;
      }
      // Fundo da página claro ou indefinido exige quase tudo escuro: um banner azul-marinho não basta.
      const minimo = tela && tela.a > 0.9 ? (C.lum(tela) < 0.09 ? 0.6 : 0.95) : canvasEscuro ? 0.6 : 0.85;
      // Vídeo em tela cheia cobre quase tudo: sem pontos suficientes, vale o fundo da página.
      if (escuros + claros <= 5) return tela && tela.a > 0.9 ? C.lum(tela) < 0.09 : null;
      return escuros / (escuros + claros) >= minimo;
    } finally {
      folhas.forEach((f) => { f.disabled = false; });
      void raiz.offsetHeight;
      pausa.remove();
    }
  }

  // ---------- Quadros (iframes) ----------
  // Quadro sem fundo próprio, como os que ficam por cima de uma live.
  function transparente() {
    const folhas = [...document.querySelectorAll('style.darkreader')].map((s) => s.sheet).filter((f) => f && !f.disabled);
    folhas.forEach((f) => { f.disabled = true; });
    try {
      return [raiz, document.body].every((e) => {
        if (!e) return true;
        const cs = getComputedStyle(e), c = C.ler(cs.backgroundColor);
        return (!c || c.a < 0.05) && cs.backgroundImage === 'none';
      });
    } finally { folhas.forEach((f) => { f.disabled = false; }); }
  }
  async function perguntarAoPai() {
    if (ehTopo) return;
    try {
      idPai = browser.runtime.getFrameId(window.parent);
      pai = (await PenumbraPonte.enviar({ tipo: 'estado-pai', pai: idPai })) || pai;
    } catch { /* sem resposta: trata a página de fora como não alterada */ }
  }

  // ---------- Cache do site ----------
  // Enquanto o motor calcula, usa as cores calculadas na última visita.
  function pintarGuardado(ligar) {
    if (ligar && !folhaGuardada && guardado?.css && guardado.tema === chaveTema()) {
      folhaGuardada = document.createElement('style');
      folhaGuardada.className = 'darkreader penumbra-cache';
      folhaGuardada.textContent = guardado.css;
      (document.head || raiz).append(folhaGuardada);
    } else if (!ligar && folhaGuardada) { folhaGuardada.remove(); folhaGuardada = null; }
  }
  const chaveTema = () => [config.tone, config.text, config.warmth].join('|');
  const CORES = /^(--darkreader-|color$|background-color$|border-.*color$|outline-color$|fill$|stroke$)/;
  function cssCalculado() {
    let css = '';
    const copiar = (regras) => {
      let saida = '';
      for (const r of regras) {
        if (r.selectorText) {
          if (/[="']/.test(r.selectorText)) continue; // valores de atributos podem trazer dados da página
          let d = '';
          for (const p of r.style) {
            const v = r.style.getPropertyValue(p);
            if (CORES.test(p) && !/url\(|["']/.test(v)) d += `${p}:${v}${r.style.getPropertyPriority(p) ? '!important' : ''};`;
          }
          if (d) saida += `${r.selectorText}{${d}}`;
        } else if (r.media && r.cssRules) {
          const dentro = copiar(r.cssRules);
          if (dentro) saida += `@media ${r.media.mediaText}{${dentro}}`;
        }
      }
      return saida;
    };
    // Só estilos do próprio site, no cabeçalho; os do corpo podem vir de e-mails e postagens.
    for (const s of document.querySelectorAll('head > style.darkreader--variables, head > style.darkreader--root-vars, head > style.darkreader--user-agent, head > style.darkreader--sync')) {
      if (s.sheet) css += copiar(s.sheet.cssRules);
    }
    return css;
  }
  // Em aba de fundo o motor só trabalha quando ela aparece; antes disso o resultado sairia incompleto.
  function quandoVisivel(fn, ms) {
    if (!document.hidden) { setTimeout(() => (document.hidden ? quandoVisivel(fn, ms) : fn()), ms); return; }
    document.addEventListener('visibilitychange', () => quandoVisivel(fn, ms), { once: true });
  }
  let ultimoGravado = '';
  function guardar() {
    if (!ehTopo || !config || !Cache.aceita(host)) return;
    if (estado !== 'ativo' && estado !== 'ja-escuro') return;
    if ((performance.getEntriesByType('navigation')[0]?.responseStatus ?? 200) !== 200) return; // página de erro não representa o site
    if (Cfg.site(config, host).mode === 'on') return; // forçado pelo usuário não diz como o site é
    const novo = { escuro: estado === 'ja-escuro', longe: estilosLonge(), tema: chaveTema(), css: '' };
    if (!novo.escuro && !novo.longe) novo.css = cssCalculado();
    if (novo.css.length > Cache.MAX_CSS) novo.css = ''; // grande demais: fica só o resultado da análise
    const marca = JSON.stringify([novo.escuro, novo.longe, novo.tema, novo.css.length]);
    // Mesmo resultado de menos de um dia atrás: não regrava.
    if (marca === ultimoGravado || (guardado && Date.now() - guardado.quando < 864e5 && marca === JSON.stringify([guardado.escuro, guardado.longe, guardado.tema, guardado.css.length]))) return;
    ultimoGravado = marca;
    Cache.gravar(host, novo).catch(() => { ultimoGravado = ''; });
  }

  // Sites em React moderno (o Kick, por exemplo) controlam a ordem dos estilos no cabeçalho.
  // Um estilo nosso no meio deles interrompe o carregamento; nesses, tudo vai para o fim da página.
  const estilosLonge = () => !!guardado?.longe || /(^|\.)kick\.com$/.test(location.hostname) || !!document.querySelector('link[data-precedence],style[data-precedence]');

  // O navegador ainda espera o CSS do cabeçalho? Até lá nada é mostrado e não dá para julgar as cores.
  const cssPendente = () => document.readyState === 'loading' && [...document.querySelectorAll('head link[rel~=stylesheet][href]')].some((l) => !l.sheet && !l.disabled && (!l.media || matchMedia(l.media).matches));

  // ---------- Itens que o usuário mandou revelar ----------
  // Texto de exemplo dos campos acompanha a cor do texto digitado, sempre legível.
  const AJUSTES = '::placeholder{color:color-mix(in srgb,currentColor 72%,transparent)!important;opacity:1!important}:focus-visible{outline-color:#9cc0f5!important}';
  function pintarAjustes(ligar) {
    document.querySelector('style.penumbra-ajustes')?.remove();
    if (!ligar) return;
    const tag = document.createElement('style');
    tag.className = 'darkreader penumbra-ajustes';
    tag.textContent = AJUSTES;
    (document.head || raiz).append(tag);
  }
  function pintarRevelados(ligar) {
    document.querySelectorAll('[data-penumbra-placa]').forEach((e) => e.removeAttribute('data-penumbra-placa'));
    document.querySelector('style.penumbra-placas')?.remove();
    const lista = Cfg.site(config, host).reveal || [];
    if (!ligar || !lista.length) return;
    const tag = document.createElement('style');
    tag.className = 'darkreader penumbra-placas';
    tag.textContent = '[data-penumbra-placa]{background-color:#d9d7d0!important;border-radius:6px!important;box-shadow:0 0 0 3px #d9d7d0!important}';
    (document.head || raiz).append(tag);
    marcarRevelados();
  }
  function marcarRevelados() {
    for (const s of Cfg.site(config, host).reveal || []) {
      try { document.querySelectorAll(s).forEach((e) => { if (!e.hasAttribute('data-penumbra-placa')) e.setAttribute('data-penumbra-placa', ''); }); } catch { /* seletor antigo inválido */ }
    }
  }
  function seletorDe(el) {
    const partes = [];
    for (let e = el; e && e !== document.body && e !== raiz; e = e.parentElement) {
      if (e.id && !/\d{3,}/.test(e.id)) { partes.unshift('#' + CSS.escape(e.id)); break; }
      const iguais = [...(e.parentElement?.children || [])].filter((x) => x.localName === e.localName);
      partes.unshift(CSS.escape(e.localName) + (iguais.length > 1 ? `:nth-of-type(${iguais.indexOf(e) + 1})` : ''));
      if (e.parentElement === document.body) partes.unshift('body');
    }
    return partes.join(' > ');
  }
  function revelar(el) {
    if (!el || el === document.body || el === raiz) return;
    const svg = el.ownerSVGElement;
    let alvo = svg || el;
    while (alvo.parentElement && alvo instanceof SVGElement && alvo.parentElement !== document.body) alvo = alvo.parentElement;
    const s = seletorDe(alvo);
    if (!s) return;
    return Cfg.alterar((c) => {
      const atual = Cfg.site(c, host).reveal || [];
      Cfg.definirSite(c, host, { reveal: atual.includes(s) ? atual.filter((x) => x !== s) : [...atual, s].slice(-100) });
    });
  }
  function escolherItem() {
    const dica = document.createElement('div');
    dica.setAttribute('data-penumbra-ui', '');
    dica.textContent = 'Clique no item que está difícil de ver. Esc cancela.';
    dica.style.cssText = 'all:initial;position:fixed;z-index:2147483647;left:50%;top:16px;transform:translateX(-50%);padding:10px 16px;border-radius:8px;background:#f3ead8;color:#23222e;font:600 14px system-ui;box-shadow:0 4px 20px #0009;pointer-events:none';
    const moldura = document.createElement('div');
    moldura.setAttribute('data-penumbra-ui', '');
    moldura.style.cssText = 'all:initial;position:fixed;z-index:2147483646;border:2px solid #f3ead8;border-radius:4px;box-shadow:0 0 0 1px #23222e;pointer-events:none';
    raiz.append(dica, moldura);
    const mover = (e) => {
      const r = e.target.getBoundingClientRect?.();
      if (r) Object.assign(moldura.style, { left: r.left - 3 + 'px', top: r.top - 3 + 'px', width: r.width + 2 + 'px', height: r.height + 2 + 'px' });
    };
    const fim = () => {
      dica.remove(); moldura.remove();
      removeEventListener('pointermove', mover, true);
      ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach((t) => removeEventListener(t, parar, true));
      removeEventListener('click', clicar, true);
      removeEventListener('keydown', tecla, true);
    };
    const parar = (e) => { e.preventDefault(); e.stopImmediatePropagation(); };
    const clicar = (e) => { parar(e); fim(); revelar(e.target); };
    const tecla = (e) => { if (e.key === 'Escape') { parar(e); fim(); } };
    addEventListener('pointermove', mover, true);
    ['pointerdown', 'mousedown', 'pointerup', 'mouseup'].forEach((t) => addEventListener(t, parar, true));
    addEventListener('click', clicar, true);
    addEventListener('keydown', tecla, true);
  }

  // ---------- Ligar e desligar ----------
  const sistemaEscuro = matchMedia('(prefers-color-scheme: dark)');
  function desejado() {
    const modo = Cfg.site(config, host).mode;
    if (!config.enabled) return 'desligada';
    if (modo === 'off') return 'site-desligado';
    if (config.schedule === 'system' && !sistemaEscuro.matches) return 'aguardando';
    if (config.schedule === 'time' && !Cfg.dentroDoHorario(config)) return 'aguardando';
    if (!ehTopo) {
      if (innerWidth < 24 || innerHeight < 12) return 'pequeno'; // quadros de rastreio, sem nada visível
      // O que se vê por trás é a página de fora: pintar aqui taparia o vídeo ou o chat.
      if (!pai.ativo && !pai.escuro && transparente()) return 'transparente';
    }
    if (modo !== 'on' && config.respectDark) {
      const cedo = !document.body || cssPendente();
      const escuro = cedo ? null : siteJaEscuro();
      if (escuro) return 'ja-escuro';
      if (escuro === null) {
        if (guardado) return guardado.escuro ? 'ja-escuro' : document.body ? 'ativo' : 'inicio';
        if (estado === 'ja-escuro' || estado === 'ativo') return estado; // sem dados novos, mantém a decisão
        if (cedo && !esperouDemais) return 'inicio';
      }
    }
    return document.body ? 'ativo' : 'inicio';
  }
  let esperouDemais = false;

  let assinatura = '', tProvisorio = 0;
  function atualizar() {
    if (!config || imprimindo) return;
    const novo = desejado();
    const tema = {
      mode: 1, brightness: 100, contrast: 100, sepia: config.warmth,
      darkSchemeBackgroundColor: corFundo(), darkSchemeTextColor: corTexto(),
      selectionColor: '#2f6fb3', scrollbarColor: 'auto', styleSystemControls: true
    };
    if (novo === 'inicio') return; // espera a página ter o que medir
    const longe = novo === 'ativo' && estilosLonge();
    const nova = JSON.stringify([novo, tema, config.strong, config.dim, !!fixes, Cfg.site(config, host).reveal, longe]);
    if (nova === assinatura) return;
    assinatura = nova;
    const mudou = (estado === 'ativo') !== (novo === 'ativo');
    estado = novo;
    if (mudou) avisarQuadros();
    if (novo !== 'ativo') { desligar(); return; }
    // O lugar dos estilos só pode mudar com o motor desligado.
    if (DarkReader.isEnabled() && !!window.PenumbraEstilosLonge !== longe) DarkReader.disable();
    window.PenumbraEstilosLonge = longe;
    pintarGuardado(!longe && document.readyState !== 'complete');
    window.PenumbraSemProvisorio = !!folhaGuardada; // com as cores do cache, dispensa a pintura lisa do motor
    G.parar();
    proxyEmbutido = false;
    DarkReader.enable(tema, fixes);
    fundoProvisorio(false);
    pintarAjustes(true);
    // Um CSS que nunca termina de baixar deixaria a pintura provisória do motor cobrindo a página.
    clearTimeout(tProvisorio);
    tProvisorio = setTimeout(() => { const p = document.querySelector('style.darkreader--fallback'); if (p?.textContent) { p.textContent = ''; G.revisarTudo(); } }, 4000);
    pintarRevelados(true);
    // Sites com política de segurança rígida bloqueiam o script embutido do motor.
    if (document.head && !proxyEmbutido) document.dispatchEvent(new CustomEvent('__penumbra__proxy'));
    G.iniciar({ fundo: fundoReal() || corFundo(), strong: config.strong, dim: config.dim });
  }
  // A cor de fundo que o motor realmente usou (já com o filtro de luz azul).
  function fundoReal() {
    const t = document.createElement('i');
    t.className = 'darkreader';
    t.style.cssText = 'position:absolute;width:0;height:0;background-color:var(--darkreader-neutral-background)';
    raiz.append(t);
    const c = C.ler(getComputedStyle(t).backgroundColor);
    t.remove();
    return c && c.a > 0.5 ? C.hex(c) : null;
  }
  function avisarQuadros() {
    if (window.length) PenumbraPonte.enviar({ tipo: 'pai-mudou' }).catch(() => {});
  }
  function situacao() {
    // "escuro": o navegador pinta de branco um quadro claro dentro de uma página com esquema escuro.
    return { ativo: estado === 'ativo', escuro: estado !== 'ativo' && getComputedStyle(raiz).colorScheme.trim() === 'dark' };
  }
  function desligar() {
    fundoProvisorio(false);
    pintarGuardado(false);
    G.parar();
    if (DarkReader.isEnabled()) DarkReader.disable();
    pintarAjustes(false);
    pintarRevelados(false);
  }

  // A página apagou o lugar dos nossos estilos: monta tudo de novo, com limite para não brigar com o site.
  let refeitos = 0;
  document.addEventListener('__penumbra__refazer', () => {
    if (estado !== 'ativo' || !window.PenumbraEstilosLonge || refeitos++ > 5) return;
    setTimeout(() => { if (estado === 'ativo') { DarkReader.disable(); assinatura = ''; atualizar(); } }, 0);
  });

  let tRever = 0;
  const rever = (ms = 80) => { clearTimeout(tRever); tRever = setTimeout(() => { atualizar(); if (estado === 'ativo') marcarRevelados(); }, ms); };

  async function comecar() {
    const pedido = PenumbraPonte.enviar({ tipo: 'inicio', url: location.href }).catch(() => null);
    const lido = await browser.storage.local.get(['config', Cache.chave(host)]);
    config = Cfg.normalizar(lido.config);
    if (ehTopo && Cache.aceita(host) && Cache.valido(lido[Cache.chave(host)])) guardado = lido[Cache.chave(host)];
    if (!ehTopo) { await perguntarAoPai(); const r = await pedido; if (r) { host = r.host || host; fixes = r.fixes; } }
    const modo = Cfg.site(config, host).mode;
    const talvez = config.enabled && modo !== 'off' && !(config.schedule === 'system' && !sistemaEscuro.matches) && Cfg.dentroDoHorario(config);
    if (talvez && ehTopo && !(guardado?.escuro && modo !== 'on' && config.respectDark)) fundoProvisorio(true);
    if (ehTopo) {
      const r = await Promise.race([pedido, new Promise((ok) => setTimeout(ok, 250))]);
      if (r) fixes = r.fixes;
      else pedido.then((x) => { if (x) { fixes = x.fixes; atualizar(); } });
    }
    atualizar();
    // Age assim que houver corpo e CSS, antes da primeira pintura.
    if (estado === 'inicio') {
      const cedo = new MutationObserver(() => { if (document.body) { cedo.disconnect(); if (estado === 'inicio') atualizar(); } });
      cedo.observe(document, { childList: true, subtree: true });
      document.addEventListener('load', (e) => { if (estado === 'inicio' && e.target?.tagName === 'LINK') atualizar(); }, true);
      setTimeout(() => { esperouDemais = true; if (estado === 'inicio') atualizar(); }, 2500);
    }

    document.addEventListener('DOMContentLoaded', () => rever(0));
    addEventListener('load', () => {
      rever(0); setTimeout(rever, 1500); setTimeout(rever, 4000);
      quandoVisivel(() => { if (folhaGuardada) { pintarGuardado(false); if (estado === 'ativo') G.revisarTudo(); } }, 2500);
      quandoVisivel(guardar, 6000);
    });
    // Quadros que nascem escondidos e crescem depois.
    if (!ehTopo) addEventListener('resize', () => { if (estado === 'pequeno' || estado === 'transparente') rever(100); });
    addEventListener('pageshow', (e) => { if (e.persisted) rever(0); });
    // Percebe quando o próprio site troca entre claro e escuro.
    const troca = new MutationObserver(() => rever(200));
    const ver = () => { troca.observe(raiz, { attributes: true, attributeFilter: ['class', 'data-theme', 'data-color-mode', 'data-bs-theme', 'data-mode', 'theme', 'dark'] }); if (document.body) troca.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'theme'] }); };
    ver();
    // Quadros reescritos por document.open() perdem nossos estilos: recomeça neles.
    new MutationObserver(() => {
      const nova = document.documentElement;
      if (nova === raiz || !(nova instanceof HTMLHtmlElement)) return;
      raiz = nova; base = null; assinatura = '';
      desligar(); atualizar(); ver();
      [400, 1500].forEach((t) => setTimeout(rever, t));
    }).observe(document, { childList: true });
    document.addEventListener('DOMContentLoaded', ver);
    sistemaEscuro.addEventListener('change', () => rever(0));
    setInterval(() => { if (config.schedule === 'time' && !document.hidden) rever(0); }, 30000);
    // Papel é branco: imprime a página com as cores originais.
    addEventListener('beforeprint', () => { imprimindo = true; if (estado === 'ativo') desligar(); });
    addEventListener('afterprint', () => { imprimindo = false; assinatura = ''; rever(0); });
  }

  browser.storage.onChanged.addListener((m, area) => {
    if (area === 'local' && m.config) { config = Cfg.normalizar(m.config.newValue); atualizar(); }
  });
  PenumbraPonte.ouvir((m) => {
    if (m?.tipo === 'situacao') return Promise.resolve(config ? situacao() : null);
    if (m?.tipo === 'pai-mudou') { if (!ehTopo && m.de === idPai) perguntarAoPai().then(() => { if (config) atualizar(); }); return; }
    if (m?.tipo === 'estado' && ehTopo) return Promise.resolve({ estado, host, consertos: G.contar(), outra: !!document.querySelector('html[data-darkreader-mode]') && estado !== 'ativo' });
    if (m?.tipo === 'escolher' && ehTopo) { escolherItem(); return Promise.resolve(true); }
    if (m?.tipo === 'revelar') return Promise.resolve(revelar(browser.menus?.getTargetElement?.(m.alvo)));
  });
  comecar().catch((e) => console.warn('Penumbra não conseguiu iniciar:', String(e), e?.stack));
})();
