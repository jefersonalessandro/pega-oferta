// Testes das regras de acesso. Rodar: node --test tests/portao.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { decidir, LimitadorDeTentativas } from "../src/lib/portao.ts";

const SENHA = "senha-de-teste-bem-comprida-123";
const ENV = {
  NODE_ENV: "production",
  PAINEL_USUARIO: "dono",
  PAINEL_SENHA: SENHA,
  PEGA_OFERTA_API_KEY: "chave-da-api-de-teste",
};

const basic = (u, s) => `Basic ${Buffer.from(`${u}:${s}`).toString("base64")}`;
const pedido = (caminho, { metodo = "GET", ...cabecalhos } = {}) => ({
  metodo,
  caminho,
  cabecalhos: new Headers({ host: "ofertas.exemplo.test", ...cabecalhos }),
});
const dono = { authorization: basic("dono", SENHA) };

test("bloqueia painel, instalacao e API interna sem senha", () => {
  for (const c of ["/", "/instalar", "/instalar/conta", "/entrar", "/api/config", "/api/tokens",
    "/api/auth", "/api/automacao", "/api/limpar-dados", "/api/whatsapp/baileys", "/api/v1/status",
    "/_next/image", "/qualquer-coisa-nova"]) {
    const d = decidir(pedido(c), ENV);
    assert.equal(d.liberar, false, c);
    assert.equal(d.status, 401, c);
  }
});

test("libera com usuario e senha corretos", () => {
  assert.equal(decidir(pedido("/instalar", dono), ENV).liberar, true);
});

test("recusa senha errada, usuario errado e cabecalho malformado", () => {
  for (const authorization of [basic("dono", "errada"), basic("outro", SENHA), "Basic %%%", "Basic "]) {
    const d = decidir(pedido("/instalar", { authorization }), ENV);
    assert.equal(d.liberar, false, authorization);
  }
});

test("vitrine e links curtos sao publicos somente para leitura", () => {
  for (const c of ["/vitrine", "/ir/ofe_123", "/entrar/grupo-vip", "/_next/static/chunks/a.js",
    "/icon.svg", "/logos/amazon.svg"]) {
    assert.equal(decidir(pedido(c), ENV).liberar, true, c);
    assert.equal(decidir(pedido(c, { metodo: "POST" }), ENV).liberar, false, `POST ${c}`);
  }
});

test("caminhos parecidos com os publicos continuam bloqueados", () => {
  for (const c of ["/vitrine/admin", "/vitrine-x", "/ir", "/ir/a/b", "/entrar/a/b", "/logos/a/b",
    "/%76itrine/../api/config", "/_next/staticx/a"]) {
    assert.equal(decidir(pedido(c), ENV).liberar, false, c);
  }
});

test("atalho x-pega-interno sem segredo e recusado, mesmo com senha", () => {
  const d = decidir(pedido("/api/v1/status", { "x-pega-interno": "1" }), ENV);
  assert.equal(d.liberar, false);
  assert.equal(decidir(pedido("/api/v1/status", { "x-pega-interno": "1", ...dono }), ENV).liberar, false);
});

test("processos internos passam quando o middleware confere o segredo da maquina", () => {
  // O middleware calcula `interno` com ehChamadaInterna() (dados/segredo-interno).
  assert.equal(decidir(pedido("/api/automacao", { metodo: "POST" }), ENV, true).liberar, true);
  assert.equal(decidir(pedido("/api/automacao", { metodo: "POST" }), ENV, false).liberar, false);
  assert.equal(decidir(pedido("/api/automacao", { "x-pega-segredo": "chute" }), ENV).liberar, false);
});

test("API v1 com token passa para a checagem de token da /api; sem token pede senha", () => {
  const com = pedido("/api/v1/status", { authorization: "Bearer po_live_abc" });
  assert.equal(decidir(com, ENV).liberar, true);
  assert.equal(decidir(com, { ...ENV, PEGA_OFERTA_API_KEY: "" }).liberar, true);
  assert.equal(decidir(pedido("/api/v1/status"), ENV).liberar, false);
  assert.equal(decidir(pedido("/api/tokens", { authorization: "Bearer po_live_abc" }), ENV).liberar, false);
});

test("em producao, sem senha ou com senha fraca, o painel fica fechado", () => {
  for (const env of [
    { NODE_ENV: "production" },
    { ...ENV, PAINEL_SENHA: "curta123" },
    { ...ENV, PAINEL_USUARIO: "" },
  ]) {
    const d = decidir(pedido("/instalar", { authorization: basic("dono", env.PAINEL_SENHA ?? "") }), env);
    assert.equal(d.liberar, false);
    assert.equal(d.status, 503);
    assert.equal(decidir(pedido("/vitrine"), env).liberar, true);
  }
});

test("no computador local sem senha configurada nada muda", () => {
  assert.equal(decidir(pedido("/instalar"), { NODE_ENV: "development" }).liberar, true);
});

test("recusa escrita vinda de outro site (CSRF), mesmo com senha em cache", () => {
  const post = (extra) => decidir(pedido("/api/limpar-dados", { metodo: "POST", ...dono, ...extra }), ENV);
  assert.equal(post({ "sec-fetch-site": "cross-site" }).status, 403);
  assert.equal(post({ "sec-fetch-site": "same-site" }).status, 403);
  assert.equal(post({ origin: "https://site-malicioso.test" }).status, 403);
  assert.equal(post({ origin: "null" }).status, 403);
  assert.equal(post({ "sec-fetch-site": "same-origin" }).liberar, true);
  assert.equal(post({ origin: "https://ofertas.exemplo.test" }).liberar, true);
});

test("nao abre janela de login em pre-carregamento nem no botao publico da vitrine", () => {
  assert.equal(decidir(pedido("/", { "next-router-prefetch": "1" }), ENV).desafiar, false);
  assert.equal(decidir(pedido("/api/cupons/c1/reportar", { metodo: "POST" }), ENV).desafiar, false);
  assert.equal(decidir(pedido("/instalar"), ENV).desafiar, true);
});

test("limitador bloqueia apos 10 falhas e libera depois da janela", () => {
  let agora = 0;
  const lim = new LimitadorDeTentativas(10, 1000, () => agora);
  for (let i = 0; i < 9; i++) lim.registrarFalha("ip");
  assert.equal(lim.bloqueado("ip"), false);
  lim.registrarFalha("ip");
  assert.equal(lim.bloqueado("ip"), true);
  assert.equal(lim.bloqueado("outro"), false);
  agora = 1001;
  assert.equal(lim.bloqueado("ip"), false);
});

test("limitador nao cresce sem limite", () => {
  const lim = new LimitadorDeTentativas(10, 1000, () => 0, 100);
  for (let i = 0; i < 500; i++) lim.registrarFalha(`ip${i}`);
  assert.ok(lim.tamanho <= 100);
});
