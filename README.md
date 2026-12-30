# Penumbra – Tema Escuro Suave

Extensão gratuita para **Firefox 142 ou mais novo** (computador). Ela escurece sites claros e confere se textos, ícones, campos de pesquisa, pop-ups e avisos de cookies continuam visíveis.

**[Instalar pela loja do Firefox](https://addons.mozilla.org/pt-BR/firefox/addon/penumbra-tema-escuro-suave/)** · [Guia de uso](penumbra/docs/guia-de-instalacao.md) · [Novidades de cada versão](NOVIDADES.md)

![A mesma página de exemplo: original, clara, e com a Penumbra, escura](penumbra/docs/imagens/antes-e-depois.png)

## Instalar
1. Desative outras extensões de tema escuro, para não misturar cores.
2. Abra a [página da Penumbra na loja do Firefox](https://addons.mozilla.org/pt-BR/firefox/addon/penumbra-tema-escuro-suave/).
3. Clique em **Adicionar ao Firefox** e confirme.
4. Recarregue as abas já abertas (F5).

A instalação é permanente e as atualizações da loja chegam sozinhas. Uma versão nova pode aparecer aqui antes de ser aprovada na loja.

### Testar a versão mais nova antes da loja
O arquivo daqui não tem a assinatura da Mozilla. No Firefox comum, ele sai quando o navegador é fechado.

1. Baixe o [`penumbra-1.1.2.zip`](https://github.com/DuduSchu/Tema-escuro-em-sites/raw/main/penumbra/downloads/penumbra-1.1.2.zip). **Não descompacte.**
2. Na barra de endereço, abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária…** e escolha o arquivo.
4. Recarregue as abas já abertas (F5).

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
O comando cria a pasta `penumbra/dist/`, com os mesmos arquivos do `penumbra-1.1.2.zip`.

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
