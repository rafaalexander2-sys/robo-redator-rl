import { useState, useEffect } from "react";
import Sidebar from "./components/Sidebar";
import Chat from "./components/Chat";
import Dashboard from "./components/Dashboard";
import Trends from "./components/Trends";

function App() {
  const [chatKey, setChatKey] = useState(0);
  const [historico, setHistorico] = useState(() => {
    try { return JSON.parse(localStorage.getItem("robo_historico") || "[]"); } catch { return []; }
  });
  const [blogId, setBlogId] = useState("rl");
  const [sessaoAtiva, setSessaoAtiva] = useState(null);
  const [trendUrl, setTrendUrl] = useState(null);
  const [modeloUsado, setModeloUsado] = useState(null);

  useEffect(() => {
    localStorage.setItem("robo_historico", JSON.stringify(historico));
  }, [historico]);

  function novaConversa() {
    setSessaoAtiva(null);
    setChatKey(k => k + 1);
  }

  function adicionarHistorico(titulo, id, mensagens) {
    const entrada = { titulo, id, blogId };
    setHistorico(h => [entrada, ...h.filter(x => x.id !== id)].slice(0, 30));
    try { localStorage.setItem(`robo_sessao_${id}`, JSON.stringify(mensagens)); } catch {}
  }

  function abrirSessao(item) {
    try {
      const mensagens = JSON.parse(localStorage.getItem(`robo_sessao_${item.id}`) || "[]");
      setSessaoAtiva({ id: item.id, mensagens, blogId: item.blogId || "rl" });
      setBlogId(item.blogId || "rl");
      setChatKey(item.id);
    } catch {}
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#0d0d0d", color: "#fff", fontFamily: "sans-serif", overflow: "hidden" }}>
      <Sidebar onNovo={novaConversa} historico={historico} onSelect={abrirSessao} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
        <Dashboard blogId={blogId} modeloUsado={modeloUsado} />
        <Trends blogId={blogId} onSelect={(url) => { setTrendUrl(url); novaConversa(); }} />
        <Chat key={chatKey} onPostGerado={adicionarHistorico} blogId={blogId} onBlogChange={setBlogId} sessaoInicial={sessaoAtiva} trendUrl={trendUrl} onTrendUrlUsed={() => setTrendUrl(null)} onModeloUsado={setModeloUsado} />
      </div>
    </div>
  );
}

export default App;