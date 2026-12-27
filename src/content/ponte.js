'use strict';
// O motor do Dark Reader substitui as funções de mensagem do navegador ao carregar.
// Guardamos as originais antes, para a extensão conversar com o segundo plano sem interferência.
var PenumbraPonte = {
  enviar: browser.runtime.sendMessage.bind(browser.runtime),
  ouvir: browser.runtime.onMessage.addListener.bind(browser.runtime.onMessage)
};
