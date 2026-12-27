# Assinar a Penumbra na Mozilla

Este passo é só para quem publica a Penumbra. A extensão está registrada na conta do autor, então outra conta recebe erro de ID duplicado.

O Firefox comum só mantém extensões assinadas pela Mozilla. A assinatura é gratuita e a extensão não precisa ficar pública.

## Primeiro envio
1. Entre em https://addons.mozilla.org/developers/ com uma conta Mozilla e clique em **Enviar uma nova extensão** ("Submit a New Add-on").
2. **A primeira página já pergunta como distribuir. Marque "Por conta própria" ("On your own") antes de enviar o arquivo.** A outra opção, "Neste site" ("On this site"), publica na loja.
3. Clique em Continuar e envie o `penumbra-1.1.0.zip`. Um aviso sobre `openOrClosedShadowRoot` é esperado e não impede o envio.
4. Em **Precisa enviar o código fonte?**, marque **Sim** e envie o `penumbra-1.1.0-codigo-fonte.zip`.
5. Quando a assinatura sair, baixe o arquivo `.xpi` e arraste-o para uma janela do Firefox.

## Atualizar uma versão já enviada
1. Abra https://addons.mozilla.org/developers/addons, entre na **Penumbra** e escolha enviar nova versão ("Upload a New Version"). Não use "Enviar nova extensão": dá erro de ID duplicado.
2. Escolha **Por conta própria** e envie os dois arquivos da versão nova, como acima.
3. Arraste o `.xpi` assinado para o Firefox. Ele substitui a versão antiga e mantém seus ajustes.

## Se você já começou pela opção "Neste site"
A escolha não aparece mais nas páginas seguintes. Ela volta quando você envia uma nova versão:
1. Saia da página da licença sem concluir.
2. Abra https://addons.mozilla.org/developers/addons e entre na Penumbra.
3. Procure a página de status e versões ("Manage Status & Versions") e a opção de enviar nova versão ("Upload a New Version").
4. Escolha **Por conta própria** e envie o `penumbra-1.1.0.zip`. O número precisa ser novo: a Mozilla não aceita repetir a 1.0.0.
5. Não apague a extensão da conta: o identificador dela pode ficar bloqueado.
