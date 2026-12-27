# Penumbra: instalação e uso

Precisa do Firefox 142 ou mais novo, no computador.

## 1. Testar agora (some ao fechar o Firefox)
1. Desative o Dark Reader e outras extensões de tema escuro. Duas juntas misturam as cores.
2. Na barra de endereço, abra `about:debugging#/runtime/this-firefox`.
3. Clique em **Carregar extensão temporária…** e escolha o arquivo `penumbra-1.1.0.zip`, sem descompactar.
4. Recarregue as abas já abertas (F5).

## 2. Instalar de vez
O Firefox comum só mantém extensões assinadas pela Mozilla. A assinatura é gratuita e a extensão não precisa ficar pública.

### Primeiro envio
1. Entre em https://addons.mozilla.org/developers/ com uma conta Mozilla e clique em **Enviar uma nova extensão** ("Submit a New Add-on").
2. **A primeira página já pergunta como distribuir. Marque "Por conta própria" ("On your own") antes de enviar o arquivo.** A outra opção, "Neste site" ("On this site"), publica na loja.
3. Clique em Continuar e envie o `penumbra-1.1.0.zip`. Um aviso sobre `openOrClosedShadowRoot` é esperado e não impede o envio.
4. Em **Precisa enviar o código fonte?**, marque **Sim** e envie o `penumbra-1.1.0-codigo-fonte.zip`.
5. Quando a assinatura sair, baixe o arquivo `.xpi` e arraste-o para uma janela do Firefox.

### Atualizar uma versão já enviada
1. Abra https://addons.mozilla.org/developers/addons, entre na **Penumbra** e escolha enviar nova versão ("Upload a New Version"). Não use "Enviar nova extensão": dá erro de ID duplicado.
2. Escolha **Por conta própria** e envie os dois arquivos da versão nova, como acima.
3. Arraste o `.xpi` assinado para o Firefox. Ele substitui a versão antiga e mantém seus ajustes.

### Se você já começou pela opção "Neste site"
A escolha não aparece mais nas páginas seguintes. Ela volta quando você envia uma nova versão:
1. Saia da página da licença sem concluir.
2. Abra https://addons.mozilla.org/developers/addons e entre na Penumbra.
3. Procure a página de status e versões ("Manage Status & Versions") e a opção de enviar nova versão ("Upload a New Version").
4. Escolha **Por conta própria** e envie o `penumbra-1.1.0.zip`. O número precisa ser novo: a Mozilla não aceita repetir a 1.0.0.
5. Não apague a extensão da conta: o identificador dela pode ficar bloqueado.

## 3. Painel (ícone da Penumbra na barra)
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

## 4. Como funciona
1. O **motor do Dark Reader** (código aberto, licença MIT) troca as cores: fundo branco vira escuro, texto preto vira claro.
2. O **guardião de contraste**, feito para a Penumbra, mede cada item visível contra o fundo que está atrás dele.
3. Se o item estiver apagado, o guardião clareia a cor, desenha um contorno ou inverte o ícone. Ele repete a conferência quando algo novo aparece, como um pop-up.

### Cache por site
Vale para Google e Gmail, Microsoft, YouTube, Reddit, Yahoo, Amazon, Mercado Livre, Magazine Luiza, Instagram, Facebook, X, GitHub, Twitch e Kick.
- **O que guarda:** se o site já é escuro, como o motor deve trabalhar nele e as cores calculadas. Em sites com CSS muito grande, como YouTube e Facebook, as cores calculadas não são guardadas.
- **Quando se renova:** se o site mudar, se você mudar as cores no painel, a cada atualização da extensão e após 7 dias.
- **O que não guarda:** textos, endereços de páginas, imagens e dados de conta. Janelas privativas não gravam nada.

## 5. Privacidade e segurança
- Nenhum dado é enviado para mim, para você ou para terceiros. Os ajustes ficam no seu Firefox.
- Para ler as cores, a extensão pode baixar de novo o CSS e as imagens do próprio site, sem enviar cookies nem login.
- Sites públicos não conseguem usá-la para ler endereços da sua rede local.
- Escolhas feitas por site ficam salvas mesmo em janela privativa.
- Para remover: `about:addons` > Penumbra > Remover. Nenhum site é alterado de verdade.

## 6. Limites conhecidos
- O Firefox não deixa extensões mudarem páginas internas (`about:`), a loja de extensões e o leitor de PDF.
- Amarelos fortes podem ficar cor de mostarda, como no Dark Reader.
- Alguns avisos de cookies podem continuar claros, mas legíveis (visto no site da Caixa).
