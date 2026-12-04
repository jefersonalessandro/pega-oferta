// Regras do link curto gerado no botao "Compartilhar" do Mercado Livre (meli.la). Sem dependencias.

export interface TagML {
  word: string;
  tool: string;
  completa: boolean;
}

export interface Destaque {
  produto: string;
  titulo: string;
  preco: number;
  imagem: string;
}

export function ehCurtoDoML(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (u.hostname === "meli.la") return /^\/[A-Za-z0-9]{4,20}$/.test(u.pathname);
    return /^(www\.)?mercadolivre\.com(\.br)?$/.test(u.hostname) && /^\/sec\/[A-Za-z0-9]{4,20}$/.test(u.pathname);
  } catch {
    return false;
  }
}

/** A vitrine e da pessoa so quando usuario E numero batem com a tag salva. */
export function ehMinhaVitrine(url: string, tag: TagML): boolean {
  if (!tag.completa || !tag.word || !tag.tool) return false;
  try {
    const u = new URL(url);
    return (
      u.protocol === "https:" &&
      /^(www\.)?mercadolivre\.com\.br$/.test(u.hostname) &&
      u.pathname.startsWith("/social/") &&
      u.searchParams.get("matt_word") === tag.word &&
      u.searchParams.get("matt_tool") === tag.tool
    );
  } catch {
    return false;
  }
}

function textoJson(bruto: string): string {
  try {
    return JSON.parse(`"${bruto}"`) as string;
  } catch {
    return bruto;
  }
}

/** Produto em destaque na vitrine (card "card-featured"). null quando nao ha destaque. */
export function dadosDoCard(htmlBruto: string): Destaque | null {
  const html = htmlBruto.replace(/\\u002F/gi, "/");
  const inicio = html.indexOf('"id":"card-featured"');
  if (inicio < 0) return null;
  const trecho = html.slice(inicio, inicio + 40000);
  const produto = trecho.match(
    /"url":"(?:https?:\/\/)?((?:www\.|produto\.)?mercadolivre\.com\.br\/(?:[^"?#]*\/p\/MLB\d+|MLB-\d+[^"?#]*))/i
  )?.[1];
  if (!produto) return null;
  const titulo = trecho.match(/"title":\{"text":"((?:[^"\\]|\\.)*)"/)?.[1] ?? "";
  const preco = Number(trecho.match(/"current_price":\{"value":([\d.]+)/)?.[1] ?? 0);
  const imagem = html.match(/<meta[^>]+property="og:image"[^>]+content="(https:\/\/[^"]+)"/i)?.[1] ?? "";
  return {
    produto: `https://${produto}`,
    titulo: textoJson(titulo),
    preco: Number.isFinite(preco) ? preco : 0,
    imagem: /^https:\/\/[a-z0-9.-]+\.mlstatic\.com\//i.test(imagem) ? imagem : "",
  };
}
