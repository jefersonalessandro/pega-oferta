// Confere e guarda os links meli.la da propria pessoa, para irem curtos na mensagem.
import { getDb, type Marca } from "./db";
import { lerTagMercadoLivre } from "./afiliado";
import { fetchSeguro } from "./rede-segura";
import { dadosDoCard, ehCurtoDoML, ehMinhaVitrine, type Destaque } from "./meu-link-regras";

const CABECALHOS = {
  "User-Agent":
    "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36",
  "Accept-Language": "pt-BR,pt;q=0.9",
  Accept: "text/html,*/*",
};

export interface MeuLink extends Destaque {
  curto: string;
}

function db() {
  const d = getDb();
  d.exec(
    "CREATE TABLE IF NOT EXISTS meus_links (url TEXT PRIMARY KEY, word TEXT NOT NULL, tool TEXT NOT NULL, criado_em TEXT NOT NULL)"
  );
  return d;
}

async function abrir(url: string): Promise<Response> {
  return fetchSeguro(url, { redirect: "manual", headers: CABECALHOS, signal: AbortSignal.timeout(10_000) });
}

/** Abre o link curto. So devolve algo se ele levar a SUA vitrine com um produto em destaque. */
export async function resolverMeuLink(urls: string[], marca: Pick<Marca, "mercadolivre_tag">): Promise<MeuLink | null> {
  const tag = lerTagMercadoLivre(marca.mercadolivre_tag);
  for (const curto of urls.filter(ehCurtoDoML).slice(0, 2)) {
    try {
      let atual = curto;
      for (let pulo = 0; pulo < 4 && !ehMinhaVitrine(atual, tag); pulo++) {
        const res = await abrir(atual);
        const destino = res.headers.get("location");
        await res.body?.cancel().catch(() => {});
        if (res.status < 300 || res.status >= 400 || !destino) break;
        atual = new URL(destino, atual).toString();
      }
      if (!ehMinhaVitrine(atual, tag)) continue;
      const pagina = await abrir(atual);
      const card = pagina.ok ? dadosDoCard((await pagina.text()).slice(0, 1_500_000)) : null;
      if (!card) continue;
      db()
        .prepare("INSERT OR REPLACE INTO meus_links (url, word, tool, criado_em) VALUES (?, ?, ?, ?)")
        .run(curto, tag.word, tag.tool, new Date().toISOString());
      return { ...card, curto };
    } catch (e) {
      console.warn(`[meu-link] nao consegui conferir o link: ${e instanceof Error ? e.message : e}`);
    }
  }
  return null;
}

/** O link ja foi conferido como seu? Com a marca, exige a mesma tag salva hoje. */
export function meuLinkConfirmado(url: string | null | undefined, marca?: Pick<Marca, "mercadolivre_tag">): boolean {
  const u = (url || "").trim();
  if (!ehCurtoDoML(u)) return false;
  const linha = db().prepare("SELECT word, tool FROM meus_links WHERE url = ?").get(u) as
    | { word: string; tool: string }
    | undefined;
  if (!linha) return false;
  if (!marca) return true;
  const tag = lerTagMercadoLivre(marca.mercadolivre_tag);
  return tag.word === linha.word && tag.tool === linha.tool;
}
