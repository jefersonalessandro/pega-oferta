// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { fotoDoCardML, fotoLembradaML, lembrarFotoML, produtoDoCardML, trechoDoCardML } from "../src/lib/foto-ml.ts";
const CARD = `"id":"card-featured","x":1,"pictures":{"scale":"FILL","pictures":[{"id":"890835-MLA118391945759_092026"}],"square":"Q"}`;
test("monta a foto oficial a partir do card", () => {
  assert.equal(fotoDoCardML(CARD), "https://http2.mlstatic.com/D_NQ_NP_2X_890835-MLA118391945759_092026-F.jpg");
  assert.equal(fotoDoCardML('"id":"card-featured"'), "");
  assert.equal(fotoDoCardML('"pictures":{"pictures":[{"id":"../../x"}]}'), "");
});
test("lembra a foto do produto, com ou sem parametros no link", () => {
  lembrarFotoML("https://www.mercadolivre.com.br/a/p/MLB1", "F");
  assert.equal(fotoLembradaML("https://www.mercadolivre.com.br/a/p/MLB1?matt_word=x"), "F");
  assert.equal(fotoLembradaML("https://www.mercadolivre.com.br/a/p/MLB2"), "");
});
/** Mesma ordem da vitrine real: card em destaque com /up/MLBU, menu de denuncia e depois o carrossel. */
const VITRINE = (url) =>
  `"id":"card-featured","pictures":{"pictures":[{"id":"111-MLB222_122025"}]},"url":"${url}","title":{"text":"Metroid"},"url":"https://www.mercadolivre.com.br/noindex/denounce?x=1","url":"www.mercadolivre.com.br/star-wars-outlaws/p/MLB2105599200"`;
test("pega o produto do destaque, nunca o do carrossel", () => {
  const pega = (u) => produtoDoCardML(trechoDoCardML(VITRINE(u)));
  assert.equal(
    pega("www.mercadolivre.com.br\\u002Fmetroid-prime-4\\u002Fup\\u002FMLBU3671964794?pdp_filters=x"),
    "https://www.mercadolivre.com.br/metroid-prime-4/up/MLBU3671964794"
  );
  assert.equal(pega("https://www.mercadolivre.com.br/tv/p/MLB73939343#a"), "https://www.mercadolivre.com.br/tv/p/MLB73939343");
  assert.equal(pega("https://produto.mercadolivre.com.br/MLB-4213041943-tenis-_JM"), "https://produto.mercadolivre.com.br/MLB-4213041943-tenis-_JM");
  assert.equal(pega("https://www.mercadolivre.com.br/loja/oficial"), "");
  assert.equal(produtoDoCardML(trechoDoCardML('"url":"www.mercadolivre.com.br/x/p/MLB1"')), "");
});
