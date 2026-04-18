import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const WP_URL = "https://recortelirico.com.br";
const WP_USER = "rafaalexander";
const WP_PASSWORD = "P2uw 7YTP 6oPa q5Ka cyAY PvYl";
const WP_AUTH = Buffer.from(`${WP_USER}:${WP_PASSWORD}`).toString("base64");
const TMDB_KEY = "fd6c5059c1a2962558985a314ce9a67d";

const CATEGORIAS = {
  filmes: 2141,
  series: 2142,
  dorama: 3157,
  listas: 13
};

const HORARIOS = [
  "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00",
  "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00",
  "22:00", "23:00", "00:00", "01:00", "02:00", "03:00"
];

async function buscarPostsExistentes(termo) {
  try {
    const res = await fetch(`${WP_URL}/wp-json/wp/v2/posts?search=${encodeURIComponent(termo)}&per_page=5&_fields=title,link`);
    const posts = await res.json();
    return posts.map(p => ({ titulo: p.title.rendered, url: p.link }));
  } catch {
    return [];
  }
}

async function buscarImagemTMDb(titulo) {
  try {
    const resFilme = await fetch(
      `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(titulo)}&language=pt-BR`
    );
    const dataFilme = await resFilme.json();
    if (dataFilme.results && dataFilme.results[0]?.backdrop_path) {
      return `https://image.tmdb.org/t/p/w1280${dataFilme.results[0].backdrop_path}`;
    }
    const resSerie = await fetch(
      `https://api.themoviedb.org/3/search/tv?api_key=${TMDB_KEY}&query=${encodeURIComponent(titulo)}&language=pt-BR`
    );
    const dataSerie = await resSerie.json();
    if (dataSerie.results && dataSerie.results[0]?.backdrop_path) {
      return `https://image.tmdb.org/t/p/w1280${dataSerie.results[0].backdrop_path}`;
    }
    return null;
  } catch {
    return null;
  }
}

async function uploadImagemWP(imagemUrl, altText) {
  try {
    const imgRes = await fetch(imagemUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
    const contentType = imgRes.headers.get("content-type") || "image/jpeg";
    const imgBuffer = Buffer.from(await imgRes.arrayBuffer());

    const uploadRes = await fetch(`${WP_URL}/wp-json/wp/v2/media`, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${WP_AUTH}`,
        "Content-Disposition": `attachment; filename=capa-${Date.now()}.jpg`,
        "Content-Type": contentType
      },
      body: imgBuffer
    });

    const data = await uploadRes.json();
    if (data.id) {
      await fetch(`${WP_URL}/wp-json/wp/v2/media/${data.id}`, {
        method: "POST",
        headers: { "Authorization": `Basic ${WP_AUTH}`, "Content-Type": "application/json" },
        body: JSON.stringify({ alt_text: altText || "" })
      });
    }
    return data.id || null;
  } catch {
    return null;
  }
}

async function proximoHorarioDisponivel() {
  try {
    const agora = new Date();
    const hoje = agora.toISOString().split("T")[0];
    const amanha = new Date(agora);
    amanha.setDate(amanha.getDate() + 1);
    const amanhaStr = amanha.toISOString().split("T")[0];

    const res = await fetch(
      `${WP_URL}/wp-json/wp/v2/posts?status=future&per_page=100&_fields=date`,
      { headers: { "Authorization": `Basic ${WP_AUTH}` } }
    );
    const posts = await res.json();
    const horariosUsados = posts.map(p => p.date.substring(0, 16));

    for (const horario of HORARIOS) {
      const [hora, min] = horario.split(":");
      const dataHoje = `${hoje}T${hora}:${min}:00`;
      const dataAmanha = `${amanhaStr}T${hora}:${min}:00`;

      if (!horariosUsados.includes(dataHoje.substring(0, 16)) && new Date(dataHoje) > agora) {
        return dataHoje;
      }
      if (!horariosUsados.includes(dataAmanha.substring(0, 16))) {
        return dataAmanha;
      }
    }

    return null;
  } catch {
    return null;
  }
}

async function prepararPost(req) {
  const { titulo, conteudo, slug, categoria, metaDescription, palavraChave, nomeBusca } = req;
  const categoriaId = CATEGORIAS[categoria?.toLowerCase()] || CATEGORIAS.filmes;
  const conteudoLimpo = conteudo.replace(/<h1[^>]*>.*?<\/h1>/is, "");

  console.log("🖼️ Buscando imagem:", nomeBusca || titulo);
  const imagemUrl = await buscarImagemTMDb(nomeBusca || titulo);
  let mediaId = null;
  if (imagemUrl) {
    mediaId = await uploadImagemWP(imagemUrl, nomeBusca || titulo);
    console.log("✅ Imagem ID:", mediaId);
  }

  return { titulo, conteudoLimpo, slug, categoriaId, metaDescription, palavraChave, mediaId };
}

app.use((req, res, next) => {
  console.log(`📥 ${req.method} ${req.url}`);
  next();
});

app.post("/api/chat", async (req, res) => {
  const { mensagem } = req.body;
  console.log("💬 Mensagem:", mensagem);

  const termoBusca = mensagem.split("/").pop().replace(/-/g, " ").substring(0, 30);
  const postsExistentes = await buscarPostsExistentes(termoBusca);
  const linksInternos = postsExistentes.map(p => `${p.titulo}: ${p.url}`).join(" | ");

  try {
    const response = await fetch("https://api.perplexity.ai/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: "sonar",
        max_tokens: 4000,
        messages: [
          {
            role: "system",
            content: `Você é redator do blog Recorte Lírico, blog brasileiro de entretenimento (filmes, séries, doramas, cultura pop). Tom: descontraído, jovem e opinativo. Leia a URL ou tema e escreva um post em HTML com mínimo 800 palavras em português brasileiro.

REGRAS SEO OBRIGATÓRIAS:
- Escolha uma palavra-chave principal (2-3 palavras)
- titulo: deve conter a palavra-chave, máximo 70 caracteres
- slug: deve conter a palavra-chave, máximo 5 palavras sem acentos com hífens
- metaDescription: deve conter a palavra-chave, máximo 140 caracteres
- html: primeira frase deve conter a palavra-chave naturalmente
- NÃO inclua tag H1 no HTML pois o WordPress já adiciona automaticamente
- Estrutura: introdução direta com palavra-chave, H2 para seções, opinião clara, FAQ com 3 perguntas
- Inclua links externos relevantes
- Links internos disponíveis: ${linksInternos || "nenhum"}

Retorne APENAS JSON válido sem markdown: {"titulo":"máx 70 chars","slug":"slug-curto","categoria":"filmes|series|dorama|listas","metaDescription":"máx 140 chars","palavraChave":"2-3 palavras","nomeBusca":"nome em portugues","html":"..."}`
          },
          { role: "user", content: mensagem }
        ]
      })
    });

    const data = await response.json();
    let resposta = data.choices[0].message.content;
    resposta = resposta.replace(/```json/g, "").replace(/```/g, "").trim();

    try {
      const parsed = JSON.parse(resposta);
      if (parsed.slug) parsed.slug = parsed.slug.split("-").slice(0, 6).join("-");
      if (parsed.titulo?.length > 70) parsed.titulo = parsed.titulo.substring(0, 67) + "...";
      if (parsed.metaDescription?.length > 140) parsed.metaDescription = parsed.metaDescription.substring(0, 137) + "...";
      res.json({ tipo: "post", ...parsed });
    } catch {
      const jsonMatch = resposta.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          res.json({ tipo: "post", ...parsed });
        } catch {
          res.json({ tipo: "texto", html: resposta });
        }
      } else {
        res.json({ tipo: "texto", html: resposta });
      }
    }
  } catch (err) {
    console.log("❌ Erro:", err.message);
    res.status(500).json({ erro: err.message });
  }
});

app.post("/api/publicar", async (req, res) => {
  try {
    const post = await prepararPost(req.body);

    const wpRes = await fetch(`${WP_URL}/wp-json/wp/v2/posts`, {
      method: "POST",
      headers: { "Authorization": `Basic ${WP_AUTH}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        title: post.titulo,
        content: post.conteudoLimpo,
        status: "draft",
        slug: post.slug,
        excerpt: post.metaDescription,
        categories: [post.categoriaId],
        featured_media: post.mediaId || undefined,
        meta: {
          rank_math_focus_keyword: post.palavraChave,
          rank_math_description: post.metaDescription,
          rank_math_title: `${post.titulo} | Recorte Lírico`,
          rank_math_robots: "index follow"
        }
      })
    });

    const data = await wpRes.json();
    if (data.link) {
      console.log("✅ Publicado:", data.link);
      res.json({ sucesso: true, url: data.link });
    } else {
      res.json({ sucesso: false, erro: data.message });
    }
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post("/api/agendar", async (req, res) => {
  try {
    const post = await prepararPost(req.body);
    const dataAgendamento = await proximoHorarioDisponivel();

    if (!dataAgendamento) {
      return res.json({ sucesso: false, erro: "Nenhum horário disponível" });
    }

    console.log("⏰ Agendando para:", dataAgendamento);

    const wpRes = await fetch(`${WP_URL}/wp-json/wp/v2/posts`, {
      method: "POST",
      headers: { "Authorization": `Basic ${WP_AUTH}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        title: post.titulo,
        content: post.conteudoLimpo,
        status: "future",
        date: dataAgendamento,
        slug: post.slug,
        excerpt: post.metaDescription,
        categories: [post.categoriaId],
        featured_media: post.mediaId || undefined,
        meta: {
          rank_math_focus_keyword: post.palavraChave,
          rank_math_description: post.metaDescription,
          rank_math_title: `${post.titulo} | Recorte Lírico`,
          rank_math_robots: "index follow"
        }
      })
    });

    const data = await wpRes.json();
    if (data.link) {
      const dataFormatada = new Date(dataAgendamento).toLocaleString("pt-BR");
      console.log("✅ Agendado para:", dataFormatada);
      res.json({ sucesso: true, url: data.link, agendadoPara: dataFormatada });
    } else {
      res.json({ sucesso: false, erro: data.message });
    }
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get("/api/stats", async (req, res) => {
  try {
    const hoje = new Date().toISOString().split("T")[0];

    const [resPublicados, resAgendados] = await Promise.all([
      fetch(`${WP_URL}/wp-json/wp/v2/posts?status=publish&after=${hoje}T00:00:00&per_page=100&_fields=id`, {
        headers: { "Authorization": `Basic ${WP_AUTH}` }
      }),
      fetch(`${WP_URL}/wp-json/wp/v2/posts?status=future&per_page=100&_fields=date&orderby=date&order=asc`, {
        headers: { "Authorization": `Basic ${WP_AUTH}` }
      })
    ]);

    const publicados = await resPublicados.json();
    const agendados = await resAgendados.json();

    const proximoAgendado = agendados[0]?.date
      ? new Date(agendados[0].date).toLocaleString("pt-BR", { hour: "2-digit", minute: "2-digit", day: "2-digit", month: "2-digit" })
      : "--:--";

    res.json({
      publicadosHoje: Array.isArray(publicados) ? publicados.length : 0,
      naFila: Array.isArray(agendados) ? agendados.length : 0,
      proximaPublicacao: proximoAgendado
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.listen(3001, () => {
  console.log("🚀 Servidor rodando em http://localhost:3001");
});