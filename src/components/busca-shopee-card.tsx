"use client";

import { useEffect, useState } from "react";
import { Loader2, Search } from "lucide-react";
import {
  DESCONTO_PADRAO,
  PALAVRAS_PADRAO,
  ehBuscaShopee,
  escreverPalavras,
  lerPalavras,
  lerUrlBusca,
  montarUrlBusca,
} from "@/lib/shopee-busca";

interface FonteBusca {
  id: string;
  url: string;
  ativa: number;
  total_coletadas: number;
  ultima_coleta: string | null;
}

/** Liga, desliga e ajusta a busca automatica de ofertas na Shopee (API oficial de afiliados). */
export function BuscaShopeeCard() {
  const [fonte, setFonte] = useState<FonteBusca | null>(null);
  const [apiLigada, setApiLigada] = useState<boolean | null>(null);
  const [palavras, setPalavras] = useState(PALAVRAS_PADRAO);
  const [desconto, setDesconto] = useState(String(DESCONTO_PADRAO));
  const [salvando, setSalvando] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/fontes")
      .then((r) => r.json())
      .then((d: { fontes?: FonteBusca[] }) => {
        const f = d.fontes?.find((x) => ehBuscaShopee(x.url)) || null;
        setFonte(f);
        if (f) {
          const cfg = lerUrlBusca(f.url);
          setPalavras(escreverPalavras(cfg.termos));
          setDesconto(String(cfg.descontoMin));
        }
      })
      .catch(() => {});
    fetch("/api/afiliados/shopee")
      .then((r) => r.json())
      .then((d: { configurado?: boolean }) => setApiLigada(Boolean(d.configurado)))
      .catch(() => {});
  }, []);

  async function salvar(ativa: boolean) {
    const total = lerPalavras(palavras).length;
    if (ativa && !total) {
      setMsg("Escreva pelo menos uma palavra para procurar.");
      return;
    }
    setSalvando(true);
    setMsg(null);
    try {
      const url = montarUrlBusca(palavras, Number(desconto));
      const r = await fetch(fonte ? `/api/fontes/${fonte.id}` : "/api/fontes", {
        method: fonte ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          fonte ? { url, ativa } : { nome: "Shopee · Busca automática", tipo: "rss", url, loja_padrao: "shopee" }
        ),
      });
      const d = (await r.json().catch(() => ({}))) as { fonte?: FonteBusca };
      if (!r.ok || !d.fonte) {
        setMsg("Não deu para salvar. Tente de novo.");
        return;
      }
      setFonte(d.fonte);
      setPalavras(escreverPalavras(lerUrlBusca(d.fonte.url).termos));
      setMsg(ativa ? `Ligada com ${total} palavras. As primeiras ofertas chegam em até 10 minutos.` : "Busca desligada.");
    } finally {
      setSalvando(false);
    }
  }

  const ligada = fonte?.ativa === 1;
  return (
    <section className="caixa p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3.5">
          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-[12px] bg-[#EE4D2D]/15 text-[#EE4D2D]">
            <Search className="h-5 w-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-display text-base font-bold text-tinta">Busca automática na Shopee</h3>
              <span className={`selo ${ligada ? "selo-ok" : "selo-alerta"}`}>{ligada ? "ligada" : "desligada"}</span>
            </div>
            <p className="mt-0.5 text-xs text-tinta-3">
              Procura ofertas direto na Shopee pela API oficial, sem depender de outros grupos.
              {fonte ? ` ${fonte.total_coletadas} encontrada(s) até agora.` : ""}
            </p>
          </div>
        </div>
        {ligada && (
          <button type="button" onClick={() => salvar(false)} disabled={salvando} className="btn-secundario disabled:opacity-50">
            Desligar
          </button>
        )}
      </div>

      {apiLigada === false && (
        <p className="mt-3 text-xs font-semibold text-erro">
          Falta ligar a API da Shopee em Contas de Afiliado (AppID e Secret).
        </p>
      )}

      <label htmlFor="busca-shopee-palavras" className="mt-4 block text-xs font-bold text-tinta">
        O que procurar
      </label>
      <textarea
        id="busca-shopee-palavras"
        value={palavras}
        onChange={(e) => setPalavras(e.target.value)}
        rows={5}
        className="campo mt-1.5 !h-auto w-full py-2 text-sm"
      />
      <p className="mt-1 text-[11.5px] text-tinta-3">
        Separe por vírgula. O número depois de &gt; é o preço mínimo em reais, para não vir capinha e peça.
      </p>

      <div className="mt-3 flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="busca-shopee-desconto" className="block text-xs font-bold text-tinta">
            Desconto mínimo (%)
          </label>
          <input
            id="busca-shopee-desconto"
            type="number"
            min={0}
            max={90}
            value={desconto}
            onChange={(e) => setDesconto(e.target.value)}
            className="campo mt-1.5 !w-28"
          />
        </div>
        <button
          type="button"
          onClick={() => salvar(true)}
          disabled={salvando || apiLigada === false}
          className="btn-primario inline-flex items-center gap-2 disabled:opacity-50"
        >
          {salvando && <Loader2 className="h-4 w-4 animate-spin" />}
          {ligada ? "Salvar" : "Ligar busca"}
        </button>
        {msg && (
          <p role="status" className="text-xs font-semibold text-tinta-2">
            {msg}
          </p>
        )}
      </div>
    </section>
  );
}
