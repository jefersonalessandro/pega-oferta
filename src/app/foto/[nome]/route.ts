import fs from "node:fs/promises";
import path from "node:path";

export const dynamic = "force-dynamic";

const TIPOS: Record<string, string> = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" };

/** Foto que veio na mensagem de um grupo espelhado. Publica: aparece na vitrine. */
export async function GET(_req: Request, context: { params: Promise<{ nome: string }> }): Promise<Response> {
  const { nome } = await context.params;
  const achado = /^[a-f0-9]{64}\.(jpg|png|webp)$/.exec(nome);
  if (!achado) return new Response("Foto nao encontrada.", { status: 404 });
  const dados = process.env.PEGA_DADOS_DIR?.trim() || path.join(process.cwd(), "dados");
  try {
    const arquivo = await fs.readFile(path.join(dados, "fotos", nome));
    return new Response(new Uint8Array(arquivo), {
      headers: {
        "Content-Type": TIPOS[achado[1]!]!,
        "Cache-Control": "public, max-age=86400",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("Foto nao encontrada.", { status: 404 });
  }
}
