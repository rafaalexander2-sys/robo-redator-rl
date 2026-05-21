import { useState, useEffect } from "react";

const API = import.meta.env.VITE_API_URL || 'http://localhost:3001';

export default function Dashboard({ blogId, modeloUsado }) {
  const [stats, setStats] = useState({
    publicadosHoje: 0,
    naFila: 0,
    proximaPublicacao: "--:--",
    blogNome: ""
  });

  useEffect(() => {
    buscarStats();
    const interval = setInterval(buscarStats, 30000);
    return () => clearInterval(interval);
  }, [blogId]);

  async function buscarStats() {
    try {
      const res = await fetch(`${API}/api/stats?blogId=${blogId || "rl"}`);
      const data = await res.json();
      setStats(data);
    } catch {}
  }

  return (
    <div style={{
      background: "#111",
      borderBottom: "1px solid #222",
      padding: "30px 20px 20px",
      display: "flex",
      gap: 30,
      alignItems: "center"
    }}>
      <div style={card}>
        <span style={label}>Publicados hoje</span>
        <span style={valor}>{stats.publicadosHoje}</span>
      </div>
      <div style={card}>
        <span style={label}>Na fila</span>
        <span style={valor}>{stats.naFila}</span>
      </div>
      <div style={card}>
        <span style={label}>Próxima publicação</span>
        <span style={valor}>{stats.proximaPublicacao}</span>
      </div>
      <div style={card}>
        <span style={label}>Modelo</span>
        <span style={{...valor, fontSize: 14}}>{modeloUsado || "—"}</span>
      </div>
    </div>
  );
}

const card = { display: "flex", flexDirection: "column", gap: 4 };
const label = { fontSize: 11, color: "#888", textTransform: "uppercase", letterSpacing: 1 };
const valor = { fontSize: 20, fontWeight: "bold", color: "#f5c518" };