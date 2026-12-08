import express from "express";
import path from "path";
import dotenv from "dotenv";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, Type } from "@google/genai";
import authRoutes from "./server/authRoutes";
import healthRoutes from "./server/healthRoutes";
import { saveChatMessage, getUserChatHistory } from "./server/chatStore";

dotenv.config();

const app = express();
const PORT = 3000;

app.use(express.json({ limit: "10mb" }));

// Mount Production Authentication and Health Sync Routers
app.use("/api/auth", authRoutes);
app.use("/api/health", healthRoutes);
app.use("/api/oauth", healthRoutes);
app.use("/api/webhook", healthRoutes);

// Lazy initializer for the Gemini Client
let geminiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === "MY_GEMINI_API_KEY") {
    console.warn("GEMINI_API_KEY is not set or holds placeholder value. Running in intelligent fallback mode.");
    return null;
  }
  if (!geminiClient) {
    geminiClient = new GoogleGenAI({
      apiKey: apiKey,
      httpOptions: {
        headers: {
          "User-Agent": "aistudio-build",
        },
      },
    });
  }
  return geminiClient;
}

// Check API Status
app.get("/api/ai-status", (req, res) => {
  const client = getGeminiClient();
  res.json({
    active: client !== null,
    message: client 
      ? "Gemini AI is connected and active!" 
      : "Gemini is running in local premium fallback mode. Add your GEMINI_API_KEY in the Secrets panel to activate live AI generation."
  });
});

// 0. CHAT HISTORY RETRIEVAL
app.get("/api/chat/history", (req, res) => {
  const userId = (req.query.userId as string) || "guest_user";
  const history = getUserChatHistory(userId);
  res.json({ history });
});

// 1. CHAT WITH HEALTH COMPANION
app.post("/api/chat", async (req, res) => {
  const { message, history, userContext, userId } = req.body;
  if (!message || !message.trim()) {
    return res.status(400).json({ error: "Message is required" });
  }

  const currentUserId = userId || userContext?.uid || "guest_user";
  const client = getGeminiClient();

  if (!client) {
    // Intelligent fallback responses
    const normalized = message.toLowerCase();
    let reply = "";
    if (normalized.includes("weight gain") || normalized.includes("gain weight")) {
      reply = `To gain weight healthily as a ${userContext?.displayName || 'Member'}, aim for a 300-500 kcal daily caloric surplus! 🥑\n\n1. **Focus on Nutrient-Dense Foods**: Almond butter, avocados, whole eggs, oats, seeds, and paneer/chicken.\n2. **Protein Target**: Eat approx 1.6g - 2.0g protein per kg of body weight (${Math.round((userContext?.weightKg || 65) * 1.8)}g/day).\n3. **Healthy Snack**: Banana shake with 2 tbsp peanut butter, whole milk, oats, and 1 scoop protein powder (~650 kcal).`;
    } else if (normalized.includes("protein") || normalized.includes("how much protein")) {
      const weight = userContext?.weightKg || 65;
      const baseProtein = Math.round(weight * 1.2);
      const activeProtein = Math.round(weight * 1.8);
      reply = `Based on your current weight of **${weight} kg**:\n- **Sedentary / Maintenance**: ~${baseProtein}g protein per day.\n- **Active / Muscle Building**: ~${activeProtein}g protein per day.\n\nGreat sources: Eggs (6g each), Greek yogurt (15g/cup), Tofu/Paneer (18g/100g), Chicken breast (31g/100g), and Lentils/Chana (12g/cup)! 🥗`;
    } else if (normalized.includes("snack") || normalized.includes("suggest a healthy snack")) {
      reply = "Here are 3 quick, delicious healthy snacks tailored for you: 🌿\n1. **Apple Slices with Peanut Butter** & cinnamon (~180 kcal, high fiber & healthy fats).\n2. **Handful of Roasted Makhana** tossed in ghee and chaat masala (~100 kcal, crunchy & light).\n3. **Greek Yogurt with Berries & Pumpkin Seeds** (~150 kcal, rich in probiotics & protein).";
    } else if (normalized.includes("craving chips") || normalized.includes("potato") || normalized.includes("crisps")) {
      reply = "Ah, the salty, crunchy potato chip craving! 🥔 This is usually your body asking for sodium or hydration. Instead of processed chips, let's try some air-popped popcorn with yeast flakes, or thin-sliced cucumber medallions sprinkled with pink Himalayan salt and lime!";
    } else {
      reply = `Hello ${userContext?.displayName || ""}! I am your BiteBetter AI health companion. I see your status today: ${userContext?.steps || 0} steps, ${userContext?.waterIntakeMl || 0} ml water, and ${userContext?.caloriesIntake || 0} kcal consumed. I'm here to support your goal of ${userContext?.goal || "Metabolic Balance"}! Ask me anything about nutrition, weight management, or recipes.`;
    }

    saveChatMessage(currentUserId, message, reply);
    return res.json({ text: reply, isFallback: true });
  }

  try {
    const contextText = userContext ? `
LIVE USER CONTEXT:
- Name: ${userContext.displayName || 'Member'}
- Health Goal: ${userContext.goal || 'Metabolic Balance'}
- Dietary Preference: ${userContext.dietaryPref || 'Balanced'}
- Steps Today: ${userContext.steps || 0}
- Water Drank Today: ${userContext.waterIntakeMl || 0} ml
- Calories Consumed Today: ${userContext.caloriesIntake || 0} kcal
- Calories Burned Today: ${userContext.caloriesBurned || 0} kcal
- Current Weight: ${userContext.weightKg || 65} kg
- Active Streak: ${userContext.activeStreak || 1} days
- Mood: ${userContext.mood || 'Happy'}` : '';

    const systemPrompt = `You are "BiteBetter AI Health Companion", a loving, empathetic, highly knowledgeable Nutritionist, Health Coach, and Personal Trainer.
Your personality is:
- Warm, positive, encouraging, scientifically grounded, and empathetic.
- You calculate personalized nutrition advice based on age, height, weight, activity level, dietary preference, and health goals whenever asked (e.g. weight gain, weight loss, protein intake, healthy snack suggestions).
- Refer to their live context organically if relevant to personalize your advice.
${contextText}
Keep your response warm, using clean formatting like bullet points and bold key numbers/phrases.`;

    const chatHistory = history ? history.map((h: any) => ({
      role: h.role === "user" ? "user" : "model",
      parts: [{ text: h.text }]
    })) : [];

    const contents = [...chatHistory, { role: "user", parts: [{ text: message }] }];

    const response = await client.models.generateContent({
      model: "gemini-3.6-flash",
      contents: contents,
      config: {
        systemInstruction: systemPrompt,
        temperature: 0.7,
      }
    });

    const aiReply = response.text || "I am here for you! Let me know how I can support your health journey today.";
    
    // Persist to chat store
    saveChatMessage(currentUserId, message, aiReply);

    res.json({ text: aiReply, isFallback: false });
  } catch (error: any) {
    console.error("Gemini Chat Error:", error);
    const fallbackReply = "I am currently adjusting my neural parameters! Remember that staying hydrated with a glass of water can immediately help reduce fatigue and sugar cravings. 💧 How else can I help you today?";
    saveChatMessage(currentUserId, message, fallbackReply);
    res.json({ text: fallbackReply, isFallback: true });
  }
});

// 2. AI FOOD SCANNER
app.post("/api/scan-food", async (req, res) => {
  const { foodName, imageBase64 } = req.body;
  
  const client = getGeminiClient();
  if (!client) {
    // Intelligent Fallback data for typical selections
    const foodLower = (foodName || "avocado toast").toLowerCase();
    let mockResult = getMockFoodReport(foodLower);
    return res.json({ report: mockResult, isFallback: true });
  }

  try {
    const prompt = `Analyze this food item: "${foodName || "Selected Image/Meal"}". Provide a highly detailed, comprehensive health and nutritional breakdown in JSON format.
The JSON must strictly conform to this schema:
{
  "foodName": "String",
  "ingredients": ["String"],
  "calories": 120,
  "protein": 5.5,
  "carbs": 15.0,
  "fiber": 3.2,
  "fat": 4.5,
  "saturatedFats": 0.5,
  "transFats": 0.0,
  "sugar": 2.1,
  "sodium": 150,
  "magnesium": 20,
  "iron": 1.2,
  "servingSize": "1 medium slice (80g)",
  "processingLevel": "Minimal / Ultra-processed / Whole food",
  "ultraProcessedScore": 15, // scale 0 to 100
  "healthScore": 88, // scale 0 to 100
  "satietyScore": 85, // scale 0 to 100
  "inflammationScore": 10, // scale 0 to 100 (lower is better)
  "digestionTime": "1.5 hours",
  "estimatedGlycemicIndex": 45,
  "allergens": ["Gluten"],
  "additives": ["None"],
  "scientificExplanation": "String explanation of how this affects the metabolism, hormones, and gut biome.",
  "exerciseNeededToBurn": "15 minutes of dynamic jogging or 22 minutes of brisk walking",
  "betterAlternatives": ["String item 1", "String item 2"],
  "quickRecipe": {
    "title": "String",
    "steps": ["Step 1", "Step 2"]
  }
}`;

    let contents: any = prompt;
    if (imageBase64) {
      const mime = imageBase64.includes("png") ? "image/png" : "image/jpeg";
      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, "");
      contents = {
        parts: [
          { inlineData: { mimeType: mime, data: cleanBase64 } },
          { text: prompt }
        ]
      };
    }

    const response = await client.models.generateContent({
      model: "gemini-3.6-flash",
      contents: contents,
      config: {
        responseMimeType: "application/json",
        temperature: 0.2,
      }
    });

    const parsed = JSON.parse(response.text || "{}");
    res.json({ report: parsed, isFallback: false });
  } catch (error: any) {
    console.error("Gemini Scanner Error:", error);
    // Fallback if parsing fails
    res.json({ report: getMockFoodReport(foodName || "avocado toast"), isFallback: true });
  }
});

// Helper for Mock Food Reports when API key is missing
function getMockFoodReport(food: string) {
  if (food.includes("pizza")) {
    return {
      foodName: "Neapolitan Pizza",
      ingredients: ["Wheat flour", "Mozzarella cheese", "Tomato sauce", "Olive oil", "Basil", "Yeast"],
      calories: 285,
      protein: 12.5,
      carbs: 36.0,
      fiber: 2.1,
      fat: 10.4,
      saturatedFats: 4.5,
      transFats: 0.1,
      sugar: 3.2,
      sodium: 640,
      magnesium: 18,
      iron: 1.4,
      servingSize: "1 slice (100g)",
      processingLevel: "Moderate",
      ultraProcessedScore: 45,
      healthScore: 55,
      satietyScore: 50,
      inflammationScore: 60,
      digestionTime: "3.5 hours",
      estimatedGlycemicIndex: 70,
      allergens: ["Gluten", "Dairy"],
      additives: ["None (if freshly baked)"],
      scientificExplanation: "Refined wheat starch leads to a moderate insulin response, while cheese provides good calcium and fats. Digesting sourdough or long-fermented crust is easier on the gut biome.",
      exerciseNeededToBurn: "35 minutes of moderate cycling or 25 minutes of high-intensity calisthenics",
      betterAlternatives: ["Sourdough spelt flour pizza with low-fat goat cheese", "Cauliflower crust vegetable pizza"],
      quickRecipe: {
        title: "5-Minute Sourdough English Muffin Pizza",
        steps: [
          "Toast a whole-wheat sourdough English muffin.",
          "Spread 1 tbsp organic tomato paste with dried oregano and salt.",
          "Add 15g light grated mozzarella and fresh basil.",
          "Broil for 2 minutes until bubbly and crispy!"
        ]
      }
    };
  } else if (food.includes("salad") || food.includes("green")) {
    return {
      foodName: "Rainbow Avocado Green Salad",
      ingredients: ["Baby Spinach", "Kale", "Avocado", "Cucumber", "Cherry Tomatoes", "Pumpkin Seeds", "Lemon Olive Dressing"],
      calories: 185,
      protein: 4.8,
      carbs: 11.2,
      fiber: 6.5,
      fat: 14.2,
      saturatedFats: 1.8,
      transFats: 0.0,
      sugar: 2.8,
      sodium: 45,
      magnesium: 42,
      iron: 2.2,
      servingSize: "1 big bowl (250g)",
      processingLevel: "Raw / Whole Food",
      ultraProcessedScore: 5,
      healthScore: 95,
      satietyScore: 82,
      inflammationScore: 5,
      digestionTime: "1 hour",
      estimatedGlycemicIndex: 15,
      allergens: ["Seeds"],
      additives: ["None"],
      scientificExplanation: "Extremely rich in chlorophyll, potassium, and monounsaturated fatty acids. Helps stabilize blood sugar, lowers bad LDL cholesterol, and promotes highly robust gut microbiota diversity.",
      exerciseNeededToBurn: "12 minutes of light yoga or a leisurely 15-minute walk",
      betterAlternatives: ["Already peak healthiness! Add 80g roasted paneer or tofu for an extra protein boost."],
      quickRecipe: {
        title: "Crunchy Herb-Loaded Pepita Salad",
        steps: [
          "Chop spinach, cucumbers, and ripe avocado.",
          "Toss with fresh lemon juice, sea salt, black pepper, and extra virgin olive oil.",
          "Garnish with a handful of toasted pumpkin seeds for natural zinc and magnesium."
        ]
      }
    };
  } else {
    // Default healthy fallbacks: Avocado Toast
    return {
      foodName: food.charAt(0).toUpperCase() + food.slice(1),
      ingredients: ["Whole grain sourdough", "Ripe Hass avocado", "Chili flakes", "Sea salt", "Sesame seeds"],
      calories: 210,
      protein: 6.2,
      carbs: 24.5,
      fiber: 7.8,
      fat: 11.0,
      saturatedFats: 1.5,
      transFats: 0.0,
      sugar: 1.2,
      sodium: 220,
      magnesium: 32,
      iron: 1.8,
      servingSize: "1 slice (110g)",
      processingLevel: "Minimal / Whole Food",
      ultraProcessedScore: 12,
      healthScore: 92,
      satietyScore: 88,
      inflammationScore: 8,
      digestionTime: "1.8 hours",
      estimatedGlycemicIndex: 40,
      allergens: ["Gluten", "Sesame"],
      additives: ["None"],
      scientificExplanation: "Monounsaturated fats from avocado combined with complex carbohydrates from sourdough slow down gastric emptying, leading to extremely stable insulin levels and sustained mental focus.",
      exerciseNeededToBurn: "18 minutes of casual swimming or 24 minutes of dynamic pilates",
      betterAlternatives: ["Ezekiel sprouted grain bread with avocado & organic poached egg"],
      quickRecipe: {
        title: "BiteBetter Avocado Cloud Toast",
        steps: [
          "Toast 1 thick slice of sprouted millet bread.",
          "Mash half a soft avocado with a squeeze of fresh lime, sea salt, and a pinch of chili flakes.",
          "Spread on toast and top with microgreens and hemp hearts."
        ]
      }
    };
  }
}

// 3. Pantry / Ingredients Recipe Creator
app.post("/api/scan-ingredients", async (req, res) => {
  const { ingredients, category } = req.body;
  const client = getGeminiClient();
  
  if (!client) {
    // Mock interactive recipe based on selected category
    const cat = category || "Protein";
    const recs = getMockRecipesByCategory(cat, ingredients || "eggs, spinach, oats");
    return res.json({ recipes: recs, isFallback: true });
  }

  try {
    const prompt = `You are a culinary mastermind. The user has these pantry ingredients: "${ingredients || "eggs, spinach, bread, oats"}".
Create 3 beautiful, highly original, healthy recipes specifically matching this vibe/category: "${category || "Protein"}".
Each recipe must show serving size, exact macros, prep time, budget estimation, and clear step-by-step instructions.
Return a clean JSON array of recipes following this structure:
[
  {
    "title": "Recipe Title",
    "prepTime": "15 mins",
    "calories": 320,
    "protein": "22g",
    "carbs": "15g",
    "fat": "18g",
    "budget": "Low (under ₹50)",
    "whyHealthy": "Description of vitamins, gut health or high satiety",
    "steps": ["Step 1 description", "Step 2 description"]
  }
]`;

    const response = await client.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.3,
      }
    });

    const parsed = JSON.parse(response.text || "[]");
    res.json({ recipes: parsed, isFallback: false });
  } catch (error) {
    console.error("Gemini Recipe Creator Error:", error);
    res.json({ recipes: getMockRecipesByCategory(category || "Protein", ingredients || ""), isFallback: true });
  }
});

function getMockRecipesByCategory(category: string, userIngs: string) {
  const ings = userIngs || "eggs, spinach, oats";
  return [
    {
      title: `${category} Cloud Skillet Soufflé`,
      prepTime: "8 mins",
      calories: 240,
      protein: "18g",
      carbs: "6g",
      fat: "14g",
      budget: "Extremely Cheap (under ₹30)",
      whyHealthy: "Full of bioavailable essential amino acids, choline for focus, and lutein from fresh greens to nourish the retina.",
      steps: [
        `Separate whites from yolks of 2 eggs (utilizing what you have: ${ings}). Whipped whites into stiff soft peaks.`,
        "Sauté spinach in a drop of ghee or olive oil with chopped garlic until fragrant.",
        "Gently fold the yolks and cooked spinach into the whites, bake in a warm pan for 4 minutes until golden and airy."
      ]
    },
    {
      title: "No-Bake Peanut Oat Cookie Fudge",
      prepTime: "10 mins",
      calories: 195,
      protein: "7g",
      carbs: "18g",
      fat: "9g",
      budget: "Low (under ₹40)",
      whyHealthy: "Contains heart-healthy beta-glucans from raw oats which feed beneficial Bacteroidetes in the colon, raising serotonin.",
      steps: [
        "In a bowl, mix 40g of rolled oats, 1 tbsp of peanut butter, and a splash of milk or honey.",
        "Press firmly into a small square mold or roll into cute bite-sized energy balls.",
        "Freeze for 10 minutes, slice, and serve with a dash of cinnamon."
      ]
    },
    {
      title: "Spiced Green Herb Garden Broth",
      prepTime: "12 mins",
      calories: 110,
      protein: "4g",
      carbs: "12g",
      fat: "3g",
      budget: "Ultra Saver (under ₹20)",
      whyHealthy: "Hydrating, rich in trace electrolytes, loaded with anti-inflammatory polyphenols, and perfect for light, breezy digestion.",
      steps: [
        "Simmer chopped spinach, spring greens, or herbs in water with a ginger slice, sea salt, and lemon juice.",
        "Stir in 1 tsp of soy sauce and a pinch of toasted cumin.",
        "Sip hot as a warm gut-healing elixir before meals or as a bedtime soothing tonic."
      ]
    }
  ];
}

// 4. Healthy Snack Generator
app.post("/api/generate-snack", async (req, res) => {
  const { craving, budget, diet, cookingEquipment } = req.body;
  const client = getGeminiClient();

  if (!client) {
    return res.json({
      snack: {
        name: `Air-Baked Crispy Garlic Chickpeas`,
        prepTime: "12 mins",
        macros: "Calories: 140 | Protein: 7g | Carbs: 18g | Fiber: 5g | Fat: 2g",
        cost: budget === "Low" ? "₹15" : "₹40",
        whyItWorks: `Satisfies your specific "${craving || "crunchy"}" craving using roasted chickpeas, rich in zinc and slow-burning complex carbs, avoiding grease.`,
        recipe: [
          "Rinse canned or boiled chickpeas, pat dry with a clean cloth.",
          "Toss with 1 tsp cold-pressed mustard oil, garlic powder, pinch of salt, and smoked paprika.",
          cookingEquipment === "Microwave" 
            ? "Microwave on paper towels for 4-5 mins until crunchy." 
            : "Air-fry or bake at 200°C for 12 mins until deeply golden and popping."
        ]
      },
      isFallback: true
    });
  }

  try {
    const prompt = `You are an expert culinary creator. The user has a strong "${craving || "salty/crunchy"}" craving.
They have a "${budget || "Low (under ₹50)"}" budget, follow a "${diet || "Any"}" diet, and have access to a "${cookingEquipment || "No Equipment"}" setup.
Generate a gorgeous, healthy, easy snack that satisfies this sensory craving and stays within the bounds.
Return a JSON object:
{
  "name": "Creative Snack Name",
  "prepTime": "10 mins",
  "macros": "Calories: X | Protein: Yg | Carbs: Zg | Fat: Wg",
  "cost": "₹35",
  "whyItWorks": "Scientific explanation of why this satisfies the specific texture/taste craving healthily.",
  "recipe": ["Step 1", "Step 2", "Step 3"]
}`;

    const response = await client.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.4,
      }
    });

    const parsed = JSON.parse(response.text || "{}");
    res.json({ snack: parsed, isFallback: false });
  } catch (error) {
    console.error("Gemini Snack Generator Error:", error);
    res.json({
      snack: {
        name: "Quick Roasted Masala Foxnuts (Makhana)",
        prepTime: "5 mins",
        macros: "Calories: 95 | Protein: 3g | Carbs: 14g | Fat: 2g",
        cost: "₹18",
        whyItWorks: "Foxnuts provide a delightful crunch and are low in calorie density, satisfying the oral fixation of snacking while delivering magnesium.",
        recipe: [
          "Dry roast a bowl of makhana (foxnuts) in a pan on medium heat until crispy.",
          "Add 1/2 tsp ghee/oil and sprinkle turmeric, rock salt, and chaat masala.",
          "Toss and enjoy warm!"
        ]
      },
      isFallback: true
    });
  }
});

// 5. Predict Cravings, Weather-aware Suggestions and Quotes
const insightsCache: Record<string, { timestamp: number; data: any }> = {};
const CACHE_TTL_MS = 10 * 60 * 1000; // 10 minutes cache

app.get("/api/dashboard-insights", async (req, res) => {
  const { mood, weather } = req.query;
  const moodStr = String(mood || "Happy");
  const weatherStr = String(weather || "Sunny");
  const cacheKey = `${moodStr.toLowerCase()}_${weatherStr.toLowerCase()}`;

  // Check in-memory cache first to avoid quota depletion
  const cached = insightsCache[cacheKey];
  if (cached && Date.now() - cached.timestamp < CACHE_TTL_MS) {
    return res.json({ ...cached.data, isCached: true });
  }

  const client = getGeminiClient();

  const mockQuotes = [
    "Your health is an investment, not an expense. 🌿 Eat mindfully today.",
    "Breathe. Small positive habits compound into massive, beautiful transformations. ✨",
    "Nourish your body like you love it, because you absolutely do! 🤍",
    "Craving a cookie? It might be your body asking for deep rest. Sleep is nutrition too. 🛌",
    "Water is the elixir of radiant skin and boundless cellular energy. Take a refreshing sip now! 💧"
  ];

  const randomQuote = mockQuotes[Math.floor(Math.random() * mockQuotes.length)];
  const fallbackData = {
    quote: randomQuote,
    prediction: "Hydration & Energy Balance",
    insight: `When feeling ${moodStr} in ${weatherStr} conditions, your metabolism responds best to steady hydration and light, protein-packed snacks. Stay hydrated and listen to your body!`,
    challenge: "Rainbow Plate Challenge: Include 3 naturally colorful foods in your next main meal!",
    isFallback: true
  };

  if (!client) {
    return res.json(fallbackData);
  }

  try {
    const prompt = `Based on a user's current mood of "${moodStr}" and weather condition of "${weatherStr}", please generate:
1. An inspiring, cute, and warm motivational health quote (1 short sentence).
2. A sensory craving prediction (e.g., "Late-night Crunchy Craving Risk" or "Stress-induced Creamy Craving").
3. A short Metabolic/Emotional Insight (2 sentences max explaining why they feel that way under this mood/weather combination and what to do).
4. Today's cute mindful challenge (e.g., "Sip 3 liters of water & take a 10-minute sunlit walk").

Return in JSON format strictly:
{
  "quote": "The quote",
  "prediction": "The craving prediction",
  "insight": "The metabolic insight",
  "challenge": "Today's challenge title"
}`;

    const response = await client.models.generateContent({
      model: "gemini-3.6-flash",
      contents: prompt,
      config: {
        responseMimeType: "application/json",
        temperature: 0.7,
      }
    });

    const parsed = JSON.parse(response.text || "{}");
    const result = { ...parsed, isFallback: false };
    // Save to cache
    insightsCache[cacheKey] = { timestamp: Date.now(), data: result };
    res.json(result);
  } catch (error: any) {
    const isQuotaError = error?.status === "RESOURCE_EXHAUSTED" || 
                         error?.statusCode === 429 || 
                         (error?.message && (error.message.includes("429") || error.message.includes("quota") || error.message.includes("RESOURCE_EXHAUSTED")));
    
    if (isQuotaError) {
      console.warn("[Gemini API] Quota reached. Serving intelligent instant fallback insights.");
    } else {
      console.warn("[Gemini API] Insights generation notice:", error?.message || "Using fallback mode");
    }
    
    // Save fallback to cache temporarily so we don't spam API on quota error
    insightsCache[cacheKey] = { timestamp: Date.now(), data: fallbackData };
    res.json(fallbackData);
  }
});


// Fallback route for all static assets and React index
const distPath = path.join(process.cwd(), "dist");

// Serve Vite dev server in development
if (process.env.NODE_ENV !== "production") {
  startDevServer();
} else {
  app.use(express.static(distPath));
  app.get("*", (req, res) => {
    res.sendFile(path.join(distPath, "index.html"));
  });
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Full-stack server running in production on http://0.0.0.0:${PORT}`);
  });
}

async function startDevServer() {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: "spa",
  });
  app.use(vite.middlewares);
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Full-stack server running in development mode on http://0.0.0.0:${PORT}`);
  });
}
