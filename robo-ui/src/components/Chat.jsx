import { useState, useRef, useEffect } from "react";

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001';

const BLOGS = [
  { id: "rl", nome: "Recorte Lírico" },
  { id: "doramania", nome: "Doramania" }
];

export default function Chat({ onPostGerado, blogId, onBlogChange, sessaoInicial, trendUrl, onTrendUrlUsed, onModeloUsado }) {
  const [mensagem, setMensagem] = useState("");
  const [historico, setHistorico] = useState(sessaoInicial?.mensagens || []);
  const [carregando, setCarregando] = useState(false);
  const [processando, setProcessando] = useState(null);
  const [sessaoId] = useState(sessaoInicial?.id || Date.now());
  const enviandoRef = useRef(false);

  useEffect(() => {
    if (trendUrl && !carregando && !enviandoRef.current) {
      onTrendUrlUsed?.();
      enviarComUrl(trendUrl);
    }
  }, [trendUrl]);

  function salvarSessao(msgs) {
    const titulo = msgs.findLast(m => m.titulo)?.titulo;
    if (titulo && onPostGerado) onPostGerado(titulo, sessaoId, msgs);
  }

  async function enviarComUrl(url) {
    if (carregando || enviandoRef.current) return;
    enviandoRef.current = true;
    setCarregando(true);
    const novo = [...historico, { tipo: "user", texto: url }];
    setHistorico(novo);

    try {
      const response = await fetch(`${API}/api/chat`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ mensagem: url, blogId })
      });

      if (!response.ok) throw new Error(`Servidor retornou ${response.status}`);

      const { jobId } = await response.json();
      if (!jobId) throw new Error("Servidor não retornou jobId");

      // Polling: pergunta a cada 2s se o job terminou
      let tentativas = 0;
      const maxTentativas = 90; // 3 minutos
      await new Promise((resolve, reject) => {
        const intervalo = setInterval(async () => {
          tentativas++;
          try {
            const statusRes = await fetch(`${API}/api/job/${jobId}`);
            const job = await statusRes.json();

            if (job.status === "done") {
              clearInterval(intervalo);
              const r = job.result || {};
              const tipoFinal = r.tipo === "post" ? "post" : "bot";
              const msg = { ...r, tipo: tipoFinal };
              const atualizado = [...novo, msg];
              setHistorico(atualizado);
              salvarSessao(atualizado);
              if (r.modeloUsado) onModeloUsado?.(r.modeloUsado);
              resolve();
            } else if (job.status === "error") {
              clearInterval(intervalo);
              setHistorico([...novo, { tipo: "bot", html: `Erro: ${job.erro}` }]);
              resolve();
            } else if (tentativas >= maxTentativas) {
              clearInterval(intervalo);
              setHistorico([...novo, { tipo: "bot", html: "⚠️ Timeout de 3 minutos. Tente novamente." }]);
              resolve();
            }
          } catch {
            if (tentativas >= maxTentativas) {
              clearInterval(intervalo);
              reject(new Error("Falha no polling"));
            }
          }
        }, 2000);
      });
    } catch (err) {
      setHistorico([...novo, { tipo: "bot", html: `Erro: ${err.message}` }]);
    }

    setCarregando(false);
    enviandoRef.current = false;
  }

  async function enviar() {
    if (!mensagem || carregando || enviandoRef.current) return;
    const texto = mensagem;
    setMensagem("");
    await enviarComUrl(texto);
  }

  async function revisar(post) {
    setProcessando("revisar");
    try {
      const response = await fetch(`${API}/api/revisar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: post.titulo, html: post.html, slug: post.slug,
          metaDescription: post.metaDescription, palavraChave: post.palavraChave,
          categoria: post.categoria, blogId
        })
      });
      const data = await response.json();
      setHistorico(h => h.map(m =>
        m === post ? { ...m, revisado: data, revisando: false } : m
      ));
    } catch {
      alert("Erro ao revisar.");
    }
    setProcessando(null);
  }

  async function acao(post, rota) {
    setProcessando(rota);
    console.log("📤 Publicando com blogId:", post.blogId, "| blogId atual:", blogId);
    try {
      const response = await fetch(`${API}/api/${rota}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: post.titulo,
          conteudo: post.html,
          slug: post.slug,
          categoria: post.categoria,
          metaDescription: post.metaDescription,
          palavraChave: post.palavraChave,
          nomeBusca: post.nomeBusca,
          nomeBuscaEN: post.nomeBuscaEN,
          imagemArtigoUrl: post.imagemArtigoUrl || null,
          blogId: blogId
        })
      });
      const data = await response.json();
      if (data.sucesso) {
        const msg = rota === "agendar"
          ? `✅ Agendado para: ${data.agendadoPara}`
          : `✅ Publicado! Ver em: ${data.url}`;
        alert(msg);
      } else {
        alert(`❌ Erro: ${data.erro}`);
      }
    } catch {
      alert("Erro ao processar.");
    }
    setProcessando(null);
  }

  return (
    <div style={{ display: "flex", flexDirection: "column", flex: 1, minHeight: 0 }}>
      <div style={{ padding: "28px 32px 16px", borderBottom: "1px solid #1e1e1e", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h2 style={{ fontFamily: "Georgia, serif", letterSpacing: 2, fontSize: 18, margin: 0, opacity: 0.9 }}>Recorteiro GPT</h2>
        <div style={{ display: "flex", gap: 8 }}>
          {BLOGS.map(b => (
            <button
              key={b.id}
              onClick={() => onBlogChange(b.id)}
              style={{
                background: blogId === b.id ? "#f5c518" : "#1a1a1a",
                border: "1px solid #f5c518",
                padding: "6px 14px",
                borderRadius: 8,
                color: blogId === b.id ? "#000" : "#f5c518",
                fontWeight: "bold",
                cursor: "pointer",
                fontSize: 12
              }}
            >
              {b.nome}
            </button>
          ))}
        </div>
      </div>

      <div style={{ flex: 1, padding: "24px 32px", overflowY: "auto", display: "flex", flexDirection: "column", gap: 16, minHeight: 0 }}>
        {historico.length === 0 && (
          <div style={{ opacity: 0.3, fontSize: 14 }}>Cole uma URL para começar. Blog: <strong>{BLOGS.find(b => b.id === blogId)?.nome}</strong></div>
        )}

        {historico.map((m, i) => (
          <div key={i}>
            {m.tipo === "user" && (
              <div style={{
                background: "#f5c518", color: "#000", padding: "10px 16px",
                borderRadius: 12, maxWidth: "70%", fontSize: 14, marginLeft: "auto", wordBreak: "break-word"
              }}>
                {m.texto}
              </div>
            )}

            {m.tipo !== "user" && (
              <div style={{ background: "#1a1a1a", borderRadius: 12, overflow: "hidden" }}>
                {m.titulo && (
                  <div style={{ padding: "12px 16px", borderBottom: "1px solid #2a2a2a", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 8 }}>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <span style={{ fontSize: 11, color: "#888", textTransform: "uppercase", letterSpacing: 1 }}>
                        {m.blogNome || "Recorte Lírico"} · {m.categoria} · {m.palavraChave}
                      </span>
                      <p style={{ margin: "4px 0 0", fontSize: 14, fontWeight: "bold", wordBreak: "break-word" }}>
                        {m.titulo}
                      </p>
                    </div>
                    <div style={{ display: "flex", gap: 8, flexShrink: 0 }}>
                      {!m.revisado && (
                        <button
                          onClick={() => revisar(m)}
                          disabled={processando !== null}
                          style={{ background: "#1e1e1e", border: "1px solid #888", padding: "8px 16px", borderRadius: 8, color: "#ccc", fontWeight: "bold", cursor: "pointer", fontSize: 13 }}
                        >
                          {processando === "revisar" ? "Revisando..." : "🔍 Revisar"}
                        </button>
                      )}
                      <button
                        onClick={() => acao({ ...(m.revisado || m), imagemArtigoUrl: m.imagemArtigoUrl }, "agendar")}
                        disabled={processando !== null}
                        style={{ background: "#1e1e1e", border: "1px solid #f5c518", padding: "8px 16px", borderRadius: 8, color: "#f5c518", fontWeight: "bold", cursor: "pointer", fontSize: 13 }}
                      >
                        {processando === "agendar" ? "..." : "Agendar"}
                      </button>
                      <button
                        onClick={() => acao({ ...(m.revisado || m), imagemArtigoUrl: m.imagemArtigoUrl }, "publicar")}
                        disabled={processando !== null}
                        style={{ background: "#f5c518", border: "none", padding: "8px 16px", borderRadius: 8, color: "#000", fontWeight: "bold", cursor: "pointer", fontSize: 13 }}
                      >
                        {processando === "publicar" ? "..." : "Publicar agora"}
                      </button>
                    </div>
                  </div>
                )}
                {m.revisado && (
                  <div style={{ padding: "12px 16px", background: m.revisado.aprovado ? "#0d2b0d" : "#2b1a0d", borderBottom: "1px solid #2a2a2a" }}>
                    <span style={{ fontSize: 12, fontWeight: "bold", color: m.revisado.aprovado ? "#4caf50" : "#f5c518" }}>
                      {m.revisado.aprovado ? "✅ Aprovado sem alterações" : "✏️ Revisado com correções"}
                    </span>
                    {m.revisado.correcoes?.length > 0 && (
                      <ul style={{ margin: "6px 0 0", padding: "0 0 0 16px", fontSize: 12, color: "#aaa" }}>
                        {m.revisado.correcoes.map((c, i) => <li key={i}>{c}</li>)}
                      </ul>
                    )}
                  </div>
                )}
                <div
                  style={{ padding: "16px", fontSize: 14, lineHeight: 1.7, color: "#ddd" }}
                  dangerouslySetInnerHTML={{ __html: (m.revisado?.html || m.html || m.texto || "Sem conteúdo") }}
                />
              </div>
            )}
          </div>
        ))}

        {carregando && (
          <div style={{ opacity: 0.5, fontSize: 14 }}>Recorteiro está escrevendo...</div>
        )}
      </div>

      <div style={{ padding: "16px 32px 24px", borderTop: "1px solid #1e1e1e", display: "flex", gap: 10 }}>
        <input
          value={mensagem}
          onChange={(e) => setMensagem(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && enviar()}
          placeholder={`Cole uma URL para o ${BLOGS.find(b => b.id === blogId)?.nome}...`}
          style={{ flex: 1, padding: "14px 16px", background: "#141414", border: "1px solid #2a2a2a", color: "#fff", borderRadius: 10, fontSize: 14, outline: "none" }}
        />
        <button onClick={enviar} disabled={carregando} style={{ background: "#f5c518", border: "none", padding: "14px 22px", borderRadius: 10, color: "#000", fontWeight: "bold", cursor: "pointer", fontSize: 14, opacity: carregando ? 0.6 : 1 }}>
          {carregando ? "..." : "Enviar"}
        </button>
      </div>
    </div>
  );
}