// Regras de acesso do sistema publicado na internet. Tudo e fechado por padrao.
import crypto from "node:crypto";

export const SENHA_MINIMA = 16;

export interface Pedido {
  metodo: string;
  caminho: string;
  cabecalhos: { get(nome: string): string | null };
}

export type Ambiente = Record<string, string | undefined>;

export type Decisao =
  | { liberar: true; via: "interno" | "publico" | "token" | "senha" | "local" }
  | {
      liberar: false;
      status: 401 | 403 | 503;
      mensagem: string;
      desafiar: boolean;
      senhaErrada: boolean;
    };

// Unicas paginas abertas, e somente para leitura (GET/HEAD).
const PUBLICOS: RegExp[] = [
  /^\/vitrine$/,
  /^\/ir\/[^/]+$/,
  /^\/entrar\/[^/]+$/,
  /^\/_next\/static\/.+$/,
  /^\/logos\/[^/]+$/,
  /^\/icon\.svg$/,
  /^\/termos$/,
];

// Chamadas feitas pela vitrine publica: nao podem abrir janela de login no visitante.
const SEM_JANELA = /^\/api\/cupons\/[^/]+\/reportar$/;

export function iguais(a: string, b: string): boolean {
  const resumo = (v: string) => crypto.createHash("sha256").update(v).digest();
  return crypto.timingSafeEqual(resumo(a), resumo(b));
}

function lerBasic(cabecalho: string | null): { usuario: string; senha: string } | null {
  if (!cabecalho?.startsWith("Basic ")) return null;
  const texto = Buffer.from(cabecalho.slice(6), "base64").toString("utf8");
  const corte = texto.indexOf(":");
  if (corte < 0) return null;
  return { usuario: texto.slice(0, corte), senha: texto.slice(corte + 1) };
}

/** Impede que outro site use a senha guardada no navegador para gravar dados (CSRF). */
function vemDoProprioSite({ metodo, cabecalhos }: Pedido): boolean {
  if (metodo === "GET" || metodo === "HEAD" || metodo === "OPTIONS") return true;
  const contexto = cabecalhos.get("sec-fetch-site");
  if (contexto) return contexto === "same-origin" || contexto === "none";
  const origem = cabecalhos.get("origin");
  if (!origem) return true; // cliente que nao e navegador (curl, n8n)
  const host = cabecalhos.get("x-forwarded-host") || cabecalhos.get("host");
  try {
    return new URL(origem).host === host;
  } catch {
    return false;
  }
}

function negar(pedido: Pedido, status: 401 | 403 | 503, mensagem: string, senhaErrada = false): Decisao {
  const preCarga =
    pedido.cabecalhos.get("next-router-prefetch") !== null ||
    pedido.cabecalhos.get("purpose") === "prefetch";
  const desafiar = status === 401 && !preCarga && !SEM_JANELA.test(pedido.caminho);
  return { liberar: false, status, mensagem, desafiar, senhaErrada };
}

/**
 * `interno` = o pedido trouxe o segredo da maquina (dados/segredo-interno), conferido pelo
 * middleware com ehChamadaInterna(). Sao o coletor, o piloto e o servico do WhatsApp.
 */
export function decidir(pedido: Pedido, ambiente: Ambiente, interno = false): Decisao {
  const { metodo, caminho, cabecalhos } = pedido;

  // 1. Processos locais (coletor, piloto e servico do WhatsApp).
  if (interno) return { liberar: true, via: "interno" };
  // Atalho antigo da v1.0: nunca mais vale.
  if (cabecalhos.get("x-pega-interno") !== null) {
    return negar(pedido, 401, "Acesso negado.");
  }

  // 2. Vitrine e links curtos.
  if ((metodo === "GET" || metodo === "HEAD") && PUBLICOS.some((r) => r.test(caminho))) {
    return { liberar: true, via: "publico" };
  }

  // 3. API para automacoes (n8n, extensao, agentes): passa adiante e o middleware da /api
  //    confere o token (desde a 1.2.0 a /api/v1 sempre exige token valido).
  const temToken =
    cabecalhos.get("authorization")?.startsWith("Bearer ") || Boolean(cabecalhos.get("x-api-key"));
  if (caminho.startsWith("/api/v1/") && temToken) {
    return { liberar: true, via: "token" };
  }

  // 4. Todo o resto exige usuario e senha.
  const usuario = ambiente.PAINEL_USUARIO || "";
  const senha = ambiente.PAINEL_SENHA || "";
  if (ambiente.NODE_ENV !== "production" && !usuario && !senha) {
    return { liberar: true, via: "local" };
  }
  if (!usuario || senha.length < SENHA_MINIMA) {
    return negar(
      pedido,
      503,
      `Painel bloqueado. Defina PAINEL_USUARIO e PAINEL_SENHA (minimo ${SENHA_MINIMA} caracteres) no servidor.`
    );
  }

  const cabecalho = cabecalhos.get("authorization");
  const enviado = lerBasic(cabecalho);
  // As duas comparacoes sempre rodam, para o tempo de resposta nao revelar qual errou.
  const usuarioOk = iguais(enviado?.usuario ?? "", usuario);
  const senhaOk = iguais(enviado?.senha ?? "", senha);
  if (!enviado || !usuarioOk || !senhaOk) {
    return negar(pedido, 401, "Informe usuario e senha.", Boolean(cabecalho?.startsWith("Basic ")));
  }
  if (!vemDoProprioSite(pedido)) {
    return negar(pedido, 403, "Pedido vindo de outro site foi recusado.");
  }
  return { liberar: true, via: "senha" };
}

/** Freio contra tentativa e erro de senha. Fica em memoria: zera quando o servico reinicia. */
export class LimitadorDeTentativas {
  private readonly falhas = new Map<string, { total: number; inicio: number }>();
  private readonly maximo: number;
  private readonly janelaMs: number;
  private readonly agora: () => number;
  private readonly capacidade: number;

  constructor(maximo = 10, janelaMs = 15 * 60_000, agora: () => number = Date.now, capacidade = 10_000) {
    this.maximo = maximo;
    this.janelaMs = janelaMs;
    this.agora = agora;
    this.capacidade = capacidade;
  }

  get tamanho(): number {
    return this.falhas.size;
  }

  bloqueado(chave: string): boolean {
    const item = this.atual(chave);
    return item !== undefined && item.total >= this.maximo;
  }

  registrarFalha(chave: string): void {
    const item = this.atual(chave);
    if (item) {
      this.falhas.set(chave, { ...item, total: item.total + 1 });
      return;
    }
    if (this.falhas.size >= this.capacidade) {
      const maisAntiga = this.falhas.keys().next().value;
      if (maisAntiga !== undefined) this.falhas.delete(maisAntiga);
    }
    this.falhas.set(chave, { total: 1, inicio: this.agora() });
  }

  limpar(chave: string): void {
    this.falhas.delete(chave);
  }

  private atual(chave: string) {
    const item = this.falhas.get(chave);
    if (item && this.agora() - item.inicio > this.janelaMs) {
      this.falhas.delete(chave);
      return undefined;
    }
    return item;
  }
}
