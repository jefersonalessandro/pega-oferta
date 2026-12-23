// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { ehTituloGenerico, escolherTitulo, semMarcacaoDeLoja, tituloDoLinkMercadoLivre } from "../src/lib/titulo.ts";

const LINK = "https://www.mercadolivre.com.br/drone-dli-air-one-com-gps/p/MLB75880596?matt_word=x";

test("chamadas nao viram titulo", () => {
  for (const t of ["Era R$ 199", "Olha o que eu encontrei no Mercado Livre por", "Resgate seus Cupons de desconto mercado livre", "Corre galera", "Oferta do dia", "R$ 99", "PREÇÃO", "1 no estoque", "Resgate aqui:", "#MercadoLivre #anúncio"])
    assert.ok(ehTituloGenerico(t), t);
});
test("nome de produto fica como esta", () => {
  for (const t of ["DLI AIR ONE com 02 BATERIAS", "Fone JBL Tune 510BT", "Smart TV 50 Samsung", "Aproveitador de cabos USB", "De Longhi cafeteira", "Echo Dot 5", "Preção Galaxy A17 256GB"]) {
    assert.ok(!ehTituloGenerico(t), t);
    assert.equal(escolherTitulo(t, "Outro nome qualquer", LINK), t);
  }
});
test("usa a pagina e, se ela falhar, o link", () => {
  assert.equal(escolherTitulo("Era R$ 199", "Case Dji Mini 4k | MercadoLivre", LINK), "Case Dji Mini 4k");
  for (const p of ["", "Mercado Livre", "Entrar"]) assert.equal(escolherTitulo("Era R$ 199", p, LINK), "Drone dli air one com gps");
  assert.equal(escolherTitulo("Era R$ 199", "", "https://shopee.com.br/x"), "Era R$ 199");
});
test("le os dois formatos de link", () => {
  assert.equal(tituloDoLinkMercadoLivre("https://produto.mercadolivre.com.br/MLB-123456-fone-bluetooth-jbl-_JM"), "Fone bluetooth jbl");
  assert.equal(tituloDoLinkMercadoLivre("https://www.mercadolivre.com.br/p/MLB1"), "");
  assert.equal(tituloDoLinkMercadoLivre("https://mercadolivre.com.br.golpe.com/abc-def/p/MLB1"), "");
});
test("tira a marcacao da loja", () => {
  assert.equal(semMarcacaoDeLoja("Smartphone Moto G06 - 256GB(#Mercado Livre)"), "Smartphone Moto G06 - 256GB");
  assert.equal(semMarcacaoDeLoja("Ventilador Azul (220, Volts)(#Amazon)"), "Ventilador Azul (220, Volts)");
});
