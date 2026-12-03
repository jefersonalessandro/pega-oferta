import { NextResponse, type NextRequest } from "next/server";
import { decidir, LimitadorDeTentativas } from "./lib/portao";
import { COOKIE_NOME, usuarioPorCookie } from "@/lib/auth";
import { tokenDoPedido, validarTokenApi } from "@/lib/api-tokens";
import { ehChamadaInterna } from "@/lib/segredo-interno";

// ---------- Camada 2 (do projeto original, v1.2.x): regras da /api ----------
/**
 * Toda a /api exige login (negacao por padrao). Liberado sem login: so entrar/instalar
 * e o "reportar cupom" da vitrine publica. A /api/v1 tambem aceita token de API.
 * Chamadas entre os processos locais usam o segredo interno (dados/segredo-interno).
 */

const ROTAS_PUBLICAS: Array<{ metodos: string[]; rota: RegExp }> = [
  { metodos: ["GET", "POST"], rota: /^\/api\/auth\/?$/ },
  { metodos: ["POST"], rota: /^\/api\/cupons\/[^/]+\/reportar\/?$/ },
];

const METODOS_SEGUROS = new Set(["GET", "HEAD", "OPTIONS"]);

function hostname(valor: string): string {
  const v = valor.trim().toLowerCase();
  if (!v) return "";
  try {
    return new URL(v.includes("://") ? v : `http://${v}`).hostname.replace(/^\[|\]$/g, "");
  } catch {
    return "";
  }
}

function hostsPermitidos(): Set<string> {
  const lista = new Set(["localhost", "127.0.0.1", "::1"]);
  const appUrl = hostname(process.env.NEXT_PUBLIC_APP_URL || "");
  if (appUrl) lista.add(appUrl);
  for (const h of (process.env.PEGA_HOSTS_PERMITIDOS || "").split(",")) {
    const nome = hostname(h);
    if (nome) lista.add(nome);
  }
  return lista;
}

function erro(status: number, mensagem: string) {
  return NextResponse.json({ erro: mensagem }, { status });
}

function protegerApi(req: NextRequest): NextResponse {
  const { pathname } = req.nextUrl;
  const metodo = req.method.toUpperCase();
  const permitidos = hostsPermitidos();

  // 1. Host: barra DNS rebinding (um site que aponta o proprio dominio para 127.0.0.1)
  const host = hostname(req.headers.get("host") || "");
  if (!permitidos.has(host)) {
    return erro(
      403,
      `Endereco nao permitido (${host || "sem host"}). Se voce acessa o painel por dominio ou IP, coloque-o em NEXT_PUBLIC_APP_URL ou PEGA_HOSTS_PERMITIDOS no .env e reinicie.`
    );
  }

  // 2. Processos locais (coletor, servico do WhatsApp)
  if (ehChamadaInterna(req.headers)) return NextResponse.next();

  // 3. /api/v1 com token de API (extensao, n8n, IA). Token nao e enviado sozinho pelo navegador,
  //    entao nao precisa da checagem de origem.
  if (pathname.startsWith("/api/v1/") && validarTokenApi(tokenDoPedido(req.headers))) {
    return NextResponse.next();
  }

  // 4. Daqui pra baixo vale o cookie do navegador: bloqueia pedidos vindos de outros sites
  if (!METODOS_SEGUROS.has(metodo)) {
    const origem = req.headers.get("origin");
    const deOutroSite = origem
      ? origem === "null" || !permitidos.has(hostname(origem))
      : req.headers.get("sec-fetch-site") === "cross-site";
    if (deOutroSite) return erro(403, "Pedido de outro site bloqueado.");
    const tipo = (req.headers.get("content-type") || "").toLowerCase();
    if (tipo && !tipo.startsWith("application/json")) {
      return erro(415, "Envie o corpo como application/json.");
    }
  }

  if (ROTAS_PUBLICAS.some((r) => r.metodos.includes(metodo) && r.rota.test(pathname))) {
    return NextResponse.next();
  }

  if (usuarioPorCookie(req.cookies.get(COOKIE_NOME)?.value)) return NextResponse.next();

  return erro(401, pathname.startsWith("/api/v1/")
    ? "Token de API invalido ou ausente. Envie Authorization: Bearer po_live_..."
    : "Faca login no painel.");
}

// ---------- Camada 1 (deste fork): usuario e senha na frente de TUDO ----------
// Roda em TODAS as rotas (sem "matcher"), para nada ficar de fora por esquecimento.
// Vitrine e links curtos continuam abertos; o resto pede PAINEL_USUARIO / PAINEL_SENHA.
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
  const interno = ehChamadaInterna(req.headers);
  const decisao = decidir(
    { metodo: req.method, caminho: req.nextUrl.pathname, cabecalhos: req.headers },
    process.env,
    interno
  );

  const ip = origemDoVisitante(req);
  const tentouSenha = decisao.liberar ? decisao.via === "senha" : decisao.senhaErrada;
  if (tentouSenha && limitador.bloqueado(ip)) {
    return recusar(429, "Muitas tentativas. Aguarde 15 minutos.", { "Retry-After": "900" });
  }

  if (!decisao.liberar) {
    if (decisao.senhaErrada) {
      limitador.registrarFalha(ip);
      console.warn(`[portao] senha incorreta de ${ip} em ${req.nextUrl.pathname}`);
    }
    const extras: Record<string, string> = decisao.desafiar
      ? { "WWW-Authenticate": 'Basic realm="Pega Oferta", charset="UTF-8"' }
      : {};
    return recusar(decisao.status, decisao.mensagem, extras);
  }

  if (decisao.via === "senha") limitador.limpar(ip);

  // Passou pelo portao: a /api ainda segue as regras do projeto original (login do app, token, host).
  if (req.nextUrl.pathname.startsWith("/api/")) return comCabecalhos(protegerApi(req));
  return comCabecalhos(NextResponse.next());
}
