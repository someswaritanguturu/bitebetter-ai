import React, { useState } from "react";
import { 
  Dumbbell, Play, CheckCircle, Flame, Award, AlertTriangle, 
  Sparkles, RefreshCw, Zap, Sliders, Target, Activity, Heart, ChevronRight
} from "lucide-react";
import { WorkoutRoutine, HealthState, UserProfileData } from "../types";
import { saveUserProfile } from "../lib/userDataService";

interface FitnessTabProps {
  health: HealthState;
  setHealth: React.Dispatch<React.SetStateAction<HealthState>>;
  userProfile?: UserProfileData | null;
  setUserProfile?: React.Dispatch<React.SetStateAction<UserProfileData | null>>;
}

export default function FitnessTab({ health, setHealth, userProfile, setUserProfile }: FitnessTabProps) {
  const [selectedRoutine, setSelectedRoutine] = useState<WorkoutRoutine | null>(null);
  const [activeExerciseIdx, setActiveExerciseIdx] = useState<number>(0);
  const [sessionCompleted, setSessionCompleted] = useState(false);
  const [completedExercises, setCompletedExercises] = useState<number[]>([]);
  
  // Goal and filter selection
  const [activeCategoryFilter, setActiveCategoryFilter] = useState<string>("recommended");
  const [generatingAiRoutine, setGeneratingAiRoutine] = useState(false);

  // User metrics extraction
  const heightCm = userProfile?.heightCm || health.heightCm || Number(localStorage.getItem("nourvexa_guest_height") || localStorage.getItem("bitebetter_guest_height") || 0);
  const weightKg = userProfile?.weightKg || health.weightKg || Number(localStorage.getItem("nourvexa_guest_weight") || localStorage.getItem("bitebetter_guest_weight") || 0);
  const userGoal = userProfile?.lifestyle.goal || "Metabolic Balance";
  
  // Calculate BMI safely
  const hasBodyMetrics = heightCm > 0 && weightKg > 0;
  const heightM = hasBodyMetrics ? heightCm / 100 : 0;
  const bmiVal = hasBodyMetrics ? parseFloat((weightKg / (heightM * heightM)).toFixed(1)) : 0;

  let bmiCategory = "Set Height & Weight in Profile";
  let bmiColor = "text-slate-800 bg-slate-100 border-slate-200";
  if (hasBodyMetrics) {
    if (bmiVal < 18.5) {
      bmiCategory = `Underweight (BMI ${bmiVal}) - Focus on Caloric Surplus`;
      bmiColor = "text-slate-800 bg-slate-100 border-slate-200";
    } else if (bmiVal < 25) {
      bmiCategory = `Normal Weight (BMI ${bmiVal}) - Optimal Hypertrophy & Balance`;
      bmiColor = "text-slate-800 bg-slate-100 border-slate-200";
    } else if (bmiVal < 30) {
      bmiCategory = `Overweight (BMI ${bmiVal}) - Caloric Deficit & Resistance`;
      bmiColor = "text-slate-800 bg-slate-100 border-slate-200";
    } else {
      bmiCategory = `Obese (BMI ${bmiVal}) - Low-Impact Cardio & Hydration`;
      bmiColor = "text-slate-800 bg-slate-100 border-slate-200";
    }
  }

  // List of comprehensive, goal-tailored workout routines
  const ALL_ROUTINES: (WorkoutRoutine & { targetGoal: string; forWeightGain?: boolean; forWeightLoss?: boolean })[] = [
    // 1. WEIGHT GAIN & MUSCLE HYPERTROPHY
    {
      id: "routine-weight-gain-1",
      name: "Hypertrophy Upper Body Mass Builder",
      category: "Strength",
      targetGoal: "Weight Gain",
      forWeightGain: true,
      timeMins: 25,
      caloriesBurned: 220,
      difficulty: "Intermediate",
      exercises: [
        {
          name: "Push-Up to Shoulder Tap (Hypertrophy Pace)",
          duration: "10 reps x 4 sets",
          calories: 50,
          difficulty: "Intermediate",
          targetMuscles: ["Pectoralis major", "Triceps brachii", "Anterior deltoids"],
          mistakes: ["Rushing through reps without feeling chest tension", "Sagging lower back"],
          alternatives: ["Knee push-ups with 3-sec slow drop"],
          equipment: "Floor / Mat",
          homeVersion: "Supported against sofa armrest"
        },
        {
          name: "Inverted Backpack/Dumbbell Bent-Over Row",
          duration: "12 reps x 4 sets",
          calories: 60,
          difficulty: "Intermediate",
          targetMuscles: ["Latissimus dorsi", "Rhomboids", "Biceps"],
          mistakes: ["Rounding the spine during pull", "Jerking weight with momentum"],
          alternatives: ["Single-arm chair rows"],
          equipment: "Weighted backpack or dumbbells",
          homeVersion: "Backpack loaded with books (8-12 kg)"
        },
        {
          name: "Pike Push-Ups (Shoulder Mass Focus)",
          duration: "8 reps x 3 sets",
          calories: 45,
          difficulty: "Intermediate",
          targetMuscles: ["Deltoids", "Upper chest", "Core"],
          mistakes: ["Flaring elbows too wide", "Looking straight ahead instead of toward toes"],
          alternatives: ["Seated overhead press with water jugs"],
          equipment: "None",
          homeVersion: "Bed edge elevated feet"
        },
        {
          name: "Diamond Tricep Extensions",
          duration: "12 reps x 3 sets",
          calories: 40,
          difficulty: "Intermediate",
          targetMuscles: ["Triceps medial & lateral head"],
          mistakes: ["Failing to squeeze at top lockout"],
          alternatives: ["Bench tricep dips"],
          equipment: "Floor",
          homeVersion: "Chair/Bed frame dips"
        }
      ]
    },
    {
      id: "routine-weight-gain-2",
      name: "Heavy Lower Body Compound Gainer",
      category: "Strength",
      targetGoal: "Weight Gain",
      forWeightGain: true,
      timeMins: 30,
      caloriesBurned: 280,
      difficulty: "Intermediate",
      exercises: [
        {
          name: "Tempo Goblet Squats (Focus on Muscle Time-Under-Tension)",
          duration: "12 reps x 4 sets (3s down, 1s up)",
          calories: 85,
          difficulty: "Intermediate",
          targetMuscles: ["Quadriceps", "Gluteus maximus", "Core stabilizer"],
          mistakes: ["Knees caving inward", "Rising on toes instead of driving through heels"],
          alternatives: ["Bodyweight pause squats"],
          equipment: "Heavy dumbbell or water canister",
          homeVersion: "5-Liter water jug held at chest"
        },
        {
          name: "Single-Leg Bulgarian Split Squats",
          duration: "10 reps each leg x 3 sets",
          calories: 75,
          difficulty: "Intermediate",
          targetMuscles: ["Glutes", "Hamstrings", "Vastus medialis"],
          mistakes: ["Front knee pushing too far past toes", "Leaning sideways"],
          alternatives: ["Stationary reverse lunges"],
          equipment: "Chair or bed edge",
          homeVersion: "Living room dining chair"
        },
        {
          name: "Glute-Ham Backpack Hip Thrusts",
          duration: "15 reps x 4 sets",
          calories: 70,
          difficulty: "Intermediate",
          targetMuscles: ["Gluteus maximus", "Hamstrings"],
          mistakes: ["Hyperextending lower back at top instead of squeezing glutes"],
          alternatives: ["Floor glute bridges"],
          equipment: "Weighted backpack",
          homeVersion: "Sofa cushion back rest"
        }
      ]
    },

    // 2. FAT LOSS & HIGH CALORIE BURN
    {
      id: "routine-weight-loss-1",
      name: "Full-Body Metabolic Fat Shredder",
      category: "HIIT",
      targetGoal: "Fat Loss",
      forWeightLoss: true,
      timeMins: 22,
      caloriesBurned: 310,
      difficulty: "Intermediate",
      exercises: [
        {
          name: "Explosive Star Jump Squats",
          duration: "40 secs ON / 20 secs OFF x 3",
          calories: 90,
          difficulty: "Intermediate",
          targetMuscles: ["Quadriceps", "Calves", "Cardiovascular system"],
          mistakes: ["Landing hard on heels", "Not fully extending arms and legs"],
          alternatives: ["Low-impact speed squats"],
          equipment: "None",
          homeVersion: "Carpet or soft mat"
        },
        {
          name: "High-Knee Mountain Climber Sprint",
          duration: "45 secs ON / 15 secs OFF x 3",
          calories: 85,
          difficulty: "Intermediate",
          targetMuscles: ["Rectus abdominis", "Hip flexors", "Heart rate boost"],
          mistakes: ["Lifting hips high like a tent", "Slouching wrists"],
          alternatives: ["Standing high-knee marches"],
          equipment: "None",
          homeVersion: "Floor with towel"
        },
        {
          name: "Speed Burpees with Plank Jump",
          duration: "30 secs ON / 30 secs OFF x 3",
          calories: 95,
          difficulty: "Advanced",
          targetMuscles: ["Chest", "Core", "Quads", "Aerobic engine"],
          mistakes: ["Arching spine during push-up portion"],
          alternatives: ["Step-back burpees without push-up"],
          equipment: "None",
          homeVersion: "Open floor space"
        }
      ]
    },

    // 3. TONING & CORE STRENGTH
    {
      id: "routine-pilates-1",
      name: "Pilates Deep Core & Posture Sculpt",
      category: "Pilates",
      targetGoal: "Lean Toning & Core",
      timeMins: 18,
      caloriesBurned: 150,
      difficulty: "Beginner",
      exercises: [
        {
          name: "The Pilates Hundred Core Pulse",
          duration: "2 mins",
          calories: 32,
          difficulty: "Beginner",
          targetMuscles: ["Rectus abdominis", "Transverse abdominis", "Pelvic floor"],
          mistakes: ["Lifting lower back off the mat", "Straining the chin to chest"],
          alternatives: ["Tabletop dead-bug alternate taps"],
          equipment: "Mat",
          homeVersion: "Plush living room rug"
        },
        {
          name: "Double Leg Circles & Lower",
          duration: "2 mins",
          calories: 28,
          difficulty: "Beginner",
          targetMuscles: ["Lower abs", "Iliopsoas", "Adductors"],
          mistakes: ["Lowering legs too far while arching the lower spine"],
          alternatives: ["Single-leg assisted circles"],
          equipment: "Pilates ring (optional)",
          homeVersion: "Sofa cushion spacer"
        }
      ]
    },

    // 4. YOGA & FLEXIBILITY
    {
      id: "routine-yoga-1",
      name: "Cloud Morning Yoga & Spine Stretch",
      category: "Yoga",
      targetGoal: "Flexibility & Health Balance",
      timeMins: 15,
      caloriesBurned: 110,
      difficulty: "Beginner",
      exercises: [
        {
          name: "Cat-Cow Dynamic Spine Flow",
          duration: "2 mins",
          calories: 12,
          difficulty: "Beginner",
          targetMuscles: ["Erector spinae", "Rectus abdominis", "Trapezius"],
          mistakes: ["Holding breath", "Hyperextending neck when looking up"],
          alternatives: ["Sitting chair spine twists"],
          equipment: "None (Mat optional)",
          homeVersion: "Sofa/Bed soft edge"
        },
        {
          name: "Extended Downward-Facing Dog",
          duration: "3 mins",
          calories: 25,
          difficulty: "Beginner",
          targetMuscles: ["Hamstrings", "Gastrocnemius", "Deltoids"],
          mistakes: ["Collapsing into shoulder joints"],
          alternatives: ["Wall-supported stretch"],
          equipment: "Yoga block (optional)",
          homeVersion: "Kitchen counter lean"
        }
      ]
    },

    // 5. ADDITIONAL GAINER & STRENGTH WORKOUTS
    {
      id: "routine-weight-gain-3",
      name: "At-Home Arms & Shoulder Hypertrophy",
      category: "Strength",
      targetGoal: "Weight Gain",
      forWeightGain: true,
      timeMins: 20,
      caloriesBurned: 190,
      difficulty: "Intermediate",
      exercises: [
        {
          name: "Slow Tempo Bicep Water Jug Curls",
          duration: "12 reps x 4 sets (3s drop)",
          calories: 45,
          difficulty: "Beginner",
          targetMuscles: ["Biceps brachii", "Brachialis", "Forearms"],
          mistakes: ["Swinging upper body for momentum"],
          alternatives: ["Resistance band hammer curls"],
          equipment: "Water jugs / Dumbbells",
          homeVersion: "2-Liter water bottles"
        },
        {
          name: "Seated Arnold Shoulder Press",
          duration: "10 reps x 4 sets",
          calories: 55,
          difficulty: "Intermediate",
          targetMuscles: ["Anterior deltoids", "Lateral deltoids", "Triceps"],
          mistakes: ["Arching lower spine off backrest"],
          alternatives: ["Single-arm standing kettlebell press"],
          equipment: "Chair + Dumbbells",
          homeVersion: "Backpack loaded with books"
        },
        {
          name: "Decline Bench Bodyweight Dips",
          duration: "12 reps x 3 sets",
          calories: 50,
          difficulty: "Intermediate",
          targetMuscles: ["Lower pectorals", "Anterior deltoid", "Triceps"],
          mistakes: ["Dipping below 90-degree elbow bend causing shoulder pinch"],
          alternatives: ["Incline push-ups against sturdy desk"],
          equipment: "Chair or sofa frame",
          homeVersion: "Solid living room armchair"
        }
      ]
    },
    {
      id: "routine-calisthenics-1",
      name: "Bodyweight Calisthenics & Core Power",
      category: "Strength",
      targetGoal: "Lean Muscle & Strength",
      forWeightGain: true,
      timeMins: 24,
      caloriesBurned: 240,
      difficulty: "Advanced",
      exercises: [
        {
          name: "Archer Push-Up Alternating Shifts",
          duration: "8 reps each side x 3 sets",
          calories: 65,
          difficulty: "Advanced",
          targetMuscles: ["Chest", "Triceps", "Core stabilizers"],
          mistakes: ["Bending straight arm during side extension"],
          alternatives: ["Wide-grip push-ups"],
          equipment: "Floor mat",
          homeVersion: "Carpeted floor"
        },
        {
          name: "Hanging Leg Raises / V-Sit Hold",
          duration: "10 reps or 30s hold x 3 sets",
          calories: 55,
          difficulty: "Advanced",
          targetMuscles: ["Lower rectus abdominis", "Iliopsoas", "Obliques"],
          mistakes: ["Swinging body like a pendulum"],
          alternatives: ["Lying reverse crunch"],
          equipment: "Pull-up bar or floor mat",
          homeVersion: "Floor towel slide"
        },
        {
          name: "Bodyweight Pistol Squat Progressions",
          duration: "6 reps per leg x 3 sets",
          calories: 70,
          difficulty: "Advanced",
          targetMuscles: ["Quads", "Gluteus medius", "Ankle flexors"],
          mistakes: ["Lifting heel off ground during deep bend"],
          alternatives: ["Single-leg chair box squat"],
          equipment: "Wall support",
          homeVersion: "Doorframe hand guide"
        }
      ]
    },

    // 6. ADDITIONAL FAT LOSS & CARDIO
    {
      id: "routine-weight-loss-2",
      name: "High-Calorie Tabata Kickbox Shredder",
      category: "HIIT",
      targetGoal: "Fat Loss",
      forWeightLoss: true,
      timeMins: 20,
      caloriesBurned: 340,
      difficulty: "Advanced",
      exercises: [
        {
          name: "Explosive Jab-Cross Knee Strike Combo",
          duration: "20s max effort / 10s rest x 8 rounds",
          calories: 110,
          difficulty: "Intermediate",
          targetMuscles: ["Obliques", "Deltoids", "Core", "Cardio engine"],
          mistakes: ["Dropping guard hands near chest"],
          alternatives: ["Shadow boxing non-stop jab"],
          equipment: "None",
          homeVersion: "Living room floor"
        },
        {
          name: "Speed Lateral Skater Hops",
          duration: "20s max effort / 10s rest x 8 rounds",
          calories: 105,
          difficulty: "Intermediate",
          targetMuscles: ["Gluteus medius", "Adductors", "Calves"],
          mistakes: ["Landing stiff-legged"],
          alternatives: ["Side step touch taps"],
          equipment: "None",
          homeVersion: "Rug space"
        },
        {
          name: "Tuck Jump Sprint Finisher",
          duration: "15s max effort / 15s rest x 6 rounds",
          calories: 95,
          difficulty: "Advanced",
          targetMuscles: ["Quads", "Calves", "Full-body explosive drive"],
          mistakes: ["Bending forward at hips instead of tucking knees up"],
          alternatives: ["High knee marches"],
          equipment: "None",
          homeVersion: "Open floor"
        }
      ]
    },
    {
      id: "routine-weight-loss-3",
      name: "Low-Impact Joint-Friendly Metabolic Cardio",
      category: "HIIT",
      targetGoal: "Fat Loss",
      forWeightLoss: true,
      timeMins: 25,
      caloriesBurned: 260,
      difficulty: "Beginner",
      exercises: [
        {
          name: "Standing Cross-Body Knee-to-Elbow Drives",
          duration: "45 secs ON / 15 secs OFF x 3",
          calories: 70,
          difficulty: "Beginner",
          targetMuscles: ["Obliques", "Rectus abdominis", "Hip flexors"],
          mistakes: ["Pulling neck down toward knee"],
          alternatives: ["Seated twist marches"],
          equipment: "None",
          homeVersion: "Living room mat"
        },
        {
          name: "Fast Low-Impact Speed Step Squats",
          duration: "45 secs ON / 15 secs OFF x 3",
          calories: 85,
          difficulty: "Beginner",
          targetMuscles: ["Quads", "Glutes", "Aerobic capacity"],
          mistakes: ["Collapsing chest forward"],
          alternatives: ["Chair sit-to-stands"],
          equipment: "None",
          homeVersion: "Sofa front"
        },
        {
          name: "Shadow Boxing Constant Pulse",
          duration: "60 secs non-stop x 3",
          calories: 80,
          difficulty: "Beginner",
          targetMuscles: ["Shoulders", "Core", "Heart rate"],
          mistakes: ["Locking out elbows abruptly"],
          alternatives: ["Arm circles and press"],
          equipment: "None",
          homeVersion: "Standing anywhere"
        }
      ]
    },

    // 7. MOBILITY, YOGA & POSTURE
    {
      id: "routine-yoga-2",
      name: "Full-Body Deep Hip Opener & Hamstring Flow",
      category: "Yoga",
      targetGoal: "Flexibility & Health Balance",
      timeMins: 18,
      caloriesBurned: 125,
      difficulty: "Beginner",
      exercises: [
        {
          name: "Deep Pigeon Pose Hip Hold",
          duration: "90 seconds per side",
          calories: 30,
          difficulty: "Beginner",
          targetMuscles: ["Piriformis", "Gluteus medius", "Hip rotators"],
          mistakes: ["Slouching weight onto one hip side"],
          alternatives: ["Seated figure-4 chair stretch"],
          equipment: "Yoga mat or towel",
          homeVersion: "Soft bedroom rug"
        },
        {
          name: "Warrior II into Extended Side Angle",
          duration: "2 mins each side",
          calories: 50,
          difficulty: "Beginner",
          targetMuscles: ["Quadriceps", "Adductors", "Obliques"],
          mistakes: ["Front knee collapsing inward past ankle"],
          alternatives: ["Chair assisted warrior pose"],
          equipment: "Yoga block",
          homeVersion: "Sturdy living room wall"
        }
      ]
    },
    {
      id: "routine-posture-1",
      name: "Desk Worker 10-Min Spine & Neck Decompressor",
      category: "Pilates",
      targetGoal: "Posture & Joint Mobility",
      timeMins: 12,
      caloriesBurned: 80,
      difficulty: "Beginner",
      exercises: [
        {
          name: "Doorframe Chest Opener & Pec Stretch",
          duration: "60 seconds hold x 2",
          calories: 15,
          difficulty: "Beginner",
          targetMuscles: ["Pectoralis minor", "Anterior deltoids"],
          mistakes: ["Arching lower spine instead of opening upper chest"],
          alternatives: ["Clasping hands behind back"],
          equipment: "Doorway frame",
          homeVersion: "Any room doorframe"
        },
        {
          name: "Wall Angels Upper Back Retraction",
          duration: "15 reps x 3 sets",
          calories: 25,
          difficulty: "Beginner",
          targetMuscles: ["Rhomboids", "Lower trapezius", "Thoracic spine"],
          mistakes: ["Lower back arching away from the wall"],
          alternatives: ["Prone floor Y-T-W raises"],
          equipment: "Flat wall",
          homeVersion: "Flat living room wall"
        },
        {
          name: "Seated Chair Thoracic Extension",
          duration: "2 mins continuous flow",
          calories: 20,
          difficulty: "Beginner",
          targetMuscles: ["Thoracic spine", "Latissimus dorsi"],
          mistakes: ["Pushing neck forward instead of extending upper chest"],
          alternatives: ["Cat-cow stretch"],
          equipment: "Office chair",
          homeVersion: "Dining or desk chair"
        }
      ]
    }
  ];

  // Dynamic filter logic
  const filteredRoutines = ALL_ROUTINES.filter((rt) => {
    if (activeCategoryFilter === "recommended") {
      if (userGoal.toLowerCase().includes("gain") || userGoal.toLowerCase().includes("muscle")) {
        return rt.forWeightGain || rt.category === "Strength";
      } else if (userGoal.toLowerCase().includes("loss") || userGoal.toLowerCase().includes("fat") || userGoal.toLowerCase().includes("weight loss")) {
        return rt.forWeightLoss || rt.category === "HIIT";
      }
      return true;
    }
    if (activeCategoryFilter === "gain") return rt.forWeightGain || rt.category === "Strength";
    if (activeCategoryFilter === "loss") return rt.forWeightLoss || rt.category === "HIIT";
    if (activeCategoryFilter === "yoga") return rt.category === "Yoga" || rt.category === "Pilates";
    return true; // "all"
  });

  // AI Generator Simulator
  const handleGenerateCustomRoutine = () => {
    setGeneratingAiRoutine(true);
    setTimeout(() => {
      setGeneratingAiRoutine(false);

      const generatedRoutine: WorkoutRoutine = {
        id: "routine-custom-" + Date.now(),
        name: `Personalized ${userGoal} Routine (${heightCm}cm / ${weightKg}kg)`,
        category: userGoal.includes("Gain") ? "Strength" : "HIIT",
        timeMins: 20,
        caloriesBurned: userGoal.includes("Gain") ? 250 : 320,
        difficulty: "Intermediate",
        exercises: [
          {
            name: userGoal.includes("Gain") ? "Tempo Squats with Weight Hold" : "Low-Impact Jumping Jacks",
            duration: "12 reps x 3 sets",
            calories: 60,
            difficulty: "Intermediate",
            targetMuscles: ["Quads", "Glutes", "Core"],
            mistakes: ["Bending knees inward"],
            alternatives: ["Chair sit-to-stands"],
            equipment: "Bodyweight or water jug",
            homeVersion: "Living room rug"
          },
          {
            name: userGoal.includes("Gain") ? "Elevated Feet Push-Ups" : "Mountain Climbers to Plank",
            duration: "10 reps x 3 sets",
            calories: 55,
            difficulty: "Intermediate",
            targetMuscles: ["Upper Chest", "Deltoids", "Core"],
            mistakes: ["Sagging lower back"],
            alternatives: ["Incline table push-ups"],
            equipment: "Chair / Bed edge",
            homeVersion: "Bed edge elevation"
          },
          {
            name: "Prone Cobra Spine & Back Extensions",
            duration: "15 reps x 3 sets",
            calories: 45,
            difficulty: "Beginner",
            targetMuscles: ["Erector Spinae", "Posterior Deltoids"],
            mistakes: ["Jerking the head backward too fast"],
            alternatives: ["Supermans on floor"],
            equipment: "Mat",
            homeVersion: "Bed or rug"
          }
        ]
      };

      handleStartRoutine(generatedRoutine);
    }, 1200);
  };

  const handleStartRoutine = (routine: WorkoutRoutine) => {
    setSelectedRoutine(routine);
    setActiveExerciseIdx(0);
    setCompletedExercises([]);
    setSessionCompleted(false);
  };

  const toggleExerciseCheck = (idx: number) => {
    if (completedExercises.includes(idx)) {
      setCompletedExercises(prev => prev.filter(item => item !== idx));
    } else {
      setCompletedExercises(prev => [...prev, idx]);
    }
  };

  const handleFinishWorkout = () => {
    if (!selectedRoutine) return;
    
    let updatedHealth: HealthState = health;

    setHealth(prev => {
      let newXp = prev.xp + 45;
      let newLevel = prev.level;
      let newCoins = prev.coins + 20;
      if (newXp >= 100) {
        newXp = newXp - 100;
        newLevel += 1;
      }
      updatedHealth = {
        ...prev,
        caloriesBurned: prev.caloriesBurned + selectedRoutine.caloriesBurned,
        xp: newXp,
        level: newLevel,
        coins: newCoins,
        activeStreak: prev.activeStreak === 2 ? 3 : prev.activeStreak
      };
      return updatedHealth;
    });

    if (userProfile && setUserProfile) {
      const updatedProfile: UserProfileData = {
        ...userProfile,
        completedWorkouts: [...(userProfile.completedWorkouts || []), selectedRoutine.name],
        health: updatedHealth
      };
      setUserProfile(updatedProfile);
      saveUserProfile(updatedProfile);
    }

    setSessionCompleted(true);
  };

  const handleExitSession = () => {
    setSelectedRoutine(null);
    setSessionCompleted(false);
  };

  const getDifficultyBadge = (diff: string) => {
    switch (diff) {
      case "Beginner": return "bg-slate-100 text-slate-800 border border-slate-200";
      case "Intermediate": return "bg-slate-100 text-slate-800 border border-slate-200";
      case "Advanced": return "bg-slate-200 text-slate-900 border border-slate-300";
      default: return "bg-slate-50 text-slate-700 border border-slate-200";
    }
  };

  return (
    <div className="space-y-8 pb-20 animate-fade-in px-1 text-[#0F172A]">
      
      {/* 1. Header Banner */}
      <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] flex flex-col md:flex-row items-center justify-between gap-6">
        <div className="max-w-xl text-left space-y-2">
          <span className="text-xs bg-slate-100 border border-slate-200 text-slate-800 font-bold px-3 py-1.5 rounded-full font-display inline-block">
            TAILORED PHYSIQUE & GOAL WORKOUTS 🏋️‍♀️
          </span>
          <h2 className="text-2xl md:text-3xl font-extrabold font-display text-[#0F172A]">
            Personalized Fitness & Movement Engine
          </h2>
          <p className="text-xs text-[#64748B] leading-relaxed font-sans font-medium">
            Workouts tailored specifically for your height (<b>{heightCm} cm</b>), weight (<b>{weightKg} kg</b>), and active health target: <b className="text-slate-900">{userGoal}</b>.
          </p>
        </div>
        <div className="p-4 bg-slate-100 border border-slate-200 text-slate-800 rounded-3xl shrink-0">
          <Dumbbell className="w-10 h-10 animate-bounce" style={{ animationDuration: '3s' }} />
        </div>
      </div>

      {/* 2. Personalized Physique Analysis Card */}
      <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-5 rounded-[24px] grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] text-left space-y-1">
          <span className="text-[10px] text-[#64748B] font-display uppercase font-bold flex items-center gap-1">
            <Sliders className="w-3.5 h-3.5 text-slate-700" /> Body Metrics
          </span>
          <p className="text-lg font-black font-display text-[#0F172A]">{heightCm} cm / {weightKg} kg</p>
          <p className="text-[10px] text-[#64748B]">Height & Weight Recorded</p>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] text-left space-y-1">
          <span className="text-[10px] text-[#64748B] font-display uppercase font-bold flex items-center gap-1">
            <Activity className="w-3.5 h-3.5 text-slate-700" /> BMI Index
          </span>
          <p className="text-lg font-black font-display text-[#0F172A]">{hasBodyMetrics ? bmiVal : "—"} <span className="text-xs font-bold text-[#64748B]">kg/m²</span></p>
          <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full border inline-block ${bmiColor}`}>
            {bmiCategory}
          </span>
        </div>

        <div className="bg-white p-4 rounded-2xl border border-[#E2E8F0] text-left space-y-1">
          <span className="text-[10px] text-[#64748B] font-display uppercase font-bold flex items-center gap-1">
            <Target className="w-3.5 h-3.5 text-slate-700" /> Active Health Goal
          </span>
          <p className="text-base font-black font-display text-slate-900">{userGoal}</p>
          <p className="text-[10px] text-[#64748B]">
            {userGoal.toLowerCase().includes("gain") 
              ? "Focus: Progressive overload & muscle hypertrophy" 
              : "Focus: Calorie deficit & aerobic energy expenditure"}
          </p>
        </div>

        <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200 text-left flex flex-col justify-between">
          <div>
            <span className="text-[10px] text-slate-700 font-display uppercase font-bold flex items-center gap-1">
              <Sparkles className="w-3.5 h-3.5 text-slate-700" /> Dynamic AI Routine
            </span>
            <p className="text-xs font-bold text-[#0F172A] mt-1">Generate Instant Goal Workout</p>
          </div>

          <button
            id="btn-generate-ai-workout"
            onClick={handleGenerateCustomRoutine}
            disabled={generatingAiRoutine}
            className="mt-2 py-2 px-3 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs bouncy-hover transition-all flex items-center justify-center gap-1.5"
          >
            {generatingAiRoutine ? (
              <RefreshCw className="w-3.5 h-3.5 animate-spin" />
            ) : (
              <>Generate Custom Routine <ChevronRight className="w-3.5 h-3.5" /></>
            )}
          </button>
        </div>
      </div>

      {/* ACTIVE SESSION OR ROUTINE EXPLORER */}
      {selectedRoutine ? (
        <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] space-y-6 animate-fade-in">
          
          {/* Header */}
          <div className="flex justify-between items-center border-b border-[#E2E8F0] pb-4">
            <div>
              <button 
                id="btn-back-routines"
                onClick={handleExitSession} 
                className="text-xs text-[#64748B] hover:text-slate-900 font-display font-bold underline mb-1 block"
              >
                &larr; Exit Session
              </button>
              <h3 className="font-display font-extrabold text-xl text-[#0F172A]">{selectedRoutine.name}</h3>
              <p className="text-xs text-[#64748B] font-mono">Difficulty: <b>{selectedRoutine.difficulty}</b> • Total: {selectedRoutine.timeMins} Mins</p>
            </div>

            <span className="text-xs bg-slate-100 text-slate-800 border border-slate-200 font-bold px-3 py-1.5 rounded-full font-display flex items-center gap-1 shrink-0">
              <Flame className="w-4 h-4 text-slate-700" /> {selectedRoutine.caloriesBurned} kcal
            </span>
          </div>

          {sessionCompleted ? (
            /* Session Completed Screen */
            <div className="py-10 text-center space-y-4 animate-fade-in flex flex-col items-center">
              <div className="w-16 h-16 bg-slate-100 border border-slate-200 rounded-full flex items-center justify-center text-slate-800 font-bold text-xl shadow-xs select-none">
                <Award className="w-8 h-8 text-slate-800" />
              </div>
              <div className="space-y-1">
                <h4 className="font-display font-extrabold text-2xl text-slate-900">Session Completed</h4>
                <p className="text-xs text-slate-500 font-sans font-medium max-w-sm mx-auto">
                  Workout logged successfully for your goal: <b>{userGoal}</b>.
                </p>
              </div>

              {/* Reward panel */}
              <div className="bg-slate-50 px-6 py-4 rounded-2xl border border-slate-200 grid grid-cols-2 gap-8 max-w-xs w-full">
                <div className="text-center">
                  <span className="text-[10px] text-slate-500 font-display uppercase font-bold">XP Awarded</span>
                  <p className="text-2xl font-black font-display text-slate-900">+45 XP</p>
                </div>
                <div className="text-center">
                  <span className="text-[10px] text-slate-500 font-display uppercase font-bold">Nourvexa Coins</span>
                  <p className="text-2xl font-black font-display text-slate-900">20</p>
                </div>
              </div>

              <button
                id="btn-dismiss-success-workout"
                onClick={handleExitSession}
                className="px-6 py-3 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-display font-bold text-sm cursor-pointer shadow-xs transition-colors"
              >
                Back to Fitness Dashboard
              </button>
            </div>
          ) : (
            /* Active Live Exercises */
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              
              {/* Exercise List Column */}
              <div className="lg:col-span-4 space-y-2.5">
                <p className="text-[10px] font-display text-[#64748B] uppercase tracking-wider font-bold">Exercise Timeline</p>
                
                {selectedRoutine.exercises.map((ex, idx) => {
                  const isActive = activeExerciseIdx === idx;
                  const isChecked = completedExercises.includes(idx);
                  return (
                    <div
                      key={idx}
                      onClick={() => setActiveExerciseIdx(idx)}
                      className={`p-3.5 rounded-xl border text-left cursor-pointer transition-all flex items-center justify-between ${
                        isActive 
                          ? "bg-slate-100 border-slate-900 shadow-xs" 
                          : "bg-[#F8FAFC] border-[#E2E8F0] hover:border-slate-300"
                      }`}
                    >
                      <div className="flex items-center gap-3">
                        <span className="w-6 h-6 rounded-full bg-white flex items-center justify-center text-xs font-mono font-bold text-slate-800 border border-slate-200">
                          {idx + 1}
                        </span>
                        <div>
                          <h5 className="font-display font-bold text-xs text-[#0F172A] line-clamp-1">{ex.name}</h5>
                          <p className="text-[10px] text-[#64748B] font-mono">{ex.duration}</p>
                        </div>
                      </div>

                      <button
                        id={`btn-toggle-exercise-${idx}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleExerciseCheck(idx);
                        }}
                        className={`p-1.5 rounded-lg bouncy-hover transition-colors ${
                          isChecked ? "text-slate-900" : "text-slate-300 hover:text-[#64748B]"
                        }`}
                      >
                        <CheckCircle className="w-5 h-5 fill-current" />
                      </button>
                    </div>
                  );
                })}

                <button
                  id="btn-complete-workout"
                  onClick={handleFinishWorkout}
                  className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-sm rounded-xl bouncy-hover mt-4 flex items-center justify-center gap-2 shadow-xs"
                >
                  <Award className="w-4.5 h-4.5" /> Finish Custom Session
                </button>
              </div>

              {/* Active Exercise Detail Column */}
              <div className="lg:col-span-8 bg-[#F8FAFC] p-5 rounded-2xl border border-[#E2E8F0] space-y-5">
                
                <div className="bg-white rounded-xl p-8 border border-[#E2E8F0] flex flex-col items-center justify-center relative overflow-hidden h-52 text-center">
                  <div className="absolute top-2 right-2 px-2 py-0.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded text-[9px] font-mono font-bold text-[#64748B]">
                    Simulated 3D Posture Guard
                  </div>

                  <div className="w-16 h-16 rounded-full bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-800">
                    <Activity className="w-8 h-8 text-slate-800" />
                  </div>
                  <h4 className="font-display font-bold text-sm text-slate-900 mt-4">
                    {selectedRoutine.exercises[activeExerciseIdx].name}
                  </h4>
                  <p className="text-[11px] text-slate-600 font-display font-bold mt-0.5">Focus: Controlled movement & mind-muscle connection</p>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white border border-slate-200 rounded-xl">
                    <span className="text-[10px] text-slate-500 uppercase font-display font-bold block">Target Muscles</span>
                    <p className="font-semibold text-slate-900 mt-0.5 font-sans leading-relaxed">
                      {selectedRoutine.exercises[activeExerciseIdx].targetMuscles.join(", ")}
                    </p>
                  </div>

                  <div className="p-3 bg-white border border-slate-200 rounded-xl">
                    <span className="text-[10px] text-slate-500 uppercase font-display font-bold block">Equipment / Home Alternatives</span>
                    <p className="font-semibold text-slate-900 mt-0.5 font-sans leading-relaxed">
                      Equipment: {selectedRoutine.exercises[activeExerciseIdx].equipment}. <br />
                      <span className="text-slate-800 font-bold">Home version:</span> {selectedRoutine.exercises[activeExerciseIdx].homeVersion}
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-900 space-y-1">
                  <span className="text-[10px] uppercase font-display font-bold text-slate-800 flex items-center gap-1">
                    <AlertTriangle className="w-4 h-4 text-slate-700" /> Form Cues & Common Mistakes
                  </span>
                  <ul className="list-disc pl-4 space-y-0.5 text-slate-800 font-sans font-medium">
                    {selectedRoutine.exercises[activeExerciseIdx].mistakes.map((mis, i) => (
                      <li key={i}>{mis}</li>
                    ))}
                  </ul>
                </div>

              </div>

            </div>
          )}

        </div>
      ) : (
        /* ROUTINES EXPLORER CATEGORIZED BY HEALTH GOAL */
        <div className="space-y-5 font-sans">
          
          {/* Category Filter Tabs */}
          <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 pb-3 font-display font-bold text-xs">
            <button
              onClick={() => setActiveCategoryFilter("recommended")}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                activeCategoryFilter === "recommended"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:border-slate-400"
              }`}
            >
              Matched for Your Goal ({userGoal})
            </button>

            <button
              onClick={() => setActiveCategoryFilter("gain")}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                activeCategoryFilter === "gain"
                  ? "bg-amber-600 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:border-amber-400"
              }`}
            >
              Weight Gain & Mass
            </button>

            <button
              onClick={() => setActiveCategoryFilter("loss")}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                activeCategoryFilter === "loss"
                  ? "bg-rose-600 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:border-rose-400"
              }`}
            >
              Fat Loss & Calorie Shred
            </button>

            <button
              onClick={() => setActiveCategoryFilter("yoga")}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                activeCategoryFilter === "yoga"
                  ? "bg-purple-600 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:border-purple-400"
              }`}
            >
              Flexibility & Mobility
            </button>

            <button
              onClick={() => setActiveCategoryFilter("all")}
              className={`px-3.5 py-2 rounded-xl transition-all cursor-pointer ${
                activeCategoryFilter === "all"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "bg-white text-slate-600 border border-slate-200 hover:border-indigo-400"
              }`}
            >
              All Workouts
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {filteredRoutines.map((rt) => (
              <div 
                key={rt.id}
                className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between h-64 hover:border-slate-400 hover:shadow-sm transition-all relative overflow-hidden"
              >
                <div>
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] bg-slate-100 border border-slate-200 text-slate-800 font-display font-bold px-2.5 py-1 rounded-full uppercase">
                      {rt.category}
                    </span>
                    <span className={`text-[10px] font-display font-bold px-2.5 py-1 rounded-full uppercase ${getDifficultyBadge(rt.difficulty)}`}>
                      {rt.difficulty}
                    </span>
                  </div>

                  <h4 className="font-display font-extrabold text-base text-slate-900 mt-3">{rt.name}</h4>
                  <p className="text-xs text-slate-600 mt-1 font-sans font-medium line-clamp-2">
                    Targeted for <b>{rt.targetGoal}</b>. Calibrated for <b>{heightCm}cm</b> and <b>{weightKg}kg</b> body frame.
                  </p>
                </div>

                <div className="flex items-center justify-between border-t border-slate-200 pt-3.5">
                  <div className="flex gap-3 text-xs font-mono text-slate-600">
                    <span>⏱️ {rt.timeMins} min</span>
                    <span>🔥 {rt.caloriesBurned} kcal</span>
                  </div>

                  <button
                    id={`btn-start-routine-${rt.id}`}
                    onClick={() => handleStartRoutine(rt)}
                    className="p-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-full transition-all shadow-xs flex items-center justify-center cursor-pointer"
                  >
                    <Play className="w-4 h-4 fill-current ml-0.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>

          {/* Core Exercise Strategy Card */}
          <div className="bg-slate-50 border border-slate-200 p-5 rounded-2xl flex items-center justify-between gap-4 font-sans shadow-xs">
            <div className="space-y-1 text-left">
              <span className="text-[10px] bg-slate-900 text-white border border-slate-800 font-bold px-2 py-0.5 rounded-full font-display">
                NUTRITION & WORKOUT SYNCHRONIZATION
              </span>
              <h5 className="font-display font-bold text-slate-900 text-sm">Post-Workout Caloric Fueling</h5>
              <p className="text-xs text-slate-700 font-sans leading-relaxed font-medium">
                {userGoal.toLowerCase().includes("gain")
                  ? "For Weight Gain: Consume 25-30g of protein and dense complex carbs (e.g. oats, peanut butter shake) within 45 minutes after workout to maximize muscle synthesis."
                  : "For Fat Loss: Drink 500ml water immediately post-workout and maintain a protein-dense, moderate-carb meal to preserve lean muscle tissue."}
              </p>
            </div>
          </div>

        </div>
      )}

    </div>
  );
}
