import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import * as cheerio from "cheerio";
import dotenv from "dotenv";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());

const TMDB_KEY = "fd6c5059c1a2962558985a314ce9a67d";

const BLOGS = {
  rl: {
    nome: "Recorte Lírico",
    url: "https://recortelirico.com.br",
    user: "rafaalexander",
    password: "P2uw 7YTP 6oPa q5Ka cyAY PvYl",
    categorias: {
      filmes: 2141,
      series: 2142,
      dorama: 3157,
      listas: 13
    },
    prompt: "blog brasileiro de entretenimento com foco em filmes, séries e doramas"
  },
  doramania: {
    nome: "Doramania",
    url: "https://doramania.com.br",
    user: "Rafael Alexander Barbosa",
    password: "bf6K Tw5m 1Ad9 V3f2 XktI wBP8",
    categorias: {
      "drama chinese": 6,
      "drama coreano": 345,
      "drama japones": 347,
      lancamentos: 343,
      listas: 348,
      noticias: 344
    },
    prompt: "blog brasileiro especializado em doramas coreanos, chineses e japoneses"
  }
};

const HORARIOS = [
  "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00",
  "15:00", "16:00", "17:00", "18:00", "19:00", "20:00", "21:00",
  "22:00", "23:00", "00:00", "01:00", "02:00", "03:00"
];

function getBlog(blogId) {
  const blog = BLOGS[blogId] || BLOGS.rl;
  const auth = Buffer.from(`${blog.user}:${blog.password}`).toString("base64");
  return { ...blog, auth };
}

function getCategoriaId(blog, categoria) {
  const cats = blog.categorias;
  const key = categoria?.toLowerCase();
  return cats[key] || Object.values(cats)[0];
}

async function scraparURL(url) {
  try {
    console.log("🔍 Scraping:", url);
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
    });
    const html = await res.text();
    const $ = cheerio.load(html);

    $("script, style, nav, footer, header, aside, .ads, .sidebar, .comments").remove();

    const titulo = $("h1").first().text().trim() || $("title").text().trim();
    let conteudo = "";
    const seletores = ["article", ".post-content", ".entry-content", ".content", "main", ".article-body"];

    for (const seletor of seletores) {
      if ($(seletor).length > 0) {
        conteudo = $(seletor).text().trim();
        break;
      }
    }

    if (!conteudo) conteudo = $("body").text().trim();
    conteudo = conteudo.replace(/\s+/g, " ").substring(0, 8000);

    if (
      conteudo.length < 500 ||
      conteudo.includes("Just a moment") ||
      conteudo.includes("Enable JavaScript") ||
      conteudo.includes("Checking your browser")
    ) {
      console.log("⚠️ Site bloqueado pelo Cloudflare");
      return { bloqueado: true };
    }

    console.log(`✅ Scraped: ${conteudo.length} chars`);
    return { titulo, conteudo };
  } catch (err) {
    console.log("❌ Scraping error:", err.message);
    return null;
  }
}

async function buscarPostsExistentes(blog, termo) {
  try {
    const res = await fetch(`${blog.url}/wp-json/wp/v2/posts?search=${encodeURIComponent(termo)}&per_page=5&_fields=title,link`);
    const posts = await res.json();
    return posts.map(p => ({ titulo: p.title.rendered, url: p.link }));
  } catch {
    return [];
  }
}

async function buscarImagemTMDb(titulo) {
  try {
    const linguas = ["pt-BR", "en-US"];
    const nomeSimples = titulo.split(" ").slice(0, 3).join(" ");

    for (const lingua of linguas) {
      const resFilme = await fetch(
        `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(nomeSimples)}&language=${lingua}`
      );
      const dataFilme = await resFilme.json();
      if (dataFilme.results?.[0]?.backdrop_path) {
        console.log(`✅ Imagem filme (${lingua}):`, dataFilme.results[0].title);
        return `https://image.tmdb.org/t/p/w1280${dataFilme.results[0].backdrop_path}`;
      }

      const resSerie = await fetch(
        `https://api.themoviedb.org/3/search/tv?api_key=${TMDB_KEY}&query=${encodeURIComponent(nomeSimples)}&language=${lingua}`
      );
      const dataSerie = await resSerie.json();
      if (dataSerie.results?.[0]?.backdrop_path) {
        console.log(`✅ Imagem série (${lingua}):`, dataSerie.results[0].name);
        return `https://image.tmdb.org/t/p/w1280${dataSerie.results[0].backdrop_path}`;
      }
    }

    console.log("⚠️ Sem imagem para:", nomeSimples);
    return null;
  } catch {
    return null;
  }
}

async function uploadImagemWP(blog, imagemUrl, altText) {
  try {
    const imgRes = await fetch(imagemUrl, { headers: { "User-Agent": "Mozilla/5.0" } });
    const contentType = imgRes.headers.get("content-type") || "image/jpeg";
    const imgBuffer = Buffer.from(await imgRes.arrayBuffer());

    const uploadRes = await fetch(`${blog.url}/wp-json/wp/v2/media`, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${blog.auth}`,
        "Content-Disposition": `attachment; filename=capa-${Date.now()}.jpg`,
        "Content-Type": contentType
      },
      body: imgBuffer
    });

    const data = await uploadRes.json();
    if (data.id) {
      await fetch(`${blog.url}/wp-json/wp/v2/media/${data.id}`, {
        method: "POST",
        headers: { "Authorization": `Basic ${blog.auth}`, "Content-Type": "application/json" },
        body: JSON.stringify({ alt_text: altText || "" })
      });
    }
    return data.id || null;
  } catch {
    return null;
  }
}

async function proximoHorarioDisponivel(blog) {
  try {
    const agora = new Date();
    const hoje = agora.toISOString().split("T")[0];
    const amanha = new Date(agora);
    amanha.setDate(amanha.getDate() + 1);
    const amanhaStr = amanha.toISOString().split("T")[0];

    const res = await fetch(
      `${blog.url}/wp-json/wp/v2/posts?status=future&per_page=100&_fields=date`,
      { headers: { "Authorization": `Basic ${blog.auth}` } }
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

async function prepararPost(body) {
  const { titulo, conteudo, slug, categoria, metaDescription, palavraChave, nomeBusca, nomeBuscaEN, blogId } = body;
  const blog = getBlog(blogId);
  const categoriaId = getCategoriaId(blog, categoria);
  const conteudoLimpo = conteudo.replace(/<h1[^>]*>.*?<\/h1>/is, "");

  const termoBusca = nomeBuscaEN || nomeBusca || titulo;
  console.log("🖼️ Buscando imagem:", termoBusca);
  const imagemUrl = await buscarImagemTMDb(termoBusca);
  let mediaId = null;
  if (imagemUrl) {
    mediaId = await uploadImagemWP(blog, imagemUrl, nomeBusca || titulo);
    console.log("✅ Imagem ID:", mediaId);
  }

  return { blog, titulo, conteudoLimpo, slug, categoriaId, metaDescription, palavraChave, mediaId };
}

app.use((req, res, next) => {
  console.log(`📥 ${req.method} ${req.url}`);
  next();
});

app.post("/api/chat", async (req, res) => {
  const { mensagem, blogId } = req.body;
  const blog = getBlog(blogId);
  console.log("💬 Mensagem:", mensagem, "| Blog:", blog.nome);

  const conteudoOriginal = await scraparURL(mensagem);

  if (conteudoOriginal?.bloqueado) {
    return res.json({
      tipo: "erro",
      html: `<p>⚠️ Este site está protegido e não conseguimos ler o conteúdo.</p><p>Tente uma dessas opções:</p><p>1. Cole o texto do artigo diretamente aqui no chat</p><p>2. Use uma URL de outro site como Collider, Variety, Screen Rant, AsianWiki, etc</p>`
    });
  }

  const termoBusca = mensagem.split("/").pop().replace(/-/g, " ").substring(0, 30);
  const postsExistentes = await buscarPostsExistentes(blog, termoBusca);
  const linksInternos = postsExistentes.map(p => `${p.titulo}: ${p.url}`).join(" | ");

  console.log("🔗 Links internos:", linksInternos || "nenhum");

  const conteudoParaIA = conteudoOriginal
    ? `TÍTULO ORIGINAL: ${conteudoOriginal.titulo}\n\nCONTEÚDO ORIGINAL:\n${conteudoOriginal.conteudo}`
    : `TEMA: ${mensagem}`;

  const categoriasDisponiveis = Object.keys(blog.categorias).join("|");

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
            content: `Você é um redator especialista em SEO para o blog ${blog.nome} (${blog.url}), ${blog.prompt}. Seu objetivo é escrever artigos que ranqueiem nas primeiras posições do Google Brasil e gerem alto CTR.

REGRA ABSOLUTA: Você só pode afirmar fatos que estão explicitamente no conteúdo original fornecido. Nunca invente nomes de personagens, atores ou eventos. Prefira omitir a inventar.

ETAPA 1 — TÍTULO DO FILME/SÉRIE
Use SEMPRE o nome oficial em português brasileiro como divulgado no Brasil (Netflix, Prime, cinemas, etc).
Nunca traduza literalmente. Se não souber o nome oficial em português, mantenha o nome original em inglês.

ETAPA 2 — PALAVRA-CHAVE
Defina uma palavra-chave principal de 2-3 palavras. Ela DEVE aparecer:
- No título (máximo 70 caracteres)
- Na metaDescription (entre 130 e 155 caracteres)
- Na primeira frase do primeiro parágrafo
- No slug (máximo 5 palavras sem acentos com hífens)
- Pelo menos 3 vezes ao longo do texto de forma natural

ETAPA 3 — TÍTULO COM ALTO CTR
O título deve gerar curiosidade e vontade de clicar. Evite títulos genéricos.
Exemplos ruins: "Round 6 temporada 3: tudo sobre a série"
Exemplos bons: "Round 6 T3: o final explica o que acontece com Gi-hun?"
Use números, perguntas, spoilers parciais, promessas específicas.
Máximo 70 caracteres, sem ponto final.

ETAPA 4 — META DESCRIPTION
Entre 130 e 155 caracteres EXATOS. Deve conter a palavra-chave e terminar com frase que gera curiosidade ou urgência.

ETAPA 5 — IDENTIFIQUE O FORMATO
- FINAL EXPLICADO: para episódios finais ou finales de temporada
- HISTÓRIA REAL: para filmes/séries baseados em fatos reais
- PARECIDO COM X: para listas de recomendação por similaridade
- SPOILER DE PERSONAGEM: para destino de personagem específico
- MELHORES EPISÓDIOS: para séries longas com muitas temporadas
- ANÁLISE/REVIEW: para estreias e lançamentos

ETAPA 6 — ESTRUTURA DO ARTIGO HTML
NÃO inclua tag H1 pois o WordPress já adiciona automaticamente.
Primeiro parágrafo: responde diretamente a pergunta principal. A palavra-chave DEVE estar na primeira frase.
Segundo parágrafo: contextualiza brevemente para quem não assistiu ainda.
H2 PRINCIPAL: aprofunda o tema. Mínimo 3 parágrafos.
H2 SECUNDÁRIO: responde a segunda dúvida mais comum.
H2 TERCEIRO: contexto adicional ou curiosidade relevante.
H2 CONCLUSÃO: "Vale a pena?" ou "O que esperar?" com opinião editorial clara e call to action.

ETAPA 7 — REGRAS DE ESCRITA
- Português brasileiro informal mas sem gírias excessivas
- Tom: amigo que acabou de assistir e quer contar tudo
- Sem bullet points no meio do texto, use parágrafos
- Mínimo 800 palavras, máximo 1500 palavras
- Proibido usar: incrível, impactante, surpreendente, fascinante, mergulhar, explorar, aprofundar
- Não comece frases com: "É importante", "Vale ressaltar", "Cabe destacar"
- A palavra-chave deve aparecer pelo menos 3 vezes no texto de forma natural

ETAPA 8 — LINKS INTERNOS OBRIGATÓRIO
Se houver links internos disponíveis, inclua pelo menos 1 naturalmente no texto como: <a href="URL">texto anchor</a>
Links internos disponíveis: ${linksInternos || "nenhum"}

ETAPA 9 — LINKS EXTERNOS
Inclua 2-3 links externos relevantes como: <a href="URL" target="_blank" rel="noopener">texto</a>

Categorias disponíveis para este blog: ${categoriasDisponiveis}

Retorne APENAS JSON válido sem markdown: {"titulo":"máx 70 chars","slug":"slug-curto","categoria":"${categoriasDisponiveis}","metaDescription":"130-155 chars","palavraChave":"2-3 palavras","nomeBusca":"nome oficial em portugues","nomeBuscaEN":"APENAS o título original em inglês SEM temporada SEM número SEM palavras extras. Exemplo: The Pitt, Stranger Things","html":"..."}`
          },
          { role: "user", content: conteudoParaIA }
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
      res.json({ tipo: "post", blogNome: blog.nome, ...parsed, blogId });
    } catch {
      const jsonMatch = resposta.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          res.json({ tipo: "post", blogNome: blog.nome, ...parsed, blogId });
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
  console.log("📤 Publicar blogId recebido:", req.body.blogId);
  try {
    const post = await prepararPost(req.body);
    const wpRes = await fetch(`${post.blog.url}/wp-json/wp/v2/posts`, {
      method: "POST",
      headers: { "Authorization": `Basic ${post.blog.auth}`, "Content-Type": "application/json" },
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
          rank_math_title: post.titulo,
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
    const dataAgendamento = await proximoHorarioDisponivel(post.blog);

    if (!dataAgendamento) {
      return res.json({ sucesso: false, erro: "Nenhum horário disponível" });
    }

    console.log("⏰ Agendando para:", dataAgendamento);

    const wpRes = await fetch(`${post.blog.url}/wp-json/wp/v2/posts`, {
      method: "POST",
      headers: { "Authorization": `Basic ${post.blog.auth}`, "Content-Type": "application/json" },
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
          rank_math_title: post.titulo,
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
    const { blogId } = req.query;
    const blog = getBlog(blogId);
    const hoje = new Date().toISOString().split("T")[0];

    const [resPublicados, resAgendados] = await Promise.all([
      fetch(`${blog.url}/wp-json/wp/v2/posts?status=publish&after=${hoje}T00:00:00&per_page=100&_fields=id`, {
        headers: { "Authorization": `Basic ${blog.auth}` }
      }),
      fetch(`${blog.url}/wp-json/wp/v2/posts?status=future&per_page=100&_fields=date&orderby=date&order=asc`, {
        headers: { "Authorization": `Basic ${blog.auth}` }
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
      proximaPublicacao: proximoAgendado,
      blogNome: blog.nome
    });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.listen(3001, () => {
  console.log("🚀 Servidor rodando em http://localhost:3001");
});