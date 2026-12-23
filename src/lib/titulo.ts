/**
 * Titulo do produto quando a mensagem do grupo nao diz o nome dele ("Era R$ 199", "Olha o que eu
 * encontrei no Mercado Livre por..."). Sem dependencias: testado direto em tests/titulo.test.mjs.
 */

const CHAMADAS = [
  /^(?:era|de|por|s[oó]|apenas|agora|hoje|a partir de|saindo (?:por|a))\s*:?\s*(?:r\$|\d)/i,
  /^r\$/i,
  /^(?:#\S+[\s,|.-]*)+$/,
  /^pre[cç][aã]o[\s!.]*$/i,
  /^\d+ (?:no|em) estoque\b/i,
  /^resgat(?:e|ue) aqui\b/i,
  /^olha (?:o que|isso|s[oó]|esse|essa|que)/i,
  /encontrei (?:no|na|isso|esse|essa) /i,
  /^resgat(?:e|ue)\b.*\bcupo[mn]/i,
  /^(?:corre|corra|aproveit[ea]m?|imperd[ií]vel|promo[cç][aã]o|oferta|bom dia|boa tarde|boa noite)\b[\s!.:,-]*(?:$|galera|pessoal|gente|do dia|rel[aâ]mpago|que)/i,
];

/** A frase e uma chamada, e nao o nome de um produto? */
export function ehTituloGenerico(titulo: string): boolean {
  const t = (titulo || "").trim();
  return t.length < 6 || t === "Oferta sem titulo" || CHAMADAS.some((re) => re.test(t));
}

/** Nome do produto escrito no proprio link do Mercado Livre. "" se o link nao trouxer. */
export function tituloDoLinkMercadoLivre(link: string): string {
  let caminho = "";
  try {
    const u = new URL(link);
    if (!/(^|\.)mercadoli[vb]re\.com(\.br)?$/i.test(u.hostname)) return "";
    caminho = decodeURIComponent(u.pathname);
  } catch {
    return "";
  }
  const slug =
    caminho.match(/^\/([^/]+)\/(?:p|up)\/ML[A-Z]*\d+/i)?.[1] ||
    caminho.match(/^\/ML[A-Z]-?\d+-(.+?)(?:-?_JM)?\/?$/i)?.[1] ||
    "";
  const nome = slug.replace(/[-_]+/g, " ").trim();
  if (nome.length < 6 || !/[a-z]/i.test(nome)) return "";
  return (nome.charAt(0).toUpperCase() + nome.slice(1)).slice(0, 140);
}

/** Pagina de verificacao, login ou home da loja: o titulo dela nao e o do produto. */
function limparTituloPagina(titulo: string): string {
  const t = (titulo || "").replace(/\s*[|\-–]\s*(?:mercado ?livre|shopee|amazon|aliexpress).*$/i, "").trim();
  return t.length >= 8 && !/^(?:mercado ?livre|shopee|amazon|aliexpress|entrar|login|captcha|robot|acesso)/i.test(t) ? t : "";
}

/** Mantem o titulo da mensagem quando ele presta; senao usa o da pagina ou o do link. */
export function escolherTitulo(daMensagem: string, daPagina: string, link: string): string {
  if (!ehTituloGenerico(daMensagem)) return daMensagem;
  return (limparTituloPagina(daPagina) || tituloDoLinkMercadoLivre(link) || daMensagem).slice(0, 140);
}

/** Tira a marcacao da loja que o canal cola no titulo: "Fone JBL(#Mercado Livre)" -> "Fone JBL". */
export function semMarcacaoDeLoja(titulo: string): string {
  return (titulo || "").replace(/\s*[([]\s*#[^)\]]{2,30}[)\]]/g, "").trim();
}
