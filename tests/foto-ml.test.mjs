// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { fotoDoCardML, fotoLembradaML, lembrarFotoML, trechoDoCardML } from "../src/lib/foto-ml.ts";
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
test("a foto sai so do card em destaque, nunca do carrossel", () => {
  const foto = '"pictures":{"pictures":[{"id":"222-MLB1_122025"}]}';
  const fim = '"url":"https://www.mercadolivre.com.br/noindex/denounce"';
  assert.equal(fotoDoCardML(trechoDoCardML(`"id":"card-featured",${fim},${foto}`)), "");
  assert.ok(fotoDoCardML(trechoDoCardML(`"id":"card-featured",${foto},${fim}`)).includes("222-MLB1"));
  assert.equal(trechoDoCardML(foto), "");
});
