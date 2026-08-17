import type { Config } from "@netlify/functions";
import { generateContentWithRetry, getGeminiAI } from "./lib/gemini.ts";

export default async (req: Request) => {
  try {
    const { goal, fitnessLevel, availableEquipment, workoutLocation, daysPerWeek, durationMinutes } = await req.json();
    const ai = getGeminiAI();

    if (!ai) {
      // Local fallback workout plan
      const plan = {
        name: "Home/Gym General Strength & HIIT",
        type: "HIIT",
        durationMinutes: durationMinutes || 45,
        exercises: [
          { name: "Warmup: Jumping Jacks & Arm Circles", sets: 1, durationSeconds: 300, restSeconds: 30, instructions: "Get your heart rate up and prepare joints." },
          { name: "Bodyweight Squats", sets: 3, reps: 15, restSeconds: 45, instructions: "Keep back straight, squat deep until thighs are parallel to ground." },
          { name: "Push Ups (Wall or Floor)", sets: 3, reps: 12, restSeconds: 45, instructions: "Engage core, lower chest to floor and push up with control." },
          { name: "Bent Over Row (using bags or dumbbells)", sets: 3, reps: 12, restSeconds: 45, instructions: "Squeeze shoulder blades, pull weights towards hips." },
          { name: "Plank Hold", sets: 3, durationSeconds: 45, restSeconds: 30, instructions: "Keep straight posture, squeeze glutes and abs." },
        ],
      };
      return Response.json(plan);
    }

    const systemInstruction = `You are an elite Indian personal physical trainer. Generate a highly customized, safe, and effective workout plan matching the user's specific goals, location, and equipment availability. Keep Indian fitness constraints in mind (e.g., home setups, basic gyms).

Your response MUST be valid JSON conforming exactly to the following structure:
{
  "name": "Workout Name (e.g., Upper Body Strength)",
  "type": "Strength",
  "durationMinutes": 45,
  "exercises": [
    {
      "name": "Exercise Name (e.g., Push Ups)",
      "sets": 3,
      "reps": 12,
      "durationSeconds": 0,
      "restSeconds": 45,
      "instructions": "Keep hands shoulder-width apart, keep core engaged."
    }
  ]
}
If an exercise uses duration instead of repetitions (like Plank, or Running), set reps to 0 and specify durationSeconds. No conversational text outside JSON.`;

    const prompt = `Create a workout plan for: Goal: ${goal}, Fitness level: ${fitnessLevel}, Equipment: ${availableEquipment}, Location: ${workoutLocation}, Days per week: ${daysPerWeek}, Session length: ${durationMinutes} minutes.`;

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
    console.error("Gemini Workout Planner error:", error);
    return Response.json({ error: "Failed to create workout. Using home-friendly fallback workout." }, { status: 500 });
  }
};

export const config: Config = {
  path: "/api/ai/workout",
  method: "POST",
};
