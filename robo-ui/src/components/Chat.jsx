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
  const [modoCluster, setModoCluster] = useState(false);
  const [modoHub, setModoHub] = useState(false);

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

  async function enviarCluster() {
    if (!mensagem || carregando || enviandoRef.current) return;
    const texto = mensagem;
    setMensagem("");
    enviandoRef.current = true;
    setCarregando(true);
    const novo = [...historico, { tipo: "user", texto: `🗂️ Cluster: ${texto}` }];
    setHistorico(novo);

    try {
      const response = await fetch(`${API}/api/cluster`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topico: texto, blogId })
      });
      if (!response.ok) throw new Error(`Servidor retornou ${response.status}`);
      const { jobId } = await response.json();
      let tentativas = 0;
      await new Promise((resolve) => {
        const intervalo = setInterval(async () => {
          tentativas++;
          try {
            const statusRes = await fetch(`${API}/api/job/${jobId}`);
            const job = await statusRes.json();
            if (job.status === "done") {
              clearInterval(intervalo);
              const atualizado = [...novo, { ...job.result }];
              setHistorico(atualizado);
              salvarSessao(atualizado);
              resolve();
            } else if (job.status === "error") {
              clearInterval(intervalo);
              setHistorico([...novo, { tipo: "bot", html: `Erro: ${job.erro}` }]);
              resolve();
            } else if (tentativas >= 30) {
              clearInterval(intervalo);
              setHistorico([...novo, { tipo: "bot", html: "⚠️ Timeout. Tente novamente." }]);
              resolve();
            }
          } catch { if (tentativas >= 30) { clearInterval(intervalo); resolve(); } }
        }, 2000);
      });
    } catch (err) {
      setHistorico([...novo, { tipo: "bot", html: `Erro: ${err.message}` }]);
    }

    setCarregando(false);
    enviandoRef.current = false;
  }

  async function enviarHub() {
    if (!mensagem || carregando || enviandoRef.current) return;
    const texto = mensagem;
    setMensagem("");
    enviandoRef.current = true;
    setCarregando(true);
    const novo = [...historico, { tipo: "user", texto: `🌐 Hub: ${texto}` }];
    setHistorico(novo);

    try {
      const response = await fetch(`${API}/api/hub`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ topico: texto, blogId })
      });
      if (!response.ok) throw new Error(`Servidor retornou ${response.status}`);
      const { jobId } = await response.json();
      let tentativas = 0;
      await new Promise((resolve) => {
        const intervalo = setInterval(async () => {
          tentativas++;
          try {
            const statusRes = await fetch(`${API}/api/job/${jobId}`);
            const job = await statusRes.json();
            if (job.status === "done") {
              clearInterval(intervalo);
              const atualizado = [...novo, { ...job.result }];
              setHistorico(atualizado);
              salvarSessao(atualizado);
              resolve();
            } else if (job.status === "error") {
              clearInterval(intervalo);
              setHistorico([...novo, { tipo: "bot", html: `Erro: ${job.erro}` }]);
              resolve();
            } else if (tentativas >= 60) {
              clearInterval(intervalo);
              setHistorico([...novo, { tipo: "bot", html: "⚠️ Timeout. Tente novamente." }]);
              resolve();
            }
          } catch { if (tentativas >= 60) { clearInterval(intervalo); resolve(); } }
        }, 2000);
      });
    } catch (err) {
      setHistorico([...novo, { tipo: "bot", html: `Erro: ${err.message}` }]);
    }

    setCarregando(false);
    enviandoRef.current = false;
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

            {m.tipo === "hub" && (
              <div style={{ background: "#1a1a1a", borderRadius: 12, overflow: "hidden" }}>
                <div style={{ padding: "16px 20px", background: "#1a0505", borderBottom: "1px solid #3a1010" }}>
                  <span style={{ fontSize: 11, color: "#e23636", textTransform: "uppercase", letterSpacing: 1, fontWeight: "bold" }}>🌐 Hub Semântico Criado</span>
                  <p style={{ margin: "6px 0 2px", fontSize: 15, fontWeight: "bold", color: "#fff" }}>Universo {m.topico}</p>
                  <p style={{ margin: 0, fontSize: 12, color: "#888" }}>{m.posts} posts existentes linkados</p>
                </div>
                <div style={{ padding: "16px 20px" }}>
                  <a href={m.url} target="_blank" rel="noopener" style={{ display: "inline-block", background: "#e23636", color: "#fff", padding: "10px 20px", borderRadius: 8, fontWeight: "bold", fontSize: 13, textDecoration: "none" }}>
                    Ver hub no site →
                  </a>
                  <p style={{ margin: "12px 0 0", fontSize: 12, color: "#666" }}>
                    Próximo passo: publique artigos de suporte usando o Modo Cluster e eles serão linkados automaticamente.
                  </p>
                </div>
              </div>
            )}

            {m.tipo === "cluster" && m.cluster && (
              <div style={{ background: "#1a1a1a", borderRadius: 12, overflow: "hidden" }}>
                <div style={{ padding: "14px 18px", borderBottom: "1px solid #2a2a2a", background: "#111" }}>
                  <span style={{ fontSize: 11, color: "#888", textTransform: "uppercase", letterSpacing: 1 }}>🗂️ Cluster · Topical Authority</span>
                  <p style={{ margin: "4px 0 0", fontSize: 15, fontWeight: "bold" }}>{m.cluster.topico}</p>
                </div>
                <div style={{ padding: "14px 18px" }}>
                  <div style={{ marginBottom: 12, padding: "10px 14px", background: "#0d2b0d", borderRadius: 8, borderLeft: "3px solid #4caf50" }}>
                    <span style={{ fontSize: 10, color: "#4caf50", fontWeight: "bold", textTransform: "uppercase", letterSpacing: 1 }}>Página Pilar</span>
                    <p style={{ margin: "4px 0 2px", fontSize: 13, fontWeight: "bold", color: "#fff" }}>{m.cluster.paginaPilar?.titulo}</p>
                    <p style={{ margin: 0, fontSize: 11, color: "#888" }}>🔑 {m.cluster.paginaPilar?.keyword} · {m.cluster.paginaPilar?.angulo}</p>
                  </div>
                  <p style={{ margin: "0 0 8px", fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: 1 }}>Artigos de Suporte ({m.cluster.artigos?.length})</p>
                  <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                    {m.cluster.artigos?.map((a, idx) => (
                      <div key={idx} style={{ padding: "8px 12px", background: "#141414", borderRadius: 8, borderLeft: "3px solid #333" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 3 }}>
                          <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: "#222", color: "#f5c518", fontWeight: "bold" }}>{a.tipo}</span>
                          <span style={{ fontSize: 10, padding: "2px 6px", borderRadius: 4, background: a.kd === "baixo" ? "#0d2b0d" : "#2b1a0d", color: a.kd === "baixo" ? "#4caf50" : "#f5c518" }}>KD {a.kd}</span>
                        </div>
                        <p style={{ margin: "0 0 2px", fontSize: 13, fontWeight: "600", color: "#eee" }}>{a.titulo}</p>
                        <p style={{ margin: 0, fontSize: 11, color: "#777" }}>🔑 {a.keyword} · {a.angulo}</p>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {m.tipo !== "user" && m.tipo !== "cluster" && (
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

      <div style={{ padding: "12px 32px 24px", borderTop: "1px solid #1e1e1e" }}>
        <div style={{ display: "flex", gap: 6, marginBottom: 8 }}>
          <button
            onClick={() => { setModoCluster(false); setModoHub(false); }}
            style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #333", background: !modoCluster && !modoHub ? "#f5c518" : "#1a1a1a", color: !modoCluster && !modoHub ? "#000" : "#888", fontSize: 11, fontWeight: "bold", cursor: "pointer" }}
          >
            URL
          </button>
          <button
            onClick={() => { setModoCluster(true); setModoHub(false); }}
            style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #333", background: modoCluster ? "#f5c518" : "#1a1a1a", color: modoCluster ? "#000" : "#888", fontSize: 11, fontWeight: "bold", cursor: "pointer" }}
          >
            🗂️ Cluster
          </button>
          <button
            onClick={() => { setModoHub(true); setModoCluster(false); }}
            style={{ padding: "5px 12px", borderRadius: 6, border: "1px solid #333", background: modoHub ? "#e23636" : "#1a1a1a", color: modoHub ? "#fff" : "#888", fontSize: 11, fontWeight: "bold", cursor: "pointer" }}
          >
            🌐 Hub
          </button>
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <input
            value={mensagem}
            onChange={(e) => setMensagem(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && (modoHub ? enviarHub() : modoCluster ? enviarCluster() : enviar())}
            placeholder={modoHub ? "Digite o universo: ex: Marvel, DC, Star Wars..." : modoCluster ? "Digite um tópico: ex: Evangelion..." : `Cole uma URL...`}
            style={{ flex: 1, padding: "14px 16px", background: "#141414", border: `1px solid ${modoHub ? "#e23636" : modoCluster ? "#f5c518" : "#2a2a2a"}`, color: "#fff", borderRadius: 10, fontSize: 14, outline: "none" }}
          />
          <button
            onClick={modoHub ? enviarHub : modoCluster ? enviarCluster : enviar}
            disabled={carregando}
            style={{ background: "#f5c518", border: "none", padding: "14px 22px", borderRadius: 10, color: "#000", fontWeight: "bold", cursor: "pointer", fontSize: 14, opacity: carregando ? 0.6 : 1 }}
          >
            {carregando ? "..." : (modoHub ? "Criar Hub" : modoCluster ? "Mapear" : "Enviar")}
          </button>
        </div>
      </div>
    </div>
  );
}