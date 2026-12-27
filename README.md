# Penumbra – Tema Escuro Suave

Extensão gratuita para **Firefox 142 ou mais novo** (computador). Ela escurece sites claros e confere se textos, ícones, campos de pesquisa, pop-ups e avisos de cookies continuam visíveis.

**[⬇ Baixar a Penumbra 1.1.0](https://github.com/DuduSchu/Tema-escuro-em-sites/raw/main/penumbra/downloads/penumbra-1.1.0.zip)** · [Guia de uso](penumbra/docs/guia-de-instalacao.md) · [Novidades de cada versão](NOVIDADES.md)

![A mesma página de exemplo: original, clara, e com a Penumbra, escura](penumbra/docs/imagens/antes-e-depois.png)

## Instalar
Baixe o [`penumbra-1.1.0.zip`](https://github.com/DuduSchu/Tema-escuro-em-sites/raw/main/penumbra/downloads/penumbra-1.1.0.zip). **Não descompacte.** Desative outras extensões de tema escuro antes, para não misturar cores.

O arquivo ainda não tem a assinatura da Mozilla, então o caminho depende do seu Firefox:

| Seu Firefox | Como fica |
|---|---|
| Comum | [Teste temporário](#firefox-comum): sai quando o Firefox é fechado |
| [Developer Edition](https://www.mozilla.org/firefox/developer/) ou [ESR](https://www.mozilla.org/firefox/enterprise/) | [Instalação permanente](#firefox-developer-edition-ou-esr) |

### Firefox comum
1. Na barra de endereço, abra `about:debugging#/runtime/this-firefox`.
2. Clique em **Carregar extensão temporária…** e escolha o `penumbra-1.1.0.zip`.
3. Recarregue as abas já abertas (F5).

### Firefox Developer Edition ou ESR
1. Abra `about:config` e aceite o aviso.
2. Procure `xpinstall.signatures.required` e mude para `false`.
3. Abra `about:addons`, clique na engrenagem e em **Instalar de um arquivo…**.
4. Escolha o `penumbra-1.1.0.zip` e confirme.

> **Atenção:** o passo 2 desliga uma proteção do Firefox para todas as extensões. Depois dele, só instale extensões de fontes em que você confia. Para religar a proteção, volte o valor para `true`; a Penumbra será desativada.

No Firefox comum, esse ajuste não tem efeito. Os dois caminhos foram testados com a 1.1.0 nas versões 162 (comum), 153 ESR e 163 Developer Edition, no Linux.

## O que ela faz

### Mantém os itens visíveis
Depois de escurecer a página, o **guardião de contraste** mede cada item contra o fundo e corrige o que ficou apagado.

![Detalhes ampliados: ícones e botões quase invisíveis com o Dark Reader e visíveis com a Penumbra](penumbra/docs/imagens/guardiao-de-contraste.png)

### Deixa você escolher o tom
![A mesma página com tom 0, 35 e 100, do cinza ao preto](penumbra/docs/imagens/tons.png)

### Reúne tudo em um painel
![Painel da Penumbra, com os controles explicados](penumbra/docs/imagens/painel.png)

## Privacidade
A Penumbra não coleta nem envia seus dados. Ajustes e cache ficam no seu Firefox. Os detalhes estão no [guia](penumbra/docs/guia-de-instalacao.md#4-privacidade-e-segurança).

## Para quem quer ver ou montar o código
Instale o [Node.js](https://nodejs.org/) 22 e rode, na pasta deste repositório:
```
node penumbra/build.mjs
```
O comando cria a pasta `penumbra/dist/`, com os mesmos arquivos do `penumbra-1.1.0.zip`.

| Caminho | Conteúdo |
|---|---|
| `penumbra/downloads/` | Arquivo de instalação |
| `penumbra/src/` | Código da extensão |
| `penumbra/src/content/guard.js` | Guardião de contraste |
| `penumbra/src/shared/cache.js` | Cache por site: lista de sites, validade e limpeza |
| `penumbra/src/vendor/darkreader.js` | Motor do Dark Reader, sem alterações. O `convert.mjs` aplica 8 pequenos ajustes só na cópia montada em `dist/` |
| `penumbra/original/` | Lista de correções por site do Dark Reader |
| `penumbra/build.mjs` e `penumbra/convert.mjs` | Montam a extensão |
| `penumbra/docs/` | Guia, imagens, [envio à Mozilla](penumbra/docs/envio-a-mozilla.md) e [explicação do código em inglês](penumbra/docs/source-code-review.md) |

## Licença e créditos
- Penumbra: [licença MIT](LICENSE).
- Usa partes do [Dark Reader](https://github.com/darkreader/darkreader), de Alexander Shutau, também sob [licença MIT](penumbra/src/licencas/DarkReader-MIT.txt). O [aviso de créditos](penumbra/src/licencas/AVISO.txt) lista cada parte usada.
