import type { Config } from "@netlify/functions";
import { generateContentWithRetry, getGeminiAI } from "./lib/gemini.ts";

export default async (req: Request) => {
  try {
    const { age, gender, height, weight, goal, activityLevel, dietPreference, cuisinePreference, dailyCalorieTarget, macroTargets } = await req.json();
    const ai = getGeminiAI();

    if (!ai) {
      // Simple local fallback meal plan generator
      const plan = {
        meals: [
          {
            mealType: "Breakfast",
            time: "08:30 AM",
            name: "Masala Oats & Egg Whites",
            items: "1 bowl Spiced Oats with mixed vegetables, 3 boiled egg whites (or paneer cubes)",
            calories: 320,
            protein: 18,
            carbs: 40,
            fat: 6,
            fiber: 5,
            instructions: "Cook oats with finely chopped carrots, beans, and turmeric. Top with steamed egg whites or paneer.",
          },
          {
            mealType: "Lunch",
            time: "01:30 PM",
            name: "Chapati, Dal Tadka & Mixed Vegetable",
            items: "2 whole wheat chapatis, 1 cup yellow dal, 1 cup stir-fried cauliflower and green peas, 1 cup fresh green salad",
            calories: 480,
            protein: 16,
            carbs: 65,
            fat: 12,
            fiber: 8,
            instructions: "Prepare dal with cumin-garlic tempering. Keep oil usage for vegetables to 1 teaspoon.",
          },
          {
            mealType: "Dinner",
            time: "08:30 PM",
            name: "Grilled Paneer/Chicken & Rice",
            items: "100g Grilled Paneer (or Chicken breast), 1/2 cup cooked brown rice, 1 cup boiled broccoli and carrots",
            calories: 450,
            protein: 24,
            carbs: 35,
            fat: 14,
            fiber: 4,
            instructions: "Marinate paneer or chicken with curd, ginger-garlic paste, and tandoori masala. Grill with minimal oil.",
          },
        ],
      };
      return Response.json(plan);
    }

    const systemInstruction = `You are a world-class Indian clinical nutritionist. Generate a customized 1-day diet plan tailored specifically to the user's details. Incorporate traditional, easily accessible Indian foods. Make sure it respects diet preference (e.g., Vegetarian, Jain, Vegan) and cuisine preference (e.g., South Indian, North Indian, Tamil).

Your response MUST be valid JSON conforming exactly to the following structure:
{
  "meals": [
    {
      "mealType": "Breakfast",
      "time": "08:30 AM",
      "name": "Name of primary dish",
      "items": "Details of food items, quantities (e.g. 2 Idlis, 1 bowl sambar)",
      "calories": 300,
      "protein": 12,
      "carbs": 45,
      "fat": 5,
      "fiber": 4,
      "instructions": "Simple step-by-step preparation guidelines"
    }
  ]
}
Make sure total calories and macro aggregates roughly align with the requested targets: ${dailyCalorieTarget} calories, Protein: ${macroTargets?.protein || 100}g, Carbs: ${macroTargets?.carbs || 200}g, Fat: ${macroTargets?.fat || 60}g. No external text outside the JSON object.`;

    const prompt = `Generate an Indian meal plan for a ${age} year old ${gender}, weight: ${weight}kg, height: ${height}cm, activity: ${activityLevel}, goal: ${goal}, diet preference: ${dietPreference}, regional cuisine: ${cuisinePreference}.`;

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
    console.error("Gemini Meal Planner error:", error);
    return Response.json({ error: "Failed to generate meal plan. Using fallback diet plan." }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/ai/meal-plan",
  method: "POST",
};
