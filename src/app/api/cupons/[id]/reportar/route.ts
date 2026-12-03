import { NextResponse } from "next/server";
import { getDbV3, type Cupom } from "@/lib/db-v3";

// Rota publica (vitrine): cada visitante conta uma vez por cupom por dia, senao 3 cliques da
// mesma pessoa expiravam qualquer cupom.
const jaReportou = new Map<string, number>();
const UM_DIA = 24 * 3600 * 1000;

function quemReporta(req: Request): string {
  const ip =
    (req.headers.get("x-forwarded-for") || "").split(",")[0].trim() ||
    req.headers.get("x-real-ip") ||
    "";
  const ua = req.headers.get("user-agent") || "";
  return `${ip}|${ua.slice(0, 120)}`;
}

export async function POST(
  req: Request,
  context: { params: Promise<{ id: string }> }
) {
  const { id } = await context.params;
  const chave = `${id}::${quemReporta(req)}`;
  const agora = Date.now();
  if (jaReportou.size > 20000) {
    for (const [k, t] of jaReportou) if (agora - t > UM_DIA) jaReportou.delete(k);
    if (jaReportou.size > 20000) jaReportou.clear();
  }
  if (agora - (jaReportou.get(chave) || 0) < UM_DIA) {
    return NextResponse.json({ ok: true, ja_reportado: true });
  }
  jaReportou.set(chave, agora);
  const db = getDbV3();
  const cupom = db.prepare("SELECT * FROM cupons WHERE id = ?").get(id) as Cupom | undefined;
  if (!cupom) return NextResponse.json({ erro: "Cupom nao encontrado." }, { status: 404 });

  const novosReportes = (cupom.reportes_expirado || 0) + 1;
  const novoStatus = novosReportes >= 3 ? "expirado" : novosReportes >= 2 ? "acabando" : cupom.status;

  db.prepare("UPDATE cupons SET reportes_expirado = ?, status = ? WHERE id = ?").run(
    novosReportes,
    novoStatus,
    id
  );

  const atualizado = db.prepare("SELECT * FROM cupons WHERE id = ?").get(id);
  return NextResponse.json({ cupom: atualizado });
}