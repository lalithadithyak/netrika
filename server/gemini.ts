import { TRPCError } from "@trpc/server";

export type AccessibilityProfile = "low-vision" | "wheelchair" | "hearing" | "language" | "general";
export type OutputLanguage = "English" | "Tamil" | "Hindi" | "Telugu";
export type NetrikaMode = "see";
export type MediaKind = "image" | "video";

export type SceneAnalysis = {
  source: "gemini" | "demo";
  profile: AccessibilityProfile;
  language: OutputLanguage;
  sceneTitle: string;
  summary: string;
  observations: { title: string; detail: string; tone: "good" | "watch" | "info" }[];
  nextSteps: string[];
  cautions: string[];
  confidence: number;
  issue: { detected: boolean; label: string; severity: "low" | "medium" | "high"; report: string };
};

export type CommunicationCard = { source: "gemini" | "demo"; original: string; translated: string; pronunciation: string; tone: string };

const demoAnalysis: SceneAnalysis = {
  source: "demo", profile: "low-vision", language: "English", sceneTitle: "A clear entrance with one thing to watch",
  summary: "You are looking at a campus entrance. The main doorway and a lift sign are visible ahead. The left side of the path appears clearer than the right side, where two scooters narrow the approach.",
  observations: [
    { title: "Accessible route", detail: "A level path leads toward the main entrance from your current position.", tone: "good" },
    { title: "Lift sign", detail: "A blue lift symbol is visible near the doorway, slightly to the left.", tone: "info" },
    { title: "Narrow approach", detail: "Two parked scooters reduce the clear width on the right side of the path.", tone: "watch" },
  ],
  nextSteps: ["Keep slightly left as you move forward.", "Look for the blue lift symbol beside the main doorway.", "If the path feels too narrow, ask a staff member to clear the scooters."],
  cautions: ["AI vision can miss low obstacles or moving people. Pause and verify the path before moving."], confidence: 0.91,
  issue: { detected: true, label: "Partially blocked accessible approach", severity: "medium", report: "The accessible approach to the campus entrance is narrowed by two parked scooters on the right side. Please keep the route clear and add visible no-parking markings." },
};

function stripMarkdownFence(value: string) { return value.replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/\s*```$/i, "").trim(); }

const GEMINI_MODELS = ["gemini-3.5-flash-lite", "gemini-3.6-flash", "gemini-3-flash-preview"];

async function generateGemini(contents: unknown[], generationConfig: Record<string, unknown>) {
  let lastStatus = 503;
  for (const model of GEMINI_MODELS) {
    const response = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(process.env.GEMINI_API_KEY ?? "")}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents, generationConfig }),
    });
    const responseText = await response.text();
    if (response.ok) return JSON.parse(responseText) as { candidates?: { content?: { parts?: { text?: string }[] } }[] };
    lastStatus = response.status;
    console.error(`Gemini API error (${model})`, response.status, responseText.slice(0, 500));
    if (response.status !== 503) {
      const message = response.status === 401 || response.status === 403 ? "Gemini rejected the API key. Check GEMINI_API_KEY." : response.status === 429 ? "Gemini API quota has been reached. Please try again later." : "Gemini could not process this request right now.";
      throw new TRPCError({ code: "BAD_GATEWAY", message });
    }
  }
  throw new TRPCError({ code: "BAD_GATEWAY", message: `Gemini is temporarily busy (503). Tried ${GEMINI_MODELS.length} models; please try again in a moment.` });
}

export async function analyzeImage(input: { imageDataUrl: string; profile: AccessibilityProfile; language: OutputLanguage; mode: NetrikaMode; mediaKind: MediaKind }): Promise<SceneAnalysis> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { ...demoAnalysis, profile: input.profile, language: input.language };
  const comma = input.imageDataUrl.indexOf(",");
  const header = comma > -1 ? input.imageDataUrl.slice(0, comma) : "data:image/jpeg;base64";
  const data = comma > -1 ? input.imageDataUrl.slice(comma + 1) : input.imageDataUrl;
  const mimeType = header.match(/data:([^;]+)/)?.[1] ?? "image/jpeg";
  const modeInstruction = input.mediaKind === "video" ? "These are sampled frames from a short walkthrough video. Infer the sequence and give step-by-step directions in order, calling out changes between frames and hazards that may be easy to miss." : "Prioritize what a person needs to know to understand and move through the scene.";
  const mediaInstruction = input.mediaKind === "video" ? "The attached visual is a contact sheet sampled from a video, not one still photo." : "The attached visual is a still image.";
  const prompt = `You are Netrika, a cautious accessibility copilot. Analyze this visual for a ${input.profile} user. Respond in ${input.language}. ${mediaInstruction} ${modeInstruction} Do not claim certainty or guarantee safety. Do not identify faces or infer medical conditions. Return ONLY valid JSON with this exact shape: {"sceneTitle": string, "summary": string, "observations": [{"title": string, "detail": string, "tone": "good"|"watch"|"info"}], "nextSteps": string[], "cautions": string[], "confidence": number between 0 and 1, "issue": {"detected": boolean, "label": string, "severity": "low"|"medium"|"high", "report": string}}. Make the advice concrete, short, and easy to read aloud. If the visual is ambiguous, say so in cautions.`;
  const payload = await generateGemini([{ role: "user", parts: [{ inlineData: { mimeType, data } }, { text: prompt }] }], { responseMimeType: "application/json", temperature: 0.2 });
  const text = payload.candidates?.[0]?.content?.parts?.map(part => part.text ?? "").join("") ?? "";
  try { const parsed = JSON.parse(stripMarkdownFence(text)) as Omit<SceneAnalysis, "source" | "profile" | "language">; return { ...parsed, source: "gemini", profile: input.profile, language: input.language }; } catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "Gemini returned an unreadable result. Please try another image." }); }
}

export async function createCommunicationCard(input: { message: string; language: OutputLanguage }): Promise<CommunicationCard> {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return { source: "demo", original: input.message, translated: input.message, pronunciation: "", tone: "Clear and respectful" };
  const prompt = `You are Netrika Communication mode. Turn this message into a concise, respectful communication card for an accessibility situation. Translate it into ${input.language}. Return ONLY valid JSON with this exact shape: {"translated": string, "pronunciation": string, "tone": string}. Keep the meaning unchanged. Message: ${JSON.stringify(input.message)}`;
  const payload = await generateGemini([{ role: "user", parts: [{ text: prompt }] }], { responseMimeType: "application/json", temperature: 0.2 });
  const text = payload.candidates?.[0]?.content?.parts?.map(part => part.text ?? "").join("") ?? "";
  try { const parsed = JSON.parse(stripMarkdownFence(text)) as Omit<CommunicationCard, "source" | "original">; return { ...parsed, source: "gemini", original: input.message }; } catch { throw new TRPCError({ code: "BAD_GATEWAY", message: "Gemini returned an unreadable communication card." }); }
}
