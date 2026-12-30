# Novidades da Penumbra

## 1.1.2 (30/12/2026)
Funciona igual à 1.1.1. Só mudou o número, para o envio à loja da Mozilla, que não aceita repetir um número já usado.

## 1.1.1 (27/12/2026)
**Corrigido:** em sites que só funcionam em `http://`, sem cadeado, ícones escuros em imagem ficavam apagados e fotos brancas não eram suavizadas.

**O que aprendemos:** o Firefox troca `http://` por `https://` em tudo o que uma extensão baixa, e nesses sites o endereço com `https://` não existe. Agora a Penumbra usa `http://` só quando a própria página usa. Em páginas com cadeado, continua baixando apenas por `https://`.

## 1.1.0 (27/12/2026)

![Página de exemplo: vídeo tapado na 1.0.1 e visível na 1.1.0](penumbra/docs/imagens/video-corrigido.png)

### Corrigido
- **Vídeo coberto:** camadas transparentes por cima de uma live ganhavam um fundo escuro e tapavam o vídeo. Agora continuam transparentes.
- **Chat e vídeo que não carregavam no Kick:** os estilos da extensão interrompiam o carregamento da página.
- **Reddit:** corrigido o erro "Permission denied".

### Novo
- **Cache por site:** guarda as cores já calculadas de Google, Microsoft, YouTube, Reddit, Yahoo, Amazon, Mercado Livre, Magazine Luiza, Instagram, Facebook, X, GitHub, Twitch e Kick. Dura até 7 dias e não guarda textos nem dados de conta.
- **Botão Limpar cache** no painel.
- **Menos trabalho repetido:** há um intervalo mínimo de 1,2 segundo entre as revisões completas da página. Isso ajuda na convivência com outras extensões.

### O que aprendemos
| Descoberta | O que mudou |
|---|---|
| No Firefox, escurecer uma camada transparente pode torná-la opaca | A camada só muda quando a página em volta também muda |
| Alguns sites param de carregar se aparecem estilos no meio dos deles | Nesses sites, os estilos da Penumbra ficam no fim da página |
| Julgar o site antes de o CSS chegar leva a erro | A Penumbra espera o CSS para decidir se o site já é escuro |

### Limites conhecidos
- Twitch e Kick foram testados sem login. Se o chat ou o vídeo ficar preto, [conte aqui](https://github.com/DuduSchu/Tema-escuro-em-sites/issues) o nome do canal e envie uma imagem.
- Em sites que só funcionam em `http://`, sem cadeado, ícones escuros em imagem podem continuar apagados e fotos brancas não são suavizadas. Corrigido na 1.1.1.

## 1.0.1 (27/12/2026)
Só mudou o número da versão, para o envio à Mozilla.

## 1.0.0 (27/12/2026)
Primeira versão: motor do Dark Reader, guardião de contraste, painel, atalhos e o recurso de revelar um item escondido. Na página de teste com 31 itens difíceis, o Dark Reader deixou 6 quase invisíveis e a Penumbra, nenhum.

![Dark Reader, à esquerda, e Penumbra 1.0.0, à direita](penumbra/docs/imagens/comparacao-1.0.0.png)
