# ROADMAP — Robo Redator RL
**Projeto:** recortelirico.com.br + doramania.com.br  
**Objetivo:** Transformar de "publicador automático de notícias" em "plataforma de topical authority escalável"

---

## STATUS ATUAL

| Item | Status |
|---|---|
| Backend Node.js/Express no Render | ✅ Ativo |
| Frontend React no Vercel | ✅ Ativo |
| Geração de artigo via Claude Haiku | ✅ Ativo |
| Publicação/agendamento no WordPress | ✅ Ativo |
| RSS feeds + autopilot | ✅ Ativo |
| Polling job queue (sem SSE) | ✅ Ativo |
| E-E-A-T + FAQ obrigatório no prompt | ✅ Implementado |
| Schema markup automático (JSON-LD) | ✅ Implementado |
| Internal linking automático | ✅ Implementado |
| Modo Cluster (topical authority) | ✅ Implementado |

---

## FASE 1 — BASE (CONCLUÍDA)

Fundação técnica e correções críticas.

- [x] Migração SSE → polling (elimina timeout Render)
- [x] Autopilot corrigido (flatten array buscarTrendsMundo)
- [x] Flixlândia: filtro por feed (`filtrar: false`)
- [x] TheReviewGeek tab no Doramania
- [x] Publicação direta (`status: "publish"`)
- [x] Modelo Claude Haiku 4.5 (menos tokens)
- [x] Perplexity como fallback quando Claude sem crédito
- [x] `modeloUsado` visível no dashboard
- [x] Parser JSON 3 camadas (robusto contra newlines do LLM)
- [x] UptimeRobot ping a cada 5min (evita spin-down Render)

---

## FASE 2 — SEO TÉCNICO (CONCLUÍDA)

Fundação de qualidade de conteúdo para recuperar ranking pós-HCU 2023.

- [x] **Prompt E-E-A-T aprimorado**: referências específicas de cenas, dados com fonte, crítica honesta
- [x] **Seção FAQ obrigatória** no artigo (3 perguntas h3+p para People Also Ask)
- [x] **Seção GANHO DE INFORMAÇÃO** no prompt: exige análise que o original não tem
- [x] **GEO otimizado**: 2 frases X/Y/Z, 2 dados numéricos com fonte
- [x] **Word count**: 1.500–2.500 palavras (era 1.000–1.500)
- [x] **Schema markup automático**: Article + FAQPage JSON-LD injetado em todo artigo publicado
- [x] **Internal linking automático**: "Leia também" com posts relacionados do próprio blog
- [x] **Modo Cluster**: gera plano de 8 artigos de topical authority por tópico

---

## FASE 3 — TOPICAL AUTHORITY (PRÓXIMA)

Construir estrutura semântica real no WordPress.

### 3.1 Páginas Pilar
- [ ] Novo tipo de geração: "Página Pilar" (3.000–5.000 palavras, cobre o tópico completamente)
- [ ] Prompt dedicado para pilares (diferente do prompt de artigo de suporte)
- [ ] No UI: botão "Gerar Pilar" na tela de Cluster

### 3.2 Internal Linking Melhorado
- [ ] Ao gerar artigo de suporte, linkar automaticamente para a página pilar do cluster
- [ ] Ao publicar pilar, atualizar artigos de suporte existentes com link para o pilar
- [ ] Limitar: máximo 5 links internos por artigo

### 3.3 Breadcrumb Schema
- [ ] Adicionar BreadcrumbList JSON-LD baseado na categoria
- [ ] Estrutura: Blog > Categoria > Artigo

### 3.4 Related Posts Semânticos
- [ ] No final de cada artigo, seção "Artigos do mesmo cluster"
- [ ] Baseado em categoria + palavra-chave

---

## FASE 4 — KEYWORD INTELLIGENCE

Encontrar keywords certas antes de gerar conteúdo.

### 4.1 Google Suggest Crawler
- [ ] Endpoint `/api/keywords?q=topico` que retorna sugestões do Google Suggest (gratuito)
- [ ] Usa as sugestões para enriquecer os clusters gerados
- [ ] Exibe sugestões no UI do Cluster antes de confirmar

### 4.2 People Also Ask Extractor
- [ ] Scraping das perguntas PAA do Google para um termo
- [ ] Alimenta automaticamente as perguntas do FAQ no artigo
- [ ] Endpoint: `/api/paa?q=keyword`

### 4.3 Keyword Difficulty Filter
- [ ] Filtro simples: número de resultados no Google para keyword entre aspas
- [ ] Classifica como baixo/médio/alto automaticamente
- [ ] Bloqueia geração de artigos com KD estimado alto

---

## FASE 5 — SEARCH CONSOLE LOOP

Feedback loop com dados reais de performance.

### 5.1 Integração Search Console API
- [ ] Conectar Google Search Console API (OAuth)
- [ ] Endpoint `/api/gsc/queries` retorna queries reais com CTR, impressões, posição
- [ ] Dashboard tab "Performance" com dados do GSC

### 5.2 CTR Optimization
- [ ] Identificar artigos com impressões altas mas CTR < 3%
- [ ] Botão "Otimizar título" reescreve title/meta com Claude para aumentar CTR
- [ ] Atualiza automaticamente via WordPress REST API

### 5.3 Position Tracking
- [ ] Listar artigos entre posição 5–15 (zona dourada para otimizar)
- [ ] Sugestão automática: "este artigo precisa de refresh"

### 5.4 Content Refresh Automático
- [ ] Artigos com queda de posição >3 entram em fila de "refresh"
- [ ] Bot reescreve seções específicas mantendo estrutura original

---

## FASE 6 — INDEXAÇÃO E VELOCIDADE

Garantir que o Google encontre e indexe todo o conteúdo.

### 6.1 Google Indexing API
- [ ] Após publicar artigo: ping automático para Google Indexing API
- [ ] Fila de re-indexação para artigos atualizados
- [ ] Status de indexação visível no dashboard

### 6.2 Bing IndexNow
- [ ] Após publicar: ping IndexNow (Bing + Yahoo) — gratuito, 1 linha de código

### 6.3 Sitemap Ping
- [ ] Após publicar: força regeneração do sitemap no WordPress

---

## FASE 7 — MONETIZAÇÃO AVANÇADA

Diversificar receita além do AdSense.

### 7.1 Ezoic (próximo passo imediato)
- [ ] Migrar recortelirico.com.br para Ezoic (plugin WordPress)
- [ ] Ativar: Âncora, Vinheta, In-article mobile
- [ ] Bloquear redes ruins: Criteo BR ($0.09 RPM), Smadex ($0.04 RPM)
- [ ] Sidebar sticky CSS (`position: sticky; top: 20px`)

### 7.2 Amazon Associates Brasil
- [ ] Links de afiliado para obras relacionadas (livros, quadrinhos, Blu-rays)
- [ ] Instrução no prompt para inserir links de afiliado quando relevante

### 7.3 Schema Review (Rating)
- [ ] Para artigos de review: adicionar AggregateRating schema
- [ ] Aparece como estrelas no Google → aumenta CTR

---

## FASE 8 — INFRAESTRUTURA (LONGO PRAZO)

Necessária quando tráfego > 10k pageviews/dia.

### 8.1 Banco de Dados (PostgreSQL)
```
topics (id, nome, slug, blog_id)
clusters (id, topic_id, artigos JSON)
articles (id, cluster_id, titulo, keyword, wp_post_id, status)
internal_links (article_id, linked_article_id)
keyword_metrics (keyword, volume_est, kd_est, updated_at)
gsc_queries (query, clicks, impressions, ctr, position, article_id, date)
```

### 8.2 Embeddings para Similaridade Semântica
- [ ] text-embedding-3-small (OpenAI) para cada artigo publicado
- [ ] Busca por cosine similarity para internal linking mais preciso
- [ ] Substitui busca por keyword no WP API

### 8.3 Job Queue Persistente (BullMQ + Redis)
- [ ] Substituir Map em memória por BullMQ
- [ ] Jobs sobrevivem a restart do servidor
- [ ] Fila de publicação com retry automático

### 8.4 Migração para Servidor Pago
- [ ] Render free tier tem limites (spin-down, CPU, RAM)
- [ ] Quando tráfego crescer: Railway Pro ($5/mês) ou VPS Hostinger
- [ ] Elimina UptimeRobot hack

---

## MÉTRICAS PARA ACOMPANHAR

| Métrica | Hoje | Meta 3 meses | Meta 6 meses |
|---|---|---|---|
| Page views/dia | ~400 | 2.000 | 8.000 |
| Page RPM | $1.13 | $1.50 | $2.00 |
| Receita/mês | ~$18 | ~$90 | ~$480 |
| Keywords rankeadas (pos 1–10) | ? | 50+ | 200+ |
| Artigos publicados (novos) | 0 | +100 | +400 |
| Clusters criados | 0 | 10 | 40 |

---

## PRÓXIMAS 3 AÇÕES IMEDIATAS

1. **Ezoic**: instalar plugin WordPress + ativar Âncora/Vinheta/In-article mobile
2. **Sidebar sticky**: adicionar CSS `position: sticky; top: 20px` no widget da sidebar
3. **Primeiro cluster**: usar o novo Modo Cluster para mapear um tópico (ex: "Evangelion", "Breaking Bad") e publicar os 8 artigos em sequência

---

*Última atualização: 2026-05-25*
