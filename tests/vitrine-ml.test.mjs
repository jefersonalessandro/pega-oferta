// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { produtoDoHtmlDaVitrineML as ler } from "../src/lib/vitrine-ml.ts";

const card = (url) => `{"unique_id":"x","metadata":{"id":"MLB1","url":"${url}","url_params":"?a=1"},"pictures":{}}`;
const pagina = (...urls) =>
  `<script>{"id":"card-featured","recommendation_data":{"polycards":[${urls.map(card).join(",")}]}}</script>`;
const ANUNCIO = "produto.mercadolivre.com.br/MLB-3965059663-jogo-de-lencol-ponto-palito-_JM";
const CATALOGO = "www.mercadolivre.com.br/jogo-de-lencol-azul/p/MLB59193247";
const FAMILIA = "www.mercadolivre.com.br/jogo-de-lencol-casal/up/MLBU3419246078";

test("Vitrine: vale o produto em destaque, nunca o do carrossel", () => {
  assert.equal(ler(pagina(ANUNCIO, CATALOGO)), `https://${ANUNCIO}`);
  assert.equal(ler(pagina(FAMILIA, CATALOGO, ANUNCIO)), `https://${FAMILIA}`);
  assert.equal(ler(pagina(CATALOGO, ANUNCIO)), `https://${CATALOGO}`);
});

test("Vitrine: aceita barra escapada e tira os parametros", () => {
  assert.equal(ler(pagina(`https://${FAMILIA}?matt_tool=1`).replaceAll("/up/", "\\u002Fup\\u002F")), `https://${FAMILIA}`);
});

test("Vitrine: sem produto no destaque, segura a oferta em vez de chutar", () => {
  assert.equal(ler(pagina("www.mercadolivre.com.br/ofertas", CATALOGO)), null);
  assert.equal(ler(pagina("golpe.com/p/MLB59193247", CATALOGO)), null);
  assert.equal(ler(`{"id":"card-featured","polycards":[]},{"polycards":[${card(CATALOGO)}]}`), null);
  assert.equal(ler(`{"polycards":[${card(CATALOGO)}]}`), null);
});
