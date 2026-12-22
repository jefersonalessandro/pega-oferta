// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { linkDoBotaoDaLoja as achar } from "../src/lib/botao-loja.ts";
const PAG = "https://canal.com/o/abc123";
const linkDoBotaoDaLoja = (html) => achar(html, PAG);
const a = (u, t) => `<a class="x" href="${u}" rel="sponsored">${t}</a>`;
const A = "https://meli.la/AAA", B = "https://meli.la/BBB", C = "https://mercadolivre.com/sec/CCC";

test("botao com texto ganha das outras ofertas da pagina", () => {
  assert.equal(linkDoBotaoDaLoja(a(A, "Fone") + a(C, "<span>Copiar cupom e ir para a loja</span>") + a(B, "TV")), C);
});
test("foto e botao com o mesmo link", () => {
  assert.equal(linkDoBotaoDaLoja(a(A, "<img>") + a(B, "Outra") + a(A, "Abrir")), A);
  assert.equal(linkDoBotaoDaLoja(a(A, "")), A);
});
test("na duvida nao chuta", () => {
  assert.equal(linkDoBotaoDaLoja(a(A, "Fone") + a(B, "TV")), null);
  assert.equal(linkDoBotaoDaLoja(a(A, "Comprar") + a(B, "Comprar")), null);
  assert.equal(linkDoBotaoDaLoja(a("https://meli.la.golpe.com/x", "Comprar")), null);
  assert.equal(linkDoBotaoDaLoja(a("https://site.com/ofertas", "Ir para a loja")), null);
});
test("pagina de produto com cards de outras ofertas (estrutura real)", () => {
  const html = a(A, "") + a(B, "https://canal.com/o/outra99") + a(A, "https://canal.com/o/abc123") + a(C, "Ver na loja");
  assert.equal(linkDoBotaoDaLoja(html), A);
  assert.equal(linkDoBotaoDaLoja(a(A, "") + a(B, "") + a(C, "Ver na loja")), null);
});
