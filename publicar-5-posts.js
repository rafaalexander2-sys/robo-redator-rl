import fetch from "node-fetch";

// 🔑 CONFIGURAÇÕES
const WP_URL = "https://recortelirico.com.br";
const WP_USER = "rafaalexander";
const WP_PASSWORD = "P2uw 7YTP 6oPa q5Ka cyAY PvYl";

// 🔐 AUTENTICAÇÃO
const WP_AUTH = Buffer.from(`${WP_USER}:${WP_PASSWORD}`).toString("base64");

// 📝 DADOS DOS 5 POSTS
const posts = [
  {
    titulo: "Street Fighter: Novo Filme Ganha Trailer Explosivo com Elenco Estelar",
    slug: "street-fighter-novo-filme-trailer-2026",
    metaDescription: "Confira o trailer oficial do novo filme de Street Fighter com Andrew Koji como Ryu e Noah Centineo como Ken. Estreia em outubro de 2026 com elenco de peso.",
    categoria: "Cinema",
    tags: ["Street Fighter", "Andrew Koji", "Noah Centineo", "Filmes de Games", "Ação"],
    autor: "Aline",
    imagemDestacada: "https://static0.colliderimages.com/wordpress/wp-content/uploads/2026/04/street-fighter-andrew-koji-ryu.jpg",
    conteudoHTML: `
<h1>Street Fighter: Novo Filme Ganha Trailer Explosivo com Elenco Estelar</h1>

<p>Os fãs de videogame estão em festa. Depois de anos esperando por uma adaptação à altura, <strong>Street Fighter</strong> finalmente ganhou seu primeiro trailer oficial, e o resultado impressiona. A <a href="https://www.legendary.com/" target="_blank" rel="noopener">Legendary Pictures</a> e a Capcom divulgaram as primeiras cenas do longa que promete trazer toda a ação e carisma do clássico jogo de luta para as telonas.</p>

<h2>Um Elenco que Promete Fazer História</h2>

<p>O filme conta com um time de peso. <strong>Andrew Koji</strong> vive Ryu, enquanto <strong>Noah Centineo</strong> interpreta Ken Masters. A química entre os dois já chamou atenção nas primeiras imagens divulgadas.</p>

<p>Mas não para por aí. O elenco traz nomes como <strong><a href="https://www.imdb.com/name/nm0597388/" target="_blank" rel="noopener">Jason Momoa</a></strong> como Blanka, <strong>Roman Reigns</strong> (sim, o astro da WWE) como Akuma, e <strong>David Dastmalchian</strong> no papel do vilão M. Bison.</p>

<p>Quem também marca presença é <strong>Cody Rhodes</strong>, outro nome da WWE, que apareceu no evento CinemaCon já caracterizado como Guile, completo com o icônico corte de cabelo.</p>

<h2>O Que Esperar da História?</h2>

<p>A trama gira em torno do <strong>Torneio Mundial de Guerreiros</strong>, uma competição que reúne lutadores de diferentes partes do mundo. Chun-Li (interpretada por <strong>Callina Liang</strong>) recruta Ryu e Ken para participarem do evento.</p>

<p>Mas o torneio esconde segredos. Por trás da competição, uma ameaça obscura força os personagens a enfrentarem seus próprios demônios internos e até uns aos outros. É uma premissa que lembra outros <a href="https://recortelirico.com.br/category/cinema">grandes filmes de ação</a> que apostam em torneios mortais.</p>

<h2>Direção Promete Ação Insana</h2>

<p>Quem comanda o projeto é <strong>Kitao Sakurai</strong>, conhecido por seu estilo visual agressivo e caótico. As primeiras cenas já mostram lutas intensas, efeitos especiais de cair o queixo e uma fidelidade impressionante aos personagens do game.</p>

<p>O trailer deixa claro: esse não é um filme que vai segurar os golpes. A pancadaria vem forte e estilizada, respeitando a essência do jogo que conquistou gerações desde os <a href="https://pt.wikipedia.org/wiki/Arcade" target="_blank" rel="noopener">fliperamas dos anos 90</a>.</p>

<h2>Capcom Aposta Alto no Cinema</h2>

<p>Street Fighter não é a única aposta da Capcom no cinema. Recentemente, a produtora também revelou o primeiro trailer de <strong>Resident Evil</strong>, dirigido por <strong>Zach Cregger</strong> e com estreia marcada para setembro.</p>

<p>Depois de tropeços anteriores em adaptações de games, a empresa parece ter encontrado a fórmula certa para trazer seus jogos para o cinema com qualidade.</p>

<h2>Vale a Pena Assistir?</h2>

<p>Se você cresceu jogando Street Fighter nos fliperamas ou no Super Nintendo, esse filme foi feito para você. O elenco é forte, a direção promete, e o respeito pelo material original está evidente em cada frame do trailer.</p>

<p><strong>Street Fighter</strong> chega aos cinemas em <strong>15 de outubro de 2026</strong>.</p>

<p>Prepare o joystick e aguarde. A luta promete ser épica.</p>
    `
  },
  {
    titulo: "Os 8 Melhores Livros de Ficção Científica de Stephen King",
    slug: "melhores-livros-ficcao-cientifica-stephen-king",
    metaDescription: "Descubra os melhores livros de ficção científica de Stephen King, de O Instituto a 22/11/63. O mestre do terror também domina a sci-fi.",
    categoria: "Livros",
    tags: ["Stephen King", "Ficção Científica", "Livros", "O Instituto", "22/11/63"],
    autor: "Rafael",
    imagemDestacada: "https://static0.colliderimages.com/wordpress/wp-content/uploads/2026/04/firestarter-1980-michael-whelan.jpg",
    conteudoHTML: `
<h1>Os 8 Melhores Livros de Ficção Científica de Stephen King</h1>

<p>Quando pensamos em <strong>Stephen King</strong>, terror é a primeira coisa que vem à mente. Mas o que muita gente não sabe é que o mestre do horror também escreve ficção científica de primeira linha.</p>

<p>King já explorou viagem no tempo, distopias, crianças com superpoderes e muito mais. E o melhor: consegue manter a tensão narrativa que o tornou um dos autores mais vendidos do mundo.</p>

<h2>8. O Instituto (2019)</h2>

<p><strong>O Instituto</strong> é relativamente recente, mas já conquistou os fãs. A história acompanha um grupo de crianças com habilidades especiais sequestradas e mantidas em uma instituição misteriosa.</p>

<p>O livro lembra <strong>A Incendiária</strong> e tem elementos de <strong>Carrie</strong>, mas com uma pegada mais atual e politizada. King não economiza nas cenas de tortura psicológica, tornando a leitura desconfortável (no bom sentido).</p>

<h2>7. O Corredor da Morte (1982)</h2>

<p>Publicado originalmente como <strong>Richard Bachman</strong>, pseudônimo de King, <strong>O Corredor da Morte</strong> (The Running Man) é pura adrenalina.</p>

<p>A premissa é simples: um homem precisa sobreviver enquanto é caçado em um programa de TV distópico. O ritmo é frenético do início ao fim, sem tempo para respirar.</p>

<h2>6. Revival (2014)</h2>

<p><strong>Revival</strong> mistura horror e ficção científica de forma brilhante. Um pastor metodista obcecado tenta trazer os mortos de volta à vida através de experimentos científicos.</p>

<p>A narrativa acompanha décadas da vida do protagonista e sua relação com o pastor. É mais contemplativo que outros livros de King, mas igualmente impactante.</p>

<h2>5. A Incendiária (1980)</h2>

<p><strong>A Incendiária</strong> (Firestarter) conta a história de Charlie McGee, uma menina com poderes de pirocinese. Seus pais participaram de experimentos governamentais que lhes deram habilidades especiais.</p>

<p>Agora, pai e filha fogem de uma agência secreta que quer usar Charlie como arma. É ação pura, com momentos de suspense de tirar o fôlego.</p>

<h2>4. A Redoma (2009)</h2>

<p>Com mais de 1000 páginas, <strong>A Redoma</strong> (Under the Dome) é um dos livros mais ambiciosos de King. Uma cidade inteira fica presa sob uma cúpula invisível.</p>

<p>O que começa como uma história de sobrevivência se transforma em um estudo sobre natureza humana, poder e violência. O final divide opiniões, mas a jornada vale cada página.</p>

<h2>3. A Longa Marcha (1979)</h2>

<p><strong>A Longa Marcha</strong> (The Long Walk) é brutal. Cem garotos participam de uma competição onde precisam andar sem parar. Quem parar ou desacelerar demais é eliminado. Literalmente.</p>

<p>É uma leitura psicologicamente desgastante, mas impossível de largar. King mostra como a competição desumaniza e destrói.</p>

<h2>2. A Zona Morta (1979)</h2>

<p><strong>A Zona Morta</strong> (The Dead Zone) é sobre um homem que desenvolve poderes precognitivos após um acidente. Ele começa a ver o futuro das pessoas ao tocá-las.</p>

<p>Quando descobre que um político se tornará um ditador, ele precisa decidir se deve cometer um assassinato para salvar milhões. É ficção científica com dilemas morais profundos.</p>

<h2>1. 22/11/63 (2011)</h2>

<p>O melhor livro de ficção científica de Stephen King é <strong>22/11/63</strong> (11/22/63). Um professor descobre um portal que o leva de volta a 1958 e decide impedir o assassinato de <a href="https://pt.wikipedia.org/wiki/John_F._Kennedy" target="_blank" rel="noopener">John F. Kennedy</a>.</p>

<p>Mas mudar o passado tem consequências. King explora viagem no tempo, nostalgia americana e destino de forma magistral. É longo, envolvente e emocionante do início ao fim.</p>

<h2>Vale a Pena Ler?</h2>

<p>Se você conhece Stephen King apenas pelos livros de terror, está perdendo metade da obra dele. Sua ficção científica é tão boa quanto seus clássicos de horror.</p>

<p>Comece por <strong>22/11/63</strong> ou <strong>A Incendiária</strong>. São portas de entrada perfeitas para o King sci-fi.</p>
    `
  },
  {
    titulo: "Devoradores de Estrelas Adia Lançamento no Streaming",
    slug: "devoradores-estrelas-adia-streaming-prime-video",
    metaDescription: "Devoradores de Estrelas não chegará ao Prime Video tão cedo. Amazon adia streaming para maximizar bilheteria do filme com Ryan Gosling.",
    categoria: "Cinema",
    tags: ["Devoradores de Estrelas", "Ryan Gosling", "Prime Video", "Ficção Científica"],
    autor: "Aline",
    imagemDestacada: "https://static0.colliderimages.com/wordpress/wp-content/uploads/2026/03/project-hail-mary-1.jpg",
    conteudoHTML: `
<h1>Devoradores de Estrelas Adia Lançamento no Streaming</h1>

<p>Quem estava ansioso para assistir <strong>Devoradores de Estrelas</strong> (Project Hail Mary) no conforto de casa vai ter que esperar mais um pouco. A <a href="https://www.amazon.com.br/primevideo" target="_blank" rel="noopener">Amazon</a> confirmou que vai adiar o lançamento do filme no Prime Video.</p>

<p>A decisão vem depois do sucesso estrondoso do longa nos cinemas. Com quase um mês em cartaz e mais de 515 milhões de dólares arrecadados mundialmente, a produtora quer aproveitar ao máximo a onda positiva.</p>

<h2>Por Que Adiar o Streaming?</h2>

<p>A estratégia é simples: quanto mais tempo o filme ficar exclusivo nos cinemas, mais dinheiro ele arrecada. E <strong>Devoradores de Estrelas</strong> está performando muito além das expectativas.</p>

<p>O filme estreou com nota 94% no <a href="https://www.rottentomatoes.com/" target="_blank" rel="noopener">Rotten Tomatoes</a> entre críticos e impressionantes 96% entre o público. Com números assim, faz todo sentido manter as pessoas indo ao cinema.</p>

<h2>Volta aos Cinemas IMAX</h2>

<p>Para incentivar ainda mais o público, a Amazon anunciou que <strong>Devoradores de Estrelas</strong> volta às salas IMAX por uma semana. A reexibição começa hoje e é uma chance única de ver o filme da forma como foi pensado.</p>

<p>O co-diretor <strong>Christopher Miller</strong> confirmou nas redes sociais: o filme não estará disponível no streaming tão cedo. A mensagem é clara: se você quer ver, tem que ser no cinema.</p>

<h2>Do Que Se Trata o Filme?</h2>

<p><strong>Devoradores de Estrelas</strong> é baseado no livro de <strong>Andy Weir</strong>, mesmo autor de Perdido em Marte. <strong>Ryan Gosling</strong> vive Ryland Grace, um cientista que acorda sozinho em uma nave espacial sem memória de como chegou lá.</p>

<p>Aos poucos, ele descobre que está em uma missão para salvar a Terra de uma extinção em massa. No caminho, encontra Rocky, um alienígena inteligente que se torna seu parceiro improvável.</p>

<p>A história mistura ficção científica hard com humor e emoção. É o tipo de filme que funciona tanto para fãs de sci-fi quanto para quem só quer uma boa aventura.</p>

<h2>Bilheteria Impressionante</h2>

<p>Com mais de 515 milhões arrecadados, <strong>Devoradores de Estrelas</strong> já ultrapassou sucessos como <strong>Prometheus</strong>, de <a href="https://www.imdb.com/name/nm0000631/" target="_blank" rel="noopener">Ridley Scott</a>, e <strong>O Exterminador do Futuro 2</strong>, de James Cameron.</p>

<p>O filme está a caminho de alcançar os 700 milhões de dólares mundialmente. Se mantiver o ritmo, pode até desafiar <strong>Dune: Parte Dois</strong> como uma das maiores bilheterias do ano.</p>

<h2>Vale a Pena Esperar?</h2>

<p>Se você tem paciência, pode aguardar o lançamento no Prime Video. Mas se você curte ficção científica de verdade, não perca a chance de ver <strong>Devoradores de Estrelas</strong> na tela grande.</p>

<p>É o tipo de filme feito para o cinema. Os efeitos visuais, a escala espacial e a jornada emocional funcionam muito melhor em uma sala escura com som potente.</p>

<p><strong>Devoradores de Estrelas</strong> está em cartaz nos cinemas. Não sabemos quando chegará ao streaming, mas vale a espera.</p>
    `
  },
  {
    titulo: "Beef Temporada 2: Série da Netflix Divide Crítica e Público",
    slug: "beef-temporada-2-netflix-criticas",
    metaDescription: "Beef volta com segunda temporada na Netflix, mas não repete o sucesso da estreia. Confira o que mudou e se vale a pena assistir.",
    categoria: "Séries",
    tags: ["Beef", "Netflix", "Oscar Isaac", "Carey Mulligan", "Séries"],
    autor: "Rafael",
    imagemDestacada: "https://static0.colliderimages.com/wordpress/wp-content/uploads/2026/04/beef-carey-mulligan-1.jpg",
    conteudoHTML: `
<h1>Beef Temporada 2: Série da Netflix Divide Crítica e Público</h1>

<p>Depois de três anos de espera, <strong>Beef</strong> finalmente voltou com sua segunda temporada na <a href="https://www.netflix.com/br/" target="_blank" rel="noopener">Netflix</a>. Mas será que a série conseguiu manter a qualidade que a tornou um fenômeno em 2023?</p>

<p>A resposta é: quase. A nova temporada é boa, mas não alcança os mesmos níveis estratosféricos da primeira.</p>

<h2>O Que Mudou na Temporada 2?</h2>

<p>A maior mudança é estrutural. <strong>Beef</strong> agora é uma antologia. Isso significa que a segunda temporada traz uma história completamente nova, com elenco diferente.</p>

<p>Saem <strong>Ali Wong</strong> e <strong>Steven Yeun</strong>. Entram <strong>Oscar Isaac</strong>, <strong>Carey Mulligan</strong>, <strong>Charles Melton</strong> e <strong>Cailee Spaeny</strong>. O criador <strong>Lee Sung Jin</strong> continua no comando, mas a dinâmica mudou.</p>

<h2>Como Está a Recepção?</h2>

<p>A primeira temporada tinha 98% de aprovação no Rotten Tomatoes entre críticos e 87% entre o público. Números excepcionais.</p>

<p>A segunda temporada? 87% entre críticos (ainda Fresh) e 62% entre o público. É uma queda considerável, especialmente na audiência.</p>

<h2>Por Que a Diferença?</h2>

<p>O problema não é qualidade de atuação ou produção. O elenco está impecável e a fotografia continua linda. O que falta é foco.</p>

<p>A primeira temporada era laser: dois personagens, um conflito central, tudo amarrado. A segunda tenta abarcar mais temas (classe social, padrões de beleza, sistema de saúde) e acaba dispersa.</p>

<p>São duas histórias de casais acontecendo simultaneamente, e oito episódios não são suficientes para desenvolver tudo com profundidade.</p>

<h2>A História Vale a Pena?</h2>

<p><strong>Oscar Isaac</strong> interpreta Josh, enquanto <strong>Carey Mulligan</strong> é Lindsay. Paralelamente, acompanhamos Austin (Charles Melton) e Ashley (Cailee Spaeny).</p>

<p>As histórias se cruzam, mas não com a mesma organicidade da primeira temporada. Há momentos brilhantes, mas também pontos em que a narrativa parece forçada.</p>

<p>A temporada também leva os personagens para a Coreia do Sul no arco final, uma transição que divide opiniões.</p>

<h2>O Que a Crítica Está Dizendo?</h2>

<p>A <a href="https://collider.com/beef-season-2-review-netflix/" target="_blank" rel="noopener">análise do Collider</a> resume bem: a temporada é ambiciosa e bem-atuada, mas tenta fazer demais com pouco tempo.</p>

<p>Com o dobro de protagonistas, seria necessário pelo menos dez episódios para respirar. Oito episódios deixam tudo corrido demais.</p>

<h2>Vale a Pena Assistir?</h2>

<p>Sim, mas ajuste suas expectativas. <strong>Beef</strong> temporada 2 não é ruim. É só um degrau abaixo da perfeição que foi a primeira.</p>

<p>Se você gostou da dinâmica sombria, dos diálogos afiados e da forma como a série explora raiva e frustração, ainda vai se divertir.</p>

<p>Só não espere o mesmo impacto inicial. É difícil repetir a magia de uma primeira temporada perfeita.</p>

<p><strong>Beef</strong> temporada 2 está disponível na Netflix.</p>
    `
  },
  {
    titulo: "Super Mario Galaxy Supera Devoradores de Estrelas nas Bilheterias",
    slug: "super-mario-galaxy-supera-devoradores-estrelas-bilheteria",
    metaDescription: "Super Mario Galaxy Movie destrona Devoradores de Estrelas e se torna o maior sucesso de 2026. Confira os números impressionantes da animação.",
    categoria: "Cinema",
    tags: ["Super Mario", "Devoradores de Estrelas", "Bilheteria", "Animação", "Nintendo"],
    autor: "Aline",
    imagemDestacada: "https://static0.colliderimages.com/wordpress/wp-content/uploads/2026/02/bowser-jr-in-the-super-mario-galaxy-movie.jpg",
    conteudoHTML: `
<h1>Super Mario Galaxy Supera Devoradores de Estrelas nas Bilheterias</h1>

<p>Se você achava que <strong>Devoradores de Estrelas</strong> seria o filme dominante de 2026, precisa conhecer <strong>Super Mario Galaxy Movie</strong>. A animação da <a href="https://www.illumination.com/" target="_blank" rel="noopener">Illumination</a> e <a href="https://www.nintendo.com/pt-br/" target="_blank" rel="noopener">Nintendo</a> está arrasando nos cinemas.</p>

<p>O filme quebrou o recorde de estreia do ano, arrecadando 34 milhões de dólares só na quarta-feira de lançamento. E a previsão é ainda mais impressionante: cerca de 190 milhões no fim de semana prolongado da Páscoa.</p>

<h2>Os Números São Gigantes</h2>

<p><strong>Super Mario Galaxy</strong> superou a abertura de <strong>Devoradores de Estrelas</strong>, que até então era o líder absoluto do ano. Ryan Gosling agora divide o trono com o encanador mais famoso dos videogames.</p>

<p>A projeção é de 130 milhões no fim de semana tradicional (três dias) e 190 milhões incluindo a segunda-feira de Páscoa. São números que poucos filmes alcançam.</p>

<h2>Por Que o Sucesso?</h2>

<p>Simples: o primeiro filme de Mario foi um fenômeno. Lançado em 2023, <strong>The Super Mario Bros. Movie</strong> arrecadou mais de 1,3 bilhão de dólares mundialmente.</p>

<p>O público adorou a mistura de nostalgia, humor e fidelidade aos games. A sequência surfou nessa onda e entregou mais do mesmo (no melhor sentido).</p>

<h2>Elenco de Peso</h2>

<p>O filme traz de volta <strong>Chris Pratt</strong> como Mario, <strong>Charlie Day</strong> como Luigi, <strong>Anya Taylor-Joy</strong> como Peach e <strong>Jack Black</strong> roubando a cena como Bowser.</p>

<p>As novidades ficam por conta de <strong>Glen Powell</strong>, <strong>Benny Safdie</strong> e <strong>Brie Larson</strong>, que se juntam ao elenco para expandir o universo Nintendo.</p>

<h2>O Que a Crítica Está Dizendo?</h2>

<p>A recepção crítica é mista. O filme tem 42% no Rotten Tomatoes entre os críticos, mas 90% entre o público. É a prova de que nem sempre crítica e público concordam.</p>

<p>O consenso é que <strong>Super Mario Galaxy</strong> é visualmente espetacular, mas narrativamente fraco. A história é rasa e serve basicamente como desculpa para cenas de ação coloridas.</p>

<p>Para as crianças (e adultos nostálgicos), isso não é problema. O filme entrega diversão pura.</p>

<h2>Como Se Compara ao Original?</h2>

<p>O primeiro filme tinha 59% entre críticos e 95% entre o público. Então a nova animação está levemente abaixo, mas ainda agrada quem importa: os fãs.</p>

<p>É um blockbuster feito para famílias, e cumpre seu papel perfeitamente. Ninguém espera profundidade de uma aventura do Mario.</p>

<h2>Devoradores de Estrelas Continua Forte</h2>

<p>Apesar de perder o posto de campeão, <strong>Devoradores de Estrelas</strong> continua arrecadando bem. O filme já ultrapassou os 530 milhões de dólares mundialmente e está caminhando para os 700 milhões.</p>

<p>A diferença é que Mario é mais acessível. Crianças, pais, avós... todo mundo conhece o encanador. Já a ficção científica espacial de Ryan Gosling é mais nichada.</p>

<h2>Vale a Pena Assistir?</h2>

<p>Se você tem filhos, não tem escolha. <strong>Super Mario Galaxy Movie</strong> é programa obrigatório. E provavelmente vocês vão se divertir juntos.</p>

<p>Se você é adulto sem crianças, só vale se você for fã de Mario ou animações em geral. É bobinho, mas tem seu charme.</p>

<p><strong>Super Mario Galaxy Movie</strong> está em cartaz nos cinemas. Devoradores de Estrelas também.</p>

<p>Escolha seu campeão e bom filme!</p>
    `
  }
];

// 🖼️ FUNÇÃO: ENVIAR IMAGEM PARA WORDPRESS
async function enviarImagemParaWP(imagemUrl) {
  try {
    console.log(`📤 Baixando imagem: ${imagemUrl}`);
    
    const imgRes = await fetch(imagemUrl);
    if (!imgRes.ok) {
      throw new Error(`Erro ao baixar: ${imgRes.status}`);
    }

    const imgBuffer = await imgRes.arrayBuffer();

    console.log("📤 Enviando para WordPress...");

    const uploadRes = await fetch(`${WP_URL}/wp-json/wp/v2/media`, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${WP_AUTH}`,
        "Content-Disposition": "attachment; filename=featured.jpg",
        "Content-Type": "image/jpeg",
      },
      body: Buffer.from(imgBuffer),
    });

    const data = await uploadRes.json();

    if (!data.id) {
      console.log("⚠️ Falha no upload:", data.message || "erro desconhecido");
      return null;
    }

    console.log(`✅ Imagem enviada! ID: ${data.id}`);
    return data.id;

  } catch (err) {
    console.log("❌ Erro ao enviar imagem:", err.message);
    return null;
  }
}

// 🚀 FUNÇÃO: PUBLICAR POST NO WORDPRESS
async function publicarPost(post) {
  try {
    console.log(`\n📝 Processando: ${post.titulo}`);

    // 1. ENVIAR IMAGEM
    const mediaId = await enviarImagemParaWP(post.imagemDestacada);

    // 2. CRIAR POST
    console.log("📝 Criando post no WordPress...");

    const res = await fetch(`${WP_URL}/wp-json/wp/v2/posts`, {
      method: "POST",
      headers: {
        "Authorization": `Basic ${WP_AUTH}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title: post.titulo,
        content: post.conteudoHTML,
        status: "draft", // Muda para "publish" se quiser publicar direto
        slug: post.slug,
        excerpt: post.metaDescription,
        featured_media: mediaId || undefined,
        // categories: [1], // Adicionar ID da categoria depois
        // tags: [1, 2, 3], // Adicionar IDs das tags depois
      }),
    });

    const data = await res.json();

    if (data.link) {
      console.log(`✅ Post criado: ${data.link}`);
      return true;
    } else {
      console.log("❌ Erro ao criar post:", data.message || data);
      return false;
    }

  } catch (err) {
    console.log("❌ Erro ao publicar:", err.message);
    return false;
  }
}

// 🎯 FUNÇÃO PRINCIPAL
async function executarRobo() {
  console.log("🤖 ROBÔ INICIADO - PUBLICANDO 5 POSTS\n");

  let sucesso = 0;
  let falhas = 0;

  for (const post of posts) {
    const resultado = await publicarPost(post);
    
    if (resultado) {
      sucesso++;
    } else {
      falhas++;
    }

    // DELAY ENTRE POSTS
    await new Promise(resolve => setTimeout(resolve, 3000));
  }

  console.log(`\n🎉 ROBÔ FINALIZADO!`);
  console.log(`✅ Sucesso: ${sucesso} posts`);
  console.log(`❌ Falhas: ${falhas} posts`);
}

// 🚀 EXECUTAR
executarRobo();