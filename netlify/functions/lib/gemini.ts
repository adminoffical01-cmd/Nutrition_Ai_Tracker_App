import { GoogleGenAI } from "@google/genai";

let aiInstance: GoogleGenAI | null = null;

// Zero-config: Netlify AI Gateway injects GEMINI_API_KEY at runtime in Netlify Functions.
export function getGeminiAI(): GoogleGenAI | null {
  if (!aiInstance) {
    if (!Netlify.env.has("GEMINI_API_KEY")) {
      console.warn("WARNING: GEMINI_API_KEY is not available. AI operations will use local fallbacks.");
      return null;
    }
    aiInstance = new GoogleGenAI({});
  }
  return aiInstance;
}

// Robust helper function to execute Gemini requests with automatic retries and fallback models
export async function generateContentWithRetry(params: {
  model: string;
  contents: any;
  config?: any;
}) {
  const ai = getGeminiAI();
  if (!ai) {
    throw new Error("Gemini API key is not configured.");
  }

  const maxRetries = 3;
  const delay = 1000;
  let lastError: any = null;

  // Attempt the specified model, and fall back to gemini-3.1-flash-lite on failure
  const modelsToTry = [params.model, "gemini-3.1-flash-lite"];

  for (const modelName of modelsToTry) {
    for (let attempt = 0; attempt < maxRetries; attempt++) {
      try {
        console.log(`[Gemini API] Querying model: ${modelName}, attempt ${attempt + 1}...`);
        const response = await ai.models.generateContent({
          model: modelName,
          contents: params.contents,
          config: params.config,
        });

        if (response && (response.text || response.candidates)) {
          console.log(`[Gemini API] Success using model: ${modelName}`);
          return response;
        }
        throw new Error("Empty response received from Gemini.");
      } catch (err: any) {
        lastError = err;
        const errMsg = (err.message || "").toLowerCase();
        console.error(`[Gemini API Error] Model: ${modelName}, Attempt: ${attempt + 1} failed:`, err.message || err);

        // Immediate stop on auth/not found/permission issues (no point in retrying)
        if (errMsg.includes("key") || errMsg.includes("auth") || errMsg.includes("permission") || errMsg.includes("not found")) {
          break;
        }

        // Wait with exponential backoff on transient errors (like 503 Spikes or 429 Quota Rate Limits)
        if (attempt < maxRetries - 1) {
          const waitTime = delay * Math.pow(2, attempt);
          console.log(`[Gemini API] Waiting ${waitTime}ms before retrying...`);
          await new Promise((resolve) => setTimeout(resolve, waitTime));
        }
      }
    }
  }

  throw lastError || new Error("Failed to generate content after retries and model fallbacks.");
}

// Indian Food Composition Database fallback
export const indianFoodDatabase: Record<string, { calories: number; protein: number; carbs: number; fat: number; fiber: number }> = {
  roti: { calories: 120, protein: 4, carbs: 24, fat: 1, fiber: 3 },
  chapati: { calories: 120, protein: 4, carbs: 24, fat: 1, fiber: 3 },
  dosa: { calories: 180, protein: 4, carbs: 30, fat: 5, fiber: 2 },
  idli: { calories: 60, protein: 2, carbs: 12, fat: 0.1, fiber: 0.8 },
  "dal tadka": { calories: 150, protein: 7, carbs: 20, fat: 5, fiber: 4 },
  sambar: { calories: 90, protein: 3, carbs: 14, fat: 2, fiber: 3.5 },
  "paneer butter masala": { calories: 350, protein: 12, carbs: 8, fat: 30, fiber: 1 },
  "jeera rice": { calories: 130, protein: 2.5, carbs: 28, fat: 1, fiber: 0.8 },
  "chicken biryani": { calories: 420, protein: 22, carbs: 48, fat: 14, fiber: 2 },
  "curd rice": { calories: 160, protein: 4.5, carbs: 22, fat: 6, fiber: 0.5 },
  vada: { calories: 120, protein: 3, carbs: 12, fat: 7, fiber: 1.5 },
  "chole bhature": { calories: 550, protein: 14, carbs: 65, fat: 26, fiber: 8 },
  "egg bhurji": { calories: 190, protein: 12, carbs: 3, fat: 14, fiber: 0.5 },
  "mixed veg curry": { calories: 120, protein: 3, carbs: 15, fat: 6, fiber: 4 },
};
