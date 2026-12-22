import assert from "node:assert/strict";
import { test } from "node:test";
import { entregarAoPainel, temLinkDeOferta, textoDaMensagem } from "./captura.js";

const T = "Air fryer R$ 199 https://amzn.to/abc";
test("le texto comum, legenda e mensagem temporaria", () => {
  assert.equal(textoDaMensagem({ conversation: T }), T);
  assert.equal(textoDaMensagem({ imageMessage: { caption: T } }), T);
  assert.equal(textoDaMensagem({ ephemeralMessage: { message: { extendedTextMessage: { text: T } } } }), T);
  assert.equal(textoDaMensagem({ ephemeralMessage: { message: { imageMessage: { caption: T } } } }), T);
  assert.equal(textoDaMensagem(null), "");
});
test("reconhece link com e sem https", () => {
  for (const t of [T, "Fone amzn.to/abc", "*meli.la/abc*", "s.shopee.com.br/xyz"]) assert.ok(temLinkDeOferta(t), t);
  assert.ok(!temLinkDeOferta("bom dia grupo"));
});
test("tenta de novo se o painel cai, mas nao em repetida ou recusada", async () => {
  let n = 0;
  const cai = async () => { if (++n < 3) throw new Error("fora"); return new Response("", { status: 201 }); };
  assert.equal((await entregarAoPainel(cai, [1, 1, 1])).situacao, "salva");
  assert.equal(n, 3);
  for (const [st, sit] of [[409, "repetida"], [401, "recusada"]] as const) {
    n = 0;
    const r = await entregarAoPainel(async () => { n++; return new Response("x", { status: st }); }, [1, 1]);
    assert.equal(r.situacao, sit); assert.equal(n, 1);
  }
  assert.equal((await entregarAoPainel(async () => new Response("", { status: 503 }), [1])).situacao, "falhou");
});
