import type { Config } from "@netlify/functions";
import { generateContentWithRetry, getGeminiAI } from "./lib/gemini.ts";

export default async (req: Request) => {
  try {
    const { messages, userProfile, todayLogs } = await req.json();
    const ai = getGeminiAI();

    if (!ai) {
      return Response.json({
        response: `Namaste! I am currently running in offline-ready mode. Based on your profile (${userProfile?.name || "Fitness Enthusiast"}, Goal: ${userProfile?.goal || "Healthy Living"}), try to drink 3 liters of water daily, consume rich sources of protein like dal, paneer, and eggs, and walk at least 8,000 steps today! How else can I assist you manually?`,
      });
    }

    const systemInstruction = `You are "Coach NutriFit", a friendly, motivational personal trainer, sports nutritionist, and wellness advisor specialized in helping Indian users live healthier lives.
Always use Indian dietary terms (e.g., Paneer, Dal, Soya chunks, Chapati, Ghee, Idli, Sambar, Chicken Curry). Provide clear, supportive, and scientifically accurate advice.

IMPORTANT HEALTH SAFETY DISCLAIMER:
- Do NOT prescribe medication.
- Do NOT provide medical diagnosis.
- If the user asks about chest pain, severe medical conditions, or asks for medical prescription, kindly but firmly direct them to consult a qualified healthcare doctor immediately.

User Profile:
- Name: ${userProfile?.name || "User"}
- Goal: ${userProfile?.goal || "Healthy lifestyle"}
- Height: ${userProfile?.height}cm, Weight: ${userProfile?.weight}kg
- Calorie target: ${userProfile?.dailyCalorieTarget} kcal
- Diet: ${userProfile?.dietPreference}

Today's Logged Context:
- Calories eaten today: ${todayLogs?.caloriesEaten || 0} kcal / ${userProfile?.dailyCalorieTarget || 2000} kcal
- Protein eaten today: ${todayLogs?.proteinEaten || 0}g / ${userProfile?.macroTargets?.protein || 120}g
- Water drunk today: ${todayLogs?.waterMl || 0} ml / 3000 ml
- Steps walked: ${todayLogs?.steps || 0} / 10000

Answer the user's questions clearly, concisely, and with premium typography. Use bullet points or bold text where appropriate to make advice highly readable on a small mobile screen. Keep responses under 250 words.`;

    // Map conversation logs
    const geminiMessages = (messages || []).map((m: any) => ({
      role: m.role,
      parts: m.parts,
    }));

    const response = await generateContentWithRetry({
      model: "gemini-3.7-flash",
      contents: geminiMessages,
      config: {
        systemInstruction,
        maxOutputTokens: 800,
      },
    });

    return Response.json({ response: response.text });
  } catch (error: any) {
    console.error("Gemini Chat assistant error:", error);
    return Response.json({ error: "Sorry, I had trouble processing that request. Let's try again!" }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/ai/chat",
  method: "POST",
};
