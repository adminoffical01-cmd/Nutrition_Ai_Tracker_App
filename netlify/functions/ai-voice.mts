import type { Config } from "@netlify/functions";
import { generateContentWithRetry, getGeminiAI } from "./lib/gemini.ts";

export default async (req: Request) => {
  try {
    const { transcript, language } = await req.json();
    const ai = getGeminiAI();

    if (!ai) {
      // Local regex/substring parsers for offline safety
      const text = (transcript || "").toLowerCase();
      if (text.includes("water") || text.includes("pani") || text.includes("tannir")) {
        const ml = text.includes("500") ? 500 : text.includes("250") ? 250 : text.includes("750") ? 750 : 250;
        return Response.json({
          intent: "ADD_WATER",
          data: { amountMl: ml },
          speechFeedback: `Added ${ml} milliliters of water to your daily hydration tracker.`,
        });
      }
      return Response.json({
        intent: "CHAT_ASSIST",
        data: { text: transcript },
        speechFeedback: "Recognized command. I will help answer your nutrition questions.",
      });
    }

    const systemInstruction = `You are the core voice-intent processing engine of the NutriFit AI system. Convert natural-language audio transcripts (which may be in English, Hindi, or Tamil or spoken as mix-Hinglish) into structured action commands for logging in the frontend application.

Supported Intents:
1. ADD_WATER -> "Add 500 ml water" or "Paani pee liya half liter" or "tannir kudinchan"
2. LOG_FOOD -> "I ate two rotis and dal" or "breakfast me idli khayi" or "Inniku mazaiyan dosa sapten"
3. START_WORKOUT -> "Start today's workout" or "workout chaloo karo" or "exercise mudinja"
4. VIEW_DASHBOARD -> "show calories" or "dashboard dikhao" or "enna calories inniku"
5. CHAT_ASSIST -> General questions, recipes, guidelines.

Your response MUST be valid JSON conforming exactly to:
{
  "intent": "ADD_WATER" | "LOG_FOOD" | "START_WORKOUT" | "VIEW_DASHBOARD" | "CHAT_ASSIST",
  "data": {
    "amountMl": 500, // Only for ADD_WATER
    "foodQuery": "2 rotis and yellow dal", // Only for LOG_FOOD
    "text": "original transcript text"
  },
  "speechFeedback": "A concise verbal spoken feedback to read back to the user in the language of transcript (e.g. 'Sure, logged 500ml of water!' or 'Idli and Dosa have been added to your Breakfast diary!')"
}
Do not include any conversational filler outside the JSON. Be highly precise. Translate multilingual terms correctly to standard items.`;

    const prompt = `Interpret this voice command transcript: "${transcript}" (Language setting: ${language || "English"})`;

    const response = await generateContentWithRetry({
      model: "gemini-3.7-flash",
      contents: prompt,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    return Response.json(JSON.parse(response.text?.trim() || "{}"));
  } catch (error: any) {
    console.error("Gemini Voice Intent Parser error:", error);
    return Response.json({ error: "Failed to process voice command. Please speak or write clearly." }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/ai/voice",
  method: "POST",
};
