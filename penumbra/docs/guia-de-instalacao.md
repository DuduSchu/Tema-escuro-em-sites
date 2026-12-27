# Penumbra: guia de uso

Precisa do Firefox 142 ou mais novo, no computador.

## 1. Instalar
O passo a passo para cada tipo de Firefox está na [página inicial](../../README.md#instalar).

Para atualizar, baixe a versão nova e repita os mesmos passos. Seus ajustes são mantidos na instalação permanente.

## 2. Painel (ícone da Penumbra na barra)
| Controle | O que faz |
|---|---|
| Automático / Sempre escurecer / Não mexer | Escolha para o site atual |
| Revelar um item escondido | Clique no item difícil de ver e ele ganha uma placa clara, lembrada naquele site. Clicar de novo desfaz |
| Tom do fundo | De cinza (0) a preto (100) |
| Brilho do texto | Texto mais suave ou mais claro |
| Filtro de luz azul | Deixa as cores mais quentes |
| Suavizar imagens brancas | Reduz o brilho de fotos com fundo branco |
| Contraste reforçado | Texto ainda mais destacado |
| Quando usar | Sempre, junto com o tema do sistema ou em um horário |
| Limpar cache | Apaga o que foi guardado dos sites. Eles são analisados de novo na próxima visita |

- **Alt+Shift+P** liga e desliga. **Alt+Shift+S** liga e desliga só no site atual.
- O botão direito do mouse também tem **Penumbra: revelar este item**.

## 3. Como funciona
1. O **motor do Dark Reader** (código aberto, licença MIT) troca as cores: fundo branco vira escuro, texto preto vira claro.
2. O **guardião de contraste**, feito para a Penumbra, mede cada item visível contra o fundo que está atrás dele.
3. Se o item estiver apagado, o guardião clareia a cor, desenha um contorno ou inverte o ícone. Ele repete a conferência quando algo novo aparece, como um pop-up.

### Cache por site
Vale para Google e Gmail, Microsoft, YouTube, Reddit, Yahoo, Amazon, Mercado Livre, Magazine Luiza, Instagram, Facebook, X, GitHub, Twitch e Kick.
- **O que guarda:** se o site já é escuro, como o motor deve trabalhar nele e as cores calculadas. Em sites com CSS muito grande, como YouTube e Facebook, as cores calculadas não são guardadas.
- **Quando se renova:** se o site mudar, se você mudar as cores no painel, a cada atualização da extensão e após 7 dias.
- **O que não guarda:** textos, endereços de páginas, imagens e dados de conta. Janelas privativas não gravam nada.

## 4. Privacidade e segurança
- Nenhum dado é enviado para os autores nem para terceiros. Os ajustes ficam no seu Firefox.
- Para ler as cores, a extensão pode baixar de novo o CSS e as imagens do próprio site, sem enviar cookies nem login.
- Sites públicos não conseguem usá-la para ler endereços da sua rede local.
- Escolhas feitas por site ficam salvas mesmo em janela privativa.
- Para remover: `about:addons` > Penumbra > Remover. Nenhum site é alterado de verdade.

## 5. Limites conhecidos
- O Firefox não deixa extensões mudarem páginas internas (`about:`), a loja de extensões e o leitor de PDF.
- Amarelos fortes podem ficar cor de mostarda, como no Dark Reader.
- Alguns avisos de cookies podem continuar claros, mas legíveis (visto no site da Caixa).
- Em sites que só funcionam em `http://`, sem cadeado, ícones escuros em imagem podem continuar apagados e fotos brancas não são suavizadas.
