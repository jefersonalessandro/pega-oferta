// Fotos recebidas nos grupos espelhados, guardadas no volume de dados.
import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

export const TAMANHO_MAXIMO = 5 * 1024 * 1024;
const MAXIMO_DE_FOTOS = 1000;
const NOME_FOTO = /^[a-f0-9]{64}\.(jpg|png|webp)$/;

/** Decide pelo conteudo do arquivo, nunca pelo que a mensagem declara. */
export function detectarTipo(dados: Buffer): "jpg" | "png" | "webp" | null {
  if (dados.length < 12) return null;
  if (dados[0] === 0xff && dados[1] === 0xd8 && dados[2] === 0xff) return "jpg";
  if (dados.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (dados.toString("ascii", 0, 4) === "RIFF" && dados.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

async function apagarAntigas(pasta: string, maximo: number): Promise<void> {
  const nomes = (await fs.readdir(pasta)).filter((n) => NOME_FOTO.test(n));
  if (nomes.length <= maximo) return;
  const comData = await Promise.all(
    nomes.map(async (nome) => ({ nome, quando: (await fs.stat(path.join(pasta, nome))).mtimeMs }))
  );
  const sobrando = [...comData].sort((a, b) => a.quando - b.quando).slice(0, nomes.length - maximo);
  await Promise.all(sobrando.map((f) => fs.rm(path.join(pasta, f.nome), { force: true })));
}

/** Grava a foto e devolve o nome do arquivo; null quando nao for uma imagem aceita. */
export async function salvarFoto(pasta: string, dados: Buffer, maximo = MAXIMO_DE_FOTOS): Promise<string | null> {
  const tipo = detectarTipo(dados);
  if (!tipo || dados.length > TAMANHO_MAXIMO) return null;
  const nome = `${crypto.createHash("sha256").update(dados).digest("hex")}.${tipo}`;
  await fs.mkdir(pasta, { recursive: true });
  await fs.writeFile(path.join(pasta, nome), dados);
  await apagarAntigas(pasta, maximo);
  return nome;
}

/** Se o endereco for de uma foto deste site, le direto do disco (sem sair para a internet). */
export async function lerFotoDeUrl(pasta: string, url: string, enderecoDoSite: string): Promise<Buffer | null> {
  try {
    const alvo = new URL(url);
    if (alvo.host !== new URL(enderecoDoSite).host) return null;
    const nome = alvo.pathname.match(/^\/foto\/([^/]+)$/)?.[1] ?? "";
    if (!NOME_FOTO.test(nome)) return null;
    return await fs.readFile(path.join(pasta, nome));
  } catch {
    return null;
  }
}
