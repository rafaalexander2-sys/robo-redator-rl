import { useState } from "react";
import Sidebar from "./components/Sidebar";
import Chat from "./components/Chat";
import Dashboard from "./components/Dashboard";

function App() {
  const [chatKey, setChatKey] = useState(0);
  const [historico, setHistorico] = useState([]);
  const [blogId, setBlogId] = useState("rl");

  function novaConversa() {
    setChatKey(k => k + 1);
  }

  function adicionarHistorico(titulo) {
    setHistorico(h => [{ titulo, id: Date.now() }, ...h].slice(0, 20));
  }

  return (
    <div style={{ display: "flex", height: "100vh", background: "#0d0d0d", color: "#fff", fontFamily: "sans-serif", overflow: "hidden" }}>
      <Sidebar onNovo={novaConversa} historico={historico} />
      <div style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0, overflow: "hidden" }}>
        <Dashboard blogId={blogId} />
        <Chat key={chatKey} onPostGerado={adicionarHistorico} blogId={blogId} onBlogChange={setBlogId} />
      </div>
    </div>
  );
}

export default App;