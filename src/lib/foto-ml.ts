/**
 * Foto oficial do produto na vitrine do Mercado Livre (meli.la, /social/...). O servidor ja abre
 * essa pagina para trocar o link; a pagina do produto em si costuma ser negada a servidores.
 * Sem dependencias: testado direto em tests/foto-ml.test.mjs.
 */
export function fotoDoCardML(trecho: string): string {
  const id = trecho.match(/"pictures"\s*:\s*\{[^[\]]{0,200}"pictures"\s*:\s*\[\s*\{\s*"id"\s*:\s*"(\d+-ML[A-Z]+\d+_\d+)"/)?.[1];
  return id ? `https://http2.mlstatic.com/D_NQ_NP_2X_${id}-F.jpg` : "";
}

/** Pagina de produto do Mercado Livre: catalogo (/p/MLB), anuncio unificado (/up/MLBU) ou anuncio (MLB-123). */
const PRODUTO_ML =
  /^(?:https?:\/\/)?((?:www\.|produto\.)?mercadolivre\.com\.br\/(?:[^"?#]*\/p\/MLB\d+|[^"?#]*\/up\/MLBU\d+|MLB-\d+[^"?#]*))/i;

/** So o pedaco do HTML que e do card em destaque: depois dele vem o carrossel, com OUTROS produtos. */
export function trechoDoCardML(htmlBruto: string): string {
  const html = htmlBruto.replace(/\\u002F/gi, "/");
  const inicio = html.indexOf('"id":"card-featured"');
  if (inicio < 0) return "";
  const resto = html.slice(inicio, inicio + 40000);
  const fim = resto.search(/\/noindex\/denounce|"id":"card-(?!featured)/);
  return fim > 0 ? resto.slice(0, fim) : resto;
}

/**
 * Link do produto em destaque. Vale so o primeiro link do Mercado Livre do card: se ele nao for de
 * produto, devolve "" em vez de pegar o proximo da lista, que e outro produto.
 */
export function produtoDoCardML(trecho: string): string {
  for (const m of trecho.matchAll(/"url":"([^"]*)"/g)) {
    if (!/^(?:https?:\/\/)?[^/"]*mercadolivre\.com\.br\//i.test(m[1])) continue;
    const produto = m[1].match(PRODUTO_ML)?.[1];
    return produto ? `https://${produto}` : "";
  }
  return "";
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
