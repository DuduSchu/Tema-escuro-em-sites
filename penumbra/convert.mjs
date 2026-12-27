import fs from 'fs';
const [,, cfg, lib, out] = process.argv;
const keys = {'INVERT':'i','CSS':'c','IGNORE INLINE STYLE':'s','IGNORE IMAGE ANALYSIS':'a','IGNORE CSS URL':'k'};
const res = [];
for (const block of fs.readFileSync(cfg,'utf8').split(/^={3,}\s*$/m)) {
  let cur = 'u'; const o = {u:[]};
  for (const line of block.split(/\r?\n/)) {
    const t = line.trim();
    if (keys[t]) { cur = keys[t]; o[cur] = []; continue; }
    if (!t) continue;
    o[cur].push(cur === 'c' ? line : t);
  }
  if (o.c) o.c = o.c.join('\n');
  if (o.u.length) res.push(o);
}
fs.writeFileSync(out + '/data/fixes.json', JSON.stringify(res));
const src = fs.readFileSync(lib,'utf8').split(/\r?\n/);
const a = src.findIndex(l => l.startsWith('    function injectProxy('));
const b = src.findIndex((l,i) => i > a && l === '    }');
fs.writeFileSync(out + '/vendor/proxy-main.js',
`// A função injectProxy abaixo vem sem alterações do Dark Reader 4.9.135 (MIT); o restante é da Penumbra.
// Ela avisa o motor quando a página muda estilos por JavaScript.
// Só é usado em sites cuja política de segurança (CSP) bloqueia a versão embutida.
(() => {
    if (!(document.documentElement instanceof HTMLHtmlElement)) return;
${src.slice(a,b+1).join('\n')}
    let ligado = false; // evita embrulhar as funções da página mais de uma vez
    document.addEventListener('__darkreader__cleanUp', () => { ligado = false; });
    document.addEventListener('__penumbra__proxy', () => {
        if (ligado) return;
        ligado = true;
        injectProxy(true, true);
    });
})();
`);
console.log(res.length, 'blocos');

// Eight small edits to the engine, applied only to the built copy. The style position ("next" or "away",
// both already in Dark Reader) is chosen at run time instead of by a fixed list of hosts.
let motor = fs.readFileSync(lib, 'utf8').replaceAll('\r\n', '\n');
for (const [de, para] of [
  ['    function getStyleInjectionMode() {\n        return mode;', '    function getStyleInjectionMode() {\n        return window.PenumbraEstilosLonge ? "away" : mode;'],
  // In "away" mode the engine looked for its own styles only in <head>, where they are not.
  ['function createOrUpdateStyle(className, root = document.head || document) {', 'function createOrUpdateStyle(className, root = window.PenumbraEstilosLonge ? document : document.head || document) {'],
  ['document.head?.querySelector(".darkreader--invert")', 'document.querySelector(".darkreader--invert")'],
  // While CSS loads, the engine paints every element with a solid color, which would cover a video. Pages with video,
  // and pages already painted from our cache, are left out.
  ['${strict ? "body :not(iframe)" : "body > :not(iframe)"} {', '${window.PenumbraSemProvisorio ? "body" : strict ? "body:not(:has(video)) :not(iframe)" : "body:not(:has(video)) > :not(iframe)"} {'],
  // Firefox refuses to pass an extension callback to an array that belongs to the page ("Permission denied to access object", seen on Reddit).
  ['getAdoptedSheets(node).find(', 'toArray(getAdoptedSheets(node)).find('],
  ['getAdoptedSheets(node).filter(', 'toArray(getAdoptedSheets(node)).filter('],
  // Moving the container empties sheets written by script, so it stays put; if the page drops it, main.js starts over.
  ['                if (container?.nextElementSibling != null) {', '                if (container && !container.isConnected) {\n                    document.dispatchEvent(new CustomEvent("__penumbra__refazer"));\n                    return;'],
  ['        if (!staticStyleInjector) {\n            staticStyleInjector = createStaticStyleInjector();\n        }', '        staticStyleInjector = createStaticStyleInjector();']
]) {
  if (motor.split(de).length !== 2) throw new Error('Engine changed, edit not applied: ' + de);
  motor = motor.replace(de, () => para);
}
fs.writeFileSync(out + '/vendor/darkreader.js', motor);
