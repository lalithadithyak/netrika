import { analyzeImage } from "../../server/gemini";

export async function handler(event: { httpMethod?: string; body?: string }) {
  if (event.httpMethod !== "POST") return { statusCode: 405, body: JSON.stringify({ error: "POST required" }) };
  try {
    const input = JSON.parse(event.body || "{}");
    const result = await analyzeImage(input);
    return { statusCode: 200, headers: { "Content-Type": "application/json" }, body: JSON.stringify(result) };
  } catch (error) {
    console.error("Netlify analyze function failed", error);
    return { statusCode: 502, headers: { "Content-Type": "application/json" }, body: JSON.stringify({ error: "Gemini could not analyze this media right now." }) };
  }
}
