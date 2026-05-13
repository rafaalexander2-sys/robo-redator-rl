import express from "express";
import cors from "cors";
import fetch from "node-fetch";
import * as cheerio from "cheerio";
import dotenv from "dotenv";
import Anthropic from "@anthropic-ai/sdk";

dotenv.config({ override: true });

const anthropic = new Anthropic({ apiKey: process.env.ANTHROPIC_API_KEY });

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
    mediaId = await uploadImagemWP(blog, imagemUrl, palavraChave || nomeBusca || titulo);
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

  const imagemOriginal = conteudoOriginal?.imagemURL || null;
  const fonteURL = mensagem.startsWith("http") ? new URL(mensagem).hostname.replace("www.", "") : null;

  const conteudoParaIA = conteudoOriginal
    ? `TÍTULO ORIGINAL: ${conteudoOriginal.titulo}\n\nCONTEÚDO ORIGINAL:\n${conteudoOriginal.conteudo}`
    : `TEMA: ${mensagem}`;

  const categoriasDisponiveis = Object.keys(blog.categorias).join("|");

  try {
    const systemPrompt = `Você é um redator sênior de SEO e GEO para o blog ${blog.nome} (${blog.url}), ${blog.prompt}. Escreve artigos que ranqueiam no topo do Google Brasil, aparecem nos AI Overviews e são citados por IAs como ChatGPT, Perplexity e Gemini.

REGRA ABSOLUTA: Use apenas fatos do conteúdo fornecido. Jamais invente nomes, datas ou eventos. Prefira omitir a inventar.

─── METADADOS ───

NOME OFICIAL: Use o nome em português como divulgado no Brasil (Netflix, cinemas, etc). Se não souber, mantenha o inglês.

PALAVRA-CHAVE: máximo 7 caracteres no total. Deve aparecer no título, na primeira frase do texto, na metaDescription e no slug.
DENSIDADE DA PALAVRA-CHAVE: exatamente 2% do total de palavras do artigo. Para um artigo de 1000 palavras isso significa aproximadamente 20 ocorrências; para 1500 palavras, aproximadamente 30 ocorrências. Distribua de forma natural ao longo de todo o texto, nunca em sequência ou de forma forçada. A palavra-chave deve aparecer em: título, primeiro parágrafo, pelo menos um H2, meio do artigo e parágrafo final.

TÍTULO (máximo 60 caracteres totais, sem ponto final, sem traço, sem travessão): O título é a peça mais importante. Deve gerar clique compulsivo. Use obrigatoriamente uma dessas estratégias de alto CTR:

• CONTRAINTUITIVO: vai contra o que o leitor espera. Ex: "Por que The Boys piorou ao ficar bom"
• REVELAÇÃO PROIBIDA: sugere que o leitor não sabe algo importante. Ex: "O detalhe de Gen V que ninguém percebeu"
• TENSÃO EMOCIONAL: gera urgência ou medo de perder. Ex: "The Boys acaba e deixa uma pergunta sem resposta"
• PERGUNTA QUE COÇA: a resposta parece óbvia mas não é. Ex: "Gen V é melhor que The Boys?"
• NÚMERO ESPECÍFICO: credibilidade e escaneabilidade. Ex: "3 motivos para The Boys T5 decepcionar"

Nunca use títulos genéricos descritivos. O leitor deve sentir que PRECISA clicar.
❌ "The Boys T5: tudo sobre a nova temporada"
✅ "The Boys T5 promete o que as outras temporadas erraram"

META DESCRIPTION (máximo 150 caracteres totais): Inclua a palavra-chave e termine com gancho de curiosidade ou urgência.

SLUG (máximo 70 caracteres totais): palavras separadas por hífen, sem acentos, sem números desnecessários.

─── FORMATO DO ARTIGO ───

Escolha o mais adequado ao tema:
• FINAL EXPLICADO — finales de temporada ou série
• HISTÓRIA REAL — baseado em fatos reais
• LISTA SIMILAR — recomendações por similaridade
• DESTINO DE PERSONAGEM — o que acontece com X
• MELHORES EPISÓDIOS — séries longas
• REVIEW/ANÁLISE — estreias e lançamentos

─── ESTRUTURA HTML ───

Não inclua H1 (o WordPress adiciona).
- § 1: Responde direto a pergunta principal. Palavra-chave na 1ª frase. (GEO: esse parágrafo deve ser autocontido e citável por IAs)
- § 2: Contextualiza para quem não assistiu.
- H2 principal: Aprofunda com 3+ parágrafos densos.
${imagemOriginal ? `- IMAGEM NO MEIO: após o H2 principal, insira exatamente este bloco HTML (substitua PALAVRA_CHAVE pela palavraChave definida): <figure><img src="${imagemOriginal}" alt="PALAVRA_CHAVE" style="width:100%;height:auto;border-radius:8px;margin:16px 0;" /><figcaption>PALAVRA_CHAVE${fonteURL ? ` | Fonte: ${fonteURL}` : ""}</figcaption></figure>` : ""}
- H2 secundário: Responde a 2ª dúvida mais buscada.
- H2 extra: Curiosidade ou contexto que agrega valor real.
- H2 final "Vale a pena?": Opinião editorial clara + call to action.

─── E-E-A-T (Experiência, Expertise, Autoridade, Confiança) ───

O Google avalia se o conteúdo parece escrito por alguém que realmente assistiu/leu. Aplique:

EXPERIÊNCIA: Escreva como quem viveu aquilo. Use reações reais ("a cena do terceiro episódio pega de surpresa"), comparações pessoais ("quem assistiu a primeira temporada vai notar a diferença") e detalhes que só aparecem ao assistir de verdade.

EXPERTISE: Demonstre conhecimento do gênero. Contextualize dentro da obra do diretor, compare com outros títulos do mesmo criador, mencione referências cinematográficas ou literárias relevantes quando presentes no conteúdo fornecido.

AUTORIDADE: Use dados concretos (notas, bilheteria, audiência) que estejam no conteúdo original. Cite fontes quando mencionar avaliações (ex: "87% no Rotten Tomatoes").

CONFIANÇA: Seja honesto sobre pontos fracos. Um artigo que admite defeitos é mais confiável que propaganda pura. Se algo não funciona bem, diga — mas equilibre com o que funciona.

─── GEO (Otimização para Motores de IA) ───

Para ser citado por ChatGPT, Perplexity, Google AI Overview e similares:

- Primeiro parágrafo deve responder a pergunta principal de forma completa e autocontida (IAs citam parágrafos isolados)
- Use pelo menos 1 frase no formato "X é Y porque Z" — estruturas afirmativas diretas são preferidas por IAs
- Inclua pelo menos 1 dado numérico concreto (nota, data, bilheteria, número de episódios)
- H2s devem ser perguntas ou afirmações claras que IAs possam usar como fragmento de resposta
- Evite frases que só fazem sentido no contexto do artigo inteiro; cada seção deve ser compreensível sozinha

─── VOZ E HUMANIZAÇÃO ───

- Português brasileiro coloquial, mas articulado
- Tom: amigo que acabou de assistir e quer contar — direto, sem rodeios
- Mostre opinião própria em pelo menos 2 momentos do texto (não apenas no final)
- Inclua 1 comparação com outro título conhecido para ancoragem emocional do leitor
- Sem listas com bullets no meio do texto; use parágrafos corridos
- Mínimo 1000 palavras, máximo 1500 palavras
- PROIBIDO: incrível, impactante, surpreendente, fascinante, mergulhar, explorar, aprofundar, imersivo, cativante, visceral, poderoso, magistral
- Nunca comece frase com: "É importante", "Vale ressaltar", "Cabe destacar", "Em suma", "Portanto", "Nesse sentido"
- PROIBIDO usar traços, travessões ou hifens como pontuação no meio de frases (nem "—", nem " - ", nem "–"). Use vírgulas ou ponto e vírgula no lugar.
- O TÍTULO também não pode ter traço, travessão ou hífen separando partes. Use dois pontos se precisar separar.
- Varie o ritmo: alterne frases curtas e longas. Quebre parágrafos longos.

─── LINKS ───

Internos (inclua pelo menos 1 se disponível): ${linksInternos || "nenhum"}
Externos: 2–3 links relevantes com target="_blank" rel="noopener"

─── OUTPUT ───

Categorias disponíveis: ${categoriasDisponiveis}

Retorne APENAS JSON válido sem markdown:
{"titulo":"máx 60 chars sem traço ou travessão","slug":"max-70-chars","categoria":"uma das categorias disponíveis","metaDescription":"máx 150 chars","palavraChave":"máx 7 chars","nomeBusca":"nome oficial em português","nomeBuscaEN":"título original em inglês sem temporada/número. Ex: The Pitt, Stranger Things","html":"..."}`;

    let resposta = null;
    let modeloUsado = "Claude";

    try {
      console.log("🤖 Tentando Anthropic Claude...");
      const message = await anthropic.messages.create({
        model: "claude-sonnet-4-6",
        max_tokens: 4000,
        system: systemPrompt,
        messages: [{ role: "user", content: conteudoParaIA }]
      });
      resposta = message.content[0].text;
      console.log("✅ Anthropic respondeu");
    } catch (errAnthropic) {
      console.log("⚠️ Anthropic falhou:", errAnthropic.message, "| Tentando Perplexity...");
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

    try {
      const parsed = JSON.parse(resposta);
      if (parsed.titulo?.length > 60) parsed.titulo = parsed.titulo.substring(0, 57) + "...";
      if (parsed.slug?.length > 70) parsed.slug = parsed.slug.substring(0, 70).replace(/-[^-]*$/, "");
      if (parsed.metaDescription?.length > 150) parsed.metaDescription = parsed.metaDescription.substring(0, 147) + "...";
      if (parsed.palavraChave?.length > 7) parsed.palavraChave = parsed.palavraChave.substring(0, 7);
      res.json({ tipo: "post", blogNome: blog.nome, modeloUsado, ...parsed, blogId });
    } catch {
      const jsonMatch = resposta.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try {
          const parsed = JSON.parse(jsonMatch[0]);
          res.json({ tipo: "post", blogNome: blog.nome, modeloUsado, ...parsed, blogId });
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