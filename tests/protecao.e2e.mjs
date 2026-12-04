// Teste de ponta a ponta contra um servidor LOCAL ja no ar.
// BASE=http://127.0.0.1:3456 PAINEL_USUARIO=... PAINEL_SENHA=... PEGA_OFERTA_API_KEY=... node --test tests/protecao.e2e.mjs
import test from "node:test";
import assert from "node:assert/strict";

const BASE = process.env.BASE || "http://127.0.0.1:3456";
if (!/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(BASE)) {
  throw new Error("Este teste faz gravacoes: rode somente contra um servidor local.");
}
const basic = `Basic ${Buffer.from(`${process.env.PAINEL_USUARIO}:${process.env.PAINEL_SENHA}`).toString("base64")}`;
const bearer = `Bearer ${process.env.PEGA_OFERTA_API_KEY}`;

async function status(caminho, opcoes = {}) {
  const res = await fetch(BASE + caminho, { redirect: "manual", ...opcoes });
  await res.arrayBuffer();
  return res;
}

test("sem senha: painel, instalacao e API respondem 401", async () => {
  for (const c of ["/", "/instalar", "/entrar", "/api/config", "/api/tokens", "/api/automacao",
    "/api/auth", "/api/extensao/download", "/%61pi/config", "/API/config"]) {
    assert.equal((await status(c)).status, 401, c);
  }
});

test("barra dupla so redireciona para o caminho normal, que pede senha", async () => {
  const res = await status("/api//config");
  assert.equal(res.status, 308);
  assert.equal(res.headers.get("location"), "/api/config");
});

test("sem senha: nenhuma gravacao passa", async () => {
  for (const c of ["/api/limpar-dados", "/api/tokens", "/api/auth", "/vitrine", "/ir/x"]) {
    assert.equal((await status(c, { method: "POST", body: "{}" })).status, 401, c);
  }
});

test("atalho x-pega-interno nao entra mais", async () => {
  const res = await status("/api/v1/status", { headers: { "x-pega-interno": "1" } });
  assert.equal(res.status, 401);
});

test("cabecalho usado na falha antiga do Next nao pula a protecao", async () => {
  const headers = { "x-middleware-subrequest": "middleware:middleware:middleware:middleware:middleware" };
  assert.equal((await status("/api/config", { headers })).status, 401);
});

test("vitrine publica continua abrindo", async () => {
  assert.equal((await status("/vitrine")).status, 200);
  assert.equal((await status("/icon.svg")).status, 200);
});

test("com a senha o dono entra", async () => {
  const headers = { authorization: basic };
  assert.equal((await status("/instalar", { headers })).status, 200);
  // Depois da senha do servidor, a API ainda pede o login do proprio sistema.
  assert.equal((await status("/api/config", { headers })).status, 401);
});

test("API v1: chave certa entra, chave errada nao", async () => {
  assert.equal((await status("/api/v1/status", { headers: { authorization: bearer } })).status, 200);
  assert.equal((await status("/api/v1/status", { headers: { authorization: "Bearer errada" } })).status, 401);
});

test("outro site nao consegue gravar usando a senha salva no navegador", async () => {
  const res = await status("/api/limpar-dados", {
    method: "POST",
    headers: { authorization: basic, origin: "https://site-malicioso.test" },
    body: "{}",
  });
  assert.equal(res.status, 403);
});

test("respostas pedem para o Google nao indexar", async () => {
  for (const c of ["/instalar", "/vitrine"]) {
    assert.match((await status(c)).headers.get("x-robots-tag") || "", /noindex/, c);
  }
});

test("servico do WhatsApp entra com o segredo interno, e so com ele", async () => {
  const enviar = (segredo) =>
    status("/api/v1/ofertas", {
      method: "POST",
      headers: { "Content-Type": "application/json", "x-pega-segredo": segredo },
      body: JSON.stringify({ texto: "Teste R$ 10 https://exemplo.test/produto", disparar: false }),
    });
  assert.notEqual((await enviar(process.env.PEGA_SEGREDO_INTERNO)).status, 401);
  assert.equal((await enviar("e".repeat(64))).status, 401);
});

// Deixar por ultimo: bloqueia o IP de teste por 15 minutos.
test("muitas senhas erradas geram bloqueio temporario", async () => {
  const headers = { authorization: "Basic ZG9ubzplcnJhZGE=", "cf-connecting-ip": "203.0.113.9" };
  let ultimo = 0;
  for (let i = 0; i < 12; i++) ultimo = (await status("/instalar", { headers })).status;
  assert.equal(ultimo, 429);
});
