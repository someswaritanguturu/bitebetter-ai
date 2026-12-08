import React, { useState, useEffect } from "react";
import { 
  Sparkles, Coffee, Utensils, Moon, ClipboardList, ShoppingBag, 
  ChefHat, Coins, Plus, CheckCircle, Flame, Clock, Heart, PocketKnife, ArrowRight, PlusCircle, CheckCircle2
} from "lucide-react";
import { Recipe, Snack, HealthState, UserProfileData } from "../types";
import { saveUserProfile } from "../lib/userDataService";

interface DiscoverTabProps {
  health?: HealthState;
  setHealth?: React.Dispatch<React.SetStateAction<HealthState>>;
  userProfile?: UserProfileData | null;
  setUserProfile?: React.Dispatch<React.SetStateAction<UserProfileData | null>>;
}

export default function DiscoverTab({ health, setHealth, userProfile, setUserProfile }: DiscoverTabProps) {
  // Snack Generator State
  const [craving, setCraving] = useState("crunchy");
  const [budget, setBudget] = useState("Low");
  const [diet, setDiet] = useState(userProfile?.lifestyle?.dietaryPref || "Any");
  const [equipment, setEquipment] = useState("Microwave");
  const [generatedSnack, setGeneratedSnack] = useState<Snack | null>(null);
  const [loadingSnack, setLoadingSnack] = useState(false);
  const [snackLoggedToast, setSnackLoggedToast] = useState(false);

  // Sync diet state when user profile changes
  useEffect(() => {
    if (userProfile?.lifestyle?.dietaryPref) {
      setDiet(userProfile.lifestyle.dietaryPref);
    }
  }, [userProfile?.lifestyle?.dietaryPref]);

  // Ingredient Scanner State
  const [pantryIngredients, setPantryIngredients] = useState("eggs, spinach, oats, banana");
  const [category, setCategory] = useState("Protein");
  const [generatedRecipes, setGeneratedRecipes] = useState<Recipe[] | null>(null);
  const [loadingRecipes, setLoadingRecipes] = useState(false);
  const [recipeLoggedToast, setRecipeLoggedToast] = useState<string | null>(null);

  // Meal Planner State
  const [selectedMealDay, setSelectedMealDay] = useState("Today");
  const [meals, setMeals] = useState({
    Breakfast: { name: "Creamy Matcha Overnight Oats", calories: 280, completed: false },
    Lunch: { name: "Zesty Chickpea Avocado Sourdough Salad", calories: 390, completed: false },
    Dinner: { name: "Lemon herb Grilled Paneer with Quinoa", calories: 420, completed: false },
    Snack: { name: "Air-roasted Spicy Makhana (Lotus Seeds)", calories: 95, completed: false }
  });

  // Shopping list State
  const [shoppingItems, setShoppingItems] = useState([
    { id: 1, name: "Organic Rolled Oats", checked: false, price: "₹80", swap: "Instant white oats ❌" },
    { id: 2, name: "Fresh Hass Avocados", checked: false, price: "₹120", swap: "Processed butter ❌" },
    { id: 3, name: "Greek Yogurt (Unsweetened)", checked: false, price: "₹65", swap: "Sugary fruit yogurt ❌" },
    { id: 4, name: "Foxnuts / Makhana", checked: false, price: "₹45", swap: "Deep-fried potato chips ❌" }
  ]);

  const [customShopItem, setCustomShopItem] = useState("");

  const generateSnack = async () => {
    setLoadingSnack(true);
    try {
      const response = await fetch("/api/generate-snack", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ craving, budget, diet, cookingEquipment: equipment })
      });
      const data = await response.json();
      setGeneratedSnack(data.snack);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingSnack(false);
    }
  };

  const generatePantryRecipes = async () => {
    setLoadingRecipes(true);
    try {
      const response = await fetch("/api/scan-ingredients", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ingredients: pantryIngredients, category })
      });
      const data = await response.json();
      setGeneratedRecipes(data.recipes);
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingRecipes(false);
    }
  };

  const toggleMealComplete = (key: keyof typeof meals) => {
    const targetMeal = meals[key];
    const isNowCompleted = !targetMeal.completed;

    setMeals(prev => ({
      ...prev,
      [key]: { ...prev[key], completed: isNowCompleted }
    }));

    // Update Health Intake
    if (setHealth) {
      setHealth(prev => ({
        ...prev,
        caloriesIntake: Math.max(0, (prev.caloriesIntake || 0) + (isNowCompleted ? targetMeal.calories : -targetMeal.calories)),
        xp: isNowCompleted ? prev.xp + 10 : prev.xp,
        coins: isNowCompleted ? prev.coins + 5 : prev.coins
      }));
    }

    if (userProfile && setUserProfile && isNowCompleted) {
      const updatedProfile: UserProfileData = {
        ...userProfile,
        mealHistory: [
          { id: Date.now().toString(), name: `${key}: ${targetMeal.name}`, calories: targetMeal.calories, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
          ...(userProfile.mealHistory || [])
        ]
      };
      setUserProfile(updatedProfile);
      saveUserProfile(updatedProfile);
    }
  };

  const handleLogSnackOrRecipe = (name: string, calories: number) => {
    if (setHealth) {
      setHealth(prev => ({
        ...prev,
        caloriesIntake: (prev.caloriesIntake || 0) + calories,
        xp: prev.xp + 15,
        coins: prev.coins + 5
      }));
    }

    if (userProfile && setUserProfile) {
      const updatedProfile: UserProfileData = {
        ...userProfile,
        mealHistory: [
          { id: Date.now().toString(), name, calories, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
          ...(userProfile.mealHistory || [])
        ]
      };
      setUserProfile(updatedProfile);
      saveUserProfile(updatedProfile);
    }
  };

  const toggleShoppingItem = (id: number) => {
    setShoppingItems(prev => prev.map(item => item.id === id ? { ...item, checked: !item.checked } : item));
  };

  const addShoppingItem = () => {
    if (!customShopItem.trim()) return;
    setShoppingItems(prev => [
      ...prev,
      { id: Date.now(), name: customShopItem, checked: false, price: "₹25", swap: "Packaged alternate ❌" }
    ]);
    setCustomShopItem("");
  };

  const cravingsList = ["crunchy", "sweet", "salty", "creamy", "spicy"];
  const categoriesList = ["Protein", "Budget", "Hostel-hacks", "Muscle gain", "PCOS", "Diabetic", "Kids", "Quick"];

  return (
    <div className="space-y-8 pb-20 animate-fade-in px-1 font-sans">
      {/* Introduction Banner */}
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 relative overflow-hidden">
        <div className="max-w-xl">
          <span className="text-xs bg-slate-100 border border-slate-200 text-slate-800 font-bold px-3 py-1 rounded-full font-display inline-block mb-3">
            CULINARY ALCHEMY
          </span>
          <h2 className="text-2xl md:text-3xl font-extrabold font-display text-slate-900">
            Satisfy Cravings with Science
          </h2>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed font-sans font-medium">
            Nourvexa doesn't force restriction. Tell us your cravings or raw ingredients, and our AI builds clean, nutrient-dense whole-food alternatives.
          </p>
        </div>
      </div>

      {/* Grid of Snack Generator & Pantry Scanner */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        
        {/* HEALTHY SNACK GENERATOR */}
        <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-slate-800" />
              <h3 className="font-display font-extrabold text-slate-900 text-lg">AI Healthy Snack Generator</h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Customize your texture preference for instant guilt-free snacks</p>
          </div>

          {/* Form Options */}
          <div className="space-y-3.5 my-3">
            {/* Craving Selection */}
            <div>
              <label className="text-[10px] font-display text-slate-500 uppercase tracking-wider font-bold">Your Texture Craving</label>
              <div className="flex flex-wrap gap-1.5 mt-1">
                {cravingsList.map((c) => (
                  <button
                    key={c}
                    onClick={() => setCraving(c)}
                    className={`px-3 py-1.5 rounded-xl text-xs font-display font-bold transition-all cursor-pointer ${
                      craving === c 
                        ? "bg-slate-900 text-white shadow-xs" 
                        : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {c.charAt(0).toUpperCase() + c.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              {/* Budget */}
              <div>
                <label className="text-[10px] font-display text-slate-500 uppercase tracking-wider font-bold block">Budget</label>
                <select
                  value={budget}
                  onChange={(e) => setBudget(e.target.value)}
                  className="w-full mt-1 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl text-xs font-display font-bold text-slate-900 outline-none focus:border-slate-400"
                >
                  <option value="Low">Low (&lt;₹50)</option>
                  <option value="Medium">Medium (₹50-150)</option>
                  <option value="Premium">Premium (Imported)</option>
                </select>
              </div>

              {/* Diet */}
              <div>
                <label className="text-[10px] font-display text-slate-500 uppercase tracking-wider font-bold block">Diet</label>
                <select
                  value={diet}
                  onChange={(e) => setDiet(e.target.value)}
                  className="w-full mt-1 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl text-xs font-display font-bold text-slate-900 outline-none focus:border-slate-400"
                >
                  <option value="Any">Any</option>
                  <option value="Vegan">Vegan</option>
                  <option value="Keto">Keto</option>
                  <option value="Gluten-Free">Gluten-Free</option>
                </select>
              </div>

              {/* Cooking Equipment */}
              <div>
                <label className="text-[10px] font-display text-slate-500 uppercase tracking-wider font-bold block">Equipment</label>
                <select
                  value={equipment}
                  onChange={(e) => setEquipment(e.target.value)}
                  className="w-full mt-1 bg-slate-50 border border-slate-200 px-2.5 py-1.5 rounded-xl text-xs font-display font-bold text-slate-900 outline-none focus:border-slate-400"
                >
                  <option value="Microwave">Microwave</option>
                  <option value="Air-fryer">Air-fryer</option>
                  <option value="Pan / Stove">Stove Pan</option>
                  <option value="No Equipment">None (Raw)</option>
                </select>
              </div>
            </div>
          </div>

          <button
            id="btn-generate-snack"
            onClick={generateSnack}
            disabled={loadingSnack}
            className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-40 transition-colors"
          >
            {loadingSnack ? "Formulating Craving Swap..." : "Generate Mindful Snack Alternative"}
          </button>

          {/* Generated Snack Output */}
          {generatedSnack && (
            <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 mt-3 space-y-3 animate-fade-in text-slate-900">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[9px] bg-slate-900 text-white font-bold px-2 py-0.5 rounded-full uppercase font-display">
                    Approved Swap
                  </span>
                  <h4 className="font-display font-extrabold text-base mt-1 text-slate-900">{generatedSnack.name}</h4>
                </div>
                <div className="text-right shrink-0">
                  <span className="text-xs font-display font-bold text-slate-900">{generatedSnack.cost}</span>
                  <p className="text-[10px] text-slate-500 font-mono">{generatedSnack.prepTime}</p>
                </div>
              </div>

              <div className="p-2.5 bg-white rounded-xl border border-slate-200">
                <p className="text-[10px] font-display font-bold text-slate-800 uppercase tracking-wide">Neurological Benefits</p>
                <p className="text-xs text-slate-700 mt-0.5 font-sans leading-relaxed font-medium">{generatedSnack.whyItWorks}</p>
              </div>

              <div className="text-xs font-mono text-slate-600 bg-white px-2.5 py-1.5 rounded-lg border border-slate-200">
                {generatedSnack.macros}
              </div>

              <div className="space-y-1">
                <p className="text-[10px] font-display text-slate-500 uppercase tracking-wider font-bold">Preparation Steps</p>
                <ul className="space-y-1 text-xs text-slate-800 font-sans">
                  {generatedSnack.recipe.map((step, idx) => (
                    <li key={idx} className="flex gap-2">
                      <span className="text-slate-900 font-bold font-mono">{idx + 1}.</span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ul>
              </div>

              {/* Log Snack Button */}
              <div className="pt-2 border-t border-slate-200">
                <button
                  id="btn-log-generated-snack"
                  onClick={() => {
                    handleLogSnackOrRecipe(generatedSnack.name, 180);
                    setSnackLoggedToast(true);
                    setTimeout(() => setSnackLoggedToast(false), 3000);
                  }}
                  className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-display font-bold flex items-center justify-center gap-1.5 shadow-xs transition-all cursor-pointer"
                >
                  <PlusCircle className="w-4 h-4" /> Log Snack to Daily Intake (+180 kcal)
                </button>
                {snackLoggedToast && (
                  <p className="text-xs text-slate-700 font-bold mt-1 text-center font-sans">
                    Logged snack to daily tracker! (+15 XP)
                  </p>
                )}
              </div>
            </div>
          )}
        </div>

        {/* INGREDIENT PANTRY SCANNER */}
        <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 space-y-4 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-2">
              <ChefHat className="w-5 h-5 text-slate-800" />
              <h3 className="font-display font-extrabold text-slate-900 text-lg">AI Pantry Ingredient Scanner</h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Type what staple items are in your fridge/pantry right now.</p>
          </div>

          <div className="space-y-3 my-2">
            <div>
              <label className="text-[10px] font-display text-slate-500 uppercase tracking-wider font-bold">Your Pantry Staple Items</label>
              <input
                type="text"
                value={pantryIngredients}
                onChange={(e) => setPantryIngredients(e.target.value)}
                placeholder="e.g. eggs, oats, cottage cheese, coriander"
                className="w-full mt-1 bg-slate-50 border border-slate-200 focus:border-slate-400 px-3.5 py-2.5 rounded-xl text-xs text-slate-900 outline-none font-medium"
              />
            </div>

            {/* Vibe Profile Category */}
            <div>
              <label className="text-[10px] font-display text-slate-500 uppercase tracking-wider font-bold">Dietary Life Profile</label>
              <div className="grid grid-cols-4 gap-1.5 mt-1.5">
                {categoriesList.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setCategory(cat)}
                    className={`py-2 px-1 rounded-xl text-[10px] font-display font-bold transition-all cursor-pointer ${
                      category === cat
                        ? "bg-slate-900 text-white shadow-xs"
                        : "bg-slate-50 border border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <button
            id="btn-scan-pantry"
            onClick={generatePantryRecipes}
            disabled={loadingRecipes}
            className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white border border-slate-200 font-display font-bold text-sm rounded-xl flex items-center justify-center gap-2 shadow-xs cursor-pointer disabled:opacity-40 transition-colors"
          >
            {loadingRecipes ? "Generating Recipes..." : "Sift & Create 3 Custom Recipes"}
          </button>

          {/* Generated Recipes List */}
          {generatedRecipes && (
            <div className="space-y-3.5 mt-3 animate-fade-in text-slate-900">
              <p className="text-[10px] font-display text-slate-500 uppercase tracking-wider font-bold">Chef's Curations ({category})</p>
              
              {generatedRecipes.map((rec, i) => (
                <div key={i} className="p-4 bg-slate-50 rounded-xl border border-slate-200 space-y-2">
                  <div className="flex justify-between items-center">
                    <h5 className="font-display font-extrabold text-sm text-slate-900">{rec.title}</h5>
                    <span className="text-[10px] bg-slate-200 text-slate-800 font-bold px-2 py-0.5 rounded-full font-display border border-slate-300">
                      {rec.prepTime}
                    </span>
                  </div>
                  <p className="text-[11px] font-sans text-slate-600 font-medium">{rec.whyHealthy}</p>
                  
                  <div className="flex gap-4 text-[10px] font-mono text-slate-600 border-t border-dashed border-slate-200 pt-2">
                    <span>Calories: {rec.calories} kcal</span>
                    <span>P: {rec.protein}</span>
                    <span>C: {rec.carbs}</span>
                    <span>F: {rec.fat}</span>
                  </div>

                  <div className="space-y-1 text-xs text-slate-800 font-sans pl-1 pt-1.5">
                    {rec.steps.map((st, sIdx) => (
                      <p key={sIdx} className="leading-relaxed font-medium">
                        <b className="text-slate-900 font-mono">{sIdx+1}.</b> {st}
                      </p>
                    ))}
                  </div>

                  <button
                    id={`btn-log-recipe-${i}`}
                    onClick={() => {
                      handleLogSnackOrRecipe(rec.title, rec.calories);
                      setRecipeLoggedToast(rec.title);
                      setTimeout(() => setRecipeLoggedToast(null), 3000);
                    }}
                    className="mt-2 w-full py-2 bg-slate-900 hover:bg-slate-800 text-white border border-slate-200 rounded-xl text-xs font-display font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer"
                  >
                    <PlusCircle className="w-3.5 h-3.5" /> Log Recipe to Daily Intake (+{rec.calories} kcal)
                  </button>
                  {recipeLoggedToast === rec.title && (
                    <p className="text-[11px] text-slate-800 font-bold mt-1 text-center font-sans">
                      Logged {rec.title}! (+15 XP)
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* DYNAMIC MEAL PLANNER */}
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 space-y-6 font-sans">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-extrabold text-lg text-slate-900 flex items-center gap-2">
              <ClipboardList className="w-5 h-5 text-slate-800" /> Mindful Meal Planner
            </h3>
            <p className="text-xs text-slate-500">Track complete, low-glycemic, gut-friendly daily schedules</p>
          </div>

          <div className="flex gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200">
            {["Yesterday", "Today", "Tomorrow"].map((d) => (
              <button
                key={d}
                onClick={() => setSelectedMealDay(d)}
                className={`px-3 py-1.5 rounded-lg text-xs font-display font-bold transition-all cursor-pointer ${
                  selectedMealDay === d ? "bg-slate-900 text-white shadow-xs" : "text-slate-600"
                }`}
              >
                {d}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
          
          {/* Breakfast */}
          <button
            id="btn-meal-breakfast"
            onClick={() => toggleMealComplete("Breakfast")}
            className={`p-4 rounded-2xl border text-left flex flex-col justify-between h-44 cursor-pointer transition-all ${
              meals.Breakfast.completed 
                ? "bg-slate-100 border-slate-300 opacity-80" 
                : "bg-slate-50 border-slate-200 hover:border-slate-400"
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 bg-white rounded-lg text-slate-700 border border-slate-200">
                <Coffee className="w-4.5 h-4.5" />
              </div>
              <CheckCircle className={`w-5 h-5 ${meals.Breakfast.completed ? "text-slate-900 fill-slate-200" : "text-slate-300"}`} />
            </div>
            <div>
              <p className="text-[10px] font-display font-bold text-slate-500 uppercase tracking-wider">Breakfast</p>
              <h4 className="font-display font-extrabold text-sm text-slate-900 mt-0.5 line-clamp-2">{meals.Breakfast.name}</h4>
              <p className="text-xs font-mono text-slate-600 mt-1">{meals.Breakfast.calories} kcal</p>
            </div>
          </button>

          {/* Lunch */}
          <button
            id="btn-meal-lunch"
            onClick={() => toggleMealComplete("Lunch")}
            className={`p-4 rounded-2xl border text-left flex flex-col justify-between h-44 cursor-pointer transition-all ${
              meals.Lunch.completed 
                ? "bg-slate-100 border-slate-300 opacity-80" 
                : "bg-slate-50 border-slate-200 hover:border-slate-400"
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 bg-white rounded-lg text-slate-700 border border-slate-200">
                <Utensils className="w-4.5 h-4.5" />
              </div>
              <CheckCircle className={`w-5 h-5 ${meals.Lunch.completed ? "text-slate-900 fill-slate-200" : "text-slate-300"}`} />
            </div>
            <div>
              <p className="text-[10px] font-display font-bold text-slate-500 uppercase tracking-wider">Lunch</p>
              <h4 className="font-display font-extrabold text-sm text-slate-900 mt-0.5 line-clamp-2">{meals.Lunch.name}</h4>
              <p className="text-xs font-mono text-slate-600 mt-1">{meals.Lunch.calories} kcal</p>
            </div>
          </button>

          {/* Dinner */}
          <button
            id="btn-meal-dinner"
            onClick={() => toggleMealComplete("Dinner")}
            className={`p-4 rounded-2xl border text-left flex flex-col justify-between h-44 cursor-pointer transition-all ${
              meals.Dinner.completed 
                ? "bg-slate-100 border-slate-300 opacity-80" 
                : "bg-slate-50 border-slate-200 hover:border-slate-400"
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 bg-white rounded-lg text-slate-700 border border-slate-200">
                <Moon className="w-4.5 h-4.5" />
              </div>
              <CheckCircle className={`w-5 h-5 ${meals.Dinner.completed ? "text-slate-900 fill-slate-200" : "text-slate-300"}`} />
            </div>
            <div>
              <p className="text-[10px] font-display font-bold text-slate-500 uppercase tracking-wider">Dinner</p>
              <h4 className="font-display font-extrabold text-sm text-slate-900 mt-0.5 line-clamp-2">{meals.Dinner.name}</h4>
              <p className="text-xs font-mono text-slate-600 mt-1">{meals.Dinner.calories} kcal</p>
            </div>
          </button>

          {/* Snack */}
          <button
            id="btn-meal-snack"
            onClick={() => toggleMealComplete("Snack")}
            className={`p-4 rounded-2xl border text-left flex flex-col justify-between h-44 cursor-pointer transition-all ${
              meals.Snack.completed 
                ? "bg-slate-100 border-slate-300 opacity-80" 
                : "bg-slate-50 border-slate-200 hover:border-slate-400"
            }`}
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-1.5 bg-white rounded-lg text-slate-700 border border-slate-200">
                <Sparkles className="w-4.5 h-4.5" />
              </div>
              <CheckCircle className={`w-5 h-5 ${meals.Snack.completed ? "text-slate-900 fill-slate-200" : "text-slate-300"}`} />
            </div>
            <div>
              <p className="text-[10px] font-display font-bold text-slate-500 uppercase tracking-wider">Recommended Snack</p>
              <h4 className="font-display font-extrabold text-sm text-slate-900 mt-0.5 line-clamp-2">{meals.Snack.name}</h4>
              <p className="text-xs font-mono text-slate-600 mt-1">{meals.Snack.calories} kcal</p>
            </div>
          </button>

        </div>
      </div>

      {/* AUTO SHOPPING LIST & CLEANSING SWAPS */}
      <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 space-y-5 font-sans">
        <div>
          <h3 className="font-display font-extrabold text-lg text-slate-900 flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-slate-800" /> Smart Shopping & Clean Swap Lists
          </h3>
          <p className="text-xs text-slate-500">Auto-generates clean grocery alternatives and tracks price values</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
          {/* List items */}
          <div className="md:col-span-7 space-y-2.5">
            <div className="flex gap-2">
              <input
                id="shopping-input-text"
                type="text"
                value={customShopItem}
                onChange={(e) => setCustomShopItem(e.target.value)}
                placeholder="Add custom item to grocery list..."
                className="flex-1 bg-slate-50 border border-slate-200 outline-none focus:border-slate-400 px-3.5 py-2 rounded-xl text-xs text-slate-900 font-medium"
              />
              <button
                id="btn-add-shopping"
                onClick={addShoppingItem}
                className="px-4 bg-slate-900 hover:bg-slate-800 text-white text-xs font-display font-bold rounded-xl cursor-pointer shadow-xs"
              >
                Add
              </button>
            </div>

            <div className="space-y-2">
              {shoppingItems.map((item) => (
                <div 
                  key={item.id}
                  onClick={() => toggleShoppingItem(item.id)}
                  className={`p-3 rounded-xl flex items-center justify-between border cursor-pointer transition-all ${
                    item.checked 
                      ? "bg-slate-50 border-dashed border-slate-200 opacity-60" 
                      : "bg-white border-slate-200 hover:border-slate-400"
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <CheckCircle className={`w-5 h-5 ${item.checked ? "text-slate-900 fill-slate-200" : "text-slate-300"}`} />
                    <span className={`text-xs font-display font-bold ${item.checked ? "line-through text-slate-400" : "text-slate-900"}`}>
                      {item.name}
                    </span>
                  </div>
                  <span className="text-xs font-mono font-bold text-slate-900">{item.price}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Cleansing swapping instructions panel */}
          <div className="md:col-span-5 bg-slate-50 p-4 rounded-2xl border border-slate-200 space-y-3.5">
            <p className="text-xs font-display text-slate-500 uppercase tracking-wider font-bold">Recommended Cleansing Swaps</p>
            
            <div className="space-y-2.5">
              {shoppingItems.map((item, idx) => (
                <div key={idx} className="bg-white p-2.5 rounded-xl border border-slate-200 text-xs">
                  <div className="flex items-center justify-between font-bold font-display text-slate-400">
                    <span>Replace</span>
                    <span className="text-slate-700">With</span>
                  </div>
                  <div className="flex items-center justify-between mt-1 text-slate-900">
                    <span className="font-semibold line-through text-slate-400">{item.swap.replace('❌','')}</span>
                    <span className="font-extrabold text-slate-900 flex items-center gap-1">
                      {item.name} <Heart className="w-3.5 h-3.5 text-slate-800" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

    </div>
  );
}
