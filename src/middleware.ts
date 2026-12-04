import { NextResponse, type NextRequest } from "next/server";
import { decidir, LimitadorDeTentativas } from "./lib/portao";
import { protegerApi } from "./lib/protecao-api";
import { ehChamadaInterna } from "./lib/segredo-interno";

// Roda em TODAS as rotas (sem "matcher"), para nada ficar de fora por esquecimento.
export const config = { runtime: "nodejs" };

const limitador = new LimitadorDeTentativas();

const CABECALHOS_FIXOS: Record<string, string> = {
  "X-Robots-Tag": "noindex, nofollow",
  "X-Frame-Options": "DENY",
  "X-Content-Type-Options": "nosniff",
  "Referrer-Policy": "strict-origin-when-cross-origin",
};

function comCabecalhos(res: NextResponse): NextResponse {
  for (const [nome, valor] of Object.entries(CABECALHOS_FIXOS)) res.headers.set(nome, valor);
  return res;
}

function recusar(status: number, mensagem: string, extras: Record<string, string> = {}) {
  return comCabecalhos(
    new NextResponse(mensagem, {
      status,
      headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store", ...extras },
    })
  );
}

function origemDoVisitante(req: NextRequest): string {
  return (
    req.headers.get("cf-connecting-ip") ||
    req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() ||
    "desconhecido"
  );
}

export function middleware(req: NextRequest): NextResponse {
  const decisao = decidir(
    {
      metodo: req.method,
      caminho: req.nextUrl.pathname,
      cabecalhos: req.headers,
      interno: ehChamadaInterna(req.headers),
    },
    process.env
  );

  const ip = origemDoVisitante(req);
  const tentouSenha = decisao.liberar ? decisao.via === "senha" : decisao.senhaErrada;
  if (tentouSenha && limitador.bloqueado(ip)) {
    return recusar(429, "Muitas tentativas. Aguarde 15 minutos.", { "Retry-After": "900" });
  }

  if (decisao.liberar) {
    if (decisao.via === "senha") limitador.limpar(ip);
    // Segunda porta: a API ainda exige o login do proprio sistema, token ou segredo interno.
    const ehApi = /^\/api(\/|$)/i.test(req.nextUrl.pathname);
    return comCabecalhos(ehApi ? protegerApi(req) : NextResponse.next());
  }

  if (decisao.senhaErrada) {
    limitador.registrarFalha(ip);
    console.warn(`[portao] senha incorreta de ${ip} em ${req.nextUrl.pathname}`);
  }
  const extras: Record<string, string> = decisao.desafiar
    ? { "WWW-Authenticate": 'Basic realm="Pega Oferta", charset="UTF-8"' }
    : {};
  return recusar(decisao.status, decisao.mensagem, extras);
}
