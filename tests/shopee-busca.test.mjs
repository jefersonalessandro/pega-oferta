// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { PALAVRAS_PADRAO, ehBuscaShopee, escolherItens, lerPalavras, lerUrlBusca, montarUrlBusca, motivoRecusa, termosDaVez } from "../src/lib/shopee-busca.ts";
import { classificarNichos } from "../src/lib/nichos.ts";

const termo = { termo: "drone dji", precoMin: 1000 };
const bom = {
  productName: "Drone DJI Mini 4K Fly More Combo", productLink: "https://shopee.com.br/product/123/456",
  imageUrl: "https://cf.shopee.com.br/file/x", priceMin: "1999.9", priceMax: "2099", priceDiscountRate: 30,
  ratingStar: "4.9", sales: 300, commissionRate: "0.08", shopType: [1],
};
const recusa = (x, t = termo) => motivoRecusa({ ...bom, ...x }, t, 15);

test("palavras vao e voltam pelo endereco da fonte", () => {
  assert.deepEqual(lerPalavras('drone dji > R$ 1.000, gopro\nDrone DJI, "x"'), [{ termo: "drone dji", precoMin: 1000 }, { termo: "gopro", precoMin: 0 }]);
  const url = montarUrlBusca("câmera canon > 1000, micro-ondas", 20);
  assert.ok(ehBuscaShopee(url));
  assert.deepEqual(lerUrlBusca(url), { termos: [{ termo: "câmera canon", precoMin: 1000 }, { termo: "micro-ondas", precoMin: 0 }], descontoMin: 20 });
  assert.ok(!ehBuscaShopee("https://shopee.com.br/x"));
});
test("recusa acessorio, isca, usado e oferta fraca", () => {
  assert.equal(recusa({}), null);
  assert.equal(recusa({ productName: "Case Bolsa Drone DJI Mini 4K" }), "acessorio");
  assert.equal(recusa({ productName: "Kit 4 Hélices Drone DJI Mini" }), "acessorio");
  assert.equal(recusa({ productName: "Drone FIMI X8" }), "outro produto");
  assert.equal(recusa({ productName: "Drone DJI Mini 2 Usado" }), "usado");
  assert.equal(recusa({ priceMin: 80 }), "preco baixo demais");
  assert.equal(recusa({ priceMax: 5000 }), "preco muda conforme a opcao");
  assert.equal(recusa({ priceDiscountRate: 5 }), "pouco desconto");
  assert.equal(recusa({ ratingStar: 4.1 }), "nota baixa");
  assert.equal(recusa({ sales: 2 }), "poucas vendas");
  assert.equal(recusa({ imageUrl: "" }), "sem foto");
  assert.equal(recusa({ productName: "Micro-ondas Midea 20L", priceMin: 400, priceMax: 420 }, { termo: "micro-ondas", precoMin: 350 }), null);
});
test("a melhor vem primeiro", () => {
  const fraco = { ...bom, productName: "Drone DJI Neo", priceDiscountRate: 16, shopType: [], sales: 25 };
  assert.deepEqual(escolherItens([fraco, bom], termo, 15).map((i) => i.productName), [bom.productName, fraco.productName]);
});
test("gira todas as palavras e so depois muda de pagina", () => {
  const t = lerPalavras("a1, b2, c3");
  const vistos = [0, 1, 2].flatMap((r) => termosDaVez(t, r)).map((x) => x.termo.termo + x.pagina);
  assert.deepEqual(vistos, ["a11", "b21", "c31", "a12", "b22", "c32"]);
  assert.deepEqual(termosDaVez([], 5), []);
});
test("toda palavra padrao cai num nicho do grupo de eletronicos", () => {
  for (const { termo } of lerPalavras(PALAVRAS_PADRAO))
    assert.ok(classificarNichos(termo).some((n) => ["tech", "celulares", "games", "eletro"].includes(n)), termo);
  assert.deepEqual(classificarNichos("Óculos De Sol Steampunk Alok"), classificarNichos("Óculos De Sol Alok"));
});
