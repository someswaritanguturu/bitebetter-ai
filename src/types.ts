export type AppTab = "home" | "discover" | "scan" | "fitness" | "profile";

export interface ChatMessage {
  id: string;
  role: "user" | "model";
  text: string;
  timestamp: Date;
}

export interface FoodReport {
  foodName: string;
  ingredients: string[];
  calories: number;
  protein: number;
  carbs: number;
  fiber: number;
  fat: number;
  saturatedFats: number;
  transFats: number;
  sugar: number;
  sodium: number;
  magnesium?: number;
  iron?: number;
  servingSize: string;
  processingLevel: string;
  ultraProcessedScore: number;
  healthScore: number;
  satietyScore: number;
  inflammationScore: number;
  digestionTime: string;
  estimatedGlycemicIndex: number;
  allergens: string[];
  additives: string[];
  scientificExplanation: string;
  exerciseNeededToBurn: string;
  betterAlternatives: string[];
  quickRecipe?: {
    title: string;
    steps: string[];
  };
}

export interface Recipe {
  title: string;
  prepTime: string;
  calories: number;
  protein: string;
  carbs: string;
  fat: string;
  budget: string;
  whyHealthy: string;
  steps: string[];
}

export interface Snack {
  name: string;
  prepTime: string;
  macros: string;
  cost: string;
  whyItWorks: string;
  recipe: string[];
}

export interface Exercise {
  name: string;
  duration: string;
  calories: number;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  targetMuscles: string[];
  mistakes: string[];
  alternatives: string[];
  equipment: string;
  homeVersion: string;
}

export interface WorkoutRoutine {
  id: string;
  name: string;
  category: "Yoga" | "Strength" | "HIIT" | "Stretching" | "Pilates" | "Cardio";
  timeMins: number;
  caloriesBurned: number;
  difficulty: "Beginner" | "Intermediate" | "Advanced";
  exercises: Exercise[];
}

export interface LifestyleGoal {
  goal: "Weight Loss" | "Muscle Gain" | "Metabolic Balance" | "Stress Reduction" | "Energy Boost";
  dietaryPref: "Balanced" | "Vegetarian" | "Vegan" | "Keto" | "PCOS-Friendly" | "High Protein";
  activityLevel: "Sedentary" | "Light" | "Moderate" | "Active";
  targetWaterMl: number;
  targetCalories: number;
  targetSteps: number;
  targetSleepHours?: number;
  targetProteinGrams?: number;
  workoutFrequencyWeekly?: number;
}

export interface DailyProgressLog {
  date: string;
  steps: number;
  waterIntakeMl: number;
  weightKg: number;
  caloriesBurned: number;
  workoutMins?: number;
  caloriesIntake?: number;
  proteinGrams?: number;
  sleepHours: number;
  mood: string;
  workoutsCompleted: number;
  heartRate?: number;
  bloodSugar?: number;
}

export interface DashboardInsights {
  prediction: string;
  insight: string;
  challenge: string;
  quote: string;
}

export type HealthProviderStatus = 
  | "Connected" 
  | "Disconnected" 
  | "Connecting" 
  | "Syncing" 
  | "Permission Required" 
  | "Permission Denied" 
  | "Token Expired" 
  | "Background Sync Disabled" 
  | "Battery Optimization Preventing Sync";

export interface HealthProviderInfo {
  provider: "appleHealth" | "googleFit" | "fitbit" | "garmin";
  status: HealthProviderStatus;
  lastSynced: string | null;
  errorMessage?: string;
  deviceName?: string;
}

export interface UserProfileData {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string;
  createdAt?: string;
  heightCm?: number;
  weightKg?: number;
  lifestyle: LifestyleGoal;
  health: HealthState;
  progressLogs: DailyProgressLog[];
  savedScans?: FoodReport[];
  completedWorkouts?: string[];
  mealHistory?: Array<{ id: string; name: string; calories: number; timestamp: string }>;
  connectedApps?: Record<string, HealthProviderInfo>;
}

export interface HealthState {
  steps: number;
  caloriesBurned: number;
  caloriesIntake?: number;
  waterIntakeMl: number;
  waterTargetMl: number;
  sleepHours: number;
  sleepScore: number;
  mood: string;
  heartRate: number;
  restingHeartRate?: number;
  stressLevel: number;
  weightKg: number;
  heightCm?: number;
  bodyFatPercent: number;
  activeStreak: number;
  xp: number;
  level: number;
  coins: number;
  lastSyncedAt?: string;
  activeSourceProvider?: string;
}
