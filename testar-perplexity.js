import fetch from "node-fetch";
import dotenv from "dotenv";
dotenv.config();

const PERPLEXITY_KEY = process.env.PERPLEXITY_API_KEY;

async function testarPerplexity() {
  console.log("🔌 Testando conexão com Perplexity...");

  const response = await fetch("https://api.perplexity.ai/chat/completions", {
    method: "POST",
    headers: {
      "Authorization": `Bearer ${PERPLEXITY_KEY}`,
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      model: "sonar",
      messages: [
        {
          role: "user",
          content: "Diga apenas: conexão funcionando!"
        }
      ]
    })
  });

  const data = await response.json();
  console.log("✅ Resposta:", data.choices[0].message.content);
}

testarPerplexity();