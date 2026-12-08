import React, { useState, useEffect } from "react";
import appLogo from "../assets/images/nourvexa_clean_elephant_logo_1786424138242.jpg";
import { 
  Sparkles, Flame, Droplet, Footprints, Moon, Heart, Sliders, Trophy, 
  Wind, Smile, CloudSun, Compass, Calendar, ChevronRight, Zap, RefreshCw, AlertCircle, LogIn, Edit3, Save, Scale, Activity, CheckCircle, Sprout, Flower2, Frown, Meh, SmilePlus, BatteryLow
} from "lucide-react";
import { HealthState, DashboardInsights, UserProfileData } from "../types";
import { recordDailyProgress, updateFirestoreHealthState, saveUserProfile } from "../lib/userDataService";

interface HomeTabProps {
  health: HealthState;
  setHealth: React.Dispatch<React.SetStateAction<HealthState>>;
  weather: string;
  userProfile: UserProfileData | null;
  onOpenAuthModal: () => void;
}

export default function HomeTab({ health, setHealth, weather, userProfile, onOpenAuthModal }: HomeTabProps) {
  const [insights, setInsights] = useState<DashboardInsights | null>(null);
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [timeStr, setTimeStr] = useState("");
  
  // Interactive Body Metrics Logger State
  const [isLoggingMetrics, setIsLoggingMetrics] = useState(false);
  const [metricForm, setMetricForm] = useState({
    steps: health.steps || 0,
    caloriesBurned: health.caloriesBurned || 0,
    sleepHours: health.sleepHours || 0,
    weightKg: health.weightKg || userProfile?.weightKg || 0,
    heightCm: userProfile?.heightCm || 0
  });
  const [metricSavedToast, setMetricSavedToast] = useState(false);

  const handleSaveMetrics = () => {
    const updatedHealth: HealthState = {
      ...health,
      steps: Number(metricForm.steps),
      caloriesBurned: Number(metricForm.caloriesBurned),
      sleepHours: Number(metricForm.sleepHours),
      sleepScore: Number(metricForm.sleepHours) > 0 ? Math.min(Math.round((Number(metricForm.sleepHours) / 8) * 100), 100) : 0,
      weightKg: Number(metricForm.weightKg)
    };
    setHealth(updatedHealth);

    // Save to profile
    if (userProfile) {
      const updatedProfile: UserProfileData = {
        ...userProfile,
        heightCm: Number(metricForm.heightCm),
        weightKg: Number(metricForm.weightKg),
        health: updatedHealth
      };
      saveUserProfile(updatedProfile);
    } else if (userProfile === null) {
      if (updatedHealth.weightKg > 0) {
        localStorage.setItem("nourvexa_guest_weight", String(updatedHealth.weightKg));
      }
    }

    if (userProfile?.uid) {
      updateFirestoreHealthState(userProfile.uid, updatedHealth);
      syncDailyLogToFirestore(updatedHealth);
    }

    setIsLoggingMetrics(false);
    setMetricSavedToast(true);
    setTimeout(() => setMetricSavedToast(false), 3000);
  };

  // Fetch AI Insights from server based on current mood and weather
  const fetchAiInsights = async (selectedMood: string) => {
    setLoadingInsights(true);
    try {
      const response = await fetch(`/api/dashboard-insights?mood=${selectedMood}&weather=${weather}`);
      const data = await response.json();
      setInsights(data);
    } catch (err) {
      console.error("Failed to fetch insights", err);
    } finally {
      setLoadingInsights(false);
    }
  };

  useEffect(() => {
    fetchAiInsights(health.mood);

    const updateTime = () => {
      const now = new Date();
      setTimeStr(now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }));
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  const handleMoodSelect = (mood: string) => {
    const updated = { ...health, mood };
    setHealth(updated);
    fetchAiInsights(mood);
    addXp(15);

    if (userProfile?.uid) {
      updateFirestoreHealthState(userProfile.uid, updated);
      syncDailyLogToFirestore(updated);
    }
  };

  const syncDailyLogToFirestore = (updatedHealth: HealthState) => {
    if (!userProfile?.uid) return;
    const today = new Date().toISOString().split("T")[0];
    recordDailyProgress(userProfile.uid, {
      date: today,
      steps: updatedHealth.steps,
      waterIntakeMl: updatedHealth.waterIntakeMl,
      weightKg: updatedHealth.weightKg,
      caloriesBurned: updatedHealth.caloriesBurned,
      sleepHours: updatedHealth.sleepHours,
      mood: updatedHealth.mood,
      workoutsCompleted: 1
    });
  };

  const addXp = (amount: number) => {
    setHealth(prev => {
      let newXp = prev.xp + amount;
      let newLevel = prev.level;
      let newCoins = prev.coins + Math.floor(amount / 2);
      if (newXp >= 100) {
        newXp = newXp - 100;
        newLevel += 1;
      }
      const updated = { ...prev, xp: newXp, level: newLevel, coins: newCoins };
      if (userProfile?.uid) {
        updateFirestoreHealthState(userProfile.uid, updated);
      }
      return updated;
    });
  };

  const logWater = () => {
    setHealth(prev => {
      const updatedMl = Math.min(prev.waterIntakeMl + 250, prev.waterTargetMl);
      const gainedXp = updatedMl === prev.waterTargetMl ? 40 : 10;
      let newXp = prev.xp + gainedXp;
      let newLevel = prev.level;
      let newCoins = prev.coins + 5;
      if (newXp >= 100) {
        newXp = newXp - 100;
        newLevel += 1;
      }
      const updated = {
        ...prev,
        waterIntakeMl: updatedMl,
        xp: newXp,
        level: newLevel,
        coins: newCoins
      };
      if (userProfile?.uid) {
        updateFirestoreHealthState(userProfile.uid, updated);
        syncDailyLogToFirestore(updated);
      }
      return updated;
    });
  };

  const getPlantStage = () => {
    const waterPercent = health.waterIntakeMl / health.waterTargetMl;
    const stepsPercent = health.steps / 10000;
    const combinedScore = (waterPercent + stepsPercent) / 2;

    if (combinedScore < 0.2) {
      return {
        label: "Sprout Phase",
        desc: "Requires hydration and initial steps to cultivate momentum.",
        progress: 15
      };
    } else if (combinedScore < 0.5) {
      return {
        label: "Seedling Growth",
        desc: "Developing strong roots! Continuing steady hydration.",
        progress: 45
      };
    } else if (combinedScore < 0.8) {
      return {
        label: "Foliage Active",
        desc: "Thriving with consistent activity and balanced water intake.",
        progress: 75
      };
    } else {
      return {
        label: "Full Bloom",
        desc: "Radiant vitality achieved through balanced daily habits.",
        progress: 100
      };
    }
  };

  const plant = getPlantStage();

  const moodsList = ["Anxious", "Lazy", "Happy", "Tired", "Stressed", "Empowered"];

  return (
    <div className="space-y-6 pb-20 animate-fade-in px-1 text-slate-900 font-sans">
      {/* Auth Banner if Guest */}
      {!userProfile && (
        <div className="bg-white p-4 rounded-2xl border border-slate-200 flex flex-col sm:flex-row items-center justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 shrink-0 shadow-xs">
              <img src={appLogo} alt="Nourvexa Logo" className="w-full h-full object-cover" />
            </div>
            <div>
              <p className="text-xs font-display font-extrabold text-slate-900">
                Guest Mode • Sign in to save personal health metrics and syncing history
              </p>
              <p className="text-[11px] text-slate-500 font-medium">
                Log in with Google or Email with OTP to access your health data across devices
              </p>
            </div>
          </div>
          <button
            id="btn-home-signin"
            onClick={onOpenAuthModal}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs shrink-0 flex items-center gap-1.5 cursor-pointer"
          >
            <LogIn className="w-3.5 h-3.5" /> Sign In / Sign Up
          </button>
        </div>
      )}

      {/* Dynamic Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <span className="text-xs bg-slate-100 border border-slate-200 text-slate-700 font-bold px-3 py-1.5 rounded-full font-display inline-flex items-center gap-1.5 mb-2.5 shadow-xs">
            <CloudSun className="w-3.5 h-3.5 text-slate-600" /> {weather} • {timeStr}
          </span>
          <h1 className="text-3xl md:text-4xl font-extrabold font-display tracking-tight text-slate-900">
            Welcome Back, <span className="text-purple-700">{userProfile ? userProfile.displayName.split(" ")[0] : "Explorer"}</span>
          </h1>
          <p className="text-slate-500 text-sm mt-1 font-medium">
            Track daily metrics and mindful nutrition with Nourvexa.
          </p>
        </div>

        {/* Level and Coins Status */}
        <div className="flex items-center gap-3 bg-white p-3.5 rounded-2xl shadow-xs border border-slate-200 shrink-0">
          <div className="flex flex-col">
            <span className="text-[10px] font-display font-bold text-slate-400 uppercase tracking-wider">Level {health.level} Member</span>
            <div className="w-28 bg-slate-100 h-2 rounded-full mt-1.5 overflow-hidden border border-slate-200">
              <div className="bg-slate-800 h-full rounded-full transition-all duration-500" style={{ width: `${health.xp}%` }}></div>
            </div>
          </div>
          <div className="w-12 h-10 rounded-xl bg-slate-50 flex items-center justify-center font-bold text-xs text-slate-800 border border-slate-200 shadow-xs">
            {health.coins} PTS
          </div>
        </div>
      </div>

      {/* Grid of Botanical Companion and AI Coach Prediction */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        
        {/* Growing Plant Card */}
        <div className="lg:col-span-5 bg-white p-5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 p-8 text-7xl select-none opacity-5 font-display font-extrabold text-slate-900">
            Nourvexa
          </div>
          <div>
            <div className="flex items-center gap-2">
              <Trophy className="w-5 h-5 text-slate-700" />
              <h3 className="font-display font-extrabold text-slate-900">Botanical Habit Companion</h3>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">Hydration and movement support your growth streak</p>
          </div>

          <div className="flex flex-col items-center py-6">
            <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center text-slate-800 mb-3 shadow-xs">
              <Sprout className="w-8 h-8 text-slate-800" />
            </div>
            <span className="text-lg font-display font-extrabold text-slate-900 mt-1">{plant.label}</span>
            <span className="text-xs text-slate-500 text-center max-w-xs mt-1 leading-relaxed">
              {plant.desc}
            </span>
          </div>

          {/* Plant growing progress */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between text-xs font-display text-slate-500">
              <span className="font-semibold">Nourishment Index</span>
              <span className="font-bold text-slate-900">{plant.progress}%</span>
            </div>
            <div className="w-full bg-slate-100 h-2.5 rounded-full overflow-hidden border border-slate-200">
              <div className="bg-slate-900 h-full rounded-full transition-all duration-700" style={{ width: `${plant.progress}%` }}></div>
            </div>
          </div>
        </div>

        {/* AI Insight Box */}
        <div className="lg:col-span-7 bg-white border border-slate-200 p-5 rounded-2xl flex flex-col justify-between gap-4 shadow-xs">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Sparkles className="w-5 h-5 text-purple-700" />
              <span className="font-display font-extrabold text-sm text-slate-900">AI Metabolic & Craving Insights</span>
            </div>
            <button 
              id="btn-refresh-insights"
              onClick={() => fetchAiInsights(health.mood)} 
              className="p-1.5 text-slate-500 hover:text-slate-900 transition-colors rounded-lg bg-slate-50 border border-slate-200 cursor-pointer"
              title="Recalculate predictions"
            >
              <RefreshCw className={`w-4 h-4 ${loadingInsights ? "animate-spin" : ""}`} />
            </button>
          </div>

          {loadingInsights ? (
            <div className="flex-1 flex flex-col items-center justify-center py-10 space-y-2">
              <span className="flex gap-1.5">
                <span className="w-2 h-2 bg-slate-800 rounded-full animate-bounce"></span>
                <span className="w-2 h-2 bg-slate-800 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                <span className="w-2 h-2 bg-slate-800 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
              </span>
              <p className="text-xs text-slate-500 font-display">Analyzing metabolic signal patterns...</p>
            </div>
          ) : (
            <div className="flex-1 flex flex-col justify-between space-y-3">
              <div>
                <span className="text-[9px] bg-slate-100 text-slate-700 border border-slate-200 font-bold px-2.5 py-0.5 rounded-full font-display uppercase tracking-wider">
                  METABOLIC PREDICTION
                </span>
                <h4 className="font-display font-extrabold text-lg text-slate-900 mt-1.5">
                  {insights?.prediction || "Emotional Snacking Risk"}
                </h4>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed font-sans font-medium">
                  {insights?.insight || "Your stress-related hormones are predicting a crunchy salty snack craving around 3:30 PM. Stand strong, try seaweed snaps or crispy salted foxnuts!"}
                </p>
              </div>

              <div className="bg-slate-50 p-3 rounded-xl border border-slate-200 flex items-center gap-2.5 shadow-xs">
                <div className="p-1.5 bg-white rounded-lg text-slate-800 border border-slate-200">
                  <Trophy className="w-4 h-4" />
                </div>
                <div>
                  <p className="text-[10px] font-display text-slate-400 uppercase tracking-wider font-bold">Daily Mindful Goal (+30 XP)</p>
                  <p className="text-xs font-display font-bold text-slate-900">{insights?.challenge || "Hydration Focus: Reach daily water target"}</p>
                </div>
              </div>

              <p className="text-xs italic text-slate-500 border-l-2 border-purple-600 pl-2.5 font-sans font-medium">
                &ldquo;{insights?.quote || "Small positive habits compound into lasting wellness."}&rdquo;
              </p>
            </div>
          )}

          {/* Mood Selector */}
          <div className="bg-slate-50 p-3.5 rounded-xl border border-slate-200">
            <span className="text-[10px] font-display text-slate-400 uppercase tracking-wider font-bold block mb-1.5">Current Mood State</span>
            <div className="grid grid-cols-6 gap-2">
              {moodsList.map((m) => {
                const isSelected = health.mood === m;
                return (
                  <button
                    key={m}
                    onClick={() => handleMoodSelect(m)}
                    className={`flex flex-col items-center py-2 px-1 rounded-xl transition-all cursor-pointer ${
                      isSelected 
                        ? "bg-slate-900 text-white font-bold shadow-xs" 
                        : "bg-white border border-slate-200 hover:bg-slate-100 text-slate-700"
                    }`}
                  >
                    <span className="text-xs font-display font-bold">{m}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Dynamic Health Metrics Cards Header */}
      <div className="flex items-center justify-between mt-6">
        <div>
          <h3 className="font-display font-extrabold text-slate-900 text-lg flex items-center gap-2">
            <Activity className="w-5 h-5 text-slate-800" /> Core Health Metrics
          </h3>
          <p className="text-xs text-slate-500 font-medium">Log and track your body metrics</p>
        </div>
        <button
          id="btn-toggle-log-metrics"
          onClick={() => {
            setMetricForm({
              steps: health.steps || 0,
              caloriesBurned: health.caloriesBurned || 0,
              sleepHours: health.sleepHours || 0,
              weightKg: health.weightKg || userProfile?.weightKg || 0,
              heightCm: userProfile?.heightCm || 0
            });
            setIsLoggingMetrics(!isLoggingMetrics);
          }}
          className="px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl transition-all flex items-center gap-1.5 cursor-pointer shadow-xs"
        >
          <Edit3 className="w-3.5 h-3.5" /> {isLoggingMetrics ? "Close Form" : "Log Metrics"}
        </button>
      </div>

      {metricSavedToast && (
        <div className="p-3 bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs flex items-center gap-2 animate-fade-in font-sans font-medium">
          <CheckCircle className="w-4 h-4 text-purple-600" /> Metrics updated successfully and saved!
        </div>
      )}

      {/* Interactive Quick Metrics Form */}
      {isLoggingMetrics && (
        <div className="bg-white p-5 rounded-2xl border border-slate-200 shadow-xs space-y-4 animate-fade-in">
          <h4 className="font-display font-bold text-sm text-slate-900 flex items-center gap-2">
            <Scale className="w-4 h-4 text-slate-800" /> Enter Personal Body Metrics & Daily Logs
          </h4>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 text-xs">
            <div>
              <label className="block font-display font-bold text-slate-500 mb-1">Weight (kg)</label>
              <input
                type="number"
                step="0.1"
                placeholder="e.g. 68"
                value={metricForm.weightKg || ""}
                onChange={(e) => setMetricForm({ ...metricForm, weightKg: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-sans text-slate-900 outline-none focus:border-slate-400"
              />
            </div>
            <div>
              <label className="block font-display font-bold text-slate-500 mb-1">Height (cm)</label>
              <input
                type="number"
                step="1"
                placeholder="e.g. 175"
                value={metricForm.heightCm || ""}
                onChange={(e) => setMetricForm({ ...metricForm, heightCm: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-sans text-slate-900 outline-none focus:border-slate-400"
              />
            </div>
            <div>
              <label className="block font-display font-bold text-slate-500 mb-1">Steps Today</label>
              <input
                type="number"
                step="100"
                placeholder="e.g. 6500"
                value={metricForm.steps || ""}
                onChange={(e) => setMetricForm({ ...metricForm, steps: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-sans text-slate-900 outline-none focus:border-slate-400"
              />
            </div>
            <div>
              <label className="block font-display font-bold text-slate-500 mb-1">Active Calories (kcal)</label>
              <input
                type="number"
                step="20"
                placeholder="e.g. 300"
                value={metricForm.caloriesBurned || ""}
                onChange={(e) => setMetricForm({ ...metricForm, caloriesBurned: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-sans text-slate-900 outline-none focus:border-slate-400"
              />
            </div>
            <div>
              <label className="block font-display font-bold text-slate-500 mb-1">Sleep (Hours)</label>
              <input
                type="number"
                step="0.5"
                placeholder="e.g. 7.5"
                value={metricForm.sleepHours || ""}
                onChange={(e) => setMetricForm({ ...metricForm, sleepHours: Number(e.target.value) })}
                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-sans text-slate-900 outline-none focus:border-slate-400"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-1">
            <button
              type="button"
              onClick={() => setIsLoggingMetrics(false)}
              className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-600 font-display font-bold text-xs rounded-xl cursor-pointer"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSaveMetrics}
              className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-4 h-4" /> Save Metrics
            </button>
          </div>
        </div>
      )}

      <div className="grid grid-cols-2 md:grid-cols-5 gap-3.5">
        
        {/* Weight & Body Stats */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between h-40">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-slate-50 rounded-xl text-slate-800 border border-slate-200">
              <Scale className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-display font-bold text-slate-400">Weight Tracker</span>
          </div>
          <div>
            <h2 className="text-2xl font-black font-display text-slate-900">
              {(health.weightKg || userProfile?.weightKg || 0) > 0 ? (
                <>
                  {health.weightKg || userProfile?.weightKg} <span className="text-xs font-normal text-slate-500">kg</span>
                </>
              ) : (
                <span className="text-xs font-semibold text-slate-500">Not set</span>
              )}
            </h2>
            <p className="text-xs text-slate-500 font-sans mt-0.5 font-medium">
              {(userProfile?.heightCm || 0) > 0 ? `Height: ${userProfile?.heightCm} cm` : "Tap Log Metrics to enter"}
            </p>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
            <div className="bg-slate-900 h-full rounded-full" style={{ width: (health.weightKg || userProfile?.weightKg || 0) > 0 ? '100%' : '0%' }}></div>
          </div>
        </div>

        {/* Steps */}
        <div className="bg-white p-4 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between h-40">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-slate-50 rounded-xl text-slate-800 border border-slate-200">
              <Footprints className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-display font-bold text-slate-400">Goal: {userProfile?.lifestyle?.targetSteps || 8000}</span>
          </div>
          <div>
            <h2 className="text-2xl font-black font-display text-slate-900">
              {health.steps.toLocaleString()}
            </h2>
            <p className="text-xs text-slate-500 font-sans mt-0.5 font-medium">steps today</p>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
            <div className="bg-slate-900 h-full rounded-full" style={{ width: `${Math.min((health.steps/(userProfile?.lifestyle?.targetSteps || 8000))*100, 100)}%` }}></div>
          </div>
        </div>

        {/* Calories Burned */}
        <div className="bg-white p-4.5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between h-40">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-slate-50 rounded-xl text-slate-800 border border-slate-200">
              <Flame className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-display font-bold text-slate-400">Active Burn</span>
          </div>
          <div>
            <h2 className="text-2xl font-black font-display text-slate-900">
              {health.caloriesBurned} <span className="text-xs font-normal text-slate-500">kcal</span>
            </h2>
            <p className="text-xs text-slate-500 font-sans mt-0.5 font-medium">burned active</p>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
            <div className="bg-slate-900 h-full rounded-full" style={{ width: `${Math.min((health.caloriesBurned/600)*100, 100)}%` }}></div>
          </div>
        </div>

        {/* Water Hydration */}
        <button
          id="btn-log-water-card"
          onClick={logWater}
          className="bg-white p-4.5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between h-40 text-left cursor-pointer hover:border-slate-400 group transition-all"
        >
          <div className="flex items-center justify-between w-full">
            <div className="p-2 bg-slate-50 rounded-xl text-slate-800 border border-slate-200 group-hover:scale-105 transition-transform">
              <Droplet className="w-5 h-5" />
            </div>
            <span className="text-[9px] bg-slate-900 text-white px-2 py-0.5 rounded-full font-bold font-display uppercase tracking-wider">
              +250ml
            </span>
          </div>
          <div>
            <h2 className="text-2xl font-black font-display text-slate-900">
              {(health.waterIntakeMl / 1000).toFixed(2)} <span className="text-xs font-normal text-slate-500">L</span>
            </h2>
            <p className="text-xs text-slate-500 font-sans mt-0.5 font-medium">Hydration logged</p>
          </div>
          <div className="w-full space-y-1">
            <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
              <div className="bg-slate-900 h-full rounded-full transition-all duration-300" style={{ width: `${(health.waterIntakeMl/(userProfile?.lifestyle?.targetWaterMl || 3000))*100}%` }}></div>
            </div>
            <p className="text-[9px] text-center text-slate-400 font-display font-semibold">Tap to log 250ml</p>
          </div>
        </button>

        {/* Sleep Tracker */}
        <div className="bg-white p-4.5 rounded-2xl shadow-xs border border-slate-200 flex flex-col justify-between h-40">
          <div className="flex items-center justify-between">
            <div className="p-2 bg-slate-50 rounded-xl text-slate-800 border border-slate-200">
              <Moon className="w-5 h-5" />
            </div>
            <span className="text-[10px] font-display font-bold text-slate-400">Sleep Hours</span>
          </div>
          <div>
            <h2 className="text-2xl font-black font-display text-slate-900">
              {health.sleepHours} <span className="text-xs font-normal text-slate-500">hrs</span>
            </h2>
            <p className="text-xs text-slate-500 font-sans mt-0.5 font-medium">score: <b>{health.sleepScore}%</b></p>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full overflow-hidden border border-slate-200">
            <div className="bg-slate-900 h-full rounded-full" style={{ width: `${(health.sleepHours/8)*100}%` }}></div>
          </div>
        </div>

      </div>

      {/* Streaks Panel */}
      <div className="bg-white p-5 rounded-2xl shadow-xs border border-slate-200 space-y-4">
        <div className="flex items-center justify-between">
          <h4 className="font-display font-extrabold text-slate-900 flex items-center gap-1.5">
            <Trophy className="w-5 h-5 text-slate-700" /> Habit Consistency
          </h4>
          <span className="text-xs bg-slate-100 border border-slate-200 text-slate-700 px-3 py-1 rounded-full font-display font-bold">
            Habits Active
          </span>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-center space-y-1">
            <p className="text-xs font-display text-slate-400">Active Streak</p>
            <h3 className="text-2xl font-black font-display text-slate-900 flex items-center justify-center gap-1">
              {health.activeStreak} <span className="text-xs font-normal text-slate-500">days</span>
            </h3>
          </div>

          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-center space-y-1">
            <p className="text-xs font-display text-slate-400">Weekly Tracker</p>
            <div className="flex justify-center gap-1.5 mt-1.5">
              {["M", "T", "W", "T", "F", "S", "S"].map((day, idx) => {
                const active = idx < health.activeStreak;
                return (
                  <span 
                    key={day+idx} 
                    className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold ${
                      active ? "bg-slate-900 text-white" : "bg-slate-200 text-slate-500"
                    }`}
                  >
                    {day}
                  </span>
                );
              })}
            </div>
          </div>

          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-center space-y-1 flex flex-col justify-center">
            <p className="text-xs font-display text-slate-400">Heart Rate Avg</p>
            <h3 className="text-xl font-black font-display text-slate-900 flex items-center justify-center gap-1">
              {health.heartRate} <span className="text-xs font-normal text-slate-500">bpm</span>
            </h3>
          </div>

          <div className="bg-slate-50 p-3.5 rounded-2xl border border-slate-200 text-center space-y-1 flex flex-col justify-center">
            <p className="text-xs font-display text-slate-400">Stress Level</p>
            <h3 className="text-xl font-black font-display text-slate-900 flex items-center justify-center gap-1">
              {health.stressLevel}% <span className="text-[10px] font-normal text-slate-500">Optimal</span>
            </h3>
          </div>
        </div>
      </div>
    </div>
  );
}

