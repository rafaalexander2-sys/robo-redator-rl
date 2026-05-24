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

export default function Trends({ blogId, onSelect }) {
  const [aberto, setAberto] = useState(false);
  const [aba, setAba] = useState("noticias");
  const [noticias, setNoticias] = useState({ mundo: [], brasil: [], fontes: [] });
  const [atualizadoEm, setAtualizadoEm] = useState(null);
  const [carregando, setCarregando] = useState(false);
  const [erroNoticias, setErroNoticias] = useState(null);
  const [fila, setFila] = useState([]);
  const [processandoFila, setProcessandoFila] = useState(null);
  const [autopilot, setAutopilot] = useState({
    ativo: false, intervalMinutos: 60, modo: "fila",
    geos: ["BR"], postsGerados: 0, log: [], naFila: 0, ultimoTrend: null
  });
  const [configBlog, setConfigBlog] = useState(blogId || "rl");
  const [configIntervalo, setConfigIntervalo] = useState(60);
  const [configModo, setConfigModo] = useState("fila");
  const poolRef = useRef(null);

  useEffect(() => { setConfigBlog(blogId || "rl"); }, [blogId]);

  useEffect(() => {
    if (aberto) {
      if (aba === "noticias") buscarNoticias();
      if (aba === "fila") buscarFila();
      buscarStatus();
    }
  }, [aberto, aba, blogId]);

  useEffect(() => {
    if (aberto) {
      poolRef.current = setInterval(() => {
        buscarStatus();
        if (aba === "fila") buscarFila();
      }, 10000);
    } else {
      clearInterval(poolRef.current);
    }
    return () => clearInterval(poolRef.current);
  }, [aberto, aba]);

  async function buscarNoticias(forcar = false) {
    setCarregando(true);
    setErroNoticias(null);
    try {
      const url = `${API}/api/trends?blogId=${blogId || "rl"}&geos=BR${forcar ? "&forcar=1" : ""}`;
      const res = await fetch(url);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setNoticias({ mundo: data.mundo || [], brasil: data.brasil || [], fontes: data.fontes || [] });
      setAtualizadoEm(data.atualizadoEm ? new Date(data.atualizadoEm) : new Date());
      if (!data.mundo?.length && !data.brasil?.length && !data.fontes?.length) setErroNoticias("Nenhuma notícia encontrada.");
    } catch (e) {
      setErroNoticias("Erro ao buscar notícias: " + e.message);
      setNoticias({ mundo: [], brasil: [] });
    }
    setCarregando(false);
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
    } catch {}
  }

  async function ligar() {
    try {
      await fetch(`${API}/api/autopilot/start`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ blogId: configBlog, intervalMinutos: configIntervalo, modo: configModo, geos: ["BR"] })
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
      if (data.sucesso) setFila(f => f.filter(i => i.id !== id));
      else alert("Erro: " + data.erro);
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

  const naFila = autopilot.naFila ?? fila.length;

  return (
    <div style={{ borderBottom: "1px solid #1e1e1e", background: "#0f0f0f" }}>
      {/* Barra colapsável */}
      <div
        style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 20px", cursor: "pointer", userSelect: "none" }}
        onClick={() => setAberto(a => !a)}
      >
        <span style={{ fontSize: 12, fontWeight: "bold", color: "#f5c518", letterSpacing: 1 }}>
          📰 NOTÍCIAS DO NICHO
        </span>

        {!aberto && (noticias.mundo.length > 0 || noticias.brasil.length > 0) && (
          <div style={{ display: "flex", gap: 5, flex: 1, overflow: "hidden" }}>
            {[...noticias.mundo, ...noticias.brasil].slice(0, 4).map((n, i) => (
              <span key={i} style={{
                fontSize: 11, background: "#1a1a0a", border: "1px solid #f5c51840",
                color: "#aaa", padding: "2px 8px", borderRadius: 20, whiteSpace: "nowrap",
                overflow: "hidden", maxWidth: 180, textOverflow: "ellipsis"
              }}>
                {n.titulo.replace(/\s*-\s*[^-]+$/, "")}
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

      {aberto && (
        <div style={{ borderTop: "1px solid #1a1a1a" }}>
          {/* Abas */}
          <div style={{ display: "flex", borderBottom: "1px solid #1a1a1a" }}>
            {[
              { id: "noticias", label: "📈 Em Alta" },
              { id: "fontes", label: blogId === "doramania" ? "📺 TheReviewGeek" : "🎬 Flixlândia" },
              { id: "fila", label: `📥 Fila${naFila > 0 ? ` (${naFila})` : ""}` },
              { id: "config", label: "⚙️ Autopilot" }
            ].map(tab => (
              <button key={tab.id} onClick={() => setAba(tab.id)} style={{
                background: aba === tab.id ? "#141414" : "transparent",
                border: "none",
                borderBottom: aba === tab.id ? "2px solid #f5c518" : "2px solid transparent",
                color: aba === tab.id ? "#f5c518" : "#555",
                padding: "8px 16px", fontSize: 12, fontWeight: "bold", cursor: "pointer"
              }}>
                {tab.label}
              </button>
            ))}
          </div>

          {/* ── Notícias ── */}
          {aba === "noticias" && (
            <div style={{ padding: "12px 20px", maxHeight: 320, overflowY: "auto" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <span style={{ fontSize: 11, color: "#555" }}>
                  {atualizadoEm ? `atualizado às ${atualizadoEm.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })} · cache 30min` : ""}
                </span>
                <button
                  onClick={(e) => { e.stopPropagation(); buscarNoticias(true); }}
                  disabled={carregando}
                  style={{ background: "none", border: "none", color: "#f5c518", cursor: "pointer", fontSize: 11, marginLeft: "auto" }}
                >
                  {carregando ? "buscando..." : "↻ forçar atualização"}
                </button>
              </div>

              {erroNoticias && (
                <div style={{ fontSize: 12, color: "#f44336", marginBottom: 8 }}>{erroNoticias}</div>
              )}

              {[
                { key: "mundo", titulo: "🌎 Notícias do Mundo", cor: "#4fc3f7", items: noticias.mundo },
                { key: "brasil", titulo: "🇧🇷 Notícias do Brasil", cor: "#69f0ae", items: noticias.brasil }
              ].map(({ key, titulo, cor, items }) => items.length > 0 && (
                <div key={key} style={{ marginBottom: 18 }}>
                  <div style={{ fontSize: 11, fontWeight: "bold", color: cor, letterSpacing: 1, marginBottom: 8, paddingBottom: 4, borderBottom: `1px solid ${cor}22` }}>
                    {titulo}
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                    {items.map((n, i) => (
                      <button
                        key={i}
                        onClick={() => onSelect(n.newsUrl)}
                        title={n.titulo}
                        style={{
                          background: "#141414", border: "1px solid #2a2a2a",
                          borderRadius: 8, padding: "8px 12px", cursor: "pointer",
                          textAlign: "left", display: "flex", alignItems: "center", gap: 8
                        }}
                      >
                        <span style={{ flex: 1, fontSize: 12, color: "#ccc", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                          {n.titulo.replace(/\s*-\s*[^-]{0,30}$/, "")}
                        </span>
                        <span style={{ fontSize: 10, color: "#555", flexShrink: 0 }}>{n.label}</span>
                        <span style={{ fontSize: 11, color: "#f5c518", flexShrink: 0 }}>→</span>
                      </button>
                    ))}
                  </div>
                </div>
              ))}

              {noticias.mundo.length === 0 && noticias.brasil.length === 0 && !carregando && !erroNoticias && (
                <p style={{ fontSize: 12, color: "#444" }}>Clique em ↻ atualizar para buscar notícias.</p>
              )}
            </div>
          )}

          {/* ── Flixlândia ── */}
          {aba === "fontes" && (
            <div style={{ padding: "12px 20px", maxHeight: 320, overflowY: "auto" }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 10 }}>
                <span style={{ fontSize: 11, color: "#555" }}>
                  {atualizadoEm ? `atualizado às ${atualizadoEm.toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}` : ""}
                </span>
                <button onClick={(e) => { e.stopPropagation(); buscarNoticias(true); }} disabled={carregando}
                  style={{ background: "none", border: "none", color: "#f5c518", cursor: "pointer", fontSize: 11, marginLeft: "auto" }}>
                  {carregando ? "buscando..." : "↻ atualizar"}
                </button>
              </div>
              {noticias.fontes.length === 0 && !carregando && (
                <p style={{ fontSize: 12, color: "#444" }}>Clique em ↻ atualizar para buscar artigos.</p>
              )}
              <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
                {noticias.fontes.map((n, i) => (
                  <button key={i} onClick={() => onSelect(n.newsUrl)} title={n.titulo}
                    style={{ background: "#141414", border: "1px solid #2a2a2a", borderRadius: 8, padding: "8px 12px", cursor: "pointer", textAlign: "left", display: "flex", alignItems: "center", gap: 8 }}>
                    <span style={{ flex: 1, fontSize: 12, color: "#ccc", whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                      {n.titulo.replace(/\s*-\s*[^-]{0,30}$/, "")}
                    </span>
                    <span style={{ fontSize: 10, color: "#555", flexShrink: 0 }}>{n.label}</span>
                    <span style={{ fontSize: 11, color: "#f5c518", flexShrink: 0 }}>→</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* ── Fila ── */}
          {aba === "fila" && (
            <div style={{ padding: "12px 20px" }}>
              {fila.length === 0 ? (
                <div style={{ fontSize: 13, color: "#444", textAlign: "center", padding: "20px 0" }}>
                  {autopilot.ativo
                    ? "Autopilot ativo — os posts gerados vão aparecer aqui para você aprovar."
                    : "Nenhum post na fila. Ligue o Autopilot na aba ⚙️."}
                </div>
              ) : (
                <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
                  {fila.map(item => (
                    <div key={item.id} style={{
                      background: "#141414", border: "1px solid #2a2a2a",
                      borderRadius: 10, padding: "12px 14px",
                      display: "flex", alignItems: "center", gap: 12
                    }}>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 11, color: "#555", marginBottom: 3, display: "flex", gap: 6, flexWrap: "wrap" }}>
                          <span style={{ color: "#f5c51880" }}>{item.label || item.trend}</span>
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
                      <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                        <button onClick={() => descartar(item.id)} disabled={processandoFila === item.id}
                          style={{ background: "#1a0a0a", border: "1px solid #f4433640", color: "#f44336", padding: "6px 14px", borderRadius: 8, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}>
                          ✕
                        </button>
                        <button onClick={() => aprovar(item.id)} disabled={processandoFila === item.id}
                          style={{ background: "#0a2b0a", border: "1px solid #4caf50", color: "#4caf50", padding: "6px 18px", borderRadius: 8, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}>
                          {processandoFila === item.id ? "..." : "✓ Agendar"}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* ── Config Autopilot ── */}
          {aba === "config" && (
            <div style={{ padding: "14px 20px", display: "flex", flexDirection: "column", gap: 14 }}>
              {autopilot.ativo && (
                <div style={{ background: "#0a2b0a", border: "1px solid #4caf5040", borderRadius: 8, padding: "8px 14px", fontSize: 12, color: "#4caf50" }}>
                  ● Ativo · {autopilot.intervalMinutos}min · {autopilot.modo === "fila" ? "fila de aprovação" : "auto-agendar"} · {autopilot.postsGerados} posts · {naFila} na fila
                  {autopilot.ultimoTrend && ` · último: "${autopilot.ultimoTrend?.substring(0, 50)}"`}
                </div>
              )}

              <div style={{ display: "flex", gap: 20, flexWrap: "wrap" }}>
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

                <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                  <span style={{ fontSize: 11, color: "#666", letterSpacing: 1 }}>INTERVALO</span>
                  <select value={configIntervalo} onChange={e => setConfigIntervalo(Number(e.target.value))} disabled={autopilot.ativo}
                    style={{ background: "#111", border: "1px solid #333", color: "#aaa", padding: "5px 10px", borderRadius: 6, fontSize: 12 }}>
                    {INTERVALOS.map(i => <option key={i.value} value={i.value}>{i.label}</option>)}
                  </select>
                </div>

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
              </div>

              <div>
                {!autopilot.ativo ? (
                  <button onClick={ligar} style={{ background: "#0a2b0a", border: "1px solid #4caf50", color: "#4caf50", padding: "8px 24px", borderRadius: 8, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}>
                    ⚡ Ligar Autopilot
                  </button>
                ) : (
                  <button onClick={desligar} style={{ background: "#2b0a0a", border: "1px solid #f44336", color: "#f44336", padding: "8px 24px", borderRadius: 8, fontSize: 13, fontWeight: "bold", cursor: "pointer" }}>
                    ■ Desligar
                  </button>
                )}
              </div>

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
