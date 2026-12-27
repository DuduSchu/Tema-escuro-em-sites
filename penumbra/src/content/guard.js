'use strict';
// Guardião de contraste: depois que o motor escurece a página, confere cada item visível
// e corrige só o que ficou difícil de enxergar.
var PenumbraGuardiao = (() => {
  const C = PenumbraCor;
  const MIDIA = new Set(['IMG', 'VIDEO', 'CANVAS', 'PICTURE', 'IFRAME', 'EMBED', 'OBJECT']);
  const IGNORAR = new Set(['SCRIPT', 'STYLE', 'LINK', 'META', 'HEAD', 'NOSCRIPT', 'TEMPLATE', 'TITLE', 'BR', 'WBR', 'SOURCE', 'TRACK', 'AREA', 'MAP', 'VIDEO', 'AUDIO', 'CANVAS', 'IFRAME', 'OBJECT', 'EMBED', 'OPTION', 'OPTGROUP']);
  const FORMAS = 'path,circle,ellipse,rect,polygon,polyline,line,text,use';
  const CAMPO = 'input:not([type=hidden],[type=image],[type=range],[type=color],[type=checkbox],[type=radio],[type=file]),textarea,select,[role=searchbox],[role=combobox],[role=textbox],[contenteditable=""],[contenteditable=true]';
  const POPUP = 'dialog,[role=dialog],[role=alertdialog],[role=menu],[role=listbox],[role=tooltip],[aria-modal=true],[popover]';
  const COOKIES = /cookie|consent|gdpr|lgpd|onetrust|didomi|usercentrics|truste|cmp-?(ui|box|container|banner)|privacy-?(banner|popup|notice)/i;
  const BOTAO = 'button,[role=button],input[type=submit],input[type=button],input[type=reset]';

  let ligado = false, op = null, fundoBase = null;
  let fila = new Set(), agendado = 0, observadores = new Map(), limpezas = [];
  let consertos = new Map();     // elemento -> { props, chave }
  let raizesComEstilo = new Map();
  let fundos = new Map();        // cache de fundos, válido só durante um lote
  let imagens = new WeakMap(), vistaImagens = null, vistaTextos = null;

  const alvoTexto = () => (op.strong ? 7 : 4.5);
  const estilo = (el, pseudo) => getComputedStyle(el, pseudo);
  const raizSombra = (el) => (el.openOrClosedShadowRoot !== undefined ? el.openOrClosedShadowRoot : el.shadowRoot);
  const pai = (el) => el.assignedSlot || el.parentElement || (el.getRootNode() instanceof ShadowRoot ? el.getRootNode().host : null);

  // ---------- Aplicar e desfazer ----------
  // Nada é escrito no "style" do site: cada correção é uma regra nossa, ligada por um atributo.
  // Assim o motor não reage às correções e desfazer é só remover o atributo.
  const FORTE = ':not(#_#_#_)'; // vence regras do site mesmo com !important
  function folhaDe(raiz) {
    let info = raizesComEstilo.get(raiz);
    if (!info || !info.tag.isConnected || !info.tag.sheet) {
      const tag = document.createElement('style');
      tag.className = 'darkreader penumbra-regras'; // a classe faz o motor ignorar este estilo
      (raiz === document ? document.head || document.documentElement : raiz).append(tag);
      if (!tag.sheet) return null;
      tag.sheet.insertRule(`[data-penumbra-medir]${FORTE}{transition:none!important}`);
      raizesComEstilo.set(raiz, (info = { tag, ids: new Map() }));
    }
    return info;
  }
  function regra(raiz, props) {
    const info = folhaDe(raiz);
    if (!info) return null;
    const chave = JSON.stringify(props);
    let id = info.ids.get(chave);
    if (id === undefined) {
      id = String(info.ids.size + 1);
      info.ids.set(chave, id);
      const porAlvo = {};
      for (const [k, v] of Object.entries(props)) {
        const [pseudo, prop] = k.startsWith('::') ? k.split('|') : ['', k];
        (porAlvo[pseudo] ??= []).push(`${prop}:${v}!important`);
      }
      for (const [pseudo, d] of Object.entries(porAlvo)) info.tag.sheet.insertRule(`[data-penumbra="${id}"]${FORTE}${pseudo}{${d.join(';')}}`, info.tag.sheet.cssRules.length);
    }
    return id;
  }
  function registro(el) {
    let r = consertos.get(el);
    if (!r) consertos.set(el, (r = { props: {}, chave: '' }));
    return r;
  }
  function firmar(el) {
    const r = consertos.get(el);
    const raiz = el.getRootNode();
    r.id = raiz === document || raiz instanceof ShadowRoot ? regra(raiz, r.props) : null;
    if (r.id) el.setAttribute('data-penumbra', r.id);
  }
  function desfazer(el) {
    if (consertos.delete(el)) el.removeAttribute('data-penumbra');
  }

  // ---------- Fotos usadas como fundo ----------
  const fotos = new Map(); // endereço -> medidas (undefined enquanto mede)
  function fotoDeFundo(src, el) {
    if (fotos.has(src)) return fotos.get(src);
    if (fotos.size > 200) fotos.clear();
    fotos.set(src, undefined);
    PenumbraImagem.analisar(src).then((a) => { fotos.set(src, a); if (a && ligado && el.isConnected) { versao++; incluir(el); } });
    return undefined;
  }

  // ---------- Descobrir o fundo real atrás de um elemento ----------
  function camada(el) {
    const cs = estilo(el);
    let cor = C.ler(cs.backgroundColor), midia = false;
    const img = cs.backgroundImage;
    if (img && img !== 'none' && cs.backgroundClip !== 'text') {
      if (/url\(|image-set|element\(/.test(img)) {
        // Foto ou textura atrás do texto: mede a cor média dela para decidir a cor do texto.
        const r = el.getBoundingClientRect();
        if (r.width * r.height > 4000) {
          const src = /url\("([^"]+)"\)/.exec(img)?.[1];
          const a = src ? fotoDeFundo(src, el) : undefined;
          const cobre = cs.backgroundRepeat !== 'no-repeat' || /cover|contain|100%/.test(cs.backgroundSize) || (a && a.w * a.h > r.width * r.height * 0.4);
          if (cobre && a) {
            const media = cor && cor.a > 0.98 ? C.sobre(a.media, cor) : a.media;
            return { cor: media, midia: a.variacao * a.media.a > 0.12, medida: media.a > 0.9 };
          }
          midia = cobre;
        }
      } else {
        const cores = (img.match(/(?:rgba?|oklch|oklab|lab|lch|color)\([^()]*\)/g) || []).map(C.ler).filter(Boolean);
        if (cores.length) {
          const m = cores.reduce((s, c) => ({ r: s.r + c.r, g: s.g + c.g, b: s.b + c.b, a: s.a + c.a }), { r: 0, g: 0, b: 0, a: 0 });
          const n = cores.length;
          const media = { r: m.r / n, g: m.g / n, b: m.b / n, a: m.a / n };
          cor = cor && cor.a > 0.98 ? C.sobre(media, cor) : media;
        }
      }
    }
    return { cor, midia };
  }
  const invertido = (el) => { const m = /invert\(([\d.]+)/.exec(estilo(el).filter); return !!m && Number(m[1]) > 0.5; };
  function fundoDe(el) {
    if (!el) return { cor: fundoBase, midia: false, inv: false };
    const pronto = fundos.get(el);
    if (pronto) return pronto;
    const { cor, midia, medida } = camada(el);
    let r;
    const vira = invertido(el), fora = fundoDe(pai(el));
    // Dentro de um filtro de inversão, o fundo de fora equivale à cor oposta.
    const atras = vira ? { ...fora, cor: C.inverter(fora.cor) } : fora;
    if (cor && cor.a > 0.98 && !midia) r = { cor, midia: false };
    else if (medida) r = { cor, midia, medida };
    else {
      r = { cor: cor && cor.a > 0 ? C.sobre(cor, atras.cor) : atras.cor, midia: midia || (atras.midia && !(cor && cor.a > 0.75)), medida: atras.medida && !midia };
    }
    // Item já invertido por um filtro (regra pronta para o site): as cores lidas não são as da tela.
    r.inv = fora.inv !== vira;
    fundos.set(el, r);
    return r;
  }
  // Texto posicionado por cima de foto ou vídeo que não é "pai" dele.
  function midiaAtras(el, ret) {
    let p = el, solto = false;
    for (let i = 0; p && i < 7 && !solto; i++, p = pai(p)) solto = estilo(p).position !== 'static' || estilo(p).display === 'grid';
    if (!solto) return false;
    const x = ret.left + ret.width / 2, y = ret.top + ret.height / 2;
    if (x < 0 || y < 0 || x > innerWidth || y > innerHeight) { vistaTextos?.observe(el); return false; }
    const raiz = el.getRootNode();
    const pilha = (raiz.elementsFromPoint ? raiz : document).elementsFromPoint(x, y);
    const i = pilha.indexOf(el);
    for (const q of pilha.slice(i + 1)) {
      if (MIDIA.has(q.tagName)) return true;
      const c = camada(q);
      if (c.midia) return true;
      if (c.cor && c.cor.a > 0.75) return false;
    }
    return false;
  }

  // Item quase invisível volta com destaque (preto vira claro); item só um pouco fraco recebe o mínimo.
  function realcar(cor, fundo, minimo) {
    const sumido = C.contraste(cor, fundo) < 2;
    return C.ajustar(cor, fundo, !sumido ? minimo : Math.max(minimo, C.croma(cor) < 0.05 ? 9.5 : 5.5));
  }
  const temTexto = (el) => {
    for (const n of el.childNodes) if (n.nodeType === 3 && n.data.trim()) return true;
    return false;
  };
  const visivel = (el) => (el.checkVisibility ? el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true }) : true);

  // ---------- Verificações (cada uma devolve ajustes em "saida") ----------
  function verTexto(el, cs, ret, saida) {
    if (parseFloat(cs.fontSize) < 2 || parseFloat(cs.textIndent) < -500) return;
    if (cs.backgroundClip === 'text') return;
    const usaFill = cs.webkitTextFillColor && cs.webkitTextFillColor !== cs.color;
    const cor = C.ler(usaFill ? cs.webkitTextFillColor : cs.color);
    if (!cor || cor.a < 0.15) return;
    const f = fundoDe(el);
    const grande = parseFloat(cs.fontSize) >= 24 || (parseFloat(cs.fontSize) >= 18.5 && Number(cs.fontWeight) >= 700);
    const inativo = el.matches(':disabled,[aria-disabled=true]');
    const alvo = inativo ? 3 : grande && !op.strong ? 3 : alvoTexto();
    if (f.midia || midiaAtras(el, ret)) {
      // Sobre foto/vídeo o fundo varia: contorno na cor oposta garante a leitura.
      let final = cor;
      if (f.medida && C.contraste(C.sobre(cor, f.cor), f.cor) < alvo) {
        final = realcar(C.sobre(cor, f.cor), f.cor, alvo + 0.5);
        saida.push([el, usaFill ? '-webkit-text-fill-color' : 'color', C.hex(final)]);
      }
      if (cs.textShadow === 'none') {
        const s = C.lum(final) > 0.3 ? '0,0,0' : '255,255,255';
        saida.push([el, 'text-shadow', `0 0 2px rgba(${s},.95), 0 0 6px rgba(${s},.7)`]);
      }
      return;
    }
    const real = C.sobre(cor, f.cor);
    if (C.contraste(real, f.cor) < alvo) {
      saida.push([el, usaFill ? '-webkit-text-fill-color' : 'color', C.hex(realcar(real, f.cor, alvo + 0.15))]);
    }
  }

  function verCampo(el, cs, ret, saida) {
    if (ret.width < 60 || ret.height < 12) return;
    const dentro = fundoDe(el).cor, fora = fundoDe(pai(el)).cor;
    const borda = C.ler(cs.borderBottomColor);
    const temBorda = parseFloat(cs.borderBottomWidth) > 0 && cs.borderBottomStyle !== 'none' && borda && borda.a > 0.1;
    if (temBorda) {
      if (C.contraste(C.sobre(borda, fora), fora) < 2.9) saida.push([el, 'border-color', C.hex(C.ajustar(C.sobre(borda, fora), fora, op.strong ? 4.5 : 3.05))]);
      return;
    }
    if (C.contraste(dentro, fora) >= 1.25) return;
    // Sem borda: talvez a moldura esteja num elemento em volta (comum em barras de pesquisa).
    for (let p = pai(el), i = 0; p && i < 4; p = pai(p), i++) {
      const r = p.getBoundingClientRect();
      if (r.height > Math.max(64, ret.height * 2.5) || r.width > Math.max(ret.width * 2.2, ret.width + 160)) break;
      const c = estilo(p), b = C.ler(c.borderBottomColor), atras = fundoDe(pai(p)).cor;
      const comBorda = parseFloat(c.borderBottomWidth) > 0 && c.borderBottomStyle !== 'none' && b && b.a > 0.1;
      if (comBorda) {
        if (C.contraste(C.sobre(b, atras), atras) < 2.9) saida.push([p, 'border-color', C.hex(C.ajustar(C.sobre(b, atras), atras, 3.05))]);
        return;
      }
      if (C.contraste(fundoDe(p).cor, atras) >= 1.25) return;
      const f = C.ler(c.backgroundColor);
      if (c.boxShadow !== 'none' || parseFloat(c.borderRadius) > 3 || (f && f.a > 0 && C.hex(fundoDe(p).cor) !== C.hex(atras))) { contorno(p, c, atras, saida); return; }
    }
    if (el.matches('input,textarea,select,[role=searchbox]')) contorno(el, cs, fora, saida);
  }
  function contorno(el, cs, fundo, saida, forca = 3.05) {
    if (consertos.get(el)?.props['box-shadow']) return; // já tem contorno nosso
    const linha = `inset 0 0 0 1px ${C.hex(C.ajustar(fundo, fundo, forca))}`;
    saida.push([el, 'box-shadow', cs.boxShadow === 'none' ? linha : `${linha}, ${cs.boxShadow}`]);
  }

  function verBotao(el, cs, ret, saida) {
    // Em avisos (cookies, janelas), todo botão ganha um limite visível.
    // Fora deles, só botões que têm cor própria e perderam o destaque.
    if (ret.width < 40 || ret.height < 20 || ret.height > 72) return;
    const cor = C.ler(cs.backgroundColor);
    const corPropria = cor && cor.a > 0.02 && cs.backgroundImage === 'none' && C.hex(C.sobre(cor, fundoDe(pai(el)).cor)) !== C.hex(fundoDe(pai(el)).cor);
    if (!el.closest('[data-penumbra-popup]')) { if (!corPropria || fundoDe(pai(el)).midia) return; }
    else if (!el.matches(BOTAO) || !(parseFloat(cs.paddingLeft) + parseFloat(cs.paddingTop) > 4)) return;
    const fora = fundoDe(pai(el)).cor;
    if (C.contraste(fundoDe(el).cor, fora) >= 1.35) return;
    const b = C.ler(cs.borderBottomColor);
    if (parseFloat(cs.borderBottomWidth) > 0 && b && b.a > 0.1) {
      if (C.contraste(C.sobre(b, fora), fora) < 2) saida.push([el, 'border-color', C.hex(C.ajustar(C.sobre(b, fora), fora, 2.6))]);
    } else contorno(el, cs, fora, saida, cor && cor.a > 0.9 ? 2.6 : 2);
  }

  // Janela centralizada dentro de uma "cortina" que cobre a tela toda.
  function dentroDeCortina(el) {
    for (let p = pai(el), i = 0; p && i < 3; p = pai(p), i++) {
      const r = p.getBoundingClientRect();
      const e = estilo(p);
      if (/fixed|absolute/.test(e.position) && Number(e.zIndex) >= 10) return true; // menu suspenso
      if (e.position === 'fixed' && r.width >= innerWidth * 0.95 && r.height >= innerHeight * 0.95) return true;
    }
    return false;
  }
  function ehPopup(el, cs) {
    if (el.matches(POPUP)) return true;
    const id = `${el.id} ${typeof el.className === 'string' ? el.className : ''}`;
    if (!/fixed|absolute|sticky/.test(cs.position)) return cs.boxShadow !== 'none' && dentroDeCortina(el);
    return COOKIES.test(id) || cs.boxShadow !== 'none';
  }
  function verPopup(el, cs, ret, saida) {
    if (ret.width * ret.height < 2500 || !ehPopup(el, cs)) return;
    if (!el.hasAttribute('data-penumbra-popup')) { el.setAttribute('data-penumbra-popup', ''); incluir(el); }
    const c = C.ler(cs.backgroundColor);
    if (!c || c.a < 0.6 || ret.width >= innerWidth * 0.98 && ret.height >= innerHeight * 0.98) return;
    if (parseFloat(cs.borderTopWidth) > 0 && C.contraste(C.sobre(C.ler(cs.borderTopColor) || c, c), c) > 1.6) return;
    const linha = `0 0 0 1px ${C.hex(C.ajustar(c, c, 1.9))}, 0 4px 16px rgba(0,0,0,.35)`;
    saida.push([el, 'box-shadow', cs.boxShadow === 'none' ? linha : `${linha}, ${cs.boxShadow}`]);
  }

  // Superfície grande que continuou clara (CSS que o motor não conseguiu ler).
  function verSuperficie(el, cs, ret, saida) {
    const area = ret.width * ret.height;
    if (area < 3000 || cs.backgroundImage !== 'none' || el.closest('[data-penumbra-placa]')) return false;
    const c = C.ler(cs.backgroundColor);
    if (!c || c.a < 0.9 || C.lum(c) < 0.45 || C.croma(c) > 0.06) return false;
    if (area < 24000 && !el.textContent.trim()) return false;
    if (!el.textContent.trim() && area < innerWidth * innerHeight * 0.25) return false; // pode ser QR Code
    const clareza = C.lum(c); // branco vira o tom base; cinzas viram um degrau acima
    saida.push([el, 'background-color', C.hex(C.ajustar(fundoBase, fundoBase, 1 + (1 - clareza) * 0.9))]);
    return true;
  }

  // Item selecionado de listas, abas e menus precisa se destacar dos vizinhos.
  function verSelecao(el, cs, ret, saida) {
    if (!el.matches('[aria-selected=true],[aria-current]:not([aria-current=false]),[aria-checked=true][role^=menuitem]')) return false;
    const c = C.ler(cs.backgroundColor), fora = fundoDe(pai(el));
    if (!c || c.a < 0.05 || cs.backgroundImage !== 'none' || fora.midia) return false;
    const real = C.sobre(c, fora.cor);
    if (C.hex(real) === C.hex(fora.cor) || C.contraste(real, fora.cor) >= 1.35) return false;
    saida.push([el, 'background-color', C.hex(C.ajustar(real, fora.cor, 1.5))]);
    return true;
  }

  // Barrinhas do menu "hambúrguer", divisórias e bolinhas feitas só com cor de fundo.
  function verPeca(el, cs, ret, saida) {
    if (el.childElementCount || ret.width > 72 || ret.height > 72 || !ret.width || !ret.height || temTexto(el)) return;
    const c = C.ler(cs.backgroundColor);
    const mascara = cs.maskImage && cs.maskImage !== 'none';
    const pequena = Math.min(ret.width, ret.height) <= 6 || (ret.width <= 14 && ret.height <= 14);
    if ((mascara || pequena) && c && c.a > 0.3 && cs.backgroundImage === 'none') {
      const f = fundoDe(pai(el));
      const minimo = mascara ? 3 : 1.6;
      if (!f.midia && C.contraste(C.sobre(c, f.cor), f.cor) < minimo) saida.push([el, 'background-color', C.hex(realcar(C.sobre(c, f.cor), f.cor, mascara ? 4.5 : 3))]);
    }
  }
  function verPseudo(el, saida) {
    for (const q of ['::before', '::after']) {
      const p = estilo(el, q);
      if (!p.content || p.content === 'none' || p.content === 'normal') continue;
      // Num traço fino (menu hambúrguer), o ::before fica fora dele: o fundo é o do elemento pai.
      const f = fundoDe(el.offsetHeight <= 6 ? pai(el) : el);
      if (f.midia) continue;
      const w = parseFloat(p.width), h = parseFloat(p.height);
      const mascara = p.maskImage && p.maskImage !== 'none';
      const vazio = p.content === '""';
      if (mascara || (vazio && w && h && w <= 40 && h <= 40 && Math.min(w, h) <= 6)) {
        const c = C.ler(p.backgroundColor);
        if (c && c.a > 0.3 && p.backgroundImage === 'none' && C.contraste(C.sobre(c, f.cor), f.cor) < (mascara ? 3 : 1.6)) saida.push([el, q, 'background-color', C.hex(realcar(C.sobre(c, f.cor), f.cor, 4.5))]);
      }
      if (vazio && w >= 8 && w <= 40 && h >= 8 && h <= 40) { // caixinhas de seleção e setas desenhadas com borda
        const b = C.ler(p.borderBottomColor);
        if (parseFloat(p.borderBottomWidth) > 0 && b && b.a > 0.3 && C.contraste(C.sobre(b, f.cor), f.cor) < 2) saida.push([el, q, 'border-color', C.hex(C.ajustar(C.sobre(b, f.cor), f.cor, 3))]);
      }
      if (!vazio && !p.content.startsWith('url')) { // fontes de ícones
        const c = C.ler(p.color);
        const fp = C.ler(p.backgroundColor);
        const f2 = fp && fp.a > 0.5 ? C.sobre(fp, f.cor) : f.cor;
        if (c && c.a > 0.15 && C.contraste(C.sobre(c, f2), f2) < 3) saida.push([el, q, 'color', C.hex(realcar(C.sobre(c, f2), f2, 4.5))]);
      }
    }
  }

  // Ícones e logotipos em SVG.
  function verSvg(svg, saida) {
    const f = fundoDe(svg);
    if (f.midia || estilo(svg).filter !== 'none') return;
    const formas = [];
    const lista = svg.querySelectorAll(FORMAS);
    for (let i = 0; i < lista.length && formas.length < 220; i++) {
      const el = lista[i];
      if (el.closest('defs,clipPath,mask,symbol,pattern,marker')) continue;
      const cs = estilo(el);
      if (cs.display === 'none' || cs.visibility !== 'visible' || Number(cs.opacity) < 0.15) continue;
      const fill = cs.fill.startsWith('url') ? 'url' : C.ler(cs.fill);
      const traco = parseFloat(cs.strokeWidth) > 0 && !cs.stroke.startsWith('url') ? C.ler(cs.stroke) : null;
      const caixa = el.getBoundingClientRect();
      if (!caixa.width && !caixa.height) continue;
      const comAlfa = (c, a) => c && c.a * Number(a) > 0.2 ? { ...c, a: c.a * Number(a) } : null;
      formas.push({ el, caixa, fill: fill === 'url' ? null : comAlfa(fill, cs.fillOpacity), url: fill === 'url', traco: comAlfa(traco, cs.strokeOpacity) });
    }
    const dentro = (a, b) => a.left >= b.left - 1 && a.right <= b.right + 1 && a.top >= b.top - 1 && a.bottom <= b.bottom + 1;
    // A forma "a" está mesmo pintada em cima da área preenchida de "b"? (um anel vazado não é uma placa)
    const sobreForma = (a, b) => {
      if (!dentro(a.caixa, b.caixa)) return false;
      if (!b.el.isPointInFill) return true;
      const m = b.el.getScreenCTM()?.inverse();
      if (!m) return true;
      const c = a.caixa;
      return [[0.5, 0.5], [0.25, 0.25], [0.75, 0.25], [0.25, 0.75], [0.75, 0.75]].filter(([u, v]) => b.el.isPointInFill(new DOMPoint(c.left + c.width * u, c.top + c.height * v).matrixTransform(m))).length >= 3;
    };
    formas.forEach((x, i) => {
      const { el, caixa, fill, traco } = x;
      // O que está desenhado logo atrás desta forma, dentro do próprio SVG?
      let base = f.cor;
      for (let j = i - 1; j >= 0; j--) {
        const y = formas[j];
        if ((y.fill || y.url) && /rect|circle|ellipse|path|polygon/.test(y.el.localName) && sobreForma(x, y) && y.caixa.width * y.caixa.height > caixa.width * caixa.height * 1.15) {
          if (y.url) return;
          base = C.sobre(y.novo || y.fill, f.cor);
          break;
        }
      }
      if (el.localName === 'use') {
        const id = el.href?.baseVal || '';
        const alvo = id.startsWith('#') && el.getRootNode().getElementById?.(id.slice(1));
        const fixo = alvo && [alvo, ...alvo.querySelectorAll('[fill]')].find((n) => n.hasAttribute('fill') && !/^(none|currentcolor|inherit|url)/i.test(n.getAttribute('fill')));
        if (fixo) { // cor cravada no símbolo: só um filtro alcança
          const c = C.ler(estilo(fixo).fill);
          if (c && C.contraste(c, base) < 2) saida.push([svg, 'filter', 'invert(1) hue-rotate(180deg)']);
          return;
        }
      }
      const minimo = (c) => (el.localName === 'text' ? alvoTexto() : C.croma(c) > 0.09 ? 2 : 3);
      if (fill) {
        const real = C.sobre(fill, base);
        if (C.contraste(real, base) < minimo(fill)) {
          // Placa escura com desenho claro por cima: o desenho já aparece, não mexer.
          const placa = formas.slice(i + 1).some((y) => sobreForma(y, x) && [y.fill, y.traco].some((c) => c && C.contraste(C.sobre(c, real), real) >= 3));
          if (!placa && !(traco && C.contraste(C.sobre(traco, base), base) >= 3)) {
            x.novo = realcar(real, base, minimo(fill) + 1.2);
            saida.push([el, 'fill', C.hex(x.novo)]);
          }
        }
      }
      if (traco && !(fill && C.contraste(C.sobre(x.novo || fill, base), base) >= 3)) {
        const real = C.sobre(traco, base);
        if (C.contraste(real, base) < minimo(traco)) saida.push([el, 'stroke', C.hex(realcar(real, base, minimo(traco) + 1.2))]);
      }
    });
  }

  // ---------- Imagens (logotipos e ícones PNG/SVG/WebP) ----------
  function verImagem(el, src) {
    if (imagens.get(el)?.src === src) return;
    imagens.delete(el);
    if (!src || !/^(https?:|data:image\/)/.test(src)) return;
    imagens.set(el, { src });
    vistaImagens?.observe(el);
  }
  async function analisarImagem(el) {
    const info = imagens.get(el);
    if (!info || info.feito) return;
    info.feito = true;
    let a = null;
    a = await PenumbraImagem.analisar(info.src);
    info.a = a;
    if (ligado && a && imagens.get(el) === info && el.isConnected) incluir(el, false);
  }
  function filtroImagem(el, cs, ret, saida) {
    const a = imagens.get(el)?.a;
    if (!a || cs.filter !== 'none') return;
    const f = fundoDe(el);
    const fundoEscuro = C.lum(f.cor) < 0.2;
    if (a.transp > 0.06 && fundoEscuro && !f.midia) {
      if (a.escuro > 0.6 && a.claro < 0.1 && a.colorido < 0.12) saida.push([el, 'filter', 'invert(1) hue-rotate(180deg)']);
      else if (a.bordaEscura > 0.25) saida.push([el, 'filter', 'drop-shadow(0 0 .8px rgba(240,240,240,.9)) drop-shadow(0 0 2px rgba(240,240,240,.45))']);
    } else if (op.dim && a.transp < 0.06 && a.claro > 0.55 && ret.width > 60) {
      saida.push([el, 'filter', `brightness(${(1 - op.dim / 100).toFixed(2)})`]);
    }
  }

  // ---------- Avaliar um elemento ----------
  function chaveDe(el) {
    // Só reavalia quando algo que importa mudou; evita trabalho repetido e ciclos com o motor.
    const cl = el.getAttribute('class') || '';
    const f = fundoDe(pai(el));
    const estados = el.matches(':hover') + '|' + el.matches(':focus-within') + '|' + (el.disabled ? 1 : 0);
    return `${cl}|${C.hex(f.cor)}|${f.midia}|${estados}|${ATRIBUTOS.map((a) => el.getAttribute(a)).join()}|${versao}|${imagens.has(el) ? srcDe(el) + !!imagens.get(el).a : ''}|${el.hasAttribute('data-penumbra-popup')}`;
  }
  const ATRIBUTOS = ['aria-selected', 'aria-checked', 'aria-expanded', 'data-state', 'style'];
  let versao = 0;
  // Endereço da imagem do elemento (tag <img> ou ícone de fundo no CSS).
  const srcDe = (el) => (el.tagName === 'IMG' ? el.currentSrc || el.src : /^url\("([^"]+)"\)$/.exec(estilo(el).backgroundImage)?.[1] || '');

  function avaliar(el, saida) {
    if (!el.isConnected || IGNORAR.has(el.tagName) || el.closest('[data-penumbra-ui]')) return;
    const svg = el instanceof SVGElement;
    if (svg && el.localName !== 'svg') { const raiz = el.ownerSVGElement; if (raiz) incluir(raiz, false); return; }
    if (svg && el.ownerSVGElement) return;
    // Editores de texto refazem o item quando ganha um atributo novo, e ele iria junto no texto salvo.
    if (el.parentElement?.isContentEditable) return;
    if (!visivel(el)) return;
    if (!consertos.has(el) && el.hasAttribute('data-penumbra')) el.removeAttribute('data-penumbra'); // cópia feita pelo site
    const antes = consertos.get(el);
    if (antes && antes.chave === chaveDe(el) && el.getAttribute('data-penumbra') === antes.id) return;
    if (antes) {
      // Mede o estado original sem animação; senão leria uma cor no meio da transição.
      el.setAttribute('data-penumbra-medir', '');
      saida.push([el, 'medido']);
      desfazer(el);
      if (antes.dono && antes.dono !== el) incluir(antes.dono, false); // quem pediu confere de novo
      fundos.clear();
    }
    const inicio = saida.length;
    if (fundoDe(el).inv) {
      // O motor inverteu um ícone que já estava claro (comum em barras coloridas): cancela a inversão.
      if (svg && invertido(el) && !fundoDe(pai(el)).inv) {
        const forma = [...el.querySelectorAll(FORMAS)].find((n) => !n.closest('defs,mask,clipPath,symbol') && C.ler(estilo(n).fill)?.a > 0.5);
        const c = forma && C.ler(estilo(forma).fill), f = fundoDe(pai(el));
        if (c && C.croma(c) < 0.05 && !f.midia && C.contraste(C.inverter(c), f.cor) < 2.5 && C.contraste(c, f.cor) >= 2.5) saida.push([el, 'filter', 'none'], [el, 'fim']);
      }
      return;
    }
    if (svg) {
      for (const n of el.querySelectorAll('[data-penumbra]')) {
        n.setAttribute('data-penumbra-medir', '');
        saida.push([n, 'medido']);
        if (!consertos.has(n)) n.removeAttribute('data-penumbra'); else desfazer(n);
      }
      verSvg(el, saida);
    } else {
      const cs = estilo(el), ret = el.getBoundingClientRect();
      if (ret.width || ret.height) {
        if (verSuperficie(el, cs, ret, saida) || verSelecao(el, cs, ret, saida)) { const s = saida.at(-1); fundos.set(el, { cor: C.ler(s[2]), midia: false, inv: false }); }
        const campo = el.matches(CAMPO);
        if (campo || temTexto(el) || el.matches('input[type=submit],input[type=button],input[type=reset]')) verTexto(el, cs, ret, saida);
        if (campo) verCampo(el, cs, ret, saida);
        else if (el.matches(BOTAO) || (parseFloat(cs.borderTopLeftRadius) >= 4 && ret.width < 420 && el.closest(BOTAO + ',a,[role=tab]'))) verBotao(el, cs, ret, saida);
        if (cs.boxShadow !== 'none' || /fixed|absolute|sticky/.test(cs.position) || el.matches(POPUP)) verPopup(el, cs, ret, saida);
        verPeca(el, cs, ret, saida);
        if (el.childElementCount < 2 && ret.width < 420 && ret.height < 90) verPseudo(el, saida);
        if (el.tagName === 'IMG') {
          verImagem(el, srcDe(el));
          filtroImagem(el, cs, ret, saida);
        } else if (!el.childElementCount && !temTexto(el) && ret.width <= 260 && ret.height <= 160) {
          const u = srcDe(el);
          verImagem(el, u);
          filtroImagem(el, cs, ret, saida);
        }
      }
    }
    if (saida.length > inicio) saida.push([el, 'fim']);
  }

  function escrever(saida) {
    const mexidos = new Map(); // elemento -> quem pediu o conserto
    const medidos = [];
    let atual = [];
    for (const [el, prop, v, extra] of saida) {
      if (prop === 'medido') medidos.push(el);
      else if (prop === 'fim') { for (const n of atual) if (!mexidos.has(n) || n === el) mexidos.set(n, el); atual = []; }
      else {
        atual.push(el);
        if (prop.startsWith('::')) registro(el).props[`${prop}|${v}`] = extra;
        else registro(el).props[prop] = v;
      }
    }
    for (const el of mexidos.keys()) firmar(el);
    fundos.clear();
    for (const [el, dono] of mexidos) {
      const c = consertos.get(el);
      c.dono = dono;
      if (!(el instanceof SVGElement && el.ownerSVGElement)) c.chave = chaveDe(el);
    }
    if (medidos.length) {
      void document.documentElement.offsetHeight; // aplica já, sem disparar animação
      for (const el of medidos) el.removeAttribute('data-penumbra-medir');
    }
  }

  // ---------- Fila: trabalha em fatias curtas para não travar a página ----------
  function incluir(raiz, comFilhos = true) {
    if (!ligado || !raiz || raiz.nodeType !== 1) return;
    fila.add(raiz);
    if (comFilhos) {
      const w = document.createTreeWalker(raiz, NodeFilter.SHOW_ELEMENT, (n) => (IGNORAR.has(n.tagName) || (n instanceof SVGElement && n.localName !== 'svg') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
      let n = raiz;
      do {
        fila.add(n);
        const s = raizSombra(n);
        if (s) entrarNaSombra(s);
      } while ((n = w.nextNode()));
    }
    agendar();
  }
  function entrarNaSombra(s) {
    observar(s);
    for (const f of s.children) incluir(f);
  }
  function agendar() {
    if (agendado || !fila.size) return;
    agendado = setTimeout(lote, document.hidden ? 1000 : 16);
  }
  function lote() {
    agendado = 0;
    if (!ligado) return;
    const fim = performance.now() + 9;
    const saida = [];
    fundos = new Map();
    for (const el of fila) {
      fila.delete(el);
      try { avaliar(el, saida); } catch (e) { console.debug('Penumbra:', e); }
      if (performance.now() > fim) break;
    }
    escrever(saida);
    fundos = new Map();
    for (const o of observadores.values()) tratar(o.takeRecords(), true);
    if (!fila.size) {
      for (const el of [...consertos.keys()]) if (!el.isConnected) desfazer(el);
      for (const [r, o] of observadores) if (r !== document && !r.host.isConnected) { o.disconnect(); observadores.delete(r); raizesComEstilo.delete(r); }
    }
    agendar();
  }

  // ---------- Acompanhar mudanças na página ----------
  function tratar(lista, nossas = false) {
    let geral = false;
    for (const m of lista) {
      if (m.type === 'childList') {
        for (const n of m.addedNodes) {
          if (n.nodeType === 3) incluir(m.target, false);
          else if (n.nodeType === 1) {
            if (n.tagName === 'STYLE' || n.tagName === 'LINK') { if (!n.classList.contains('penumbra-regras')) geral = true; } else incluir(n);
          }
        }
      } else if (m.type === 'characterData') incluir(m.target.parentElement, false);
      else if (!nossas) {
        // "style" muda o tempo todo em animações: confere só o próprio item. Classe pode afetar os filhos.
        if (m.attributeName === 'style') { if (m.target.style?.display !== undefined && (m.oldValue || '').includes('display') !== (m.target.getAttribute('style') || '').includes('display') || /display|visibility|opacity/.test((m.oldValue || '') + m.target.getAttribute('style'))) adiar(m.target); else adiarUm(m.target); } else adiar(m.target);
      }
    }
    if (geral) revisarTudo();
  }
  let adiados = new Set(), tAdiar = 0, tTudo = 0;
  function adiar(el) {
    adiados.add(el);
    tAdiar ||= setTimeout(() => { tAdiar = 0; const l = adiados; adiados = new Set(); for (const e of l) if (e.isConnected && e !== document.documentElement && e !== document.body) incluir(e); else if (e.isConnected) revisarTudo(); }, 120);
  }
  // Animações mudam "style" a cada quadro: confere o item no máximo 4 vezes por segundo.
  let soltos = new Set(), tSoltos = 0;
  function adiarUm(el) {
    soltos.add(el);
    tSoltos ||= setTimeout(() => { tSoltos = 0; const l = soltos; soltos = new Set(); for (const e of l) if (e.isConnected) incluir(e, false); }, 250);
  }
  // Outras extensões e o próprio site podem inserir estilos sem parar:
  // a revisão completa espera pelo menos 1,2 s entre uma e outra e nunca fica adiada para sempre.
  let ultimaTudo = -Infinity;
  function revisarTudo() {
    if (tTudo) return;
    tTudo = setTimeout(() => { tTudo = 0; ultimaTudo = performance.now(); versao++; incluir(document.body || document.documentElement); }, Math.max(180, 1200 - (performance.now() - ultimaTudo)));
  }
  function observar(raiz) {
    if (observadores.has(raiz)) return;
    const o = new MutationObserver((l) => tratar(l));
    o.observe(raiz, { childList: true, subtree: true, characterData: true, attributes: true, attributeOldValue: true, attributeFilter: ['class', 'style', 'hidden', 'open', 'disabled', 'aria-expanded', 'aria-selected', 'aria-hidden', 'aria-checked', 'data-state', 'src', 'srcset'] });
    observadores.set(raiz, o);
  }
  function ouvir(alvo, tipo, fn, opc = { capture: true, passive: true }) {
    alvo.addEventListener(tipo, fn, opc);
    limpezas.push(() => alvo.removeEventListener(tipo, fn, opc));
  }

  function iniciar(opcoes) {
    if (ligado) parar();
    op = opcoes;
    ligado = true;
    fundoBase = C.ler(op.fundo);
    versao++;
    vistaImagens = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { vistaImagens.unobserve(e.target); analisarImagem(e.target); } }), { rootMargin: '400px' });
    vistaTextos = new IntersectionObserver((l) => l.forEach((e) => { if (e.isIntersecting) { vistaTextos.unobserve(e.target); incluir(e.target, false); } }));
    observar(document);
    let tPonteiro = 0;
    // Passar o mouse ou focar pode trocar cores e abrir menus só com CSS.
    const interagir = (ev) => {
      clearTimeout(tPonteiro);
      const alvo = ev.target?.closest?.('a,button,li,label,input,select,textarea,[role=button],[role=link],[role=tab],[role=option],[role^=menuitem],[role=combobox],[role=listitem],[tabindex="0"]');
      if (alvo) tPonteiro = setTimeout(() => incluir(alvo), 140);
    };
    ['pointerover', 'focusin', 'pointerout'].forEach((t) => ouvir(document, t, interagir));
    ['transitionend', 'animationend'].forEach((t) => ouvir(document, t, (ev) => {
      if (ev.target?.nodeType === 1 && !(ev.propertyName && /^(width|height|margin|padding)/.test(ev.propertyName))) adiar(ev.target);
    }));
    ouvir(document, 'load', (ev) => { if (ev.target?.tagName === 'IMG') incluir(ev.target, false); else if (ev.target?.tagName === 'LINK') revisarTudo(); });
    ouvir(document, '__darkreader__shadowDomAttaching', (ev) => { if (ev.target?.nodeType === 1) adiar(ev.target); });
    ouvir(window, 'load', revisarTudo);
    ouvir(window, 'resize', revisarTudo);
    ouvir(document, 'visibilitychange', () => { if (!document.hidden) revisarTudo(); });
    if (document.body) incluir(document.body);
    // O motor pinta em etapas; reconferimos algumas vezes no começo.
    [600, 1800, 4500].forEach((t) => { const id = setTimeout(revisarTudo, t); limpezas.push(() => clearTimeout(id)); });
  }

  function parar() {
    if (!ligado) return;
    ligado = false;
    clearTimeout(agendado); clearTimeout(tAdiar); clearTimeout(tTudo); clearTimeout(tSoltos);
    agendado = tAdiar = tTudo = tSoltos = 0;
    adiados.clear(); soltos.clear(); fila.clear();
    observadores.forEach((o) => o.disconnect());
    observadores.clear();
    vistaImagens.disconnect(); vistaTextos.disconnect();
    limpezas.forEach((f) => f());
    limpezas = [];
    for (const el of [...consertos.keys()]) desfazer(el);
    raizesComEstilo.forEach((i) => i.tag.remove());
    raizesComEstilo.clear();
    document.querySelectorAll('[data-penumbra-popup]').forEach((e) => e.removeAttribute('data-penumbra-popup'));
    imagens = new WeakMap();
  }

  return { iniciar, parar, revisarTudo, fundoDe, contar: () => consertos.size, ligado: () => ligado };
})();
