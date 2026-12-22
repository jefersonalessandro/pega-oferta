// Leitura e entrega das mensagens dos grupos espelhados.
import { normalizeMessageContent, type WAMessageContent } from "@whiskeysockets/baileys";

/**
 * Tira a mensagem do "envelope". Grupo com mensagens temporarias manda o conteudo dentro de
 * ephemeralMessage (e ha outros envelopes: legenda de documento, visualizacao unica, editada).
 */
export function conteudoDaMensagem(message: unknown): WAMessageContent | undefined {
  return normalizeMessageContent(message as WAMessageContent | null | undefined);
}

/** Texto ou legenda da mensagem. */
export function textoDaMensagem(message: unknown): string {
  const m = conteudoDaMensagem(message);
  return (
    m?.conversation ||
    m?.extendedTextMessage?.text ||
    m?.imageMessage?.caption ||
    m?.videoMessage?.caption ||
    m?.documentMessage?.caption ||
    ""
  ).trim();
}

// Mesmos enderecos que o painel aceita sem "https://" (extrairUrls em src/lib/parser.ts).
const LINK_SEM_ESQUEMA =
  /(?:^|[\s(*_~])(?:[a-z0-9-]+\.)*(?:amzn\.[a-z]{2,3}|a\.co|[a-z0-9-]+\.amazon|amazon\.com(?:\.br)?|meli\.la|mercadoli[vb]re\.com(?:\.br)?|shopee\.com\.br|shope\.ee|shp\.ee|aliexpress\.com|bit\.ly|tinyurl\.com|cutt\.ly|tidd\.ly)\/[^\s<>()]+/i;

export function temLinkDeOferta(texto: string): boolean {
  return /https?:\/\//i.test(texto) || LINK_SEM_ESQUEMA.test(texto);
}

export type Entrega = { situacao: "salva" | "repetida" | "recusada" | "falhou"; detalhe: string };

/**
 * Entrega a oferta ao painel. Painel reiniciando ou fora do ar: tenta de novo.
 * 409 = repetida (normal). Outra resposta 4xx nao melhora repetindo.
 */
export async function entregarAoPainel(
  enviar: () => Promise<Response>,
  esperasMs: number[] = [3_000, 15_000, 45_000]
): Promise<Entrega> {
  let detalhe = "";
  for (let i = 0; i <= esperasMs.length; i++) {
    try {
      const res = await enviar();
      if (res.ok) return { situacao: "salva", detalhe: "" };
      if (res.status === 409) return { situacao: "repetida", detalhe: "" };
      detalhe = `HTTP ${res.status} ${(await res.text().catch(() => "")).slice(0, 200)}`;
      if (res.status < 500) return { situacao: "recusada", detalhe };
    } catch (e) {
      detalhe = e instanceof Error ? e.message : String(e);
    }
    const espera = esperasMs[i];
    if (espera !== undefined) await new Promise((r) => setTimeout(r, espera));
  }
  return { situacao: "falhou", detalhe };
}
