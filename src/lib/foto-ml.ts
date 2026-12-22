/**
 * Foto oficial do produto na vitrine do Mercado Livre (meli.la, /social/...). O servidor ja abre
 * essa pagina para trocar o link; a pagina do produto em si costuma ser negada a servidores.
 * Sem dependencias: testado direto em tests/foto-ml.test.mjs.
 */
export function fotoDoCardML(trecho: string): string {
  const id = trecho.match(/"pictures"\s*:\s*\{[^[\]]{0,200}"pictures"\s*:\s*\[\s*\{\s*"id"\s*:\s*"(\d+-ML[A-Z]+\d+_\d+)"/)?.[1];
  return id ? `https://http2.mlstatic.com/D_NQ_NP_2X_${id}-F.jpg` : "";
}

const MAX = 500;
const fotos = new Map<string, string>();

const chave = (url: string) => url.replace(/[?#].*$/, "").replace(/\/+$/, "").toLowerCase();

export function lembrarFotoML(urlProduto: string, foto: string): void {
  if (!foto) return;
  fotos.delete(chave(urlProduto));
  fotos.set(chave(urlProduto), foto);
  if (fotos.size > MAX) fotos.delete(fotos.keys().next().value as string);
}

/** Foto vista ha pouco, quando o link deste produto foi aberto pela vitrine. "" se nao houver. */
export function fotoLembradaML(urlProduto: string): string {
  return fotos.get(chave(urlProduto)) || "";
}
