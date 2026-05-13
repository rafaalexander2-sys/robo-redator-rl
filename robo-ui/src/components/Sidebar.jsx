import logo from "../assets/logorl.webp";

export default function Sidebar({ onNovo, historico = [], onSelect }) {
  return (
    <div style={{
      width: 220,
      background: "#111",
      padding: 15,
      borderRight: "1px solid #222",
      display: "flex",
      flexDirection: "column",
      gap: 10
    }}>

      <img
        src={logo}
        alt="Recorte Lírico"
        style={{ width: "70%", marginBottom: 10, marginTop: 20 }}
      />

      <button onClick={onNovo} style={btn}>+ Novo comando</button>

      <div style={{ marginTop: 20 }}>
        <p style={{ opacity: 0.4, fontSize: 12, textTransform: "uppercase", letterSpacing: 1, marginBottom: 8 }}>Histórico</p>
        {historico.length === 0 && (
          <p style={{ opacity: 0.3, fontSize: 12 }}>Nenhuma sessão ainda</p>
        )}
        {historico.map(h => (
          <div key={h.id} style={item} title={h.titulo} onClick={() => onSelect && onSelect(h)}>
            {h.titulo.substring(0, 28)}{h.titulo.length > 28 ? "..." : ""}
          </div>
        ))}
      </div>

    </div>
  );
}

const btn = {
  background: "#f5c518",
  border: "none",
  padding: 10,
  borderRadius: 6,
  color: "#000",
  fontWeight: "bold",
  cursor: "pointer"
};

const item = {
  padding: 8,
  borderRadius: 6,
  cursor: "pointer",
  background: "#1a1a1a",
  marginBottom: 6,
  fontSize: 12,
  color: "#ccc"
};