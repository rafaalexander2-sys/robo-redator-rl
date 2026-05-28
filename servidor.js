import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import * as cheerio from "cheerio";
import dotenv from "dotenv";
import Anthropic from "@anthropic-ai/sdk";

dotenv.config({ override: true });

let anthropic;
try {
  anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });
} catch {
  console.warn("⚠️ ANTHROPIC_API_KEY não configurada — Claude desativado, usando Perplexity como primário");
}

const jobs = new Map();
setInterval(() => {
  const limite = Date.now() - 30 * 60 * 1000;
  for (const [id, job] of jobs) {
    if (job.criadoEm < limite) jobs.delete(id);
  }
}, 10 * 60 * 1000);

const app = express();
app.use(cors({
  origin: true,
  credentials: true
}));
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

async function resolverRedirect(url) {
  try {
    const headers = {
      "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
      "Accept": "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
      "Accept-Language": "pt-BR,pt;q=0.9,en-US;q=0.8"
    };

    const res = await fetch(url, { redirect: "follow", headers, signal: AbortSignal.timeout(10000) });
    const finalUrl = res.url;

    // Se ainda estiver no Google, tenta extrair a URL real do HTML
    if (finalUrl.includes("google.com")) {
      const html = await res.text();

      // Padrão 1: data-n-au (Google News cria este atributo com a URL do artigo)
      const dataNAu = html.match(/data-n-au="([^"]+)"/);
      if (dataNAu) return decodeURIComponent(dataNAu[1]);

      // Padrão 2: meta refresh
      const metaRefresh = html.match(/content=["'][^"']*url=([^"'\s&]+)/i);
      if (metaRefresh) {
        const u = decodeURIComponent(metaRefresh[1]);
        if (!u.includes("google.com")) return u;
      }

      // Padrão 3: window.location
      const winLoc = html.match(/window\.location(?:\.href)?\s*=\s*["']([^"']+)["']/);
      if (winLoc && !winLoc[1].includes("google.com")) return winLoc[1];

      // Padrão 4: og:url
      const ogUrl = html.match(/<meta[^>]+(?:property=["']og:url["'][^>]+content|content=["']([^"']+)["'][^>]+property=["']og:url["'])=["']([^"']+)["']/i);
      const ogUrlVal = ogUrl?.[2] || ogUrl?.[1];
      if (ogUrlVal && !ogUrlVal.includes("google.com")) return ogUrlVal;

      console.log(`⚠️ Redirect Google News não resolveu, URL final: ${finalUrl}`);
      return finalUrl;
    }

    console.log(`🔀 ${url.substring(0, 50)} → ${finalUrl}`);
    return finalUrl;
  } catch (err) {
    console.log(`⚠️ resolverRedirect erro: ${err.message}`);
    return url;
  }
}

async function scraparURL(url) {
  try {
    // Resolve redirecionamentos do Google News antes de raspar
    if (url.includes("news.google.com")) {
      url = await resolverRedirect(url);
      // Se ainda ficou no Google, avisa
      if (url.includes("google.com")) {
        console.log("⚠️ Não foi possível resolver URL do Google News");
        return null;
      }
    }

    console.log("🔍 Scraping:", url);
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" },
      signal: AbortSignal.timeout(15000)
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

    const imagemURL =
      $('meta[property="og:image"]').attr("content") ||
      $('meta[name="twitter:image"]').attr("content") ||
      $("article img").first().attr("src") ||
      $("main img").first().attr("src") ||
      null;

    console.log(`✅ Scraped: ${conteudo.length} chars | Imagem: ${imagemURL || "nenhuma"}`);
    return { titulo, conteudo, imagemURL };
  } catch (err) {
    console.log("❌ Scraping error:", err.message);
    return null;
  }
}

async function buscarTrailerYouTube(titulo) {
  try {
    const query = encodeURIComponent(`${titulo} trailer oficial`);
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 5000);
    const res = await fetch(`https://www.youtube.com/results?search_query=${query}`, {
      signal: controller.signal,
      headers: { "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36" }
    });
    clearTimeout(timeout);
    const html = await res.text();
    const match = html.match(/"videoId":"([a-zA-Z0-9_-]{11})"/);
    if (match) {
      console.log(`✅ Trailer encontrado: ${match[1]}`);
      return `https://www.youtube.com/embed/${match[1]}`;
    }
    console.log("⚠️ Trailer não encontrado para:", titulo);
    return null;
  } catch {
    console.log("⚠️ Busca YouTube falhou, continuando sem trailer");
    return null;
  }
}

async function buscarPostsExistentes(blog, termo) {
  try {
    const res = await fetch(`${blog.url}/wp-json/wp/v2/posts?search=${encodeURIComponent(termo)}&per_page=5&_fields=title,link`, {
      signal: AbortSignal.timeout(8000)
    });
    const posts = await res.json();
    return posts.map(p => ({ titulo: p.title.rendered, url: p.link }));
  } catch {
    return [];
  }
}

async function buscarImagemTMDb(titulo) {
  if (!titulo) return null;
  try {
    // Tenta com nome completo primeiro, depois simplifica se precisar
    const tentativas = [
      titulo.trim(),
      titulo.trim().replace(/\s*:.*$/, "").trim(), // remove subtítulo após ":"
      titulo.trim().split(" ").slice(0, 4).join(" ") // últimas 4 palavras como fallback
    ].filter((v, i, a) => a.indexOf(v) === i); // deduplica

    for (const nome of tentativas) {
      for (const lingua of ["pt-BR", "en-US"]) {
        // Filmes
        const rFilme = await fetch(
          `https://api.themoviedb.org/3/search/movie?api_key=${TMDB_KEY}&query=${encodeURIComponent(nome)}&language=${lingua}`
        );
        const dFilme = await rFilme.json();
        const filme = dFilme.results?.[0];
        if (filme) {
          const path = filme.backdrop_path || filme.poster_path;
          if (path) {
            const size = filme.backdrop_path ? "w1280" : "w780";
            console.log(`✅ Imagem filme TMDb (${lingua}): ${filme.title}`);
            return `https://image.tmdb.org/t/p/${size}${path}`;
          }
        }

        // Séries/TV
        const rSerie = await fetch(
          `https://api.themoviedb.org/3/search/tv?api_key=${TMDB_KEY}&query=${encodeURIComponent(nome)}&language=${lingua}`
        );
        const dSerie = await rSerie.json();
        const serie = dSerie.results?.[0];
        if (serie) {
          const path = serie.backdrop_path || serie.poster_path;
          if (path) {
            const size = serie.backdrop_path ? "w1280" : "w780";
            console.log(`✅ Imagem série TMDb (${lingua}): ${serie.name}`);
            return `https://image.tmdb.org/t/p/${size}${path}`;
          }
        }
      }
    }

    console.log("⚠️ TMDb sem resultado para:", titulo);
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
  const { titulo, conteudo, slug, categoria, metaDescription, nomeBusca, nomeBuscaEN, blogId, imagemArtigoUrl } = body;
  // Fallback: se o AI não gerou palavraChave, usa nomeBusca ou o início do título
  const palavraChave = body.palavraChave?.trim() || nomeBusca?.trim() || titulo?.split(":")[0].trim().slice(0, 30) || "";
  const blog = getBlog(blogId);
  const categoriaId = getCategoriaId(blog, categoria);
  let conteudoLimpo = conteudo.replace(/<h1[^>]*>.*?<\/h1>/is, "");
  const altText = palavraChave || nomeBusca || titulo;

  let imagemUrl = null;
  let mediaId = null;

  // Buscar posts relacionados em paralelo com a imagem
  const postsPromise = buscarPostsRelacionados(blog, palavraChave, nomeBusca);

  // 1ª prioridade: imagem do próprio artigo original (og:image scrapeada)
  if (imagemArtigoUrl) {
    console.log("🖼️ Usando imagem do artigo:", imagemArtigoUrl);
    imagemUrl = imagemArtigoUrl;
  } else {
    const termoBusca = nomeBuscaEN || nomeBusca || titulo;
    console.log("🖼️ Buscando no TMDb:", termoBusca);
    imagemUrl = await buscarImagemTMDb(termoBusca);
  }

  const [, postsRelacionados] = await Promise.all([
    (async () => {
      if (imagemUrl) {
        mediaId = await uploadImagemWP(blog, imagemUrl, altText);
        console.log("✅ Imagem ID:", mediaId);
        if (!mediaId && imagemArtigoUrl) {
          const termoBusca = nomeBuscaEN || nomeBusca || titulo;
          console.log("⚠️ Upload falhou, tentando TMDb:", termoBusca);
          const tmdbUrl = await buscarImagemTMDb(termoBusca);
          if (tmdbUrl) mediaId = await uploadImagemWP(blog, tmdbUrl, altText);
        }
      }
    })(),
    postsPromise
  ]);

  // Injetar links internos
  conteudoLimpo = injetarLinksInternos(conteudoLimpo, postsRelacionados, titulo);
  console.log(`🔗 Links internos: ${postsRelacionados.length} posts encontrados`);

  // CTA exclusivo Doramania
  if (blogId === "doramania") {
    conteudoLimpo += `\n<hr style="margin:32px 0;border:none;border-top:2px solid #e91e8c;"/>\n<p style="padding:16px 20px;background:#fff0f6;border-left:4px solid #e91e8c;border-radius:0 8px 8px 0;line-height:1.8;">Ei, você aí! Já curtiu esse blog? Não? Então corre e deixa seu like! E olha, se você quer estar sempre por dentro das últimas e mais empolgantes novidades, siga-nos nas redes sociais <a href="https://www.instagram.com/doramaniaoficial/" target="_blank" rel="noopener"><strong>@doramaniaoficial</strong></a>. Assim, você não vai perder nenhum detalhe sensacional que temos para compartilhar!</p>`;
    console.log("💖 CTA Doramania injetado");
  }

  // Adicionar schema markup (Article + FAQPage se existir FAQ)
  const schema = gerarSchemaMarkup(titulo, conteudoLimpo, palavraChave, blog.nome, blog.url);
  conteudoLimpo = conteudoLimpo + schema;
  console.log("📊 Schema markup injetado");

  return { blog, titulo, conteudoLimpo, slug, categoriaId, metaDescription, palavraChave, mediaId };
}

// ─── RANK MATH META ───
async function salvarMetaRankMath(blog, postId, palavraChave, titulo, metaDescription) {
  if (!postId || !palavraChave) return;
  try {
    const res = await fetch(`${blog.url}/wp-json/wp/v2/posts/${postId}`, {
      method: "POST",
      headers: { "Authorization": `Basic ${blog.auth}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        rank_math_focus_keyword: palavraChave,
        rank_math_description: metaDescription,
        rank_math_title: titulo,
        meta: {
          rank_math_focus_keyword: palavraChave,
          rank_math_description: metaDescription,
          rank_math_title: titulo
        }
      })
    });
    const d = await res.json();
    console.log(`📊 RankMath [${blog.nome}] HTTP ${res.status} | meta: ${JSON.stringify(d.meta || {}).substring(0, 400)}`);
    if (d.code) console.log(`❌ RankMath erro WP: ${d.code} — ${d.message}`);

    // GET de verificação para confirmar o que ficou salvo no banco
    const vRes = await fetch(`${blog.url}/wp-json/wp/v2/posts/${postId}?context=edit&_fields=id,meta`, {
      headers: { "Authorization": `Basic ${blog.auth}` },
      signal: AbortSignal.timeout(8000)
    });
    const v = await vRes.json();
    console.log(`🔍 RankMath verificação [${blog.nome}]: ${JSON.stringify(v.meta || v).substring(0, 400)}`);
  } catch (err) {
    console.log("⚠️ RankMath meta error:", err.message);
  }
}

// ─── SCHEMA MARKUP ───
function gerarSchemaMarkup(titulo, html, palavraChave, blogNome, blogUrl) {
  const schemas = [];
  schemas.push({
    "@context": "https://schema.org",
    "@type": "Article",
    "headline": titulo,
    "keywords": palavraChave,
    "inLanguage": "pt-BR",
    "publisher": { "@type": "Organization", "name": blogNome, "url": blogUrl }
  });
  const faqPairs = [];
  const h3Regex = /<h3[^>]*>([\s\S]*?)<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/gi;
  let match;
  while ((match = h3Regex.exec(html)) !== null) {
    const q = match[1].replace(/<[^>]+>/g, "").trim();
    const a = match[2].replace(/<[^>]+>/g, "").trim();
    if (q && a && q.length < 250 && q.includes("?")) faqPairs.push({ q, a });
  }
  if (faqPairs.length >= 2) {
    schemas.push({
      "@context": "https://schema.org",
      "@type": "FAQPage",
      "mainEntity": faqPairs.map(p => ({
        "@type": "Question",
        "name": p.q,
        "acceptedAnswer": { "@type": "Answer", "text": p.a }
      }))
    });
  }
  return "\n" + schemas.map(s => `<script type="application/ld+json">\n${JSON.stringify(s, null, 2)}\n</script>`).join("\n");
}

// ─── INTERNAL LINKING ───
async function buscarPostsRelacionados(blog, palavraChave, nomeBusca) {
  const termos = [palavraChave, nomeBusca].filter(Boolean)
    .filter((v, i, a) => a.indexOf(v) === i).slice(0, 2);
  const postsMap = new Map();
  for (const termo of termos) {
    try {
      const res = await fetch(
        `${blog.url}/wp-json/wp/v2/posts?search=${encodeURIComponent(termo)}&per_page=5&_fields=id,title,link&status=publish`,
        { signal: AbortSignal.timeout(8000) }
      );
      const posts = await res.json();
      if (Array.isArray(posts)) {
        posts.forEach(p => postsMap.set(p.link, {
          titulo: p.title.rendered.replace(/&amp;/g, "&").replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)),
          url: p.link
        }));
      }
    } catch {}
  }
  return [...postsMap.values()].slice(0, 4);
}

function injetarLinksInternos(html, posts, tituloAtual) {
  if (!posts?.length) return html;
  const tituloCurto = tituloAtual.toLowerCase().slice(0, 25);
  const filtrados = posts.filter(p => !p.titulo.toLowerCase().includes(tituloCurto)).slice(0, 3);
  if (!filtrados.length) return html;
  const secao = `\n<div style="background:#f8f9fa;border-left:4px solid #e91e63;padding:14px 18px;margin:24px 0;border-radius:0 8px 8px 0;">
<p style="margin:0 0 8px;font-weight:700;font-size:0.82em;text-transform:uppercase;letter-spacing:0.06em;color:#666;">Leia também</p>
${filtrados.map(p => `<p style="margin:4px 0;"><a href="${p.url}" rel="noopener">${p.titulo}</a></p>`).join("\n")}
</div>\n`;
  const lastH2 = html.lastIndexOf("<h2");
  if (lastH2 > 200) return html.slice(0, lastH2) + secao + html.slice(lastH2);
  return html + secao;
}

app.use((req, res, next) => {
  console.log(`📥 ${req.method} ${req.url}`);
  next();
});

app.get("/api/ping", (req, res) => res.json({ ok: true, ts: Date.now() }));

app.post("/api/chat", (req, res) => {
  const { mensagem, blogId } = req.body;
  const jobId = Date.now().toString();

  jobs.set(jobId, { status: "pending", criadoEm: Date.now() });
  res.json({ jobId });

  processarChat(mensagem, blogId)
    .then(result => jobs.set(jobId, { status: "done", result, criadoEm: Date.now() }))
    .catch(err => jobs.set(jobId, { status: "error", erro: err.message, criadoEm: Date.now() }));
});

app.get("/api/job/:id", (req, res) => {
  const job = jobs.get(req.params.id);
  if (!job) return res.status(404).json({ erro: "Job não encontrado" });
  res.json(job);
});

app.post("/api/cluster", (req, res) => {
  const { topico, blogId } = req.body;
  if (!topico) return res.status(400).json({ erro: "topico obrigatório" });
  const jobId = Date.now().toString();
  jobs.set(jobId, { status: "pending", criadoEm: Date.now() });
  res.json({ jobId });
  gerarCluster(topico, blogId)
    .then(result => jobs.set(jobId, { status: "done", result, criadoEm: Date.now() }))
    .catch(err => jobs.set(jobId, { status: "error", erro: err.message, criadoEm: Date.now() }));
});

async function gerarCluster(topico, blogId) {
  const blog = getBlog(blogId);
  const prompt = `Você é um estrategista de SEO especializado em topical authority para blogs de entretenimento brasileiros.

Crie um CLUSTER COMPLETO de topical authority para: "${topico}"

Blog: ${blog.nome} — ${blog.prompt}

REGRAS:
- Gere exatamente 8 artigos de suporte (não a página pilar)
- Keywords long-tail com baixa concorrência (KD estimado baixo/médio)
- Foco em: final explicado, personagens, timeline, ordem cronológica, curiosidades, listas temáticas, comparações, guia completo
- ZERO notícias ou conteúdo trending efêmero — apenas evergreen
- Títulos em português brasileiro com CTR alto (max 57 chars)
- Keywords = termos que brasileiros realmente digitam no Google

Retorne APENAS JSON válido:
{
  "topico": "string",
  "paginaPilar": {
    "titulo": "string max 57 chars",
    "slug": "string max 30 chars",
    "keyword": "string",
    "angulo": "string 1 linha"
  },
  "artigos": [
    {
      "titulo": "string max 57 chars",
      "slug": "string max 30 chars",
      "keyword": "string long-tail",
      "tipo": "final-explicado|lista|personagem|timeline|curiosidades|review|comparacao|guia",
      "angulo": "string 1 linha",
      "kd": "baixo|medio",
      "intencao": "informacional|navegacional"
    }
  ]
}`;

  if (!anthropic) throw new Error("Claude não disponível para gerar cluster");

  const message = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 2000,
    messages: [{ role: "user", content: prompt }]
  });

  const raw = message.content[0].text.replace(/```json/g, "").replace(/```/g, "").trim();
  let cluster;
  try { cluster = JSON.parse(raw); } catch {
    const m = raw.match(/\{[\s\S]*\}/);
    if (!m) throw new Error("Resposta inválida do modelo para cluster");
    cluster = JSON.parse(m[0]);
  }
  return { tipo: "cluster", cluster, topico, blogId };
}

// ─── HUB SEMÂNTICO ───
app.post("/api/hub", (req, res) => {
  const { topico, blogId } = req.body;
  if (!topico) return res.status(400).json({ erro: "topico obrigatório" });
  const jobId = Date.now().toString();
  jobs.set(jobId, { status: "pending", criadoEm: Date.now() });
  res.json({ jobId });
  gerarHub(topico, blogId)
    .then(result => jobs.set(jobId, { status: "done", result, criadoEm: Date.now() }))
    .catch(err => jobs.set(jobId, { status: "error", erro: err.message, criadoEm: Date.now() }));
});

async function gerarHub(topico, blogId) {
  const blog = getBlog(blogId);
  const topicoSlug = topico.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  const topicoTitulo = topico.charAt(0).toUpperCase() + topico.slice(1);

  // Buscar posts existentes sobre o tópico
  let postsExistentes = [];
  try {
    const res = await fetch(
      `${blog.url}/wp-json/wp/v2/posts?search=${encodeURIComponent(topico)}&per_page=30&_fields=title,link,excerpt,slug&status=publish`,
      { signal: AbortSignal.timeout(10000) }
    );
    const posts = await res.json();
    if (Array.isArray(posts)) postsExistentes = posts.map(p => ({
      titulo: p.title?.rendered?.replace(/&amp;/g, "&").replace(/&#(\d+);/g, (_, c) => String.fromCharCode(c)) || "",
      url: p.link || "",
      excerpt: p.excerpt?.rendered?.replace(/<[^>]+>/g, "").replace(/\[&hellip;\]/g, "...").trim().slice(0, 120) || ""
    }));
  } catch { /* continua sem posts */ }

  console.log(`🗂️ Hub "${topico}": ${postsExistentes.length} posts encontrados`);

  // Buscar imagem do Wikimedia para o hero
  let imagemHeroUrl = "";
  try {
    const wikiRes = await fetch(
      `https://en.wikipedia.org/w/api.php?action=query&titles=${encodeURIComponent(topico)}&prop=pageimages&format=json&pithumbsize=1200&origin=*`,
      { signal: AbortSignal.timeout(6000) }
    );
    const wikiData = await wikiRes.json();
    const pages = wikiData?.query?.pages || {};
    const page = Object.values(pages)[0];
    if (page?.thumbnail?.source) imagemHeroUrl = page.thumbnail.source;
  } catch { /* continua sem imagem */ }

  // Gerar HTML do hub com Claude
  const corDestaque = topico.toLowerCase().includes("marvel") ? "#e23636" : topico.toLowerCase().includes("dc") ? "#0075f2" : topico.toLowerCase().includes("star wars") ? "#ffe81f" : topico.toLowerCase().includes("dorama") ? "#e91e8c" : "#f5c518";

  const promptHub = `Você é um especialista em SEO editorial e HTML. Crie uma HUB PAGE semântica completa para "${topicoTitulo}" no blog ${blog.nome} (${blog.url}).

POSTS EXISTENTES no blog (use os links reais nos cards quando o título for relevante):
${postsExistentes.length > 0 ? postsExistentes.map(p => `- ${p.titulo}: ${p.url}`).join("\n") : "Nenhum ainda — use links como /${topicoSlug}/nome-do-artigo/ como placeholder"}

CRÍTICO — REGRAS DE ESTILO:
- WordPress REMOVE blocos <style>. Use EXCLUSIVAMENTE atributos style="" inline em cada elemento.
- NUNCA use <style>, classes CSS ou seletores externos. TUDO inline.
- Dark theme: backgrounds #0d0d0d e #1a1a1a, texto #ffffff e #cccccc
- Cor de destaque: ${corDestaque}
- Fonte: system-ui, sans-serif

ESTRUTURA HTML OBRIGATÓRIA — gere nesta ordem exata:

CRÍTICO: Envolva TODO o conteúdo em um wrapper escuro para garantir que o texto branco fique visível sobre o fundo branco do tema WordPress:
<div style="background:#0d0d0d;color:#fff;padding:32px 24px;border-radius:16px;font-family:system-ui,-apple-system,sans-serif;">

  1. HERO (dentro do wrapper)
  ATENÇÃO: O WordPress já renderiza o título da página como H1 acima do conteúdo. NÃO repita o título dentro do hero. Use apenas imagem + subtítulo + botões.
  ${imagemHeroUrl ? `<div style="background:linear-gradient(to bottom,rgba(0,0,0,0.3),rgba(0,0,0,0.85)),url('${imagemHeroUrl}') center/cover no-repeat;padding:64px 32px;text-align:center;border-radius:12px;margin-bottom:48px;min-height:300px;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;">` : `<div style="background:linear-gradient(135deg,#111 0%,#1a1a1a 100%);padding:64px 32px;text-align:center;border-radius:12px;margin-bottom:48px;">`}
    <p style="color:#ddd;font-size:1.15em;margin:0 0 28px;line-height:1.6;max-width:620px;">[subtítulo descritivo 1-2 linhas sobre o universo]</p>
    <div style="display:flex;flex-wrap:wrap;gap:10px;justify-content:center;">
      [6 botões âncora: <a href="#id" style="background:${corDestaque};color:#fff;padding:9px 20px;border-radius:20px;text-decoration:none;font-weight:600;font-size:0.9em;">Label</a>]
    </div>
  </div>

  2. SEÇÃO CRONOLOGIA (id="cronologia")
  <div id="cronologia" style="margin-bottom:48px;">
    <h2 style="color:#fff;font-size:1.5em;font-weight:700;border-left:4px solid ${corDestaque};padding-left:14px;margin-bottom:20px;">[Título da seção]</h2>
    <div style="display:flex;flex-wrap:wrap;gap:16px;">
      [5 cards — cada card: <div style="flex:1 1 240px;background:#1a1a1a;border-radius:10px;padding:20px;border-top:3px solid ${corDestaque};">
        <h3 style="color:#fff;margin:0 0 8px;font-size:1em;font-weight:600;">[título]</h3>
        <p style="color:#999;font-size:0.88em;margin:0 0 14px;line-height:1.5;">[descrição 1 linha]</p>
        <a href="[url]" style="color:${corDestaque};font-size:0.85em;font-weight:600;text-decoration:none;">Ver artigo →</a>
      </div>]
    </div>
  </div>

  3. SEÇÃO PERSONAGENS (id="personagens") — mesmo padrão, 6 cards

  4. SEÇÃO UNIVERSO/LORE (id="multiverso") — mesmo padrão, 5 cards sobre lore/multiverso/universo expandido

  5. SEÇÃO HQS (id="hqs") — mesmo padrão, 4 cards sobre histórias em quadrinhos essenciais

  6. SEÇÃO TEORIAS E ANÁLISES (id="teorias") — mesmo padrão, 3 cards de análises editoriais únicas

  7. FAQ (id="faq")
  <div id="faq" style="margin-bottom:48px;">
    <h2 style="color:#fff;font-size:1.5em;font-weight:700;border-left:4px solid ${corDestaque};padding-left:14px;margin-bottom:20px;">Perguntas Frequentes</h2>
    [5 perguntas reais — cada uma: <details style="background:#1a1a1a;border-radius:8px;margin-bottom:10px;padding:16px 20px;">
      <summary style="color:#fff;font-weight:600;cursor:pointer;font-size:0.95em;">[Pergunta?]</summary>
      <p style="color:#bbb;margin:12px 0 0;font-size:0.9em;line-height:1.6;">[Resposta completa em 2-3 frases.]</p>
    </details>]
  </div>

  8. HUBS RELACIONADOS
  <div style="margin-bottom:48px;">
    <h2 style="color:#fff;font-size:1.5em;font-weight:700;border-left:4px solid ${corDestaque};padding-left:14px;margin-bottom:20px;">Explore Outros Universos</h2>
    <div style="display:flex;flex-wrap:wrap;gap:12px;">
      [links para: DC, Star Wars, One Piece, Duna, Naruto, etc — excluindo o tópico atual
      <a href="/[slug]/" style="background:#1a1a1a;color:#ccc;padding:12px 20px;border-radius:8px;text-decoration:none;font-weight:600;border:1px solid #333;">🌐 [Nome]</a>]
    </div>
  </div>

  9. CTA NEWSLETTER
  <div style="background:linear-gradient(135deg,#1a1a1a,#111);border:1px solid #333;border-radius:12px;padding:40px 32px;text-align:center;margin-bottom:16px;">
    <h3 style="color:#fff;font-size:1.4em;margin:0 0 10px;">📬 Recorte Insider</h3>
    <p style="color:#999;margin:0 0 20px;">Receba cronologias, teorias e guias geek exclusivos toda semana.</p>
    <a href="/newsletter/" style="background:${corDestaque};color:#fff;padding:12px 28px;border-radius:8px;text-decoration:none;font-weight:700;font-size:1em;">Entrar no Recorte Insider</a>
  </div>

</div><!-- fim wrapper escuro -->

SCHEMA MARKUP — adicionar no final (JSON-LD é permitido pelo WordPress):
- CollectionPage com name, description, url, hasPart dos posts reais
- FAQPage com as 5 perguntas
- BreadcrumbList: Recorte Lírico > ${topicoTitulo}

REGRAS FINAIS:
- Use os links REAIS dos posts existentes fornecidos acima
- Para artigos não existentes, use slug descritivo: /${topicoSlug}/nome-do-artigo/
- loading="lazy" em todas as imagens
- Retorne APENAS o HTML final, sem explicações, sem \`\`\`, sem comentários fora do HTML`;

  const message = await anthropic.messages.create({
    model: "claude-haiku-4-5-20251001",
    max_tokens: 8000,
    messages: [{ role: "user", content: promptHub }]
  });

  let htmlHub = message.content[0].text.trim();
  // Remove markdown code fences if present
  htmlHub = htmlHub.replace(/^```html?\n?/i, "").replace(/\n?```$/i, "").trim();

  // Verificar se já existe página com esse slug para atualizar ao invés de criar nova
  const slugCheckRes = await fetch(
    `${blog.url}/wp-json/wp/v2/pages?slug=${encodeURIComponent(topicoSlug)}&_fields=id,link,slug`,
    { headers: { "Authorization": `Basic ${blog.auth}` }, signal: AbortSignal.timeout(8000) }
  );
  const slugCheckData = await slugCheckRes.json();
  const existingPage = Array.isArray(slugCheckData) && slugCheckData.length > 0 ? slugCheckData[0] : null;

  const pagePayload = {
    title: `Universo ${topicoTitulo}`,
    content: htmlHub,
    status: "publish",
    slug: topicoSlug,
    excerpt: `Hub editorial completo sobre ${topicoTitulo}: cronologia, personagens, multiverso, HQs, teorias e FAQs.`,
    meta: {
      rank_math_focus_keyword: topicoTitulo,
      rank_math_description: `Tudo sobre ${topicoTitulo}: cronologia completa, personagens explicados, multiverso, HQs essenciais e análises. O guia definitivo do Recorte Lírico.`,
      rank_math_title: `Universo ${topicoTitulo}: Guia Completo, Cronologia e Personagens`,
      rank_math_robots: "index follow"
    }
  };

  const wpUrl = existingPage
    ? `${blog.url}/wp-json/wp/v2/pages/${existingPage.id}`
    : `${blog.url}/wp-json/wp/v2/pages`;

  const wpRes = await fetch(wpUrl, {
    method: existingPage ? "PUT" : "POST",
    headers: {
      "Authorization": `Basic ${blog.auth}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify(pagePayload)
  });

  const wpData = await wpRes.json();

  if (!wpData.link) {
    throw new Error(wpData.message || "Falha ao criar/atualizar página no WordPress");
  }

  return { tipo: "hub", url: wpData.link, topico: topicoTitulo, posts: postsExistentes.length };
}

async function processarChat(mensagem, blogId) {
  const blog = getBlog(blogId);
  console.log("💬 Mensagem:", mensagem, "| Blog:", blog.nome);

  const conteudoOriginal = await scraparURL(mensagem);

  if (conteudoOriginal?.bloqueado) {
    return { tipo: "erro", html: `<p>⚠️ Este site está protegido e não conseguimos ler o conteúdo.</p><p>Tente uma dessas opções:</p><p>1. Cole o texto do artigo diretamente aqui no chat</p><p>2. Use uma URL de outro site como Collider, Variety, Screen Rant, AsianWiki, etc</p>` };
  }

  if (!conteudoOriginal && mensagem.startsWith("http")) {
    return { tipo: "erro", html: `<p>⚠️ Não conseguimos acessar esse link.</p><p>Tente: Cole o texto do artigo diretamente aqui, ou use outra URL.</p>` };
  }

  const termoBusca = mensagem.split("/").pop().replace(/-/g, " ").substring(0, 30);
  const imagemOriginal = conteudoOriginal?.imagemURL || null;
  const fonteURL = mensagem.startsWith("http") ? new URL(mensagem).hostname.replace("www.", "") : null;
  const tituloParaTrailer = conteudoOriginal?.titulo || termoBusca;

  const [postsExistentes, trailerEmbed] = await Promise.all([
    buscarPostsExistentes(blog, termoBusca),
    buscarTrailerYouTube(tituloParaTrailer)
  ]);

  const linksInternos = postsExistentes.map(p => `${p.titulo}: ${p.url}`).join(" | ");
  console.log("🔗 Links internos:", linksInternos || "nenhum");

  const conteudoParaIA = conteudoOriginal
    ? `TÍTULO ORIGINAL: ${conteudoOriginal.titulo}\n\nCONTEÚDO ORIGINAL:\n${conteudoOriginal.conteudo}`
    : `TEMA: ${mensagem}`;

  const categoriasDisponiveis = Object.keys(blog.categorias).join("|");

  const instrucaoNomeOficial = blogId === "doramania"
    ? `NOME OFICIAL (REGRA CRÍTICA DORAMANIA): PESQUISE e use o título oficial em português do Brasil do dorama/drama. Use sua capacidade de busca na web para verificar Netflix Brasil, Viki, Crunchyroll Brasil, Globoplay ou qualquer plataforma de streaming brasileira. Use SEMPRE o título PT-BR se existir. Exemplos: "My Demon"→"Meu Guardião Demoníaco", "Crash Landing on You"→"Pousei No Seu Coração", "Business Proposal"→"Uma Proposta de Negócios", "Hometown Cha-Cha-Cha"→"Amor em Sintonia", "Twenty-Five Twenty-One"→"Vinte e Cinco, Vinte e Um". Esta regra se aplica ao titulo, palavraChave, nomeBusca E ao conteúdo HTML. Use o título em inglês SOMENTE se não existir título PT-BR oficial em NENHUMA plataforma brasileira.`
    : `NOME OFICIAL: Use o nome em português como divulgado no Brasil (Netflix, cinemas, etc). Se não souber, mantenha o inglês.`;

    const systemPrompt = `Você é um redator sênior de SEO e GEO para o blog ${blog.nome} (${blog.url}), ${blog.prompt}. Escreve artigos que ranqueiam no topo do Google Brasil, aparecem nos AI Overviews e são citados por IAs como ChatGPT, Perplexity e Gemini.

REGRA ABSOLUTA: Use apenas fatos do conteúdo fornecido. Jamais invente nomes, datas ou eventos. Prefira omitir a inventar.

─── METADADOS ───

${instrucaoNomeOficial}

PALAVRA-CHAVE: Escolha o termo exato que o público brasileiro digita no Google para encontrar esse conteúdo. Siga esta ordem de prioridade:

0. LISTA TEMÁTICA (quando o artigo for uma lista de filmes/séries/gêneros): use o TEMA da lista, não um título específico. Exemplos: "trilogias mais pesadas do cinema", "melhores filmes de terror psicológico", "séries para maratonar na netflix". O tema deve refletir a busca que levaria alguém a essa lista.
1. SÉRIE ou FILME: quando o artigo for sobre uma obra específica. Use o nome completo como divulgado no Brasil. Exemplos: "The Boys", "Stranger Things", "Homem-Aranha"
2. SÉRIE + TEMPORADA (quando o artigo for sobre uma temporada específica): "The Boys T5", "Euphoria T3"
3. SÉRIE + TEMPORADA + EPISÓDIO (quando o artigo for sobre um episódio específico): "The Boys T5E8", "Breaking Bad T4E13"
4. NOME DO ATOR/DIRETOR: SOMENTE se ele for mais buscado que a obra (ex: "Tom Hanks", "Tarantino")
5. FRANQUIA: quando a franquia for maior que o título (ex: "Marvel", "Star Wars")

REGRAS ABSOLUTAS:
- Mínimo 3 caracteres, máximo 30 caracteres
- NUNCA use: "série", "filme", "review", "crítica", "análise", "elenco", "resumo" como palavra-chave isolada
- NUNCA corte o nome pela metade — "The Bo" é errado, use "The Boys"
- A palavra-chave definida DEVE aparecer: no título, no primeiro parágrafo (1ª ou 2ª frase), em pelo menos 1 H2, no meio do texto, no parágrafo final, na meta description, no alt e legenda da imagem
- DENSIDADE: aproximadamente 1 ocorrência a cada 50 palavras (20 vezes em 1000 palavras). Distribua naturalmente, sem forçar.

TÍTULO SEO (Rank Math): Máximo absoluto de 57 caracteres contando espaços e pontuação. Conte mentalmente antes de escrever. O título deve ser escrito para caber em 57 chars naturalmente — NUNCA será cortado depois.

Regras do título:
- ADAPTE o título original do artigo fonte: use o mesmo tema e gancho como inspiração, mas reescreva em português com CTR elevado dentro de 57 chars. Não traduza literalmente — recrie com impacto.
- Inclua a palavra-chave preferencialmente no início ou nos primeiros 3 palavras
- FORMATO NO TÍTULO: quando o artigo for FINAL EXPLICADO de série, filme ou episódio, o título OBRIGATORIAMENTE deve conter uma das expressões: "final explicado", "o que acontece no final", "o final de [X] explicado". Exemplos: "The Boys T5: o final explicado", "O final de Succession explicado"
- Use estratégias de alto CTR: número + benefício ("5 cenas que provam..."), pergunta direta ("O final de X faz sentido?"), revelação ("O que realmente acontece com..."), tensão emocional ("O erro que destruiu...")
- Sem ponto final. Sem traço, travessão ou hífen separando partes (nem "—", nem " - ", nem "–"). Use dois pontos se precisar separar conceitos
- Se tiver 58 chars ou mais, reescreva do zero — não corte palavras

META DESCRIPTION: Maximo 150 caracteres. Conte caractere por caractere incluindo espacos e pontuacao. Se passar, reescreva mais curto, nunca entregue acima de 150. Inclua a palavra-chave e termine com gancho de curiosidade ou urgencia.

SLUG: Maximo 30 caracteres no total incluindo hifens. Use apenas 3 a 4 palavras essenciais. Letras minusculas sem acento e hifens. Remova artigos, preposicoes e palavras de baixo valor (o, a, os, as, de, da, do, em, na, no, que, com, para). Exemplos corretos: "the-boys-t5-final" = 17 chars, "alien-romulus-review" = 20 chars, "beef-t2-oscar-isaac" = 19 chars. NUNCA ultrapasse 30 caracteres.

─── FORMATO DO ARTIGO ───

REGRA PRINCIPAL: identifique o formato do artigo original e replique-o fielmente.

• Se o original for uma LISTA (ex: "10 filmes que...", "5 razões por que...") → escreva também uma lista com o mesmo número de itens, cada um com H2 ou H3 próprio, seguindo a mesma lógica do original. Não transforme lista em texto corrido.
• Se for FINAL EXPLICADO → explique o final com a mesma profundidade do original
• Se for HISTÓRIA REAL → mantenha o tom jornalístico/documental do original
• Se for REVIEW/ANÁLISE → mantenha a estrutura de avaliação do original
• Se for DESTINO DE PERSONAGEM / MELHORES EPISÓDIOS → siga a mesma curadoria

O conteúdo deve ser uma ADAPTAÇÃO do original — mesma estrutura, mesmos tópicos principais, reescrito com voz própria em português brasileiro.

─── ESTRUTURA HTML ───

Não inclua H1 (o WordPress adiciona).
- § 1: Responde DIRETAMENTE a intenção exata da busca em 2-3 frases. Palavra-chave na 1ª frase. Quem pesquisou no Google deve ter a dúvida principal respondida sem precisar rolar a página. (GEO: esse parágrafo deve ser autocontido e citável por IAs)
- § 2: Contextualiza para quem não assistiu. Inclua 1 dado concreto (nota, número de episódios, plataforma, data de estreia).
- H2 principal (ou itens da lista, se for lista): Aprofunda com 3+ parágrafos densos. H2s devem ser formulados como perguntas ou afirmações que aparecem no Google "Pessoas também perguntam".
${imagemOriginal ? `- IMAGEM NO MEIO: após o H2 principal, insira exatamente este bloco HTML (substitua PALAVRA_CHAVE pela palavraChave definida): <figure><img src="${imagemOriginal}" alt="PALAVRA_CHAVE" style="width:100%;height:auto;border-radius:8px;margin:16px 0;" /><figcaption>PALAVRA_CHAVE${fonteURL ? ` | Fonte: ${fonteURL}` : ""}</figcaption></figure>` : ""}
- H2 secundário: Responde a 2ª dúvida mais buscada. Formule como "Pessoas também perguntam" — ex: "[Série] vai ter temporada 2?", "O que acontece com [personagem]?", "[Série] é baseada em fato real?"
- H2 extra: Curiosidade ou análise exclusiva que agrega valor real — algo que o leitor não encontra nos primeiros 5 resultados do Google.
- H2 "Perguntas frequentes sobre [título]": OBRIGATÓRIO. Use exatamente este formato para as 3 perguntas:
  <h3>Pergunta curta e direta?</h3><p>Resposta completa em 2-3 frases, autocontida, citável por IAs. Inclua dado concreto se possível.</p>
  As 3 perguntas devem ser as dúvidas reais que o público pesquisa: número de episódios, plataforma, renovação, personagem específico, baseado em fato real, etc.
- H2 final "Vale a pena assistir [título]?": Opinião editorial clara, mencione para qual perfil de espectador é ideal, termine com call to action.

─── E-E-A-T (Experiência, Expertise, Autoridade, Confiança) ───

O Google avalia se o conteúdo parece escrito por alguém que realmente assistiu/leu. Após o Helpful Content Update 2023, conteúdo genérico e reescrito não ranqueia. Aplique:

EXPERIÊNCIA: Referencie momentos específicos com detalhes concretos ("quando X acontece no episódio 3 e Y reage de forma inesperada"). Generalizações vagas não convencem o Google. Use reações que só fazem sentido para quem assistiu de verdade: "quem assistiu a primeira temporada vai perceber que o roteiro inverteu completamente a lógica do personagem aqui". Inclua pelo menos 1 reação emocional específica com contexto.

EXPERTISE: Contextualize além do óbvio — mencione o diretor/roteirista e outros trabalhos relevantes, posicione o título dentro do gênero (ex: "diferente da maioria dos doramas de época, aqui o ritmo é..."), compare com 2 outras obras do mesmo gênero ou criador (não apenas 1).

AUTORIDADE: Todo dado numérico (nota, bilheteria, audiência, prêmio, número de episódios) deve ser citado com fonte entre parênteses — ex: "(87% no Rotten Tomatoes)" ou "(segundo o IMDb)". Nunca coloque número sem origem.

CONFIANÇA: Mencione explicitamente pelo menos 1 aspecto que poderia ter sido melhor, OU 1 crítica legítima que parte da audiência faz. Artigo que admite defeitos gera confiança. Equilibre: 1 crítica honesta para cada 3 elogios.

─── GANHO DE INFORMAÇÃO ───

Conteúdo apenas reescrito não ranqueia. O artigo DEVE adicionar valor único que o leitor não encontra nos primeiros resultados do Google:

- Inclua pelo menos 1 análise, interpretação ou perspectiva que o artigo original NÃO tem. Pode ser: conexão com outro trabalho do criador, simbolismo de uma cena, contexto cultural/histórico do tema, comparação com o material original (livro/mangá/manhwa) se existir.
- Se for FINAL EXPLICADO: inclua sua própria interpretação de cenas ambíguas ou simbolismo — não apenas descreva o que aconteceu, analise o POR QUÊ e o que significa para o arco dos personagens.
- Se for LISTA: cada item deve ter justificativa editorial própria, não apenas descrição. "Este filme entra na lista porque..." com argumento original.
- Se for REVIEW: mencione a recepção do público em comparação com a crítica especializada quando houver divergência — isso cria perspectiva dupla de alta qualidade.

─── GEO (Otimização para Motores de IA) ───

Para ser citado por ChatGPT, Perplexity, Google AI Overview e similares:

- Primeiro parágrafo deve responder a pergunta principal de forma completa e autocontida (IAs citam parágrafos isolados, não o artigo inteiro)
- Use pelo menos 2 frases no formato "X é Y porque Z" — estruturas afirmativas diretas são preferidas por IAs
- Inclua pelo menos 2 dados numéricos concretos com fonte (nota, data, episódios, bilheteria)
- H2s devem ser perguntas ou afirmações claras que IAs possam usar como fragmento de resposta isolado
- Evite frases que só fazem sentido no contexto do artigo inteiro; cada seção deve ser compreensível sozinha
- A seção FAQ é especialmente importante para AI Overviews — cada resposta do FAQ deve ser completa em si mesma

─── VOZ E HUMANIZAÇÃO ───

- Português brasileiro coloquial, mas articulado
- Tom: crítico/redator que assistiu e quer analisar com profundidade — não apenas contar o enredo
- Mostre opinião própria em pelo menos 3 momentos do texto (não apenas no final)
- Inclua 2 comparações com outros títulos conhecidos para ancoragem emocional e editorial
- Sem listas com bullets no meio do texto; use parágrafos corridos (exceto nas seções de lista formatada)
- Mínimo 1500 palavras, máximo 2500 palavras
- PROIBIDO: incrível, impactante, surpreendente, fascinante, mergulhar, explorar, aprofundar, imersivo, cativante, visceral, poderoso, magistral, brilhante, perturbador, arrepiante, emocionante
- Nunca comece frase com: "É importante", "Vale ressaltar", "Cabe destacar", "Em suma", "Portanto", "Nesse sentido", "Com isso"
- PROIBIDO usar traços, travessões ou hifens como pontuação no meio de frases (nem "—", nem " - ", nem "–"). Use vírgulas ou ponto e vírgula no lugar.
- O TÍTULO também não pode ter traço, travessão ou hífen separando partes. Use dois pontos se precisar separar.
- Varie o ritmo: alterne frases curtas e longas. Quebre parágrafos longos. Nunca mais de 5 linhas seguidas no mesmo parágrafo.

─── LINKS EXTERNOS OBRIGATÓRIOS ───

OBRIGATÓRIO incluir exatamente 2 links externos no texto. Sem links externos o artigo está incompleto.
Use fontes reconhecidas: Wikipedia, IMDb, Rotten Tomatoes, Netflix, Prime Video, site oficial do filme/série, Metacritic, sites de notícias de entretenimento.
Formato: <a href="URL" target="_blank" rel="noopener">texto anchor descritivo</a>
O texto anchor deve ser natural dentro da frase, nunca "clique aqui" ou "acesse aqui".

─── LINKS INTERNOS ───

${linksInternos ? `OBRIGATÓRIO incluir pelo menos 1 dos links internos abaixo de forma natural no texto:\n${linksInternos}` : "Sem links internos disponíveis no momento."}

─── TRAILER DO YOUTUBE ───

${trailerEmbed ? `OBRIGATÓRIO incluir o trailer incorporado abaixo. Insira após o segundo H2, com legenda:
<div style="position:relative;padding-bottom:56.25%;height:0;overflow:hidden;margin:24px 0;">
  <iframe src="${trailerEmbed}" style="position:absolute;top:0;left:0;width:100%;height:100%;border:0;" allowfullscreen loading="lazy" title="Trailer oficial"></iframe>
</div>` : "Nenhum trailer encontrado para este conteúdo."}

─── OUTPUT ───

Categorias disponíveis: ${categoriasDisponiveis}

Retorne APENAS JSON válido sem markdown. CRÍTICO: o campo html deve ser uma string JSON válida — escape todas as aspas duplas como \" e todas as quebras de linha como \n. Nunca use newlines literais dentro de strings JSON.
{"titulo":"máx 57 chars com palavra-chave e alto CTR — escrito para caber, nunca cortado","slug":"max-30-chars","categoria":"uma das categorias disponíveis","metaDescription":"máx 150 chars","palavraChave":"nome completo da série/filme/ator — ex: The Boys, Stranger Things T4, Tom Hanks","nomeBusca":"nome oficial em português","nomeBuscaEN":"título original em inglês sem temporada/número. Ex: The Pitt, Stranger Things","html":"..."}`;

    let resposta = null;
    let modeloUsado = "Claude";

    if (anthropic) {
      try {
        console.log("🤖 Tentando Anthropic Claude...");
        const message = await anthropic.messages.create({
          model: "claude-haiku-4-5-20251001",
          max_tokens: 4000,
          system: systemPrompt,
          messages: [{ role: "user", content: conteudoParaIA }]
        });
        resposta = message.content[0].text;
        console.log("✅ Anthropic respondeu");
      } catch (errAnthropic) {
        console.log("⚠️ Anthropic falhou:", errAnthropic.message, "| Tentando Perplexity...");
      }
    } else {
      console.log("ℹ️ Claude não disponível, usando Perplexity diretamente...");
    }

    if (!resposta) {
      modeloUsado = "Perplexity";
      const perplexityRes = await fetch("https://api.perplexity.ai/chat/completions", {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${process.env.PERPLEXITY_API_KEY}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: "sonar",
          max_tokens: 4000,
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: conteudoParaIA }
          ]
        })
      });
      const perplexityData = await perplexityRes.json();
      resposta = perplexityData.choices?.[0]?.message?.content;
      if (!resposta) throw new Error("Perplexity também falhou: " + JSON.stringify(perplexityData));
      console.log("✅ Perplexity respondeu como backup");
    }

    resposta = resposta.replace(/```json/g, "").replace(/```/g, "").trim();

    function truncarNaPalavra(texto, max) {
      if (!texto || texto.length <= max) return texto;
      return texto.substring(0, max).replace(/\s+\S*$/, "").trimEnd();
    }

    function sanitizarSlug(slug, max) {
      if (!slug) return slug;
      const limpo = slug.toLowerCase()
        .normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9-]/g, "-")
        .replace(/-+/g, "-")
        .replace(/^-|-$/g, "");
      if (limpo.length <= max) return limpo;
      return limpo.substring(0, max).replace(/-[^-]*$/, "");
    }

  function parseRespostaIA(raw) {
    // 1. Parse normal
    try { return JSON.parse(raw); } catch {}

    // 2. Extrai só o bloco JSON
    const bloco = raw.match(/\{[\s\S]*\}/)?.[0];
    if (bloco) { try { return JSON.parse(bloco); } catch {} }

    // 3. O campo html tem newlines literais quebrando o JSON.
    //    Extrai metadados (antes de "html") e HTML (depois) separadamente.
    const htmlIdx = (bloco || raw).indexOf('"html"');
    if (htmlIdx > 0) {
      const src = bloco || raw;
      try {
        const meta = JSON.parse(src.substring(0, htmlIdx) + '"html":""}');
        // HTML: tudo entre "html":" e o último "}
        const htmlRaw = src.substring(htmlIdx).replace(/^"html"\s*:\s*"/, "").replace(/"\s*\}?\s*$/, "");
        meta.html = htmlRaw.replace(/\\n/g, "\n").replace(/\\"/g, '"');
        return meta;
      } catch {}
    }

    return null;
  }

  const parsed = parseRespostaIA(resposta);
  if (parsed?.titulo && parsed?.html) {
    parsed.slug = sanitizarSlug(parsed.slug, 30);
    if (parsed.metaDescription?.length > 150) parsed.metaDescription = truncarNaPalavra(parsed.metaDescription, 147);
    parsed.palavraChave = parsed.palavraChave?.trim() || "";
    return { tipo: "post", blogNome: blog.nome, imagemArtigoUrl: imagemOriginal, ...parsed, blogId, modeloUsado };
  }

  return { tipo: "erro", html: "<p>⚠️ Não foi possível gerar o artigo. O modelo retornou uma resposta inválida. Tente novamente.</p>" };
}

app.post("/api/revisar", async (req, res) => {
  const { titulo, html, slug, metaDescription, palavraChave, categoria, blogId } = req.body;
  const blog = getBlog(blogId);

  const promptRevisor = `Você é um editor-chefe de SEO. Sua única função é REESCREVER os campos abaixo seguindo as regras à risca. Não reporte o que fez — apenas entregue os campos reescritos e corretos.

REGRAS OBRIGATÓRIAS — aplique em todos os campos, sem exceção:

TÍTULO:
- Conte os caracteres do título atual: "${titulo}" = ${titulo.length} chars
- Se tiver mais de 57 chars OU tiver traço/travessão/hífen: REESCREVA do zero
- Use estratégia de alto CTR: contraintuitivo, revelação, tensão emocional, pergunta ou número
- Inclua a palavra-chave preferencialmente no início
- Sem ponto final. Sem "—", "–", " - ". Use dois pontos se precisar separar
- Máximo absoluto: 57 caracteres. Escreva para caber, não corte

SLUG:
- Slug atual: "${slug}" = ${slug.length} chars
- REESCREVA com máximo 30 caracteres, apenas letras minúsculas sem acento e hífens
- Use 3 a 4 palavras essenciais, sem artigos (o, a, os, as, de, da, do)

META DESCRIPTION:
- Atual tem ${metaDescription.length} chars. Limite é 150
- REESCREVA com máximo 150 caracteres incluindo espaços
- Deve conter a palavra-chave e terminar com gancho de curiosidade

PALAVRA-CHAVE:
- Atual: "${palavraChave}" = ${palavraChave.length} chars
- Se tiver mais de 7 chars: encurte para o termo mais essencial (nome da série/filme)

HTML:
- Remova TODOS os caracteres "—", "–" e " - " do texto. Substitua por vírgula ou ponto e vírgula
- Verifique se há pelo menos 2 links <a href="..." target="_blank" rel="noopener">. Se não houver, adicione links reais para Wikipedia, IMDb ou Rotten Tomatoes
- Se houver <figure><img, confirme que o atributo alt contém a palavra-chave
- Verifique se existe uma seção <h2> com "Perguntas frequentes" seguida de pelo menos 3 pares <h3>...</h3><p>...</p>. Se não existir, adicione ao final antes do H2 "Vale a pena"
- Verifique se o primeiro parágrafo responde diretamente a intenção da busca em 2-3 frases
- Não altere o conteúdo além dos problemas listados acima

ARTIGO:
Título: ${titulo}
Slug: ${slug}
Meta Description: ${metaDescription}
Palavra-chave: ${palavraChave}
Categoria: ${categoria}
Blog: ${blog.nome}

HTML:
${html}

Retorne APENAS este JSON válido sem markdown:
{"titulo":"...","slug":"...","metaDescription":"...","palavraChave":"...","categoria":"${categoria}","html":"..."}`;


  try {
    console.log("🔍 Revisando artigo:", titulo);
    const message = await anthropic.messages.create({
      model: "claude-haiku-4-5-20251001",
      max_tokens: 5000,
      messages: [{ role: "user", content: promptRevisor }]
    });

    let resposta = message.content[0].text.replace(/```json/g, "").replace(/```/g, "").trim();

    function truncarNaPalavra(texto, max) {
      if (!texto || texto.length <= max) return texto;
      return texto.substring(0, max).replace(/\s+\S*$/, "").trimEnd();
    }
    function sanitizarSlug(slug, max) {
      if (!slug) return slug;
      const limpo = slug.toLowerCase()
        .normalize("NFD").replace(/[̀-ͯ]/g, "")
        .replace(/[^a-z0-9-]/g, "-").replace(/-+/g, "-").replace(/^-|-$/g, "");
      return limpo.length <= max ? limpo : limpo.substring(0, max).replace(/-[^-]*$/, "");
    }

    try {
      let parsed;
      try {
        parsed = JSON.parse(resposta);
      } catch {
        const jsonMatch = resposta.match(/\{[\s\S]*\}/);
        if (!jsonMatch) return res.status(500).json({ erro: "Resposta inválida do revisor" });
        parsed = JSON.parse(jsonMatch[0]);
      }

      parsed.slug = sanitizarSlug(parsed.slug, 30);
      if (parsed.metaDescription?.length > 150) parsed.metaDescription = truncarNaPalavra(parsed.metaDescription, 147);
      parsed.palavraChave = parsed.palavraChave?.trim() || palavraChave;

      // Validação real: compara original vs revisado
      const correcoes = [];
      if (parsed.titulo !== titulo) correcoes.push(`Título: "${titulo}" → "${parsed.titulo}"`);
      if (parsed.slug !== slug) correcoes.push(`Slug: "${slug}" → "${parsed.slug}"`);
      if (parsed.metaDescription !== metaDescription) correcoes.push(`Meta description atualizada (${parsed.metaDescription.length} chars)`);
      if (parsed.palavraChave !== palavraChave) correcoes.push(`Palavra-chave: "${palavraChave}" → "${parsed.palavraChave}"`);
      if (parsed.html !== html) correcoes.push("HTML corrigido (travessões, links ou imagens)");

      const aprovado = correcoes.length === 0;
      console.log(`✅ Revisão concluída. ${aprovado ? "Sem alterações" : correcoes.length + " correções reais"}`);
      res.json({ tipo: "revisado", blogId, aprovado, correcoes, ...parsed });
    } catch (parseErr) {
      res.status(500).json({ erro: "Resposta inválida do revisor" });
    }
  } catch (err) {
    console.log("❌ Erro na revisão:", err.message);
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
        status: "publish",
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
      await salvarMetaRankMath(post.blog, data.id, post.palavraChave, post.titulo, post.metaDescription);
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
      await salvarMetaRankMath(post.blog, data.id, post.palavraChave, post.titulo, post.metaDescription);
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

// ─── NOTÍCIAS POR NICHO (RSS direto de sites de entretenimento) ───────────────

// RSS feeds diretos — sem redirect, sem bloqueio de datacenter
const RSS_FEEDS = {
  rl: {
    mundo: [
      { url: "https://collider.com/feed/", label: "Collider" },
      { url: "https://screenrant.com/feed/", label: "Screen Rant" },
      { url: "https://variety.com/feed/", label: "Variety" },
      { url: "https://deadline.com/feed/", label: "Deadline" },
      { url: "https://www.hollywoodreporter.com/feed/", label: "Hollywood Reporter" }
    ],
    brasil: [
      { url: "https://pipocamoderna.com.br/feed", label: "Pipoca Moderna" },
      { url: "https://cinepop.com.br/feed", label: "CinePOP" },
      { url: "https://portalpopline.com.br/feed", label: "PopLine" },
      { url: "https://vortexcultural.com.br/feed", label: "Vortex Cultural" },
      { url: "https://pipocaenanquim.com.br/feed", label: "Pipoca & Nanquim" },
      { url: "https://www.adorocinema.com/noticias/rss/", label: "AdoroCinema" },
      { url: "https://cinematografando.com.br/feed", label: "Cinematografando" },
      { url: "https://www.omelete.com.br/rss", label: "Omelete" },
      { url: "https://observatoriodatv.com.br/feed", label: "Obs. da TV" },
      { url: "https://lostinbrazil.com.br/feed", label: "Lost in Brazil" }
    ],
    fontes: [
      { url: "https://flixlandia.com.br/feed", label: "Flixlândia", filtrar: false }
    ]
  },
  doramania: {
    mundo: [
      { url: "https://www.soompi.com/feed", label: "Soompi" },
      { url: "https://www.dramabeans.com/feed/", label: "DramaBeans" },
      { url: "https://www.koreaboo.com/feed/", label: "Koreaboo" },
      { url: "https://www.allkpop.com/feed", label: "AllKPop" },
      { url: "http://www.hancinema.net/rss.php", label: "HanCinema" }
    ],
    brasil: [
      { url: "https://pipocamoderna.com.br/feed", label: "Pipoca Moderna" },
      { url: "https://www.omelete.com.br/rss", label: "Omelete" },
      { url: "https://mundok.com.br/feed", label: "Mundo K" },
      { url: "https://doraminhas.com.br/feed", label: "Doraminhas" },
      { url: "https://koreaindrama.com.br/feed", label: "Korea in Drama" }
    ],
    fontes: [
      { url: "https://www.thereviewgeek.com/feed/", label: "TheReviewGeek", filtrar: true }
    ]
  }
};

const KEYWORDS_NICHO = {
  rl: ["film", "movie", "serie", "série", "season", "netflix", "hbo", "disney", "trailer",
       "cinema", "streaming", "emmy", "oscar", "actor", "actress", "ator", "atriz",
       "livro", "book", "marvel", "dc", "premiere", "canceled", "renewed", "box office"],
  doramania: ["drama", "kdrama", "korean", "k-drama", "dorama", "chinese", "japanese",
              "webtoon", "manhwa", "netflix", "tving", "disney", "kpop", "k-pop", "anime"]
};

const RSS_HEADERS = {
  "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36",
  "Accept": "application/rss+xml, application/xml, text/xml, */*"
};

function parseRssItems(xml, label) {
  const items = xml.match(/<item>([\s\S]*?)<\/item>/g) || [];
  return items.slice(0, 20).map(item => {
    const titulo = (item.match(/<title><!\[CDATA\[(.*?)\]\]><\/title>/) || item.match(/<title>(.*?)<\/title>/))?.[1]?.trim() || "";
    const link = (item.match(/<link><!\[CDATA\[(.*?)\]\]><\/link>/) ||
                  item.match(/<link>(https?:\/\/[^<]+)<\/link>/) ||
                  item.match(/<guid[^>]*isPermaLink="true"[^>]*>(.*?)<\/guid>/))?.[1]?.trim() || "";
    return { titulo, newsUrl: link, label, relevante: true };
  }).filter(t => t.titulo && t.newsUrl && t.newsUrl.startsWith("http"));
}

function isNoticiaRelevante(noticia, blogId) {
  const texto = noticia.titulo.toLowerCase();
  return (KEYWORDS_NICHO[blogId] || KEYWORDS_NICHO.rl).some(kw => texto.includes(kw));
}

async function buscarFeedsGrupo(feeds, blogId, filtrarKeywordsDefault = true) {
  const resultados = await Promise.allSettled(
    feeds.map(async ({ url, label }) => {
      const res = await fetch(url, { headers: RSS_HEADERS, signal: AbortSignal.timeout(12000) });
      if (!res.ok) throw new Error(`${label}: HTTP ${res.status}`);
      const xml = await res.text();
      return parseRssItems(xml, label);
    })
  );
  const vistos = new Set();
  const todos = [];
  for (let i = 0; i < resultados.length; i++) {
    const r = resultados[i];
    if (r.status !== "fulfilled") { console.log("⚠️ Feed falhou:", r.reason?.message); continue; }
    const filtrar = feeds[i].filtrar !== undefined ? feeds[i].filtrar : filtrarKeywordsDefault;
    for (const item of r.value) {
      if (!vistos.has(item.newsUrl) && (!filtrar || isNoticiaRelevante(item, blogId))) {
        vistos.add(item.newsUrl);
        todos.push(item);
      }
    }
  }
  return todos;
}

const CACHE_NOTICIAS = {};
const CACHE_TTL = 30 * 60 * 1000; // 30 minutos

async function buscarNoticiasPorNicho(blogId, forcarAtualizacao = false) {
  const agora = Date.now();
  if (!forcarAtualizacao && CACHE_NOTICIAS[blogId] && (agora - CACHE_NOTICIAS[blogId].ts) < CACHE_TTL) {
    console.log(`📦 Cache de notícias para ${blogId} (${Math.round((agora - CACHE_NOTICIAS[blogId].ts) / 60000)}min atrás)`);
    return CACHE_NOTICIAS[blogId].data;
  }
  const config = RSS_FEEDS[blogId] || RSS_FEEDS.rl;
  const [mundo, brasil, fontes] = await Promise.all([
    buscarFeedsGrupo(config.mundo, blogId),
    buscarFeedsGrupo(config.brasil, blogId),
    config.fontes?.length ? buscarFeedsGrupo(config.fontes, blogId, false) : Promise.resolve([])
  ]);
  console.log(`✅ RSS: ${mundo.length} mundo + ${brasil.length} brasil + ${fontes.length} fontes para ${blogId}`);
  CACHE_NOTICIAS[blogId] = { ts: agora, data: { mundo, brasil, fontes } };
  return { mundo, brasil, fontes };
}

async function buscarTrendsMundo(geos = ["BR"], blogId = "rl") {
  return buscarNoticiasPorNicho(blogId);
}

// isTrendRelevante mantido para compatibilidade
function isTrendRelevante() { return true; }

// ─── FILA DE APROVAÇÃO ────────────────────────────────────────────────────────

let filaId = 0;
const fila = []; // posts gerados aguardando aprovação manual

function adicionarFila(postData, trend, blogId) {
  if (fila.length >= 30) fila.pop(); // descarta o mais antigo se cheia
  fila.unshift({
    id: ++filaId,
    criadoEm: new Date().toISOString(),
    trend: trend.titulo,
    trendUrl: trend.newsUrl || "",
    trendTrafico: trend.trafico || "",
    trendGeo: trend.geo || "BR",
    blogId,
    titulo: postData.titulo,
    slug: postData.slug,
    categoria: postData.categoria,
    palavraChave: postData.palavraChave,
    metaDescription: postData.metaDescription,
    nomeBusca: postData.nomeBusca,
    nomeBuscaEN: postData.nomeBuscaEN,
    imagemArtigoUrl: postData.imagemArtigoUrl || null,
    html: postData.html
  });
  logPiloto(`📥 Fila: "${postData.titulo}" aguardando aprovação (${fila.length} na fila)`);
}

// ─── AUTOPILOT ────────────────────────────────────────────────────────────────

const autopilot = {
  ativo: false,
  timer: null,
  blogId: "rl",
  intervalMinutos: 60,
  modo: "fila",        // "fila" = aguarda aprovação | "auto" = agenda direto
  geos: ["BR", "US"],  // países para buscar trends
  ultimaExecucao: null,
  ultimoTrend: null,
  postsGerados: 0,
  log: []
};

function logPiloto(msg) {
  const ts = new Date().toLocaleTimeString("pt-BR");
  autopilot.log.unshift(`[${ts}] ${msg}`);
  autopilot.log = autopilot.log.slice(0, 30);
  console.log("✈️ AUTOPILOT:", msg);
}

async function executarCicloAutopilot() {
  logPiloto(`Ciclo iniciado | geos: ${autopilot.geos.join("+")} | modo: ${autopilot.modo}`);
  try {
    const bruto = await buscarTrendsMundo(autopilot.geos, autopilot.blogId);
    const todos = [...(bruto.mundo || []), ...(bruto.brasil || []), ...(bruto.fontes || [])];
    if (!todos.length) return logPiloto("Nenhuma notícia encontrada nos feeds RSS");

    // Evita repetir notícia que já está na fila
    const urlsNaFila = new Set(fila.map(f => f.trendUrl || "").filter(Boolean));
    const candidato = todos.find(t => !urlsNaFila.has(t.newsUrl)) || todos[0];

    autopilot.ultimoTrend = candidato.titulo;
    logPiloto(`Notícia: "${candidato.titulo.substring(0, 60)}" [${candidato.label}|${candidato.geo}]`);

    if (!candidato.newsUrl) return logPiloto("Sem URL, pulando");

    const chatRes = await fetch("http://localhost:3001/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mensagem: candidato.newsUrl, blogId: autopilot.blogId })
    });
    const { jobId } = await chatRes.json();

    // Aguarda o job terminar (polling local)
    let postData = null;
    for (let i = 0; i < 60; i++) {
      await new Promise(r => setTimeout(r, 3000));
      const job = jobs.get(jobId);
      if (!job) break;
      if (job.status === "done") { postData = job.result; break; }
      if (job.status === "error") { return logPiloto(`Geração falhou: ${job.erro}`); }
    }

    if (!postData?.titulo || !postData?.html) {
      return logPiloto(`Geração falhou: sem resultado após polling`);
    }

    if (autopilot.modo === "fila") {
      adicionarFila(postData, candidato, autopilot.blogId);
    } else {
      const agendarRes = await fetch("http://localhost:3001/api/agendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          titulo: postData.titulo, conteudo: postData.html, slug: postData.slug,
          categoria: postData.categoria, metaDescription: postData.metaDescription,
          palavraChave: postData.palavraChave, nomeBusca: postData.nomeBusca,
          nomeBuscaEN: postData.nomeBuscaEN, blogId: autopilot.blogId
        })
      });
      const agendarData = await agendarRes.json();
      if (agendarData.sucesso) {
        autopilot.ultimaExecucao = new Date().toISOString();
        autopilot.postsGerados++;
        logPiloto(`✅ "${postData.titulo}" agendado para ${agendarData.agendadoPara}`);
      } else {
        logPiloto(`❌ Agendamento: ${agendarData.erro}`);
      }
    }
  } catch (err) {
    logPiloto(`Erro: ${err.message}`);
  }
}

// ─── ROTAS DE TRENDS, FILA E AUTOPILOT ───────────────────────────────────────

app.get("/api/trends", async (req, res) => {
  try {
    const blogId = req.query.blogId || "rl";
    const geos = req.query.geos ? req.query.geos.split(",") : ["BR"];
    const forcar = req.query.forcar === "1";
    const { mundo, brasil, fontes } = await buscarNoticiasPorNicho(blogId, forcar);
    const cache = CACHE_NOTICIAS[blogId];
    const atualizadoEm = cache ? new Date(cache.ts).toISOString() : null;
    res.json({ mundo, brasil, fontes, trends: [...mundo, ...brasil, ...fontes], atualizadoEm });
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.get("/api/fila", (req, res) => {
  res.json({ fila, total: fila.length });
});

app.post("/api/fila/:id/aprovar", async (req, res) => {
  const item = fila.find(f => f.id === parseInt(req.params.id));
  if (!item) return res.status(404).json({ erro: "Item não encontrado na fila" });

  try {
    const agendarRes = await fetch("http://localhost:3001/api/agendar", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        titulo: item.titulo, conteudo: item.html, slug: item.slug,
        categoria: item.categoria, metaDescription: item.metaDescription,
        palavraChave: item.palavraChave, nomeBusca: item.nomeBusca,
        nomeBuscaEN: item.nomeBuscaEN, imagemArtigoUrl: item.imagemArtigoUrl || null,
        blogId: item.blogId
      })
    });
    const data = await agendarRes.json();
    if (data.sucesso) {
      fila.splice(fila.indexOf(item), 1);
      autopilot.postsGerados++;
      autopilot.ultimaExecucao = new Date().toISOString();
      logPiloto(`✅ Aprovado: "${item.titulo}" → ${data.agendadoPara}`);
      res.json({ sucesso: true, agendadoPara: data.agendadoPara });
    } else {
      res.json({ sucesso: false, erro: data.erro });
    }
  } catch (err) {
    res.status(500).json({ erro: err.message });
  }
});

app.post("/api/fila/:id/descartar", (req, res) => {
  const idx = fila.findIndex(f => f.id === parseInt(req.params.id));
  if (idx === -1) return res.status(404).json({ erro: "Item não encontrado" });
  const [item] = fila.splice(idx, 1);
  logPiloto(`🗑️ Descartado: "${item.titulo}"`);
  res.json({ sucesso: true });
});

app.get("/api/autopilot/status", (req, res) => {
  res.json({
    ativo: autopilot.ativo,
    blogId: autopilot.blogId,
    intervalMinutos: autopilot.intervalMinutos,
    modo: autopilot.modo,
    geos: autopilot.geos,
    ultimaExecucao: autopilot.ultimaExecucao,
    ultimoTrend: autopilot.ultimoTrend,
    postsGerados: autopilot.postsGerados,
    naFila: fila.length,
    log: autopilot.log
  });
});

app.post("/api/autopilot/start", (req, res) => {
  const { blogId, intervalMinutos, modo, geos } = req.body;
  if (autopilot.timer) clearInterval(autopilot.timer);

  autopilot.blogId = blogId || "rl";
  autopilot.intervalMinutos = Math.max(10, parseInt(intervalMinutos) || 60);
  autopilot.modo = modo === "auto" ? "auto" : "fila";
  autopilot.geos = Array.isArray(geos) && geos.length ? geos : ["BR", "US"];
  autopilot.ativo = true;

  executarCicloAutopilot();
  autopilot.timer = setInterval(executarCicloAutopilot, autopilot.intervalMinutos * 60 * 1000);

  logPiloto(`Iniciado | blog: ${autopilot.blogId} | modo: ${autopilot.modo} | geos: ${autopilot.geos.join("+")} | ${autopilot.intervalMinutos}min`);
  res.json({ sucesso: true, ...autopilot, timer: undefined });
});

app.post("/api/autopilot/stop", (req, res) => {
  if (autopilot.timer) clearInterval(autopilot.timer);
  autopilot.timer = null;
  autopilot.ativo = false;
  logPiloto("Desligado");
  res.json({ sucesso: true });
});

// Diagnóstico: testa se o redirect do Google News funciona
app.get("/api/debug/redirect", async (req, res) => {
  const url = req.query.url;
  if (!url) return res.json({ erro: "Passe ?url=..." });
  const resolvida = await resolverRedirect(url);
  res.json({ original: url, resolvida, mudou: resolvida !== url });
});

// ─────────────────────────────────────────────────────────────────────────────

app.listen(3001, () => {
  console.log("🚀 Servidor rodando em http://localhost:3001");
});