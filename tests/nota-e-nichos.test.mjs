// Rode com: npm test
import { test } from "node:test";
import assert from "node:assert/strict";
import { notaOferta, descontoDaOferta } from "../src/lib/nota-oferta.ts";
import { classificarNichos } from "../src/lib/nichos.ts";

const base = {
  titulo: "Fone Bluetooth JBL Tune 520BT com Microfone",
  loja: "amazon",
  preco: 99.9,
  preco_antigo: 249.9,
  desconto_pct: 60,
  cupom: "JBL10",
  imagem_url: "https://m.media-amazon.com/foto.jpg",
};

test("oferta completa com 60% de desconto tira 100", () => {
  assert.equal(notaOferta(base).nota, 100);
});

test("desconto pesa metade da nota e para de crescer em 60%", () => {
  assert.equal(notaOferta({ ...base, desconto_pct: 90 }).nota, 100);
  const sem = notaOferta({ ...base, desconto_pct: 0, preco_antigo: null });
  assert.equal(sem.partes.find((p) => p.nome === "Desconto").pontos, 0);
  assert.equal(sem.nota, 40);
});

test("sem desconto informado, usa o preco antigo", () => {
  assert.equal(descontoDaOferta({ preco: 50, preco_antigo: 100, desconto_pct: null }), 50);
  assert.equal(descontoDaOferta({ preco: 50, preco_antigo: 40, desconto_pct: null }), 0);
});

test("oferta fraca fica abaixo do nivel Boas (60)", () => {
  const fraca = { titulo: "Kit", loja: "outra", preco: 10, preco_antigo: null, desconto_pct: 10, cupom: "", imagem_url: "" };
  assert.ok(notaOferta(fraca).nota < 60);
});

test("Shopee e AliExpress valem metade da loja", () => {
  assert.equal(notaOferta({ ...base, loja: "shopee" }).nota, 95);
});

test("nicho Brinquedos pega brinquedo e continua em Bebes", () => {
  const n = classificarNichos("LEGO City Caminhão de Bombeiros 60374");
  assert.ok(n.includes("brinquedos"));
  assert.ok(classificarNichos("Boneca Barbie Fashionista").includes("brinquedos"));
  assert.ok(classificarNichos("Brinquedo educativo infantil").includes("bebes"));
  assert.ok(!classificarNichos("Controle remoto para ar condicionado").includes("brinquedos"));
  assert.ok(!classificarNichos("Pistola Fixação Finca Pino").includes("brinquedos"));
});

test("casa e ferramenta nao entram em eletronicos", () => {
  const eletronico = (t) => classificarNichos(t).some((n) => ["tech", "celulares", "games"].includes(n));
  for (const t of [
    "Brinox - Jogo de Panelas Antiaderente 5 Peças",
    "Parafusadeira Furadeira De Impacto 12V Sem Fio Epsilon EPS-8579 com Bateria Carregador",
    "Furadeira 20V com 2 baterias e carregador",
    "Jogo de Toalhas Banho 4 Peças",
  ]) assert.ok(!eletronico(t), t);
  for (const t of ["Jogo Hogwarts Legacy PS5", "Carregador Turbo 45W Samsung", "Power Bank 10000mAh com carregador", "Bateria Para Dji Neo 2", "Jogos de PlayStation"])
    assert.ok(eletronico(t), t);
});

test("titulos reais do grupo: so eletronico passa, eletrodomestico tem nicho proprio", () => {
  const eletronico = (t) => classificarNichos(t).some((n) => ["tech", "celulares", "games"].includes(n));
  for (const t of [
    "Jogo De Lençol Queen 3 Peças 400 Fios C/ Elástico Hotel", "Jogo Toalhas Banho E Rosto Grossas Macias",
    "Jogo 6 Copos Diamond 300ml Vidro", "Jogo 4pcs Frigideiras Antiaderentes 14cm", "Tênis Kappa Galaxy Masculino",
    "Mochila Notebook Viagem Casual", "Kit 3 Ralo Inteligente Click Inox", "Lixeira Sensor Inteligente Automática",
    "Whey Protein Growth 1kg", "Shampoo Loreal 400ml", "Geladeira Midea Frost Free 401L",
  ]) assert.ok(!eletronico(t), t);
  for (const t of [
    "GoPro Hero 13", "Lente Sony E 50mm f1.8", "Gimbal DJI Osmo Mobile 7", "Câmera Canon EOS R50", "Processador Intel Core i5",
    "Fechadura Digital Intelbras FR 101", "Jogo Metroid Prime 4 Beyond Switch", "Kit Smartphone Motorola Moto g67",
    "Kit Teclado e Mouse AOC", "Jogo Formula 1 PS5", "Tomadas Inteligente WiFi 16A", "Impressora 3d Creality Ender-3",
  ]) assert.ok(eletronico(t), t);
  for (const t of ["Geladeira Midea Frost Free 401L", "Lava E Seca Samsung 11kg", "Micro-ondas Midea 20L"])
    assert.ok(classificarNichos(t).includes("eletro"), t);
  assert.ok(!classificarNichos("Jogo de Panelas Brinox").includes("eletro"));
});
