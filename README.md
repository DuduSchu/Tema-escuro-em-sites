# Penumbra – Tema Escuro Suave

Extensão para **Firefox 142 ou mais novo** (computador) que escurece sites claros e confere se textos, ícones, campos de pesquisa, pop-ups e avisos de cookies continuam visíveis.

![Comparação entre o Dark Reader, à esquerda, e a Penumbra 1.0.0, à direita](docs/comparacao.png)

## Como usar
O [guia de instalação e uso](docs/guia-de-instalacao.md) explica a instalação, o painel, os atalhos, a privacidade e os limites conhecidos.

O guia cita o arquivo `penumbra-1.0.1.zip`, que não fica neste repositório. Para testar a partir do código:

1. Instale o [Node.js](https://nodejs.org/) 22.
2. Nesta pasta, rode o comando abaixo. Ele cria a pasta `dist/` com a extensão pronta.
   ```
   node build.mjs
   ```
3. No Firefox, abra `about:debugging#/runtime/this-firefox`.
4. Clique em **Carregar extensão temporária…** e escolha `dist/manifest.json`. Ela sai quando o Firefox é fechado.

## O que há em cada lugar

| Caminho | Conteúdo |
|---|---|
| `src/` | Código da extensão |
| `src/content/guard.js` | Guardião de contraste, que mantém os itens visíveis |
| `src/vendor/darkreader.js` | Motor do Dark Reader, sem alterações |
| `original/` | Lista de correções por site do Dark Reader |
| `build.mjs` e `convert.mjs` | Montam a extensão na pasta `dist/` |
| `docs/` | Guia, imagem e [explicação do código em inglês](docs/source-code-review.md), escrita para a revisão da Mozilla |

## Licença e créditos
- Penumbra: [licença MIT](LICENSE).
- Usa partes do [Dark Reader](https://github.com/darkreader/darkreader), de Alexander Shutau, também sob [licença MIT](src/licencas/DarkReader-MIT.txt). O [aviso de créditos](src/licencas/AVISO.txt) lista cada parte usada.
