'use strict';
const $ = (id) => document.getElementById(id);
const Cfg = PenumbraConfig, C = PenumbraCor;
const FAIXAS = ['tone', 'text', 'warmth', 'dim'];
const CAIXAS = ['enabled', 'strong', 'respectDark'];
const AVISOS = {
  ativo: 'Escurecido.',
  inicio: 'Preparando a página…',
  desligada: 'A extensão está desligada.',
  'site-desligado': 'Este site fica com as cores originais.',
  aguardando: 'Fora do horário ou do tema escolhido em “Quando usar”.',
  'ja-escuro': 'Este site já é escuro, então nada foi alterado.'
};
let config, aba, host = '';

function mostrar() {
  CAIXAS.forEach((k) => { $(k).checked = config[k]; });
  FAIXAS.forEach((k) => { $(k).value = config[k]; document.querySelector(`output[for=${k}]`).textContent = config[k]; });
  ['schedule', 'from', 'to'].forEach((k) => { $(k).value = config[k]; });
  $('horas').hidden = config.schedule !== 'time';
  const s = host ? Cfg.site(config, host) : {};
  document.querySelector(`input[name=modo][value=${s.mode || 'auto'}]`).checked = true;
  const n = s.reveal?.length || 0;
  $('limpar').hidden = !n;
  $('limpar').textContent = `Desfazer revelados (${n})`;
  const a = $('amostra');
  a.style.background = C.fundoDoTom(config.tone);
  a.style.color = C.textoDoBrilho(config.text);
  a.style.filter = config.warmth ? `sepia(${config.warmth}%)` : '';
}

async function lerEstado() {
  let r = null;
  try { r = await browser.tabs.sendMessage(aba.id, { tipo: 'estado' }, { frameId: 0 }); } catch { /* página protegida */ }
  if (r) host = r.host;
  $('host').textContent = host || 'Esta página';
  $('estado').textContent = !r
    ? 'O Firefox não deixa extensões mudarem esta página. Se for um site comum, recarregue-o.'
    : r.outra ? 'Outra extensão de tema escuro está agindo aqui. Desative-a para não misturar cores.'
    : r.estado === 'ativo' && r.consertos ? `Escurecido, com ${r.consertos} ${r.consertos === 1 ? 'item corrigido' : 'itens corrigidos'} para manter o contraste.`
    : AVISOS[r.estado] || '';
  document.querySelectorAll('input[name=modo]').forEach((i) => { i.disabled = !r || !host; });
  $('escolher').disabled = r?.estado !== 'ativo' || !host;
  mostrar();
}

async function mudar(fn) {
  config = await Cfg.alterar(fn);
  mostrar();
  setTimeout(lerEstado, 400);
}

CAIXAS.forEach((k) => $(k).addEventListener('change', (e) => mudar((c) => { c[k] = e.target.checked; })));
['schedule', 'from', 'to'].forEach((k) => $(k).addEventListener('change', (e) => { const v = e.target.value; if (v) mudar((c) => { c[k] = v; }); }));
FAIXAS.forEach((k) => {
  let t;
  $(k).addEventListener('input', (e) => {
    const v = Number(e.target.value);
    config[k] = v;
    mostrar();
    clearTimeout(t); // espera o usuário parar de arrastar antes de repintar o site
    t = setTimeout(() => mudar((c) => { c[k] = v; }), 90);
  });
});
document.querySelectorAll('input[name=modo]').forEach((i) => i.addEventListener('change', () => mudar((c) => Cfg.definirSite(c, host, { mode: i.value === 'auto' ? null : i.value }))));
$('limpar').addEventListener('click', () => mudar((c) => Cfg.definirSite(c, host, { reveal: null })));
$('padrao').addEventListener('click', () => mudar((c) => { const { sites } = c; Object.assign(c, Cfg.PADRAO, { sites }); }));
async function mostrarCache() {
  const n = await PenumbraCache.contar();
  $('cache').textContent = n ? `Cache: ${n} ${n === 1 ? 'site guardado' : 'sites guardados'}` : 'Cache vazio';
  $('limparCache').disabled = !n;
}
$('limparCache').addEventListener('click', async () => { await PenumbraCache.limpar(); mostrarCache(); });
$('escolher').addEventListener('click', async () => { await browser.tabs.sendMessage(aba.id, { tipo: 'escolher' }, { frameId: 0 }); window.close(); });

(async () => {
  [aba] = await browser.tabs.query({ active: true, currentWindow: true });
  config = await Cfg.ler();
  mostrar();
  mostrarCache();
  await lerEstado();
})();
