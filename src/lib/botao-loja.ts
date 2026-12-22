/**
 * Pagina intermediaria de canal de ofertas: o post leva ao site do canal, e a loja fica atras de um
 * botao ("Copiar cupom e ir para a loja"). Acha o link desse botao. A pagina tambem lista outras
 * ofertas, entao so aceita quando da para saber qual e a principal; na duvida devolve null.
 * Sem dependencias: testado direto em tests/botao-loja.test.mjs.
 */
const LINK_DE_LOJA =
  /^https?:\/\/(?:[a-z0-9-]+\.)*(?:meli\.la|mercadoli[vb]re\.com(?:\.br)?|amzn\.to|amazon\.com\.br|shopee\.com\.br|shope\.ee|aliexpress\.com)\/[^\s]+$/i;
// "Ver na loja" e "Comprar" ficam de fora: aparecem tambem nos cards das outras ofertas da pagina.
const TEXTO_DO_BOTAO = /\bir (?:para|pra) (?:a )?loja\b/i;

/** O texto do link e o endereco da propria pagina? (canal que mostra o link curto da oferta) */
function mostraAPropriaPagina(texto: string, pagina: string): boolean {
  try {
    const { hostname, pathname } = new URL(pagina);
    return pathname.length > 4 && texto.toLowerCase().includes(`${hostname}${pathname}`.toLowerCase().replace(/\/$/, ""));
  } catch {
    return false;
  }
}

export function linkDoBotaoDaLoja(html: string, pagina: string): string | null {
  const links: Array<{ url: string; texto: string }> = [];
  for (const m of html.matchAll(/<a\b[^>]*?\bhref=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = m[1].replace(/&amp;/g, "&").trim();
    if (!LINK_DE_LOJA.test(url)) continue;
    links.push({ url, texto: m[2].replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim() });
  }
  if (!links.length) return null;

  const daPagina = new Set(links.filter((l) => mostraAPropriaPagina(l.texto, pagina)).map((l) => l.url));
  if (daPagina.size === 1) return [...daPagina][0];
  const dosBotoes = new Set(links.filter((l) => TEXTO_DO_BOTAO.test(l.texto)).map((l) => l.url));
  if (dosBotoes.size === 1) return [...dosBotoes][0];
  if (dosBotoes.size > 1) return null;

  const vezes = new Map<string, number>();
  for (const l of links) vezes.set(l.url, (vezes.get(l.url) || 0) + 1);
  if (vezes.size === 1) return links[0].url;
  // Foto e botao da oferta principal apontam para o mesmo link, que vem primeiro na pagina
  const primeiro = vezes.get(links[0].url)!;
  const outros = [...vezes].filter(([u]) => u !== links[0].url).map(([, n]) => n);
  return primeiro >= 2 && outros.every((n) => n < primeiro) ? links[0].url : null;
}
