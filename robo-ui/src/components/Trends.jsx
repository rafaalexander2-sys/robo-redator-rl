import { useState, useEffect, useRef } from "react";

const API = import.meta.env.VITE_API_URL || "http://localhost:3001";

const BLOGS = [
  { id: "rl", nome: "Recorte Lírico" },
  { id: "doramania", nome: "Doramania" }
];

const INTERVALOS = [
  { label: "10 min", value: 10 },
  { label: "30 min", value: 30 },
  { label: "1 hora", value: 60 },
  { label: "2 horas", value: 120 },
  { label: "4 horas", value: 240 }
];

const GEOS_OPCOES = [
  { id: "BR", label: "🇧🇷 BR" },
  { id: "US", label: "🇺🇸 EUA" },
  { id: "GB", label: "🇬🇧 UK" },
  { id: "IN", label: "🇮🇳 IN" },
  { id: "AU", label: "🇦🇺 AU" }
];

export default function Trends({ blogId, onSelect }) {
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState("trends"); // "trends" | "fila" | "config"
  const [trends, setTrends] = useState([]);
  const [carregandoTrends, setCarregandoTrends] = useState(false);
  const [fila, setFila] = useState([]);
  const [processandoFila, setProcessandoFila] = useState(null);
  const [autopilot, setAutopilot] = useState({
    ativo: false, intervalMinutos: 60, modo: "fila",
    geos: ["BR", "US"], postsGerados: 0, log: [], naFila: 0, ultimoTrend: null
  });
  const [configBlog, setConfigBlog] = useState(blogId || "rl");
  const [configIntervalo, setConfigIntervalo] = useState(60);
  const [configModo, setConfigModo] = useState("fila");
  const [configGeos, setConfigGeos] = useState(["BR", "US"]);
  const poolRef = useRef(null);

  useEffect(() => { setConfigBlog(blogId || "rl"); }, [blogId]);

  useEffect(() => {
    if (aberto) {
      if (aba === "trends") buscarTrends();
      if (aba === "fila") buscarFila();
      buscarStatus();
    }
  }, [aberto, aba, blogId]);

  useEffect(() => {
    if (aberto) {
      poolRef.current = setInterval(() => {
        buscarStatus();
        if (aba === "fila") buscarFila();
      }, 8000);
    } else {
      clearInterval(poolRef.current);
    }
    return () => clearInterval(poolRef.current);
  }, [aberto, aba]);

  async function buscarTrends() {
    setCarregandoTrends(true);
    try {
      const geos = autopilot.ativo ? autopilot.geos : configGeos;
      const res = await fetch(`${API}/api/trends?blogId=${blogId || "rl"}&geos=${geos.join(",")}`);
      const data = await res.json();
      setTrends(data.trends || []);
    } catch { setTrends([]); }
    setCarregandoTrends(false);
  }

  async function buscarFila() {
    try {
      const res = await fetch(`${API}/api/fila`);
      const data = await res.json();
      setFila(data.fila || []);
    } catch {}
  }

  async function buscarStatus() {
    try {
      const res = await fetch(`${API}/api/autopilot/status`);
      const data = await res.json();
      setAutopilot(data);
      setFila(prev => prev); // mantém fila local até próximo poll
    } catch {}
  }

  async function ligar() {
    try {
      await fetch(`${API}/api/autopilot/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blogId: configBlog, intervalMinutos: configIntervalo, modo: configModo, geos: configGeos })
      });
      await buscarStatus();
    } catch {}
  }

  async function desligar() {
    try {
      await fetch(`${API}/api/autopilot/stop`, { method: "POST" });
      await buscarStatus();
    } catch {}
  }

  async function aprovar(id) {
    setProcessandoFila(id);
    try {
      const res = await fetch(`${API}/api/fila/${id}/aprovar`, { method: "POST" });
      const data = await res.json();
      if (data.sucesso) {
        setFila(f => f.filter(i => i.id !== id));
      } else {
        alert("Erro: " + data.erro);
      }
    } catch { alert("Erro ao aprovar."); }
    setProcessandoFila(null);
  }

  async function descartar(id) {
    setProcessandoFila(id);
    try {
      await fetch(`${API}/api/fila/${id}/descartar`, { method: "POST" });
      setFila(f => f.filter(i => i.id !== id));
    } catch {}
    setProcessandoFila(null);
  }

  function toggleGeo(geo) {
    if (autopilot.ativo) return;
    setConfigGeos(prev =>
      prev.includes(geo) ? (prev.length > 1 ? prev.filter(g => g !== geo) : prev) : [...prev, geo]
    );
  }

  const relevantes = trends.filter(t => t.relevante);
  const irrelevantes = trends.filter(t => !t.relevante);
  const naFila = autopilot.naFila ?? fila.length;

  return (
    <div style={{ borderBottom: "1px solid #1e1e1e", background: "#0f0f0f" }}>
      {/* ── Barra colapsável ── */}
      <div
        style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 20px", cursor: "pointer", userSelect: "none" }}
        onClick={() => setAberto(a => !a)}
      >
        <span style={{ fontSize: 12, fontWeight: "bold", color: "#f5c518", letterSpacing: 1 }}>🔥 TRENDS</span>

        {!aberto && relevantes.length > 0 && (
          <div style={{ display: "flex", gap: 5, flex: 1, overflow: "hidden" }}>
            {relevantes.slice(0, 5).map((t, i) => (
              <span key={i} style={{ fontSize: 11, background: "#1a1a0a", border: "1px solid #f5c51850", color: "#f5c518", padding: "2px 8px", borderRadius: 20, whiteSpace: "nowrap" }}>
                {t.titulo}
              </span>
            ))}
          </div>
        )}

        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
          {naFila > 0 && (
            <span style={{ fontSize: 11, background: "#1a0a2b", border: "1px solid #9c27b060", color: "#ce93d8", padding: "2px 10px", borderRadius: 20, fontWeight: "bold" }}>
              📥 {naFila} na fila
            </span>
          )}
          {autopilot.ativo && (
            <span style={{ fontSize: 11, background: "#0a2b0a", border: "1px solid #4caf5060", color: "#4caf50", padding: "2px 8px", borderRadius: 20 }}>
              ⚡ AUTO
            </span>
          )}
          <span style={{ fontSize: 11, color: "#444" }}>{aberto ? "▴" : "▾"}</span>
        </div>
      </div>

      {/* ── Painel expandido ── */}
      {aberto && (
        <div style={{ borderTop: "1px solid #1a1a1a" }}>
          {/* Abas */}
          <div style={{ display: "flex", borderBottom: "1px solid #1a1a1a" }}>
            {[
              { id: "trends", label: "🔥 Trends" },
              { id: "fila", label: `📥 Fila${naFila > 0 ? ` (${naFila})` : ""}` },
              { id: "config", label: "⚙️ Autopilot" }
            ].map(tab => (
              <button
                key={tab.id}
                onClick={() => setAba(tab.id)}
                style={{
                  background: aba === tab.id ? "#141414" : "transparent",
                  border: "none",
                  borderBottom: aba === tab.id ? "2px solid #f5c518" : "2px solid transparent",
                  color: aba === tab.id ? "#f5c518" : "#555",
                  padding: "8px 16px",
                  fontSize: 12,
                  fontWeight: "bold",
                  cursor: "pointer"
                }}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* ── Aba: Trends ── */}
          {aba === "trends" && (
            <div style={{ padding: "12px 20px" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10, flexWrap: "wrap" }}>
                <span style={{ fontSize: 11, color: "#666" }}>Países:</span>
                {GEOS_OPCOES.map(g => (
                  <button
                    key={g.id}
                    onClick={(e) => { e.stopPropagation(); toggleGeo(g.id); }}
                    style={{
                      background: configGeos.includes(g.id) ? "#1a1a0a" : "#111",
                      border: `1px solid ${configGeos.includes(g.id) ? "#f5c518" : "#333"}`,
                      color: configGeos.includes(g.id) ? "#f5c518" : "#444",
                      padding: "3px 10px", borderRadius: 20, fontSize: 11, cursor: "pointer"
                    }}
                  >
                    {g.label}
                  </button>
                ))}
                <button
                  onClick={(e) => { e.stopPropagation(); buscarTrends(); }}
                  disabled={carregandoTrends}
                  style={{ background: "none", border: "none", color: "#555", cursor: "pointer", fontSize: 11, marginLeft: "auto" }}
                >
                  {carregandoTrends ? "buscando..." : "↻ atualizar"}
                </button>
              </div>

              {/* Relevantes */}
              {relevantes.length > 0 && (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 10, color: "#666", letterSpacing: 1, marginBottom: 6 }}>
                    RELEVANTES PARA O NICHO ({relevantes.length})
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                    {relevantes.map((t, i) => (
                      <button
                        key={i}
                        onClick={() => t.newsUrl && onSelect(t.newsUrl)}
                        disabled={!t.newsUrl}
                        title={t.newsTitle || t.titulo}
                        style={{
                          background: "#1a1a0a", border: "1px solid #f5c518",
                          borderRadius: 20, padding: "5px 14px", cursor: t.newsUrl ? "pointer" : "default",
                          display: "flex", gap: 6, alignItems: "center"
                        }}
                      >
                        <span style={{ fontSize: 12, fontWeight: "bold", color: "#f5c518" }}>{t.titulo}</span>
                        <span style={{ fontSize: 10, color: "#888" }}>{t.trafico}</span>
                        {t.geo !== "BR" && <span style={{ fontSize: 9, color: "#555" }}>{t.geo}</span>}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {relevantes.length === 0 && !carregandoTrends && (
                <p style={{ fontSize: 12, color: "#444", margin: "8px 0" }}>
                  Nenhum trend de cinema/séries/doramas/livros agora. Tente incluir mais países.
                </p>
              )}

              {/* Outros */}
              {irrelevantes.length > 0 && (
                <details>
                  <summary style={{ fontSize: 11, color: "#444", cursor: "pointer" }}>
                    Fora do nicho ({irrelevantes.length}) — clique pra ver
                  </summary>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
                    {irrelevantes.map((t, i) => (
                      <button
                        key={i}
                        onClick={() => t.newsUrl && onSelect(t.newsUrl)}
                        disabled={!t.newsUrl}
                        style={{
                          background: "#111", border: "1px solid #2a2a2a",
                          borderRadius: 20, padding: "3px 10px", cursor: t.newsUrl ? "pointer" : "default",
                          display: "flex", gap: 4, alignItems: "center", opacity: 0.6
                        }}
                      >
                        <span style={{ fontSize: 11, color: "#555" }}>{t.titulo}</span>
                        {t.geo !== "BR" && <span style={{ fontSize: 9, color: "#444" }}>{t.geo}</span>}
                      </button>
                    ))}
                  </div>
                </details>
              )}
            </div>
          )}

          {/* ── Aba: Fila de aprovação ── */}
          {aba === "fila" && (
            <div style={{ padding: "12px 20px" }}>
              {fila.length === 0 ? (
                <div style={{ fontSize: 13, color: "#444", textAlign: "center", padding: "20px 0" }}>
                  {autopilot.ativo
                    ? "O autopilot está rodando e vai trazer posts aqui para você aprovar."
                    : "Nenhum post na fila. Ligue o Autopilot na aba ⚙️."}
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {fila.map(item => (
                    <div
                      key={item.id}
                      style={{ background: "#141414", border: "1px solid #2a2a2a", borderRadius: 10, padding: "12px 14px", display: "flex", alignItems: "center", gap: 12 }}
                    >
                      {/* Info */}
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 11, color: "#666", marginBottom: 3, display: "flex", gap: 8, flexWrap: "wrap" }}>
                          <span style={{ color: "#f5c51880" }}>🔥 {item.trend}</span>
                          <span>{item.trendGeo}</span>
                          <span>·</span>
                          <span>{BLOGS.find(b => b.id === item.blogId)?.nome}</span>
                          <span>·</span>
                          <span>{item.categoria}</span>
                          <span>·</span>
                          <span style={{ color: "#f5c518" }}>{item.palavraChave}</span>
                        </div>
                        <div style={{ fontSize: 14, fontWeight: "bold", color: "#eee", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {item.titulo}
                        </div>
                        <div style={{ fontSize: 11, color: "#555", marginTop: 2, whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {item.metaDescription}
                        </div>
                      </div>

                      {/* Ações */}
                      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                        <button
                          onClick={() => descartar(item.id)}
                          disabled={processandoFila === item.id}
                          style={{ background: "#1a0a0a", border: "1px solid #f4433640", color: "#f44336", padding: "6px 14px", borderRadius: 8, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}
                        >
                          ✕
                        </button>
                        <button
                          onClick={() => aprovar(item.id)}
                          disabled={processandoFila === item.id}
                          style={{ background: "#0a2b0a", border: "1px solid #4caf50", color: "#4caf50", padding: "6px 18px", borderRadius: 8, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}
                        >
                          {processandoFila === item.id ? "..." : "✓ Agendar"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Aba: Config autopilot ── */}
          {aba === "config" && (
            <div style={{ padding: "14px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
              {/* Status */}
              {autopilot.ativo && (
                <div style={{ background: "#0a2b0a", border: "1px solid #4caf5040", borderRadius: 8, padding: "8px 14px", fontSize: 12, color: "#4caf50" }}>
                  ● Autopilot ativo · {autopilot.intervalMinutos}min · modo: {autopilot.modo === "fila" ? "fila de aprovação" : "auto-agendar"} · {autopilot.postsGerados} posts · {naFila} na fila
                  {autopilot.ultimoTrend && ` · último: "${autopilot.ultimoTrend}"`}
                </div>
              )}

              <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
                {/* Blog */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontSize: 11, color: "#666", letterSpacing: 1 }}>BLOG</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    {BLOGS.map(b => (
                      <button key={b.id} onClick={() => !autopilot.ativo && setConfigBlog(b.id)}
                        style={{ background: configBlog === b.id ? "#1a1a0a" : "#111", border: `1px solid ${configBlog === b.id ? "#f5c518" : "#333"}`, color: configBlog === b.id ? "#f5c518" : "#555", padding: "5px 12px", borderRadius: 6, fontSize: 12, cursor: autopilot.ativo ? "default" : "pointer", fontWeight: configBlog === b.id ? "bold" : "normal" }}>
                        {b.nome}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Intervalo */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontSize: 11, color: "#666", letterSpacing: 1 }}>INTERVALO</span>
                  <select value={configIntervalo} onChange={e => setConfigIntervalo(Number(e.target.value))} disabled={autopilot.ativo}
                    style={{ background: "#111", border: "1px solid #333", color: "#aaa", padding: "5px 10px", borderRadius: 6, fontSize: 12 }}>
                    {INTERVALOS.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
                  </select>
                </div>

                {/* Modo */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontSize: 11, color: "#666", letterSpacing: 1 }}>MODO</span>
                  <div style={{ display: "flex", gap: 6 }}>
                    {[{ id: "fila", label: "📥 Fila" }, { id: "auto", label: "⚡ Auto" }].map(m => (
                      <button key={m.id} onClick={() => !autopilot.ativo && setConfigModo(m.id)}
                        style={{ background: configModo === m.id ? "#1a1a0a" : "#111", border: `1px solid ${configModo === m.id ? "#f5c518" : "#333"}`, color: configModo === m.id ? "#f5c518" : "#555", padding: "5px 12px", borderRadius: 6, fontSize: 12, cursor: autopilot.ativo ? "default" : "pointer" }}>
                        {m.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Países */}
                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontSize: 11, color: "#666", letterSpacing: 1 }}>PAÍSES</span>
                  <div style={{ display: "flex", gap: 5 }}>
                    {GEOS_OPCOES.map(g => (
                      <button key={g.id}
                        onClick={() => { if (!autopilot.ativo) setConfigGeos(prev => prev.includes(g.id) ? (prev.length > 1 ? prev.filter(x => x !== g.id) : prev) : [...prev, g.id]); }}
                        style={{ background: configGeos.includes(g.id) ? "#1a1a0a" : "#111", border: `1px solid ${configGeos.includes(g.id) ? "#f5c518" : "#333"}`, color: configGeos.includes(g.id) ? "#f5c518" : "#444", padding: "5px 10px", borderRadius: 6, fontSize: 11, cursor: autopilot.ativo ? "default" : "pointer" }}>
                        {g.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Botão ligar/desligar */}
              <div>
                {!autopilot.ativo ? (
                  <button onClick={ligar}
                    style={{ background: "#0a2b0a", border: "1px solid #4caf50", color: "#4caf50", padding: "8px 24px", borderRadius: 8, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}>
                    ⚡ Ligar Autopilot
                  </button>
                ) : (
                  <button onClick={desligar}
                    style={{ background: "#2b0a0a", border: "1px solid #f44336", color: "#f44336", padding: "8px 24px", borderRadius: 8, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}>
                    ■ Desligar
                  </button>
                )}
              </div>

              {/* Log */}
              {autopilot.log?.length > 0 && (
                <div>
                  <div style={{ fontSize: 10, color: "#555", letterSpacing: 1, marginBottom: 4 }}>LOG</div>
                  <div style={{ maxHeight: 90, overflowY: "auto", background: "#0a0a0a", borderRadius: 6, padding: "8px 10px" }}>
                    {autopilot.log.map((line, i) => (
                      <div key={i} style={{ fontSize: 11, color: i === 0 ? "#aaa" : "#444", fontFamily: "monospace", lineHeight: 1.6 }}>{line}</div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
