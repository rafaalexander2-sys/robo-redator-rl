import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import * as cheerio from "cheerio";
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

async function scraparURL(url) {
  try {
    console.log("🔍 Fazendo scraping de:", url);
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
    });
    const html = await res.text();
    const $ = cheerio.load(html);

    // Remove scripts, styles e elementos desnecessários
    $("script, style, nav, footer, header, aside, .ads, .sidebar, .comments").remove();

    // Pega o título
    const titulo = $("h1").first().text().trim() || $("title").text().trim();

    // Pega o conteúdo principal
    let conteudo = "";
    const seletores = ["article", ".post-content", ".entry-content", ".content", "main", ".article-body"];
    
    for (const seletor of seletores) {
      if ($(seletor).length > 0) {
        conteudo = $(seletor).text().trim();
        break;
      }
    }

    if (!conteudo) {
      conteudo = $("body").text().trim();
    }

    // Limpar espaços extras
    conteudo = conteudo.replace(/\s+/g, " ").substring(0, 8000);

    console.log(`✅ Scraped: ${conteudo.length} caracteres`);
    return { titulo, conteudo };
  } catch (err) {
    console.log("❌ Erro no scraping:", err.message);
    return null;
  }
}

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

  // Fazer scraping da URL
  const conteudoOriginal = await scraparURL(mensagem);
  
  const termoBusca = mensagem.split("/").pop().replace(/-/g, " ").substring(0, 30);
  const postsExistentes = await buscarPostsExistentes(termoBusca);
  const linksInternos = postsExistentes.map(p => `${p.titulo}: ${p.url}`).join(" | ");

  const conteudoParaIA = conteudoOriginal 
    ? `TÍTULO ORIGINAL: ${conteudoOriginal.titulo}\n\nCONTEÚDO ORIGINAL:\n${conteudoOriginal.conteudo}`
    : `TEMA: ${mensagem}`;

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
            content: `Você é um redator especialista em SEO para o blog Recorte Lírico (recortelirico.com.br), blog brasileiro de entretenimento com foco em filmes, séries e doramas. Seu objetivo é escrever artigos que ranqueiem nas primeiras posições do Google Brasil.

REGRA ABSOLUTA: Você só pode afirmar fatos que estão explicitamente no conteúdo original fornecido pelo usuário. Se um detalhe não estiver no conteúdo original, não escreva sobre ele. Prefira omitir a inventar.

ETAPA 1 — VERIFICAÇÃO ANTI-ALUCINAÇÃO
Só escreva sobre o que está no conteúdo original. Nunca invente nomes de personagens, atores ou eventos.

ETAPA 2 — IDENTIFIQUE O FORMATO
Escolha um dos formatos baseado no tema:
- FINAL EXPLICADO: para episódios finais ou finales de temporada
- HISTÓRIA REAL: para filmes/séries baseados em fatos reais
- PARECIDO COM X: para listas de recomendação por similaridade
- SPOILER DE PERSONAGEM: para perguntas sobre destino de personagem específico
- MELHORES EPISÓDIOS: para séries longas com muitas temporadas
- ANÁLISE/REVIEW: para estreias e lançamentos

ETAPA 3 — REGRAS SEO OBRIGATÓRIAS
- palavraChave: 2-3 palavras principais da busca
- titulo: contém a palavra-chave, máximo 70 caracteres, sem ponto final
- slug: contém a palavra-chave, máximo 5 palavras sem acentos com hífens
- metaDescription: contém a palavra-chave, entre 130 e 155 caracteres, termina com frase que gera curiosidade

ETAPA 4 — ESTRUTURA DO ARTIGO HTML
NÃO inclua tag H1 pois o WordPress já adiciona o título automaticamente.

Primeiro parágrafo: responde diretamente a pergunta principal sem enrolação.
Segundo parágrafo: contextualiza brevemente para quem não assistiu ainda.
H2 PRINCIPAL: aprofunda o tema com detalhes do conteúdo original. Mínimo 3 parágrafos.
H2 SECUNDÁRIO: responde a segunda dúvida mais comum sobre o mesmo tema.
H2 TERCEIRO: contexto adicional ou curiosidade relevante.
H2 CONCLUSÃO: "Vale a pena?" ou "O que esperar?" com opinião editorial clara.

ETAPA 5 — REGRAS DE ESCRITA
- Português brasileiro informal mas sem gírias excessivas
- Tom: amigo que acabou de assistir e quer contar tudo
- Sem bullet points no meio do texto, use parágrafos
- Mínimo 800 palavras, máximo 1500 palavras
- Proibido usar as palavras: incrível, impactante, surpreendente, fascinante, mergulhar, explorar, aprofundar
- Não comece frases com: "É importante", "Vale ressaltar", "Cabe destacar"
- Use o nome da obra e variações naturais ao longo do texto para SEO

ETAPA 6 — LINKS
Links internos disponíveis: ${linksInternos || "nenhum"}
Inclua 2-3 links externos relevantes (Wikipedia, IMDb, site oficial da plataforma)

Retorne APENAS JSON válido sem markdown: {"titulo":"máx 70 chars","slug":"slug-curto","categoria":"filmes|series|dorama|listas","metaDescription":"130-155 chars","palavraChave":"2-3 palavras","nomeBusca":"nome do filme ou serie em portugues","html":"..."}`
          },
          {
            role: "user",
            content: conteudoParaIA
          }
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
      if (parsed.metaDescription?.length > 155) parsed.metaDescription = parsed.metaDescription.substring(0, 152) + "...";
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