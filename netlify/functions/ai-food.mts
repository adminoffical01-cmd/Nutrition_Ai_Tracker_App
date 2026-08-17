import type { Config } from "@netlify/functions";
import { generateContentWithRetry, getGeminiAI, indianFoodDatabase } from "./lib/gemini.ts";

export default async (req: Request) => {
  try {
    const { image, text, prompt } = await req.json();
    const ai = getGeminiAI();

    if (!ai) {
      // Offline or missing key fallback
      const query = (text || prompt || "Roti").toLowerCase();
      const matchedKey = Object.keys(indianFoodDatabase).find((key) => query.includes(key)) || "roti";
      const fallbackItem = indianFoodDatabase[matchedKey];
      return Response.json({
        items: [
          {
            name: matchedKey.charAt(0).toUpperCase() + matchedKey.slice(1),
            portionGrams: 100,
            calories: fallbackItem.calories,
            protein: fallbackItem.protein,
            carbs: fallbackItem.carbs,
            fat: fallbackItem.fat,
            fiber: fallbackItem.fiber,
            confidence: 0.7,
          },
        ],
        total: {
          calories: fallbackItem.calories,
          protein: fallbackItem.protein,
          carbs: fallbackItem.carbs,
          fat: fallbackItem.fat,
          fiber: fallbackItem.fiber,
        },
        message: "Confidence is low. Using standard Indian Food Composition fallback values.",
      });
    }

    let contents: any[];
    const systemInstruction = `You are an expert Indian clinical dietitian. Analyze the given food image or description and return a structured JSON response with a breakdown of detected items and their nutritional details. Be highly accurate about traditional Indian meals, dishes, and portion sizes (e.g., Roti, Dosa, Idli, Dal, Paneer, Rice, Sambar).

Your response MUST be valid JSON conforming exactly to the following structure:
{
  "items": [
    {
      "name": "Food Name (e.g., Roti)",
      "portionGrams": 120,
      "calories": 240,
      "protein": 6.0,
      "carbs": 36.0,
      "fat": 2.5,
      "fiber": 4.5,
      "confidence": 0.92
    }
  ],
  "total": {
    "calories": 240,
    "protein": 6.0,
    "carbs": 36.0,
    "fat": 2.5,
    "fiber": 4.5
  }
}
All values must be strictly numeric (do not use string symbols like "g" or "kcal" for numerical fields). Estimate reasonably based on typical visual weights. If multiple distinct food items are present, list them separately in the items array and sum them in the total block. Do not provide any conversational text outside the JSON block.`;

    if (image) {
      // Process image input (base64)
      const base64Data = image.replace(/^data:image\/\w+;base64,/, "");
      contents = [
        {
          inlineData: {
            data: base64Data,
            mimeType: "image/jpeg",
          },
        },
        { text: prompt || "Analyze this Indian food meal. Estimate portion sizes and identify individual dishes." },
      ];
    } else {
      // Process pure text input
      contents = [{ text: `Analyze the following Indian food description: "${text || prompt || "2 Rotis and a bowl of yellow dal"}"` }];
    }

    const response = await generateContentWithRetry({
      model: "gemini-3.7-flash",
      contents,
      config: {
        systemInstruction,
        responseMimeType: "application/json",
      },
    });

    const textResult = response.text || "{}";
    const data = JSON.parse(textResult.trim());
    return Response.json(data);
  } catch (error: any) {
    console.error("Gemini Food Scanner error:", error);
    return Response.json({ error: "Failed to scan food items. Please input details manually or try again." }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/ai/food",
  method: "POST",
};
