'use strict';
// Cache por site: guarda no computador o que a extensão já descobriu e calculou.
// Só vale para a lista abaixo, para não virar um histórico de navegação.
// Nunca guarda textos, endereços de páginas, imagens ou dados de conta: só cores e regras de estilo.
var PenumbraCache = (() => {
  const SITES = [
    /(^|\.)google\.(com|[a-z]{2}|com?\.[a-z]{2})$/, // Google e Gmail
    /(^|\.)(microsoft|office|live|bing)\.com$/,
    /(^|\.)youtube\.com$/,
    /(^|\.)reddit\.com$/,
    /(^|\.)yahoo\.(com|com?\.[a-z]{2})$/,
    /(^|\.)amazon\.(com|[a-z]{2}|com?\.[a-z]{2})$/,
    /(^|\.)mercado(livre\.com\.br|libre\.com(\.[a-z]{2})?)$/,
    /(^|\.)(magazineluiza|magazinevoce)\.com\.br$/,
    /(^|\.)magalu\.com$/,
    /(^|\.)(instagram|facebook)\.com$/,
    /(^|\.)(x|twitter)\.com$/,
    /(^|\.)github\.com$/,
    /(^|\.)twitch\.tv$/,
    /(^|\.)kick\.com$/
  ];
  const PREFIXO = 'cache:';
  const VALIDADE = 7 * 24 * 60 * 60 * 1000; // refaz tudo depois de 7 dias
  const MAX_CSS = 400 * 1024;               // por site; acima disso guarda só o resultado da análise
  const MAX_SITES = 14;                     // somado ao limite acima, cabe com folga no espaço do Firefox

  const versao = browser.runtime.getManifest().version;
  const aceita = (host) => SITES.some((r) => r.test(host));
  const chave = (host) => PREFIXO + host;
  // Extensão atualizada ou dado velho: ignora e deixa a página recalcular.
  const valido = (d) => !!d && d.versao === versao && typeof d.quando === 'number' && Math.abs(Date.now() - d.quando) < VALIDADE;

  async function todos() {
    const tudo = await browser.storage.local.get(null);
    return Object.entries(tudo).filter(([k]) => k.startsWith(PREFIXO));
  }
  async function gravar(host, dados) {
    if (!aceita(host) || browser.extension.inIncognitoContext) return; // janela privativa não deixa rastro
    const lista = (await todos()).filter(([k]) => k !== chave(host));
    const velhos = lista.filter(([, d]) => !valido(d)).map(([k]) => k);
    const bons = lista.filter(([, d]) => valido(d)).sort((a, b) => b[1].quando - a[1].quando);
    const sobra = [...velhos, ...bons.slice(MAX_SITES - 1).map(([k]) => k)];
    if (sobra.length) await browser.storage.local.remove(sobra);
    if (dados.css && dados.css.length > MAX_CSS) dados = { ...dados, css: '' };
    await browser.storage.local.set({ [chave(host)]: { ...dados, versao, quando: Date.now() } });
  }
  async function limpar() {
    const lista = (await todos()).map(([k]) => k);
    await browser.storage.local.remove(lista);
    return lista.length;
  }
  const contar = async () => (await todos()).filter(([, d]) => valido(d)).length;

  return { aceita, chave, valido, gravar, limpar, contar };
})();
