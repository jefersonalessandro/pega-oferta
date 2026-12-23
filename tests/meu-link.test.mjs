// Link curto meli.la gerado pela propria pessoa no botao Compartilhar do Mercado Livre.
import test from "node:test";
import assert from "node:assert/strict";
import { ehCurtoDoML, ehMinhaVitrine, dadosDoCard } from "../src/lib/meu-link-regras.ts";

const TAG = { word: "minhaloja", tool: "12345678", completa: true };
const vitrine = (q) => `https://www.mercadolivre.com.br/social/perfil?${q}`;

test("reconhece so os links curtos do Mercado Livre", () => {
  assert.equal(ehCurtoDoML("https://meli.la/2AbCdEf"), true);
  assert.equal(ehCurtoDoML("https://mercadolivre.com/sec/1AbCdE"), true);
  for (const u of ["http://meli.la/2AbCdEf", "https://meli.la.golpe.test/2AbCdEf", "https://golpe.test/meli.la/x",
    "https://meli.la/", "https://meli.la/a/b", "https://www.mercadolivre.com.br/p/MLB123456789", "nada"]) {
    assert.equal(ehCurtoDoML(u), false, u);
  }
});

test("a vitrine so e minha com o usuario E o numero iguais aos salvos", () => {
  assert.equal(ehMinhaVitrine(vitrine("matt_word=minhaloja&matt_tool=12345678"), TAG), true);
  for (const q of ["matt_word=outro&matt_tool=12345678", "matt_word=minhaloja&matt_tool=999", "matt_tool=12345678", ""]) {
    assert.equal(ehMinhaVitrine(vitrine(q), TAG), false, q);
  }
  assert.equal(ehMinhaVitrine("https://golpe.test/social/x?matt_word=minhaloja&matt_tool=12345678", TAG), false);
  assert.equal(ehMinhaVitrine(vitrine("matt_word=&matt_tool="), { word: "", tool: "", completa: false }), false);
});

test("le produto, nome, preco e foto do destaque da vitrine", () => {
  const html = `<meta property="og:image" content="https://http2.mlstatic.com/D_NQ_NP_1-MLA1_1-P.webp"/>
    {"id":"card-featured","polycards":[{"metadata":{"url":"www.mercadolivre.com.br\u002Fventilador-100\u002Fp\u002FMLB80140889"},
    "components":[{"type":"title","title":{"text":"Ventilador 6 P\u00e1s E27"}},{"type":"price","price":{"current_price":{"value":41.53,"currency":"BRL"}}}]}]}`;
  assert.deepEqual(dadosDoCard(html), {
    produto: "https://www.mercadolivre.com.br/ventilador-100/p/MLB80140889",
    titulo: "Ventilador 6 Pás E27",
    preco: 41.53,
    imagem: "https://http2.mlstatic.com/D_NQ_NP_1-MLA1_1-P.webp",
  });
});

test("sem destaque nao chuta produto; foto de fora do Mercado Livre e ignorada", () => {
  assert.equal(dadosDoCard("<html>vitrine geral</html>"), null);
  const html = `<meta property="og:image" content="https://golpe.test/x.png"/>
    {"id":"card-featured","polycards":[{"metadata":{"url":"www.mercadolivre.com.br\u002Fx\u002Fp\u002FMLB1234567"}}]}`;
  assert.equal(dadosDoCard(html).imagem, "");
});
