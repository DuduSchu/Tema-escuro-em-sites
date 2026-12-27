'use strict';
// Segundo plano: correções por site, download de CSS/imagens de outros domínios, atalhos e menu.
const LIMITE = 6 * 1024 * 1024; // recusa arquivos acima de 6 MB

// ---------- Correções por site (banco do Dark Reader, licença MIT) ----------
let correcoes = null;
const carregarCorrecoes = () => (correcoes ??= fetch(browser.runtime.getURL('data/fixes.json')).then((r) => r.json()));

function combina(padrao, url) {
  if (padrao === '*') return true;
  if (padrao.startsWith('/') && padrao.endsWith('/') && padrao.length > 2) {
    try { return new RegExp(padrao.slice(1, -1)).test(url.href); } catch { return false; }
  }
  let p = padrao.replace(/^\^/, '').replace(/^\w+:\/\//, '');
  const fimExato = p.endsWith('$');
  if (fimExato) p = p.slice(0, -1);
  const corte = p.indexOf('/');
  const host = (corte < 0 ? p : p.slice(0, corte)).replace(/^www\./, '').toLowerCase();
  const caminho = corte < 0 ? '' : p.slice(corte);
  const alvo = url.host.replace(/^www\./, '').toLowerCase();
  const hp = host.split('.'), ha = alvo.split('.');
  if (hp[0] === '*') { // *.site.com vale para qualquer subdomínio
    const resto = hp.slice(1);
    if (ha.length <= resto.length) return false;
    ha.splice(0, ha.length - resto.length);
    hp.shift();
  }
  if (hp.length !== ha.length || !hp.every((x, i) => x === '*' || x === ha[i])) return false;
  if (!caminho || caminho === '/') return fimExato ? url.pathname === '/' : true;
  const re = '^' + caminho.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*') + (fimExato ? '$' : '');
  return new RegExp(re).test(url.pathname + url.search);
}

async function correcoesPara(endereco) {
  let url;
  try { url = new URL(endereco); } catch { return null; }
  const f = { invert: [], css: '', ignoreInlineStyle: [], ignoreImageAnalysis: [], ignoreCSSUrl: [] };
  for (const b of await carregarCorrecoes()) {
    if (!b.u.some((p) => combina(p, url))) continue;
    f.invert.push(...(b.i || []));
    f.css += (b.c || '') + '\n';
    f.ignoreInlineStyle.push(...(b.s || []));
    f.ignoreImageAnalysis.push(...(b.a || []));
    f.ignoreCSSUrl.push(...(b.k || []));
  }
  return f;
}

// ---------- Download seguro ----------
// Endereços da rede de casa ou do próprio computador: um site público não pode usar a extensão para lê-los.
function ehLocal(url) {
  const h = url.hostname.replace(/\.$/, '').toLowerCase();
  return !h.includes('.') || h.startsWith('[') || /^\d+(\.\d+){3}$/.test(h) || /\.(local|localhost|lan|internal|intranet|home|corp|arpa)$/.test(h);
}
const enderecoWeb = (texto) => {
  const u = new URL(texto);
  if (u.protocol !== 'http:' && u.protocol !== 'https:') throw new Error('Protocolo não permitido');
  return u;
};

async function baixar(endereco, quem, tipo) {
  const url = enderecoWeb(endereco);
  // Página com cadeado: nunca baixa pela conexão aberta. Só páginas http:// usam http://.
  if (url.protocol === 'http:' && !/^(http|file):/.test(quem.url || '')) url.protocol = 'https:';
  let paginaLocal = false;
  try { paginaLocal = quem.url.startsWith('file:') || ehLocal(new URL(quem.url)); } catch { /* sem endereço: trata como público */ }
  if (ehLocal(url) && !paginaLocal) throw new Error('Endereço da rede local bloqueado');
  // "omit": nunca envia cookies nem login. Em janela privativa nada fica guardado em disco.
  const r = await fetch(url, {
    credentials: 'omit', cache: quem.tab?.incognito ? 'no-store' : 'force-cache', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(15000)
  });
  if (!r.ok) throw new Error('HTTP ' + r.status);
  if (ehLocal(new URL(r.url)) && !paginaLocal) throw new Error('Redirecionamento para a rede local bloqueado');
  const mime = (r.headers.get('content-type') || '').toLowerCase();
  if (!mime.startsWith(tipo)) { r.body?.cancel(); throw new Error('Tipo de arquivo inesperado'); }
  // Lê aos poucos e desiste assim que passar do limite.
  const partes = [];
  let total = 0;
  const leitor = r.body.getReader();
  for (;;) {
    const { done, value } = await leitor.read();
    if (done) break;
    total += value.length;
    if (total > LIMITE) { leitor.cancel(); throw new Error('Arquivo grande demais'); }
    partes.push(value);
  }
  return new Blob(partes, { type: mime });
}
const paraDataURL = (blob) => new Promise((ok, erro) => {
  const l = new FileReader();
  l.onload = () => ok(l.result);
  l.onerror = () => erro(l.error);
  l.readAsDataURL(blob);
});
async function buscar({ url, responseType }, quem) {
  if (responseType === 'data-url') return paraDataURL(await baixar(url, quem, 'image/'));
  return (await baixar(url, quem, 'text/css')).text();
}

// ---------- Mensagens ----------
browser.runtime.onMessage.addListener((m, quem) => {
  if (quem.id !== browser.runtime.id || !m) return;
  if (m.tipo === 'inicio') {
    let host = '';
    try { host = new URL(quem.tab.url).hostname; } catch { /* página sem endereço */ }
    return correcoesPara(m.url).then((fixes) => ({ host, fixes }));
  }
  if (m.tipo === 'buscar') return buscar(m, quem);
  // Quadros perguntam como está a página que os contém, sem passar pela página em si.
  if (m.tipo === 'estado-pai' && quem.tab && Number.isInteger(m.pai) && m.pai >= 0) return browser.tabs.sendMessage(quem.tab.id, { tipo: 'situacao' }, { frameId: m.pai }).catch(() => null);
  if (m.tipo === 'pai-mudou' && quem.tab) return browser.tabs.sendMessage(quem.tab.id, { tipo: 'pai-mudou', de: quem.frameId }).catch(() => null);
});

// ---------- Ícone, atalhos e menu do botão direito ----------
async function mostrarEstado() {
  const c = await PenumbraConfig.ler();
  await browser.action.setBadgeText({ text: c.enabled ? '' : 'off' });
  await browser.action.setBadgeBackgroundColor({ color: '#5b6070' });
  await browser.action.setTitle({ title: c.enabled ? 'Penumbra (ligada)' : 'Penumbra (desligada)' });
}
browser.storage.onChanged.addListener((m) => { if (m.config) mostrarEstado(); });
mostrarEstado();

browser.commands.onCommand.addListener(async (nome) => {
  if (nome === 'ligar-desligar') return PenumbraConfig.alterar((c) => { c.enabled = !c.enabled; });
  const [aba] = await browser.tabs.query({ active: true, currentWindow: true });
  let host;
  try { host = new URL(aba.url).hostname; } catch { return; }
  if (host) await PenumbraConfig.alterar((c) => PenumbraConfig.definirSite(c, host, { mode: PenumbraConfig.site(c, host).mode === 'off' ? null : 'off' }));
});

const criarMenu = () => browser.menus.removeAll().then(() => browser.menus.create({
  id: 'revelar', title: 'Penumbra: revelar este item', contexts: ['all'], documentUrlPatterns: ['http://*/*', 'https://*/*', 'file:///*']
}));
browser.runtime.onInstalled.addListener(criarMenu);
browser.runtime.onStartup.addListener(criarMenu);
browser.menus.onClicked.addListener((info, aba) => {
  if (info.menuItemId === 'revelar' && aba) {
    browser.tabs.sendMessage(aba.id, { tipo: 'revelar', alvo: info.targetElementId }, { frameId: info.frameId ?? 0 }).catch(() => {});
  }
});
