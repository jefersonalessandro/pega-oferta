// Foto que veio na mensagem do grupo: salvar com seguranca e devolver no envio.
import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { detectarTipo, salvarFoto, lerFotoDeUrl, TAMANHO_MAXIMO } from "../servicos/whatsapp/src/fotos.ts";
import { decidir } from "../src/lib/portao.ts";

const JPG = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 4, 5, 6, 7, 8]);
const PNG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3, 4]);
const WEBP = Buffer.concat([Buffer.from("RIFF"), Buffer.from([4, 0, 0, 0]), Buffer.from("WEBP")]);
const pasta = () => fs.mkdtemp(path.join(os.tmpdir(), "fotos-"));

test("reconhece pelo conteudo e recusa o que nao e imagem", () => {
  assert.equal(detectarTipo(JPG), "jpg");
  assert.equal(detectarTipo(PNG), "png");
  assert.equal(detectarTipo(WEBP), "webp");
  assert.equal(detectarTipo(Buffer.from("<svg onload=alert(1)>")), null);
  assert.equal(detectarTipo(Buffer.alloc(0)), null);
});

test("salva com nome derivado do conteudo, sem repetir", async () => {
  const dir = await pasta();
  const a = await salvarFoto(dir, JPG);
  assert.match(a, /^[a-f0-9]{64}\.jpg$/);
  assert.equal(await salvarFoto(dir, JPG), a);
  assert.deepEqual(await fs.readdir(dir), [a]);
});

test("recusa arquivo grande demais ou que nao e imagem", async () => {
  const dir = await pasta();
  assert.equal(await salvarFoto(dir, Buffer.concat([JPG, Buffer.alloc(TAMANHO_MAXIMO)])), null);
  assert.equal(await salvarFoto(dir, Buffer.from("texto qualquer")), null);
});

test("guarda so as fotos mais recentes", async () => {
  const dir = await pasta();
  for (let i = 0; i < 6; i++) await salvarFoto(dir, Buffer.concat([JPG, Buffer.from([i])]), 3);
  assert.equal((await fs.readdir(dir)).length, 3);
});

test("no envio, le do disco somente a foto do proprio site", async () => {
  const dir = await pasta();
  const nome = await salvarFoto(dir, JPG);
  const base = "https://ofertas.exemplo.test";
  assert.deepEqual(await lerFotoDeUrl(dir, `${base}/foto/${nome}`, base), JPG);
  assert.equal(await lerFotoDeUrl(dir, `https://outro.test/foto/${nome}`, base), null);
  assert.equal(await lerFotoDeUrl(dir, `${base}/foto/../segredo-interno`, base), null);
  assert.equal(await lerFotoDeUrl(dir, `${base}/foto/${"a".repeat(64)}.jpg`, base), null);
  assert.equal(await lerFotoDeUrl(dir, "nao e url", base), null);
});

test("so o endereco exato da foto e publico", () => {
  const env = { NODE_ENV: "production" };
  const ver = (caminho, metodo = "GET") => decidir({ metodo, caminho, cabecalhos: new Headers() }, env).liberar;
  assert.equal(ver(`/foto/${"a".repeat(64)}.jpg`), true);
  assert.equal(ver(`/foto/${"a".repeat(64)}.jpg`, "POST"), false);
  for (const c of ["/foto/segredo-interno", "/foto/x.jpg", `/foto/${"a".repeat(64)}.svg`, "/foto/..%2fpega-oferta.db"]) {
    assert.equal(ver(c), false, c);
  }
});
