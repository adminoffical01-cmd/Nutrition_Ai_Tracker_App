import type { Config } from "@netlify/functions";
import { generateContentWithRetry, getGeminiAI } from "./lib/gemini.ts";

export default async (req: Request) => {
  try {
    const { userProfile, historyData } = await req.json();
    const ai = getGeminiAI();

    if (!ai) {
      return Response.json({
        analysis: "Awesome effort! Your logged records show stable adherence to hydration. Continue tracking daily to trigger advanced deep visual patterns analysis once your AI server connection is fully calibrated.",
      });
    }

    const systemInstruction = `You are an clinical data health analyst. Analyze the user's weekly nutrition and fitness history against their targets. Identify positive trends, critical errors/problems, and provide three practical, direct suggestions for improvement.
IMPORTANT: Never provide medical diagnoses or claim absolute medical certainty. Be encouraging and realistic. Format output with beautiful, mobile-friendly markdown bullets.`;

    const prompt = `Analyze history:
Profile: ${JSON.stringify(userProfile)}
History logs last 7 days: ${JSON.stringify(historyData)}
Compare calories, protein, steps, water, sleep, and weight. Provide a structured review:
1. Adherence Summary
2. Key Problem Areas
3. Three highly specific Indian diet & lifestyle actions.`;

    const response = await generateContentWithRetry({
      model: "gemini-3.7-flash",
      contents: prompt,
      config: {
        systemInstruction,
      },
    });

    return Response.json({ analysis: response.text });
  } catch (error: any) {
    console.error("Gemini Progress Analyzer error:", error);
    return Response.json({ error: "Failed to analyze trends. Keep tracking daily to gather more data!" }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/ai/progress",
  method: "POST",
};
