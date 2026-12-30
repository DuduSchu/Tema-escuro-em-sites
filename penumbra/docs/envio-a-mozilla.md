# Enviar uma versão nova à Mozilla

Este passo é só para quem publica a Penumbra. A extensão está registrada na conta do autor, então outra conta recebe erro de ID duplicado.

1. Abra https://addons.mozilla.org/developers/addons e, na **Penumbra**, clique em **Enviar versão nova**. Não use "Enviar nova extensão".
2. Escolha **Neste site**, que publica na loja. A outra opção, **Faça você mesmo**, só assina o arquivo e não atualiza a loja.
3. Envie o arquivo da extensão, como `penumbra-1.1.2.zip`. Um aviso sobre `openOrClosedShadowRoot` é esperado e não impede o envio.
4. Deixe o Android desmarcado.
5. Em **Precisa enviar o código fonte?**, marque **Sim** e envie o pacote de código-fonte, como `penumbra-1.1.2-codigo-fonte.zip`.
6. Preencha as notas da versão e conclua.

**O número da versão nunca pode se repetir**, nem entre as duas opções de distribuição. Um número usado em "Faça você mesmo" não serve mais para a loja.

Não apague a extensão da conta: o identificador dela pode ficar bloqueado.
