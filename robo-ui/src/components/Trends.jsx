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
  { label: "3 horas", value: 180 }
];

export default function Trends({ blogId, onSelect }) {
  const [aberto, setAberto] = useState(false);
  const [trends, setTrends] = useState([]);
  const [carregando, setCarregando] = useState(false);
  const [autopilot, setAutopilot] = useState({ ativo: false, intervalMinutos: 60, postsGerados: 0, log: [], ultimoTrend: null });
  const [intervaloSelecionado, setIntervaloSelecionado] = useState(60);
  const [blogAutopilot, setBlogAutopilot] = useState(blogId || "rl");
  const poolingRef = useRef(null);

  useEffect(() => {
    setBlogAutopilot(blogId || "rl");
  }, [blogId]);

  useEffect(() => {
    if (aberto) {
      buscarTrends();
      buscarStatus();
    }
  }, [aberto, blogId]);

  useEffect(() => {
    if (aberto) {
      poolingRef.current = setInterval(buscarStatus, 10000);
    } else {
      clearInterval(poolingRef.current);
    }
    return () => clearInterval(poolingRef.current);
  }, [aberto]);

  async function buscarTrends() {
    setCarregando(true);
    try {
      const res = await fetch(`${API}/api/trends?geo=BR&blogId=${blogId || "rl"}`);
      const data = await res.json();
      setTrends(data.trends || []);
    } catch {
      setTrends([]);
    }
    setCarregando(false);
  }

  async function buscarStatus() {
    try {
      const res = await fetch(`${API}/api/autopilot/status`);
      const data = await res.json();
      setAutopilot(data);
    } catch {}
  }

  async function ligarAutopilot() {
    try {
      await fetch(`${API}/api/autopilot/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blogId: blogAutopilot, intervalMinutos: intervaloSelecionado })
      });
      await buscarStatus();
    } catch {}
  }

  async function desligarAutopilot() {
    try {
      await fetch(`${API}/api/autopilot/stop`, { method: "POST" });
      await buscarStatus();
    } catch {}
  }

  const relevantes = trends.filter(t => t.relevante);
  const irrelevantes = trends.filter(t => !t.relevante);

  return (
    <div style={{ borderBottom: "1px solid #1e1e1e", background: "#0f0f0f" }}>
      {/* Header bar */}
      <div
        style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 20px", cursor: "pointer", userSelect: "none" }}
        onClick={() => setAberto(a => !a)}
      >
        <span style={{ fontSize: 13, fontWeight: "bold", color: "#f5c518", letterSpacing: 1 }}>
          🔥 TRENDS AGORA
        </span>
        {!aberto && relevantes.length > 0 && (
          <div style={{ display: "flex", gap: 6, flex: 1, overflow: "hidden" }}>
            {relevantes.slice(0, 4).map((t, i) => (
              <span key={i} style={{ fontSize: 11, background: "#1a1a0a", border: "1px solid #f5c51840", color: "#f5c518", padding: "2px 8px", borderRadius: 20, whiteSpace: "nowrap" }}>
                {t.titulo}
              </span>
            ))}
            {relevantes.length > 4 && (
              <span style={{ fontSize: 11, color: "#555" }}>+{relevantes.length - 4}</span>
            )}
          </div>
        )}
        <div style={{ marginLeft: "auto", display: "flex", alignItems: "center", gap: 8 }}>
          {autopilot.ativo && (
            <span style={{ fontSize: 11, background: "#0a2b0a", border: "1px solid #4caf5060", color: "#4caf50", padding: "2px 8px", borderRadius: 20 }}>
              ⚡ AUTO ON — {autopilot.postsGerados} posts
            </span>
          )}
          <span style={{ fontSize: 12, color: "#555" }}>{aberto ? "▴" : "▾"}</span>
        </div>
      </div>

      {/* Expanded panel */}
      {aberto && (
        <div style={{ padding: "0 20px 16px" }}>
          {/* Trends relevantes */}
          <div style={{ marginBottom: 10 }}>
            <div style={{ fontSize: 11, color: "#888", marginBottom: 6, display: "flex", alignItems: "center", gap: 8 }}>
              <span>RELEVANTES PARA O NICHO ({relevantes.length})</span>
              <button
                onClick={(e) => { e.stopPropagation(); buscarTrends(); }}
                disabled={carregando}
                style={{ background: "none", border: "none", color: "#555", cursor: "pointer", fontSize: 11, padding: 0 }}
              >
                {carregando ? "atualizando..." : "↻ atualizar"}
              </button>
            </div>
            {relevantes.length === 0 && !carregando && (
              <span style={{ fontSize: 12, color: "#444" }}>Nenhum trend de cinema/séries/doramas/livros agora.</span>
            )}
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {relevantes.map((t, i) => (
                <button
                  key={i}
                  onClick={() => t.newsUrl && onSelect(t.newsUrl)}
                  disabled={!t.newsUrl}
                  title={t.newsTitle || t.titulo}
                  style={{
                    background: "#1a1a0a",
                    border: "1px solid #f5c518",
                    borderRadius: 20,
                    padding: "5px 12px",
                    cursor: t.newsUrl ? "pointer" : "default",
                    display: "flex",
                    gap: 6,
                    alignItems: "center",
                    opacity: t.newsUrl ? 1 : 0.5
                  }}
                >
                  <span style={{ fontSize: 12, fontWeight: "bold", color: "#f5c518" }}>{t.titulo}</span>
                  {t.trafico && <span style={{ fontSize: 10, color: "#888" }}>{t.trafico}</span>}
                </button>
              ))}
            </div>
          </div>

          {/* Trends irrelevantes (collapsed) */}
          {irrelevantes.length > 0 && (
            <details style={{ marginBottom: 12 }}>
              <summary style={{ fontSize: 11, color: "#444", cursor: "pointer", userSelect: "none" }}>
                Outros trends fora do nicho ({irrelevantes.length})
              </summary>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 4, marginTop: 6 }}>
                {irrelevantes.map((t, i) => (
                  <button
                    key={i}
                    onClick={() => t.newsUrl && onSelect(t.newsUrl)}
                    disabled={!t.newsUrl}
                    title={t.newsTitle || t.titulo}
                    style={{
                      background: "#111",
                      border: "1px solid #333",
                      borderRadius: 20,
                      padding: "3px 10px",
                      cursor: t.newsUrl ? "pointer" : "default",
                      display: "flex",
                      gap: 5,
                      alignItems: "center",
                      opacity: t.newsUrl ? 0.7 : 0.4
                    }}
                  >
                    <span style={{ fontSize: 11, color: "#666" }}>{t.titulo}</span>
                    {t.trafico && <span style={{ fontSize: 10, color: "#444" }}>{t.trafico}</span>}
                  </button>
                ))}
              </div>
            </details>
          )}

          {/* Autopilot controls */}
          <div style={{ borderTop: "1px solid #1e1e1e", paddingTop: 12, display: "flex", alignItems: "flex-start", gap: 16, flexWrap: "wrap" }}>
            <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
              <span style={{ fontSize: 11, color: "#888", letterSpacing: 1 }}>AUTOPILOT</span>
              <div style={{ display: "flex", gap: 6, alignItems: "center", flexWrap: "wrap" }}>
                {/* Blog selector */}
                {BLOGS.map(b => (
                  <button
                    key={b.id}
                    onClick={() => setBlogAutopilot(b.id)}
                    disabled={autopilot.ativo}
                    style={{
                      background: blogAutopilot === b.id ? "#1a1a0a" : "#111",
                      border: `1px solid ${blogAutopilot === b.id ? "#f5c518" : "#333"}`,
                      color: blogAutopilot === b.id ? "#f5c518" : "#555",
                      padding: "4px 10px",
                      borderRadius: 6,
                      fontSize: 11,
                      cursor: autopilot.ativo ? "default" : "pointer",
                      fontWeight: blogAutopilot === b.id ? "bold" : "normal"
                    }}
                  >
                    {b.nome}
                  </button>
                ))}

                {/* Interval selector */}
                <select
                  value={intervaloSelecionado}
                  onChange={e => setIntervaloSelecionado(Number(e.target.value))}
                  disabled={autopilot.ativo}
                  style={{ background: "#111", border: "1px solid #333", color: "#888", padding: "4px 8px", borderRadius: 6, fontSize: 11, cursor: autopilot.ativo ? "default" : "pointer" }}
                >
                  {INTERVALOS.map(i => (
                    <option key={i.value} value={i.value}>{i.label}</option>
                  ))}
                </select>

                {/* Toggle */}
                {!autopilot.ativo ? (
                  <button
                    onClick={ligarAutopilot}
                    style={{ background: "#0a2b0a", border: "1px solid #4caf50", color: "#4caf50", padding: "4px 14px", borderRadius: 6, fontSize: 12, fontWeight: "bold", cursor: "pointer" }}
                  >
                    ⚡ Ligar
                  </button>
                ) : (
                  <button
                    onClick={desligarAutopilot}
                    style={{ background: "#2b0a0a", border: "1px solid #f44336", color: "#f44336", padding: "4px 14px", borderRadius: 6, fontSize: 12, fontWeight: "bold", cursor: "pointer" }}
                  >
                    ■ Desligar
                  </button>
                )}

                {autopilot.ativo && (
                  <span style={{ fontSize: 11, color: "#4caf50" }}>
                    ● Ativo | {autopilot.intervalMinutos}min | {autopilot.postsGerados} posts gerados
                    {autopilot.ultimoTrend && ` | último: "${autopilot.ultimoTrend}"`}
                  </span>
                )}
              </div>
            </div>

            {/* Log */}
            {autopilot.log?.length > 0 && (
              <div style={{ flex: 1, minWidth: 200 }}>
                <span style={{ fontSize: 11, color: "#888", letterSpacing: 1 }}>LOG</span>
                <div style={{ marginTop: 4, maxHeight: 80, overflowY: "auto" }}>
                  {autopilot.log.slice(0, 5).map((line, i) => (
                    <div key={i} style={{ fontSize: 11, color: i === 0 ? "#aaa" : "#555", fontFamily: "monospace" }}>{line}</div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
