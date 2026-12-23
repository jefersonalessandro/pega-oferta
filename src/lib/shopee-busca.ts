/**
 * Busca automatica de ofertas na API oficial de afiliados da Shopee: o que procurar e o que vale
 * a pena. Sem dependencias: testado direto em tests/shopee-busca.test.mjs.
 */

/** A busca mora na tabela de fontes com este endereco: shopee-api:busca?d=<desconto>&t=<palavras>. */
export const PREFIXO_BUSCA_SHOPEE = "shopee-api:busca";

export interface TermoBusca {
  termo: string;
  /** Abaixo disso quase sempre e capinha, peca ou acessorio do produto. */
  precoMin: number;
}

export interface ConfigBuscaShopee {
  termos: TermoBusca[];
  descontoMin: number;
}

export const PALAVRAS_PADRAO =
  "drone dji > 1000, drone camera > 250, gopro > 800, gimbal > 200, camera canon > 1000, camera de seguranca > 80, " +
  "notebook > 1500, monitor gamer > 350, ssd > 120, placa de video > 700, teclado mecanico > 100, roteador > 100, " +
  "impressora > 300, smartphone > 600, tablet > 500, smartwatch > 100, power bank > 50, fone bluetooth > 60, " +
  "caixa de som jbl > 150, smart tv > 800, controle sem fio > 100, geladeira > 1400, micro-ondas > 350, " +
  "airfryer > 200, ar condicionado > 1300";

export const DESCONTO_PADRAO = 15;

/** "drone > 300, gopro" -> termos com preco minimo. Uma palavra por linha ou separada por virgula. */
export function lerPalavras(texto: string): TermoBusca[] {
  const vistos = new Set<string>();
  const termos: TermoBusca[] = [];
  for (const parte of (texto || "").split(/[,\n;]+/)) {
    const [nome, minimo] = parte.split(">");
    const termo = nome.replace(/["\\]/g, " ").replace(/\s+/g, " ").trim().slice(0, 60);
    const chave = normalizar(termo);
    if (chave.length < 2 || vistos.has(chave)) continue;
    vistos.add(chave);
    termos.push({ termo, precoMin: Math.max(0, Number((minimo || "").replace(/[^\d]/g, "")) || 0) });
    if (termos.length >= 60) break;
  }
  return termos;
}

export function escreverPalavras(termos: TermoBusca[]): string {
  return termos.map((t) => (t.precoMin ? `${t.termo} > ${t.precoMin}` : t.termo)).join(", ");
}

export function ehBuscaShopee(url: string | null | undefined): boolean {
  return (url || "").toLowerCase().startsWith(PREFIXO_BUSCA_SHOPEE);
}

export function montarUrlBusca(palavras: string, descontoMin: number): string {
  const d = Math.min(90, Math.max(0, Math.round(Number(descontoMin) || 0)));
  return `${PREFIXO_BUSCA_SHOPEE}?${new URLSearchParams({ d: String(d), t: escreverPalavras(lerPalavras(palavras)) })}`;
}

export function lerUrlBusca(url: string): ConfigBuscaShopee {
  const q = new URLSearchParams(url.slice(url.indexOf("?") + 1));
  return { termos: lerPalavras(q.get("t") || ""), descontoMin: Math.max(0, Number(q.get("d")) || 0) };
}

export interface ItemShopee {
  productName?: string;
  productLink?: string;
  imageUrl?: string;
  priceMin?: string | number;
  priceMax?: string | number;
  priceDiscountRate?: string | number;
  ratingStar?: string | number;
  sales?: string | number;
  commissionRate?: string | number;
  /** 1 = loja oficial; 2 e 4 = vendedor indicado pela Shopee. */
  shopType?: number[] | number | null;
}

function normalizar(texto: string): string {
  return (texto || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, " ")
    .trim();
}

/** Titulo que comeca assim e acessorio, nao o produto procurado. */
const ACESSORIO =
  /^(?:kit |par |\d+ ?(?:x |pcs |un )?)*(?:capa|capinha|case|pelicula|cabo|suporte|bolsa|estojo|helice|peca|adaptador|adesivo|skin|protetor|pulseira|almofada|espuma|borracha|gaveta|prateleira|refil|forma|formas|papel|tapete|controle remoto|placa inverter|resistencia|cesto)s?\b/;
const ESTADO = /\b(?:usado|usada|recondicionad[oa]|seminov[oa]|vitrine|com defeito|replica|para retirada de pecas)\b/;

/** Por que o item nao serve (null = serve). */
export function motivoRecusa(item: ItemShopee, termo: TermoBusca, descontoMin: number): string | null {
  const titulo = normalizar(item.productName || "");
  const min = Number(item.priceMin) || 0;
  const max = Number(item.priceMax) || min;
  if (!titulo || !/^https:\/\//i.test(item.productLink || "")) return "sem link";
  if (!/^https:\/\//i.test(item.imageUrl || "")) return "sem foto";
  const palavras = normalizar(termo.termo).split(" ").filter((p) => p.length > 1 && !["de", "da", "do", "com", "sem", "para"].includes(p));
  if (!palavras.every((p) => ` ${titulo}`.includes(` ${p}`))) return "outro produto";
  if (ACESSORIO.test(titulo) && !ACESSORIO.test(normalizar(termo.termo))) return "acessorio";
  if (ESTADO.test(titulo)) return "usado";
  if (!(min > 0) || min < termo.precoMin) return "preco baixo demais";
  // Anuncio com variacoes muito diferentes: o preco menor costuma ser de um cabo ou capinha
  if (max > min * 1.3) return "preco muda conforme a opcao";
  if ((Number(item.priceDiscountRate) || 0) < descontoMin) return "pouco desconto";
  if ((Number(item.ratingStar) || 0) < 4.5) return "nota baixa";
  if ((Number(item.sales) || 0) < 20) return "poucas vendas";
  return null;
}

/** Quanto vale a pena: desconto, loja oficial, vendas e comissao. */
export function pontosDoItem(item: ItemShopee): number {
  const tipos = ([] as number[]).concat(item.shopType ?? []);
  return (
    Math.min(Number(item.priceDiscountRate) || 0, 60) +
    (tipos.includes(1) ? 25 : tipos.length ? 8 : 0) +
    Math.log10((Number(item.sales) || 0) + 1) * 6 +
    Math.min((Number(item.commissionRate) || 0) * 100, 15)
  );
}

/** Os itens que servem, do melhor para o pior. */
export function escolherItens(itens: ItemShopee[], termo: TermoBusca, descontoMin: number): ItemShopee[] {
  return itens.filter((i) => !motivoRecusa(i, termo, descontoMin)).sort((a, b) => pontosDoItem(b) - pontosDoItem(a));
}

/** Quais termos procurar nesta rodada, girando a lista toda; a cada volta completa muda a pagina (1 a 3). */
export function termosDaVez(termos: TermoBusca[], rodada: number, quantos = 2): Array<{ termo: TermoBusca; pagina: number }> {
  const vez: Array<{ termo: TermoBusca; pagina: number }> = [];
  for (let i = 0; i < Math.min(quantos, termos.length); i++) {
    const n = rodada * quantos + i;
    vez.push({ termo: termos[n % termos.length], pagina: (Math.floor(n / termos.length) % 3) + 1 });
  }
  return vez;
}
