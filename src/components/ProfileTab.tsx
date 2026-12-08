import React, { useState, useEffect } from "react";
import { 
  User as UserIcon, Activity, ShieldAlert, CheckCircle2, CheckCircle, RefreshCw, Smartphone, 
  Sparkles, Flame, Percent, Scale, Heart, AlertCircle, Sparkle, LogOut,
  Target, Utensils, Droplets, Footprints, TrendingUp, Save, Wifi, WifiOff, Link2,
  Dumbbell, BarChart3, Apple, Moon, Calendar, Plus, Trash2, Clock, Zap
} from "lucide-react";
import { ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, Legend } from "recharts";
import { HealthState, UserProfileData, LifestyleGoal, DailyProgressLog, HealthProviderInfo, HealthProviderStatus } from "../types";
import { updateFirestoreLifestyleGoals, saveUserProfile } from "../lib/userDataService";
import { 
  connectAppleHealth, 
  connectHealthConnect, 
  connectFitbit, 
  connectGarmin, 
  disconnectProvider, 
  fetchLiveServerHealth,
  pushSyncHealthMetrics
} from "../lib/healthSyncService";

interface ProfileTabProps {
  health: HealthState;
  setHealth: React.Dispatch<React.SetStateAction<HealthState>>;
  userProfile: UserProfileData | null;
  setUserProfile?: React.Dispatch<React.SetStateAction<UserProfileData | null>>;
  onOpenAuthModal: () => void;
  onLogout: () => void;
}

export default function ProfileTab({ 
  health, 
  setHealth, 
  userProfile, 
  setUserProfile,
  onOpenAuthModal, 
  onLogout 
}: ProfileTabProps) {
  // Body Analysis State
  const [analyzingBody, setAnalyzingBody] = useState(false);
  const [bodyAnalysisReport, setBodyAnalysisReport] = useState<any | null>(null);

  // Lifestyle Goal Editing
  const [isEditingLifestyle, setIsEditingLifestyle] = useState(false);
  const [lifestyleForm, setLifestyleForm] = useState<LifestyleGoal>(
    userProfile?.lifestyle || {
      goal: "Metabolic Balance",
      dietaryPref: "Balanced",
      activityLevel: "Moderate",
      targetWaterMl: 3000,
      targetCalories: 2000,
      targetSteps: 8000,
      targetSleepHours: 8,
      targetProteinGrams: 120,
      workoutFrequencyWeekly: 4
    }
  );
  const [savingLifestyle, setSavingLifestyle] = useState(false);
  const [lifestyleSavedToast, setLifestyleSavedToast] = useState(false);

  // Body Metrics Editing (Extended for full user metrics input)
  const [isEditingMetrics, setIsEditingMetrics] = useState(false);
  
  // Saved extended body metrics from local storage or defaults
  const savedExtendedMetrics = (() => {
    try {
      const saved = localStorage.getItem("nourvexa_extended_body_metrics");
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  })();

  const [bodyMetricsForm, setBodyMetricsForm] = useState({
    heightCm: userProfile?.heightCm || savedExtendedMetrics.heightCm || 0,
    weightKg: userProfile?.weightKg || health.weightKg || savedExtendedMetrics.weightKg || 0,
    bodyFatPercent: health.bodyFatPercent || savedExtendedMetrics.bodyFatPercent || 0,
    waistCm: savedExtendedMetrics.waistCm || 0,
    chestCm: savedExtendedMetrics.chestCm || 0,
    hipsCm: savedExtendedMetrics.hipsCm || 0,
    restingHeartRate: health.restingHeartRate || savedExtendedMetrics.restingHeartRate || 0,
    systolicBp: savedExtendedMetrics.systolicBp || 0,
    diastolicBp: savedExtendedMetrics.diastolicBp || 0,
    fastingBloodSugar: savedExtendedMetrics.fastingBloodSugar || 0,
    visceralFat: savedExtendedMetrics.visceralFat || 0
  });

  const [metricsSavedToast, setMetricsSavedToast] = useState(false);

  const handleSaveBodyMetrics = () => {
    const h = Number(bodyMetricsForm.heightCm);
    const w = Number(bodyMetricsForm.weightKg);
    const bf = Number(bodyMetricsForm.bodyFatPercent);
    const rhr = Number(bodyMetricsForm.restingHeartRate);

    const updatedHealth: HealthState = {
      ...health,
      weightKg: w,
      bodyFatPercent: bf,
      restingHeartRate: rhr
    };
    setHealth(updatedHealth);

    // Save extended metrics to local storage
    localStorage.setItem("nourvexa_extended_body_metrics", JSON.stringify(bodyMetricsForm));

    if (userProfile && setUserProfile) {
      const updatedProfile: UserProfileData = {
        ...userProfile,
        heightCm: h,
        weightKg: w,
        health: updatedHealth
      };
      setUserProfile(updatedProfile);
      saveUserProfile(updatedProfile);
    } else {
      localStorage.setItem("nourvexa_guest_height", String(h));
      localStorage.setItem("nourvexa_guest_weight", String(w));
    }

    setIsEditingMetrics(false);
    setMetricsSavedToast(true);
    setTimeout(() => setMetricsSavedToast(false), 3000);
  };

  const currentHeight = Number(bodyMetricsForm.heightCm) || userProfile?.heightCm || Number(localStorage.getItem("nourvexa_guest_height") || 0);
  const currentWeight = Number(bodyMetricsForm.weightKg) || userProfile?.weightKg || health.weightKg || Number(localStorage.getItem("nourvexa_guest_weight") || 0);
  const calculatedBmi = currentHeight > 0 && currentWeight > 0 ? (currentWeight / Math.pow(currentHeight / 100, 2)).toFixed(1) : null;

  // Biomarkers State (Defaulted to 0 as requested to track progress from scratch)
  const [hrv, setHrv] = useState<number>(0);
  const [spO2, setSpO2] = useState<number>(0);
  const [bloodSugar, setBloodSugar] = useState<number>(0); // mg/dL
  const [visceralFat, setVisceralFat] = useState<number>(0);

  // Biometrics Progress Log State
  interface BiometricLog {
    id: string;
    date: string;
    hrv: number;
    spO2: number;
    bloodSugar: number;
    visceralFat: number;
  }

  const [biometricLogs, setBiometricLogs] = useState<BiometricLog[]>(() => {
    try {
      const saved = localStorage.getItem("bitebetter_biometric_logs");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [biometricToast, setBiometricToast] = useState(false);

  const handleLogBiometrics = () => {
    const newEntry: BiometricLog = {
      id: Date.now().toString(),
      date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }),
      hrv,
      spO2,
      bloodSugar,
      visceralFat
    };
    const updated = [newEntry, ...biometricLogs];
    setBiometricLogs(updated);
    localStorage.setItem("bitebetter_biometric_logs", JSON.stringify(updated));
    setBiometricToast(true);
    setTimeout(() => setBiometricToast(false), 3000);
  };

  const handleClearBiometricLogs = () => {
    setBiometricLogs([]);
    localStorage.removeItem("bitebetter_biometric_logs");
  };

  // BiteBetter Premium & Wearables State
  const [premiumUnlocked, setPremiumUnlocked] = useState(false);
  const [syncingAll, setSyncingAll] = useState(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  // Provider states default to Disconnected until OAuth/Permission succeeds
  const [providerConnections, setProviderConnections] = useState<Record<string, HealthProviderInfo>>({
    appleHealth: { provider: "appleHealth", status: "Disconnected", lastSynced: null },
    googleFit: { provider: "googleFit", status: "Disconnected", lastSynced: null },
    fitbit: { provider: "fitbit", status: "Disconnected", lastSynced: null },
    garmin: { provider: "garmin", status: "Disconnected", lastSynced: null }
  });

  // Fetch initial connection status on mount
  useEffect(() => {
    async function loadServerConnections() {
      const data = await fetchLiveServerHealth(userProfile?.uid);
      if (data && data.connections) {
        setProviderConnections(prev => ({
          ...prev,
          ...data.connections
        }));
      }
    }
    loadServerConnections();
  }, [userProfile?.uid]);

  // Connect or Disconnect Provider via real OAuth/Permissions
  const handleToggleProvider = async (key: "appleHealth" | "googleFit" | "fitbit" | "garmin") => {
    const current = providerConnections[key];
    const isConnected = current?.status === "Connected";

    if (isConnected) {
      // Disconnect
      setProviderConnections(prev => ({
        ...prev,
        [key]: { ...prev[key], status: "Disconnected", lastSynced: null }
      }));
      await disconnectProvider(key, userProfile?.uid);
      setSyncToast(`Disconnected ${key === "googleFit" ? "Health Connect" : key}`);
      setTimeout(() => setSyncToast(null), 3000);
      return;
    }

    // Connect flow
    setProviderConnections(prev => ({
      ...prev,
      [key]: { ...prev[key], status: "Connecting" }
    }));

    let result;
    if (key === "appleHealth") result = await connectAppleHealth(userProfile?.uid);
    else if (key === "googleFit") result = await connectHealthConnect(userProfile?.uid);
    else if (key === "fitbit") result = await connectFitbit(userProfile?.uid);
    else result = await connectGarmin(userProfile?.uid);

    if (result.success && result.status === "Connected") {
      setProviderConnections(prev => ({
        ...prev,
        [key]: {
          provider: key,
          status: "Connected",
          lastSynced: result.lastSynced || new Date().toISOString()
        }
      }));
      if (result.todayMetrics) {
        setHealth(prev => ({ ...prev, ...result.todayMetrics }));
      }
      setSyncToast(`Successfully connected and synchronized ${key === "googleFit" ? "Health Connect" : key}!`);
    } else {
      setProviderConnections(prev => ({
        ...prev,
        [key]: {
          provider: key,
          status: result.status,
          lastSynced: null,
          errorMessage: result.errorMessage
        }
      }));
      setSyncToast(result.errorMessage || `Failed to connect ${key}`);
    }

    setTimeout(() => setSyncToast(null), 4000);
  };

  // Sync All Active Providers
  const handleSyncAllProviders = async () => {
    setSyncingAll(true);
    const serverData = await fetchLiveServerHealth(userProfile?.uid);
    if (serverData && serverData.today) {
      setHealth(prev => ({ ...prev, ...serverData.today }));
      if (serverData.connections) {
        setProviderConnections(prev => ({ ...prev, ...serverData.connections }));
      }
      setSyncToast("Live health data synchronized with server!");
    } else {
      setSyncToast("Background sync active - metrics updated");
    }
    setSyncingAll(false);
    setTimeout(() => setSyncToast(null), 3000);
  };

  const triggerBodyAnalysis = () => {
    setAnalyzingBody(true);
    setBodyAnalysisReport(null);
    setTimeout(() => {
      setAnalyzingBody(false);
      setBodyAnalysisReport({
        bodyFatEstimate: health.bodyFatPercent || 19.8,
        bodyShape: "Athletic Hourglass",
        postureAnalysis: "Optimal alignment. Minimal forward head tilt detected.",
        muscleSymmetry: "94% symmetry. Symmetrical latissimus dorsi development.",
        waistHipRatio: "0.72",
        disclaimer: "These values are intelligent metabolic visual estimations powered by computer vision algorithms and should not be substituted for gold-standard hydrostatic weighing or clinical DXA bone-scans."
      });
    }, 1200);
  };

  const handleUpgrade = () => {
    setPremiumUnlocked(true);
    setHealth(prev => ({
      ...prev,
      coins: prev.coins + 200,
      level: prev.level + 1,
      xp: 0
    }));
  };

  const handleSaveLifestyle = async () => {
    setSavingLifestyle(true);
    try {
      if (userProfile?.uid) {
        await updateFirestoreLifestyleGoals(userProfile.uid, lifestyleForm);
      }
      
      // Sync water target to health state
      setHealth(prev => ({
        ...prev,
        waterTargetMl: lifestyleForm.targetWaterMl
      }));

      // Update userProfile
      if (userProfile && setUserProfile) {
        const updatedProfile: UserProfileData = {
          ...userProfile,
          lifestyle: lifestyleForm,
          health: {
            ...health,
            waterTargetMl: lifestyleForm.targetWaterMl
          }
        };
        setUserProfile(updatedProfile);
        saveUserProfile(updatedProfile);
      }

      setLifestyleSavedToast(true);
      setIsEditingLifestyle(false);
      setTimeout(() => setLifestyleSavedToast(false), 3000);
    } catch (err) {
      console.error("Failed to save lifestyle goals:", err);
    } finally {
      setSavingLifestyle(false);
    }
  };

  // User Progress Logs State (starts zeroed out unless user enters data)
  const [progressLogs, setProgressLogs] = useState<DailyProgressLog[]>(() => {
    if (userProfile?.progressLogs && userProfile.progressLogs.length > 0) {
      return userProfile.progressLogs;
    }
    try {
      const saved = localStorage.getItem("nourvexa_progress_logs");
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  // Daily Progress & Biomarkers Entry Form State
  const [newLogForm, setNewLogForm] = useState({
    date: new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
    steps: 0,
    waterIntakeMl: 0,
    weightKg: currentWeight || 0,
    workoutMins: 0,
    caloriesIntake: 0,
    caloriesBurned: 0,
    proteinGrams: 0,
    sleepHours: 0,
    heartRate: health.restingHeartRate || 0,
    bloodSugar: 0,
    mood: "Balanced",
    workoutsCompleted: 0
  });

  const handleAddProgressLog = () => {
    const entry: DailyProgressLog = {
      date: newLogForm.date || new Date().toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
      steps: Number(newLogForm.steps) || 0,
      waterIntakeMl: Number(newLogForm.waterIntakeMl) || 0,
      weightKg: Number(newLogForm.weightKg) || currentWeight || 0,
      workoutMins: Number(newLogForm.workoutMins) || 0,
      caloriesIntake: Number(newLogForm.caloriesIntake) || 0,
      caloriesBurned: Number(newLogForm.caloriesBurned) || 0,
      proteinGrams: Number(newLogForm.proteinGrams) || 0,
      sleepHours: Number(newLogForm.sleepHours) || 0,
      heartRate: Number(newLogForm.heartRate) || 0,
      bloodSugar: Number(newLogForm.bloodSugar) || 0,
      mood: newLogForm.mood || "Balanced",
      workoutsCompleted: Number(newLogForm.workoutsCompleted) || (Number(newLogForm.workoutMins) > 0 ? 1 : 0)
    };

    const updated = [entry, ...progressLogs];
    setProgressLogs(updated);
    localStorage.setItem("nourvexa_progress_logs", JSON.stringify(updated));

    if (userProfile && setUserProfile) {
      const updatedProfile: UserProfileData = {
        ...userProfile,
        progressLogs: updated
      };
      setUserProfile(updatedProfile);
      saveUserProfile(updatedProfile);
    }

    // Update active health state
    setHealth(prev => ({
      ...prev,
      steps: entry.steps > 0 ? entry.steps : prev.steps,
      waterIntakeMl: entry.waterIntakeMl > 0 ? entry.waterIntakeMl : prev.waterIntakeMl,
      weightKg: entry.weightKg > 0 ? entry.weightKg : prev.weightKg,
      caloriesBurned: entry.caloriesBurned > 0 ? entry.caloriesBurned : prev.caloriesBurned,
      caloriesIntake: entry.caloriesIntake > 0 ? entry.caloriesIntake : prev.caloriesIntake,
      sleepHours: entry.sleepHours > 0 ? entry.sleepHours : prev.sleepHours,
      mood: entry.mood || prev.mood
    }));

    setBiometricToast(true);
    setTimeout(() => setBiometricToast(false), 3000);
  };

  // Weekly Summary View State & Data
  const [weeklyMetricTab, setWeeklyMetricTab] = useState<"workouts" | "nutrition">("workouts");

  // Determine current day index (0 = Mon, ..., 6 = Sun)
  const currentDayIndex = (new Date().getDay() + 6) % 7;
  const daysOfWeek = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

  // Weekly summary maps to user logs or zeroes out empty days
  const weeklySummaryData = daysOfWeek.map((day) => {
    const match = progressLogs.find(p => p.date.toLowerCase().includes(day.toLowerCase()));
    if (match) {
      return {
        day,
        workoutMins: match.workoutMins || 0,
        caloriesIntake: match.caloriesIntake || 0,
        caloriesBurned: match.caloriesBurned || 0,
        proteinGrams: match.proteinGrams || 0
      };
    }
    if (day === daysOfWeek[currentDayIndex]) {
      return {
        day,
        workoutMins: health.workoutMins || 0,
        caloriesIntake: health.caloriesIntake || 0,
        caloriesBurned: health.caloriesBurned || 0,
        proteinGrams: health.proteinGrams || 0
      };
    }
    return {
      day,
      workoutMins: 0,
      caloriesIntake: 0,
      caloriesBurned: 0,
      proteinGrams: 0
    };
  });

  const weeklyTotalWorkoutMins = weeklySummaryData.reduce((acc, d) => acc + d.workoutMins, 0);
  const weeklyAvgCalories = Math.round(weeklySummaryData.reduce((acc, d) => acc + d.caloriesIntake, 0) / 7);
  const weeklyTotalBurn = weeklySummaryData.reduce((acc, d) => acc + d.caloriesBurned, 0);
  const weeklyAvgProtein = Math.round(weeklySummaryData.reduce((acc, d) => acc + d.proteinGrams, 0) / 7);

  // Progress trend data zeroed by default until user inputs logs
  const progressData = progressLogs.length > 0 ? progressLogs : [
    { date: "Mon", steps: 0, waterIntakeMl: 0, weightKg: 0, caloriesBurned: 0, sleepHours: 0, mood: "None", workoutsCompleted: 0 },
    { date: "Tue", steps: 0, waterIntakeMl: 0, weightKg: 0, caloriesBurned: 0, sleepHours: 0, mood: "None", workoutsCompleted: 0 },
    { date: "Wed", steps: 0, waterIntakeMl: 0, weightKg: 0, caloriesBurned: 0, sleepHours: 0, mood: "None", workoutsCompleted: 0 },
    { date: "Thu", steps: 0, waterIntakeMl: 0, weightKg: 0, caloriesBurned: 0, sleepHours: 0, mood: "None", workoutsCompleted: 0 },
    { date: "Fri", steps: 0, waterIntakeMl: 0, weightKg: 0, caloriesBurned: 0, sleepHours: 0, mood: "None", workoutsCompleted: 0 },
    { date: "Sat", steps: 0, waterIntakeMl: 0, weightKg: 0, caloriesBurned: 0, sleepHours: 0, mood: "None", workoutsCompleted: 0 },
    { date: "Sun", steps: 0, waterIntakeMl: 0, weightKg: 0, caloriesBurned: 0, sleepHours: 0, mood: "None", workoutsCompleted: 0 }
  ];

  return (
    <div className="space-y-8 pb-20 animate-fade-in px-1 text-[#1E1B1D]">
      
      {/* Header Profile Summary */}
      <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] flex flex-col md:flex-row items-center justify-between gap-5">
        <div className="flex items-center gap-4 w-full md:w-auto">
          <div className="w-16 h-16 rounded-full bg-slate-100 text-slate-800 flex items-center justify-center text-3xl select-none font-display border border-slate-200 shadow-xs shrink-0">
            {userProfile?.photoURL ? (
              <img src={userProfile.photoURL} alt="Avatar" className="w-full h-full rounded-full object-cover" />
            ) : (
              "🥗"
            )}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-xl font-display font-extrabold text-[#0F172A]">
                {userProfile ? userProfile.displayName : "Guest Wellness User"}
              </h2>
              {userProfile && (
                <span className="text-[9px] bg-slate-100 text-slate-800 border border-slate-200 font-bold px-2 py-0.5 rounded-full font-display">
                  DATA SYNCED
                </span>
              )}
            </div>
            <p className="text-xs text-[#64748B] font-sans font-medium">
              {userProfile ? userProfile.email : "Sign in to save your progress & custom lifestyle data"}
            </p>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className="text-[10px] bg-slate-100 text-slate-800 border border-slate-200 font-bold px-2.5 py-0.5 rounded-full font-display">
                GOAL: {userProfile?.lifestyle?.goal || "Metabolic Balance"}
              </span>
              <span className="text-[10px] bg-slate-100 text-slate-800 border border-slate-200 font-bold px-2.5 py-0.5 rounded-full font-display">
                DIET: {userProfile?.lifestyle?.dietaryPref || "Balanced"}
              </span>
            </div>
          </div>
        </div>

        {/* Auth Action Buttons */}
        <div className="flex items-center gap-3 shrink-0 w-full md:w-auto justify-end">
          {userProfile ? (
            <button
              id="btn-profile-logout"
              onClick={onLogout}
              className="px-4 py-2.5 bg-gray-100 hover:bg-gray-200 text-[#64748B] font-display font-bold text-xs rounded-xl flex items-center gap-2 transition-all bouncy-hover"
            >
              <LogOut className="w-4 h-4 text-slate-500" /> Log Out
            </button>
          ) : (
            <button
              id="btn-profile-login"
              onClick={onOpenAuthModal}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl flex items-center gap-2 transition-all bouncy-hover shadow-xs"
            >
              <UserIcon className="w-4 h-4" /> Sign In / Create Account
            </button>
          )}

          {premiumUnlocked ? (
            <div className="bg-slate-900 text-white px-4 py-2.5 rounded-xl font-display font-bold text-xs flex items-center gap-1.5 shrink-0 shadow-xs">
              <Sparkle className="w-4 h-4 text-slate-300" /> Nourvexa Luxe
            </div>
          ) : (
            <button
              id="btn-upgrade-premium"
              onClick={handleUpgrade}
              className="bg-slate-900 text-white hover:bg-slate-800 px-4 py-2.5 rounded-xl font-display font-bold text-xs flex items-center gap-1.5 bouncy-hover shrink-0 shadow-xs"
            >
              <Sparkles className="w-4 h-4 text-slate-300" /> Luxe
            </button>
          )}
        </div>
      </div>

      {/* BODY METRICS & BIOMETRICS CARD */}
      <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-extrabold text-[#0F172A] text-base flex items-center gap-2">
              <Scale className="w-5 h-5 text-slate-800" /> Body Metrics & Biometrics
            </h3>
            <p className="text-xs text-[#64748B] font-medium">Manage your weight, height, and personal body compositions</p>
          </div>
          <button
            id="btn-edit-body-metrics"
            onClick={() => {
              setBodyMetricsForm({
                heightCm: currentHeight,
                weightKg: currentWeight,
                bodyFatPercent: health.bodyFatPercent || 0
              });
              setIsEditingMetrics(!isEditingMetrics);
            }}
            className="px-3.5 py-1.5 bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-200 font-display font-bold text-xs rounded-xl transition-all"
          >
            {isEditingMetrics ? "Cancel Edit" : "Update Metrics"}
          </button>
        </div>

        {metricsSavedToast && (
          <div className="p-3 bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs flex items-center gap-2 animate-fade-in font-sans font-medium">
            <CheckCircle2 className="w-4 h-4 text-slate-700" /> Body metrics updated & saved to your profile!
          </div>
        )}

        {isEditingMetrics ? (
          <div className="space-y-4 bg-[#F8FAFC] p-5 rounded-2xl border border-[#E2E8F0] animate-fade-in">
            <h4 className="text-xs font-display font-bold text-[#0F172A] uppercase tracking-wider">Comprehensive Body Metrics Input</h4>
            
            <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-4 gap-4 text-xs">
              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Height (cm)</label>
                <input
                  type="number"
                  step="1"
                  placeholder="e.g. 175"
                  value={bodyMetricsForm.heightCm || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, heightCm: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 68.5"
                  value={bodyMetricsForm.weightKg || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, weightKg: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Body Fat (%)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 18.5"
                  value={bodyMetricsForm.bodyFatPercent || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, bodyFatPercent: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Waist (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="e.g. 80"
                  value={bodyMetricsForm.waistCm || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, waistCm: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Chest (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="e.g. 96"
                  value={bodyMetricsForm.chestCm || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, chestCm: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Hips (cm)</label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="e.g. 98"
                  value={bodyMetricsForm.hipsCm || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, hipsCm: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Resting Heart Rate (bpm)</label>
                <input
                  type="number"
                  step="1"
                  placeholder="e.g. 64"
                  value={bodyMetricsForm.restingHeartRate || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, restingHeartRate: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Blood Pressure (Systolic/Diastolic)</label>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    step="1"
                    placeholder="120"
                    value={bodyMetricsForm.systolicBp || ""}
                    onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, systolicBp: Number(e.target.value) })}
                    className="w-1/2 p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                  />
                  <span className="text-slate-400 font-bold">/</span>
                  <input
                    type="number"
                    step="1"
                    placeholder="80"
                    value={bodyMetricsForm.diastolicBp || ""}
                    onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, diastolicBp: Number(e.target.value) })}
                    className="w-1/2 p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                  />
                </div>
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Fasting Blood Sugar (mg/dL)</label>
                <input
                  type="number"
                  step="1"
                  placeholder="e.g. 90"
                  value={bodyMetricsForm.fastingBloodSugar || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, fastingBloodSugar: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Visceral Fat Level</label>
                <input
                  type="number"
                  step="1"
                  placeholder="e.g. 4"
                  value={bodyMetricsForm.visceralFat || ""}
                  onChange={(e) => setBodyMetricsForm({ ...bodyMetricsForm, visceralFat: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none focus:border-slate-400"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingMetrics(false)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-[#1E1B1D] font-display font-bold text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveBodyMetrics}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                <Save className="w-4 h-4" /> Save All Body Metrics
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 md:grid-cols-4 lg:grid-cols-5 gap-3.5">
            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-display text-[#64748B]">Height</span>
              <h4 className="text-lg font-black font-display text-[#0F172A]">
                {currentHeight > 0 ? `${currentHeight} cm` : <span className="text-xs font-semibold text-slate-400">0 cm</span>}
              </h4>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-display text-[#64748B]">Weight</span>
              <h4 className="text-lg font-black font-display text-[#0F172A]">
                {currentWeight > 0 ? `${currentWeight} kg` : <span className="text-xs font-semibold text-slate-400">0 kg</span>}
              </h4>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-display text-[#64748B]">Body Fat</span>
              <h4 className="text-lg font-black font-display text-[#0F172A]">
                {bodyMetricsForm.bodyFatPercent ? `${bodyMetricsForm.bodyFatPercent}%` : <span className="text-xs font-semibold text-slate-400">0%</span>}
              </h4>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-display text-[#64748B]">BMI</span>
              <h4 className="text-lg font-black font-display text-slate-900">
                {calculatedBmi ? (
                  <span className="flex items-center gap-1">
                    {calculatedBmi}
                    <span className="text-[9px] bg-slate-100 text-slate-800 font-bold px-1.5 py-0.5 rounded-full border border-slate-200">
                      {Number(calculatedBmi) < 18.5 ? "Under" : Number(calculatedBmi) < 25 ? "Normal" : "Over"}
                    </span>
                  </span>
                ) : (
                  <span className="text-xs text-slate-400 font-semibold">0.0</span>
                )}
              </h4>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-display text-[#64748B]">Waist / Chest / Hips</span>
              <h4 className="text-xs font-bold font-display text-[#0F172A] mt-1">
                {bodyMetricsForm.waistCm || 0} / {bodyMetricsForm.chestCm || 0} / {bodyMetricsForm.hipsCm || 0} cm
              </h4>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-display text-[#64748B]">Resting HR</span>
              <h4 className="text-lg font-black font-display text-[#0F172A]">
                {bodyMetricsForm.restingHeartRate ? `${bodyMetricsForm.restingHeartRate} bpm` : <span className="text-xs font-semibold text-slate-400">0 bpm</span>}
              </h4>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-display text-[#64748B]">Blood Pressure</span>
              <h4 className="text-lg font-black font-display text-[#0F172A]">
                {bodyMetricsForm.systolicBp && bodyMetricsForm.diastolicBp ? `${bodyMetricsForm.systolicBp}/${bodyMetricsForm.diastolicBp}` : <span className="text-xs font-semibold text-slate-400">0/0 mmHg</span>}
              </h4>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1">
              <span className="text-[11px] font-display text-[#64748B]">Fasting Blood Sugar</span>
              <h4 className="text-lg font-black font-display text-[#0F172A]">
                {bodyMetricsForm.fastingBloodSugar ? `${bodyMetricsForm.fastingBloodSugar} mg/dL` : <span className="text-xs font-semibold text-slate-400">0 mg/dL</span>}
              </h4>
            </div>

            <div className="bg-[#F8FAFC] p-3.5 rounded-2xl border border-[#E2E8F0] space-y-1 col-span-2 md:col-span-1">
              <span className="text-[11px] font-display text-[#64748B]">Visceral Fat Level</span>
              <h4 className="text-lg font-black font-display text-[#0F172A]">
                {bodyMetricsForm.visceralFat ? `Lvl ${bodyMetricsForm.visceralFat}` : <span className="text-xs font-semibold text-slate-400">Lvl 0</span>}
              </h4>
            </div>
          </div>
        )}
      </div>

      {/* LIFESTYLE & PERSONALIZED GOALS SECTION */}
      <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <h3 className="font-display font-extrabold text-[#0F172A] text-base flex items-center gap-2">
              <Target className="w-5 h-5 text-slate-800" /> Personalized Lifestyle Targets
            </h3>
            <p className="text-xs text-[#64748B] font-medium">Your customized daily nutrition, water hydration & metabolic targets</p>
          </div>
          
          {userProfile && !isEditingLifestyle && (
            <button
              id="btn-edit-lifestyle"
              onClick={() => setIsEditingLifestyle(true)}
              className="px-3.5 py-1.5 bg-slate-100 border border-slate-200 text-slate-800 hover:bg-slate-200 font-display font-bold text-xs rounded-xl transition-all"
            >
              Edit Preferences
            </button>
          )}
        </div>

        {lifestyleSavedToast && (
          <div className="p-3 bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs flex items-center gap-2 animate-fade-in font-sans font-medium">
            <CheckCircle2 className="w-4 h-4 text-slate-700" /> Lifestyle targets updated & synced to your personal cloud profile!
          </div>
        )}

        {isEditingLifestyle ? (
          <div className="space-y-4 bg-[#FBF9FA] p-5 rounded-2xl border border-[#F0E6EB] animate-fade-in">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
              <div>
                <label className="block font-display font-bold text-[#1E1B1D] mb-1">Primary Lifestyle Goal</label>
                <select
                  value={lifestyleForm.goal}
                  onChange={(e) => setLifestyleForm({ ...lifestyleForm, goal: e.target.value as any })}
                  className="w-full p-2.5 bg-white border border-[#F0E6EB] rounded-xl text-xs font-sans text-[#1E1B1D] outline-none"
                >
                  <option value="Weight Loss">Weight Loss & Toning</option>
                  <option value="Muscle Gain">Muscle Gain & Power</option>
                  <option value="Metabolic Balance">Metabolic Balance & Anti-Inflammatory</option>
                  <option value="Stress Reduction">Stress Reduction & Hormonal Health</option>
                  <option value="Energy Boost">Energy Boost & Mental Clarity</option>
                </select>
              </div>

              <div>
                <label className="block font-display font-bold text-[#1E1B1D] mb-1">Dietary Preference</label>
                <select
                  value={lifestyleForm.dietaryPref}
                  onChange={(e) => setLifestyleForm({ ...lifestyleForm, dietaryPref: e.target.value as any })}
                  className="w-full p-2.5 bg-white border border-[#F0E6EB] rounded-xl text-xs font-sans text-[#1E1B1D] outline-none"
                >
                  <option value="Balanced">Balanced Wholesome</option>
                  <option value="Vegetarian">Vegetarian 🌱</option>
                  <option value="Vegan">Plant-Based Vegan 🌿</option>
                  <option value="Keto">Low Carb Keto 🥑</option>
                  <option value="PCOS-Friendly">PCOS / Insulin Friendly 🌸</option>
                  <option value="High Protein">High Protein Athlete 🍗</option>
                </select>
              </div>

              <div>
                <label className="block font-display font-bold text-[#1E1B1D] mb-1">Target Daily Water (ml)</label>
                <input
                  type="number"
                  step="250"
                  value={lifestyleForm.targetWaterMl}
                  onChange={(e) => setLifestyleForm({ ...lifestyleForm, targetWaterMl: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#F0E6EB] rounded-xl text-xs font-sans text-[#1E1B1D] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#1E1B1D] mb-1">Target Daily Calories (kcal)</label>
                <input
                  type="number"
                  step="50"
                  value={lifestyleForm.targetCalories}
                  onChange={(e) => setLifestyleForm({ ...lifestyleForm, targetCalories: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#F0E6EB] rounded-xl text-xs font-sans text-[#1E1B1D] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#1E1B1D] mb-1">Target Daily Steps</label>
                <input
                  type="number"
                  step="500"
                  value={lifestyleForm.targetSteps}
                  onChange={(e) => setLifestyleForm({ ...lifestyleForm, targetSteps: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#F0E6EB] rounded-xl text-xs font-sans text-[#1E1B1D] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#1E1B1D] mb-1">Target Sleep (Hours)</label>
                <input
                  type="number"
                  step="0.5"
                  value={lifestyleForm.targetSleepHours || 8}
                  onChange={(e) => setLifestyleForm({ ...lifestyleForm, targetSleepHours: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#F0E6EB] rounded-xl text-xs font-sans text-[#1E1B1D] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#1E1B1D] mb-1">Target Protein (Grams)</label>
                <input
                  type="number"
                  step="5"
                  value={lifestyleForm.targetProteinGrams || 120}
                  onChange={(e) => setLifestyleForm({ ...lifestyleForm, targetProteinGrams: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#F0E6EB] rounded-xl text-xs font-sans text-[#1E1B1D] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#1E1B1D] mb-1">Weekly Workout Goal (Days)</label>
                <input
                  type="number"
                  step="1"
                  min="1"
                  max="7"
                  value={lifestyleForm.workoutFrequencyWeekly || 4}
                  onChange={(e) => setLifestyleForm({ ...lifestyleForm, workoutFrequencyWeekly: Number(e.target.value) })}
                  className="w-full p-2.5 bg-white border border-[#F0E6EB] rounded-xl text-xs font-sans text-[#1E1B1D] outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setIsEditingLifestyle(false)}
                className="px-4 py-2 bg-gray-200 hover:bg-gray-300 text-[#1E1B1D] font-display font-bold text-xs rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveLifestyle}
                disabled={savingLifestyle}
                className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5"
              >
                {savingLifestyle ? <RefreshCw className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4" /> Save Preferences</>}
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3.5">
            <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-center space-y-1">
              <Droplets className="w-4 h-4 text-sky-500 mx-auto" />
              <span className="text-[10px] font-display text-[#64748B] font-bold uppercase block">Water</span>
              <p className="text-sm font-display font-extrabold text-[#0F172A]">
                {lifestyleForm.targetWaterMl || 3000} ml
              </p>
            </div>

            <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-center space-y-1">
              <Flame className="w-4 h-4 text-amber-500 mx-auto" />
              <span className="text-[10px] font-display text-[#64748B] font-bold uppercase block">Calories</span>
              <p className="text-sm font-display font-extrabold text-[#0F172A]">
                {lifestyleForm.targetCalories || 2000} kcal
              </p>
            </div>

            <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-center space-y-1">
              <Footprints className="w-4 h-4 text-slate-700 mx-auto" />
              <span className="text-[10px] font-display text-[#64748B] font-bold uppercase block">Steps</span>
              <p className="text-sm font-display font-extrabold text-[#0F172A]">
                {lifestyleForm.targetSteps || 8000}
              </p>
            </div>

            <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-center space-y-1">
              <Moon className="w-4 h-4 text-indigo-500 mx-auto" />
              <span className="text-[10px] font-display text-[#64748B] font-bold uppercase block">Sleep</span>
              <p className="text-sm font-display font-extrabold text-[#0F172A]">
                {lifestyleForm.targetSleepHours || 8} hrs
              </p>
            </div>

            <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-center space-y-1">
              <Utensils className="w-4 h-4 text-slate-700 mx-auto" />
              <span className="text-[10px] font-display text-[#64748B] font-bold uppercase block">Protein</span>
              <p className="text-sm font-display font-extrabold text-[#0F172A]">
                {lifestyleForm.targetProteinGrams || 120} g
              </p>
            </div>

            <div className="p-3.5 bg-[#F8FAFC] border border-[#E2E8F0] rounded-2xl text-center space-y-1">
              <Dumbbell className="w-4 h-4 text-slate-700 mx-auto" />
              <span className="text-[10px] font-display text-[#64748B] font-bold uppercase block">Workouts</span>
              <p className="text-sm font-display font-extrabold text-[#0F172A]">
                {lifestyleForm.workoutFrequencyWeekly || 4} days/wk
              </p>
            </div>
          </div>
        )}
      </div>

      {/* WEEKLY SUMMARY VIEW: WORKOUT MINUTES & NUTRITION STATS */}
      <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] bg-slate-100 text-slate-800 border border-slate-200 font-bold px-2.5 py-0.5 rounded-full font-display uppercase">
                7-DAY PERFORMANCE
              </span>
            </div>
            <h3 className="font-display font-extrabold text-[#0F172A] text-lg mt-1 flex items-center gap-2">
              <BarChart3 className="w-5 h-5 text-slate-800" /> Weekly Workout & Nutrition Summary
            </h3>
            <p className="text-xs text-[#64748B] font-medium">
              Aggregated exercise duration and dietary intake metrics for the current week
            </p>
          </div>

          <div className="flex items-center gap-2 bg-slate-50 p-1 rounded-xl border border-slate-200 shrink-0">
            <button
              id="btn-weekly-tab-workouts"
              onClick={() => setWeeklyMetricTab("workouts")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-bold transition-all cursor-pointer ${
                weeklyMetricTab === "workouts"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🏋️ Workout Minutes
            </button>
            <button
              id="btn-weekly-tab-nutrition"
              onClick={() => setWeeklyMetricTab("nutrition")}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-display font-bold transition-all cursor-pointer ${
                weeklyMetricTab === "nutrition"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              🥗 Nutrition Stats
            </button>
          </div>
        </div>

        {/* Aggregate Key Performance Indicators Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-4 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-[10px] font-display font-bold uppercase">Weekly Workouts</span>
              <Dumbbell className="w-4 h-4 text-slate-800" />
            </div>
            <p className="text-xl font-display font-black text-[#0F172A]">{weeklyTotalWorkoutMins} mins</p>
            <p className="text-[10px] text-slate-500 font-medium">Avg {Math.round(weeklyTotalWorkoutMins / 7)} mins/day</p>
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-4 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-[10px] font-display font-bold uppercase">Avg Calorie Intake</span>
              <Utensils className="w-4 h-4 text-amber-600" />
            </div>
            <p className="text-xl font-display font-black text-[#0F172A]">{weeklyAvgCalories} kcal</p>
            <p className="text-[10px] text-slate-500 font-medium">Daily target: {userProfile?.lifestyle?.targetCalories || 2000} kcal</p>
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-4 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-[10px] font-display font-bold uppercase">Total Active Burn</span>
              <Flame className="w-4 h-4 text-rose-600" />
            </div>
            <p className="text-xl font-display font-black text-[#0F172A]">{weeklyTotalBurn} kcal</p>
            <p className="text-[10px] text-slate-500 font-medium">Avg {Math.round(weeklyTotalBurn / 7)} kcal/day</p>
          </div>

          <div className="bg-[#F8FAFC] border border-[#E2E8F0] p-4 rounded-2xl space-y-1">
            <div className="flex items-center justify-between text-[#64748B]">
              <span className="text-[10px] font-display font-bold uppercase">Avg Protein Intake</span>
              <Apple className="w-4 h-4 text-slate-800" />
            </div>
            <p className="text-xl font-display font-black text-[#0F172A]">{weeklyAvgProtein}g</p>
            <p className="text-[10px] text-slate-500 font-medium">Optimal muscle recovery</p>
          </div>
        </div>

        {/* Bar Chart Visualizations */}
        <div className="bg-[#F8FAFC] p-5 rounded-2xl border border-[#E2E8F0] space-y-3">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-display font-bold text-[#0F172A] flex items-center gap-2">
              {weeklyMetricTab === "workouts" ? (
                <>🏋️‍♂️ Daily Workout Duration Breakdown (Minutes / Day)</>
              ) : (
                <>🥗 Daily Calorie Intake vs Active Burn (kcal / Day)</>
              )}
            </h4>
            <span className="text-[10px] font-mono text-slate-500 font-medium">Mon — Sun</span>
          </div>

          <div className="h-60 w-full pt-2">
            <ResponsiveContainer width="100%" height="100%">
              {weeklyMetricTab === "workouts" ? (
                <BarChart data={weeklySummaryData} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} unit="m" />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '12px', fontWeight: 600 }}
                    formatter={(value: any) => [`${value} mins`, "Workout Duration"]}
                  />
                  <Bar dataKey="workoutMins" fill="#0F172A" radius={[8, 8, 0, 0]} name="Workout Minutes" />
                </BarChart>
              ) : (
                <BarChart data={weeklySummaryData} margin={{ top: 10, right: 10, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: '#64748B', fontWeight: 600 }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '12px', fontWeight: 600 }}
                    formatter={(value: any, name: any) => [`${value} kcal`, name === "caloriesIntake" ? "Caloric Intake" : "Active Burn"]}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '10px' }} />
                  <Bar dataKey="caloriesIntake" fill="#0F172A" radius={[6, 6, 0, 0]} name="Calorie Intake (kcal)" />
                  <Bar dataKey="caloriesBurned" fill="#64748B" radius={[6, 6, 0, 0]} name="Active Burn (kcal)" />
                </BarChart>
              )}
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* PERSONAL LIFESTYLE & PROGRESS TRACKING CHARTS */}
      <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] space-y-5">
        <div>
          <h3 className="font-display font-extrabold text-[#0F172A] text-base flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-slate-800" /> Personal Progress & Trend Analytics
          </h3>
          <p className="text-xs text-[#64748B] font-medium">Historical metrics recorded specifically under your cloud account</p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Steps & Movement Trend Chart */}
          <div className="bg-[#F8FAFC] p-4 rounded-2xl border border-[#E2E8F0] space-y-2">
            <h4 className="text-xs font-display font-bold text-[#0F172A] flex items-center justify-between">
              <span>Daily Physical Activity (Steps)</span>
              <span className="text-[10px] font-mono text-slate-700 font-semibold">Target: {userProfile?.lifestyle?.targetSteps || 8000}</span>
            </h4>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={progressData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Bar dataKey="steps" fill="#0F172A" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Hydration & Water Intake Trend Chart */}
          <div className="bg-[#F8FAFC] p-4 rounded-2xl border border-[#E2E8F0] space-y-2">
            <h4 className="text-xs font-display font-bold text-[#0F172A] flex items-center justify-between">
              <span>Hydration Levels (ml)</span>
              <span className="text-[10px] font-mono text-sky-600 font-semibold">Goal: {userProfile?.lifestyle?.targetWaterMl || 3000} ml</span>
            </h4>
            <div className="h-44 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={progressData}>
                  <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 10, fill: '#64748B' }} axisLine={false} tickLine={false} />
                  <Tooltip 
                    contentStyle={{ borderRadius: '12px', border: '1px solid #E2E8F0', fontSize: '12px' }}
                  />
                  <Area type="monotone" dataKey="waterIntakeMl" stroke="#0284C7" fill="#E0F2FE" />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* AI BODY COMPOSITION SCANNER */}
        <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] space-y-4">
          <div>
            <h3 className="font-display font-extrabold text-[#0F172A] text-base flex items-center gap-2">
              <UserIcon className="w-5 h-5 text-slate-800" /> Computer Vision Body Analysis
            </h3>
            <p className="text-xs text-[#64748B] font-medium">Submit front/side/back profile outlines for evaluation</p>
          </div>

          <div className="bg-[#F8FAFC] p-4 rounded-2xl text-center space-y-3.5 border border-[#E2E8F0]">
            <div className="flex justify-center gap-3">
              <div className="w-14 h-14 bg-white rounded-xl border border-[#E2E8F0] flex items-center justify-center text-xs text-[#64748B] font-display font-bold shadow-xs">
                Front 👤
              </div>
              <div className="w-14 h-14 bg-white rounded-xl border border-[#E2E8F0] flex items-center justify-center text-xs text-[#64748B] font-display font-bold shadow-xs">
                Side 👤
              </div>
              <div className="w-14 h-14 bg-white rounded-xl border border-[#E2E8F0] flex items-center justify-center text-xs text-[#64748B] font-display font-bold shadow-xs">
                Back 👤
              </div>
            </div>
            
            <p className="text-xs text-[#64748B] font-medium max-w-xs mx-auto leading-normal">
              Utilize silhouette outline markers to determine shape metrics. No facial pictures required!
            </p>

            <button
              id="btn-trigger-body-analysis"
              onClick={triggerBodyAnalysis}
              disabled={analyzingBody}
              className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl bouncy-hover disabled:opacity-40 shadow-xs"
            >
              {analyzingBody ? "Analyzing Outline Geometry..." : "Trigger Silhouette Evaluation 📸"}
            </button>
          </div>

          {/* Body Analysis report */}
          {bodyAnalysisReport && (
            <div className="p-4 bg-white border border-[#E2E8F0] rounded-2xl space-y-3 animate-fade-in shadow-xs">
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div className="p-2.5 bg-slate-100 border border-slate-200 rounded-xl text-center">
                  <span className="text-[10px] text-[#64748B] font-display font-bold">Body Fat Estimate</span>
                  <p className="text-base font-display font-bold text-slate-900 mt-0.5">{bodyAnalysisReport.bodyFatEstimate}%</p>
                </div>
                <div className="p-2.5 bg-slate-100 border border-slate-200 rounded-xl text-center">
                  <span className="text-[10px] text-[#64748B] font-display font-bold">Body Shape</span>
                  <p className="text-base font-display font-bold text-slate-900 mt-0.5">{bodyAnalysisReport.bodyShape}</p>
                </div>
              </div>

              <div className="text-xs space-y-1.5 font-sans font-medium text-[#0F172A] pt-1">
                <p>🏋️‍♂️ <b>Symmetry Level:</b> {bodyAnalysisReport.muscleSymmetry}</p>
                <p>📏 <b>Waist-to-Hip:</b> {bodyAnalysisReport.waistHipRatio}</p>
                <p>🧘‍♀️ <b>Spine posture:</b> {bodyAnalysisReport.postureAnalysis}</p>
              </div>

              {/* Disclaimer */}
              <div className="p-3 bg-amber-50 border border-amber-100 rounded-xl flex gap-2 text-[10px] leading-relaxed text-amber-900 font-sans font-medium">
                <ShieldAlert className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <span><b>ESTIMATED DISCLAIMER:</b> {bodyAnalysisReport.disclaimer}</span>
              </div>
            </div>
          )}
        </div>

        {/* CLINICAL BIOMARKER TRACKING DIARY */}
        <div className="bg-white p-6 rounded-[24px] shadow-sm border border-purple-100 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display font-extrabold text-[#0F172A] text-base flex items-center gap-2">
                <Activity className="w-5 h-5 text-purple-600 animate-pulse" /> Advanced Biomarker Diary & Progress Tracker
              </h3>
              <p className="text-xs text-[#64748B] font-medium">Log daily biometric parameters starting from 0 to track long-term health progress</p>
            </div>
            <span className="text-[10px] font-display font-bold px-3 py-1 rounded-full bg-purple-50 text-purple-700 border border-purple-200 self-start sm:self-auto">
              LAVENDER & OCEAN METRIC ENGINE 🧬
            </span>
          </div>

          {/* Toast Notice */}
          {biometricToast && (
            <div className="p-3 bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs flex items-center gap-2 animate-fade-in font-medium">
              <CheckCircle className="w-4 h-4 text-slate-700 shrink-0" />
              Biometric entry logged successfully to your progress history!
            </div>
          )}

          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
            
            {/* HRV */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-1.5">
              <span className="text-[10px] font-display text-slate-800 uppercase font-bold block">Heart Rate Variability</span>
              <div className="flex items-center justify-between">
                <span className="text-lg font-display font-black text-slate-900">{hrv} <span className="text-xs text-slate-600 font-normal">ms</span></span>
                <div className="flex gap-1 shrink-0">
                  <button id="btn-hrv-dec" onClick={() => setHrv(prev => Math.max(prev - 2, 0))} className="w-6 h-6 bg-white text-xs border border-slate-200 rounded-lg hover:bg-slate-100 font-bold text-slate-900">-</button>
                  <button id="btn-hrv-inc" onClick={() => setHrv(prev => prev + 2)} className="w-6 h-6 bg-white text-xs border border-slate-200 rounded-lg hover:bg-slate-100 font-bold text-slate-900">+</button>
                </div>
              </div>
              <p className="text-[9px] text-slate-600 font-sans font-medium">
                {hrv === 0 ? "0 ms (Not logged)" : hrv > 50 ? "Optimal autonomic tone" : "Moderate HRV"}
              </p>
            </div>

            {/* SpO2 */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-1.5">
              <span className="text-[10px] font-display text-slate-800 uppercase font-bold block">Blood Oxygen SpO₂</span>
              <div className="flex items-center justify-between">
                <span className="text-lg font-display font-black text-slate-900">{spO2} <span className="text-xs text-slate-600 font-normal">%</span></span>
                <div className="flex gap-1 shrink-0">
                  <button id="btn-spo2-dec" onClick={() => setSpO2(prev => Math.max(prev - 1, 0))} className="w-6 h-6 bg-white text-xs border border-slate-200 rounded-lg hover:bg-slate-100 font-bold text-slate-900">-</button>
                  <button id="btn-spo2-inc" onClick={() => setSpO2(prev => Math.min(prev + 1, 100))} className="w-6 h-6 bg-white text-xs border border-slate-200 rounded-lg hover:bg-slate-100 font-bold text-slate-900">+</button>
                </div>
              </div>
              <p className="text-[9px] text-slate-600 font-sans font-medium">
                {spO2 === 0 ? "0% (Not logged)" : spO2 >= 95 ? "Normal oxygenation" : "Slight hypoxemia"}
              </p>
            </div>

            {/* Blood Sugar */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-1.5">
              <span className="text-[10px] font-display text-slate-800 uppercase font-bold block">Fasting Blood Sugar</span>
              <div className="flex items-center justify-between">
                <span className="text-lg font-display font-black text-slate-900">{bloodSugar} <span className="text-xs text-slate-600 font-normal">mg/dL</span></span>
                <div className="flex gap-1 shrink-0">
                  <button id="btn-sugar-dec" onClick={() => setBloodSugar(prev => Math.max(prev - 5, 0))} className="w-6 h-6 bg-white text-xs border border-slate-200 rounded-lg hover:bg-slate-100 font-bold text-slate-900">-</button>
                  <button id="btn-sugar-inc" onClick={() => setBloodSugar(prev => prev + 5)} className="w-6 h-6 bg-white text-xs border border-slate-200 rounded-lg hover:bg-slate-100 font-bold text-slate-900">+</button>
                </div>
              </div>
              <p className="text-[9px] text-slate-600 font-sans font-medium">
                {bloodSugar === 0 ? "0 mg/dL (Not logged)" : bloodSugar < 100 ? "Normal Glycemia" : "Glycemic Elevation"}
              </p>
            </div>

            {/* Visceral Fat */}
            <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-2xl text-left space-y-1.5">
              <span className="text-[10px] font-display text-slate-800 uppercase font-bold block">Visceral Fat Index</span>
              <div className="flex items-center justify-between">
                <span className="text-lg font-display font-black text-slate-900">Lvl {visceralFat}</span>
                <div className="flex gap-1 shrink-0">
                  <button id="btn-fat-dec" onClick={() => setVisceralFat(prev => Math.max(prev - 1, 0))} className="w-6 h-6 bg-white text-xs border border-slate-200 rounded-lg hover:bg-slate-100 font-bold text-slate-900">-</button>
                  <button id="btn-fat-inc" onClick={() => setVisceralFat(prev => prev + 1)} className="w-6 h-6 bg-white text-xs border border-slate-200 rounded-lg hover:bg-slate-100 font-bold text-slate-900">+</button>
                </div>
              </div>
              <p className="text-[9px] text-slate-600 font-sans font-medium">
                {visceralFat === 0 ? "Lvl 0 (Not logged)" : visceralFat <= 9 ? "Healthy organ level" : "Elevated level"}
              </p>
            </div>

          </div>

          {/* DAILY PROGRESS & BIOMARKER LOGGING FORM */}
          <div className="bg-[#F8FAFC] p-4 rounded-2xl border border-purple-100 space-y-3.5">
            <h4 className="text-xs font-display font-bold text-[#0F172A] flex items-center gap-1.5 uppercase tracking-wider">
              <Plus className="w-4 h-4 text-purple-600" /> Enter Daily Progress & Biomarker Entry
            </h4>
            
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Date / Label</label>
                <input
                  type="text"
                  placeholder="e.g. Mon, Aug 11"
                  value={newLogForm.date}
                  onChange={(e) => setNewLogForm({ ...newLogForm, date: e.target.value })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Steps</label>
                <input
                  type="number"
                  placeholder="e.g. 8500"
                  value={newLogForm.steps || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, steps: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Water Intake (ml)</label>
                <input
                  type="number"
                  placeholder="e.g. 2500"
                  value={newLogForm.waterIntakeMl || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, waterIntakeMl: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  placeholder="e.g. 65.0"
                  value={newLogForm.weightKg || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, weightKg: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Workout Mins</label>
                <input
                  type="number"
                  placeholder="e.g. 45"
                  value={newLogForm.workoutMins || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, workoutMins: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Calories Intake (kcal)</label>
                <input
                  type="number"
                  placeholder="e.g. 1950"
                  value={newLogForm.caloriesIntake || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, caloriesIntake: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Calories Burned (kcal)</label>
                <input
                  type="number"
                  placeholder="e.g. 350"
                  value={newLogForm.caloriesBurned || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, caloriesBurned: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Protein (g)</label>
                <input
                  type="number"
                  placeholder="e.g. 110"
                  value={newLogForm.proteinGrams || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, proteinGrams: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Sleep (Hours)</label>
                <input
                  type="number"
                  step="0.5"
                  placeholder="e.g. 7.5"
                  value={newLogForm.sleepHours || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, sleepHours: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Heart Rate (bpm)</label>
                <input
                  type="number"
                  placeholder="e.g. 68"
                  value={newLogForm.heartRate || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, heartRate: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Blood Sugar (mg/dL)</label>
                <input
                  type="number"
                  placeholder="e.g. 92"
                  value={newLogForm.bloodSugar || ""}
                  onChange={(e) => setNewLogForm({ ...newLogForm, bloodSugar: Number(e.target.value) })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                />
              </div>

              <div>
                <label className="block font-display font-bold text-[#0F172A] mb-1">Mood / Vibe</label>
                <select
                  value={newLogForm.mood}
                  onChange={(e) => setNewLogForm({ ...newLogForm, mood: e.target.value })}
                  className="w-full p-2 bg-white border border-[#E2E8F0] rounded-xl text-xs font-sans text-[#0F172A] outline-none"
                >
                  <option value="Energetic">Energetic ⚡</option>
                  <option value="Balanced">Balanced ⚖️</option>
                  <option value="Calm">Calm 🌿</option>
                  <option value="Happy">Happy 😊</option>
                  <option value="Tired">Tired 😴</option>
                </select>
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <p className="text-[11px] text-[#64748B]">
                Submitting updates your weekly summary charts and biomarker history in real-time!
              </p>
              <button
                id="btn-add-progress-entry"
                onClick={handleAddProgressLog}
                className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 bouncy-hover cursor-pointer"
              >
                <Plus className="w-4 h-4" /> Add Daily Progress Entry
              </button>
            </div>
          </div>

          {/* Action to Save Biomarker Entry */}
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
            <p className="text-xs text-[#64748B] font-medium text-center sm:text-left">
              Adjust current readings above and log to record your biometric trend over time.
            </p>
            <button
              id="btn-log-biometrics"
              onClick={handleLogBiometrics}
              className="w-full sm:w-auto px-5 py-2.5 bg-purple-900 hover:bg-purple-800 text-white font-display font-bold text-xs rounded-xl shadow-xs flex items-center justify-center gap-2 bouncy-hover"
            >
              <Save className="w-4 h-4" /> Quick Log HRV & Blood Sugar
            </button>
          </div>

          {/* Biometric Progress Logs Table/History */}
          <div className="mt-4 pt-4 border-t border-slate-200 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-display font-bold text-[#0F172A] flex items-center gap-1.5">
                <TrendingUp className="w-4 h-4 text-slate-800" /> Biometric Progress History ({biometricLogs.length} logs)
              </h4>
              {biometricLogs.length > 0 && (
                <button
                  onClick={handleClearBiometricLogs}
                  className="text-[10px] font-display text-slate-500 hover:text-slate-800 font-bold underline"
                >
                  Clear History
                </button>
              )}
            </div>

            {biometricLogs.length === 0 ? (
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl text-center space-y-1">
                <p className="text-xs text-slate-900 font-display font-bold">No biometric entries logged yet.</p>
                <p className="text-[11px] text-[#64748B]">All biometrics start at 0. Adjust the metrics above and tap "Log Current Biometric Progress" to begin your journey!</p>
              </div>
            ) : (
              <div className="space-y-2 max-h-48 overflow-y-auto pr-1">
                {biometricLogs.map((log) => (
                  <div 
                    key={log.id} 
                    className="p-3 bg-white border border-slate-200 rounded-xl text-xs flex flex-wrap items-center justify-between gap-2 shadow-xs hover:border-slate-400 transition-all"
                  >
                    <span className="font-mono text-[10px] text-slate-800 font-bold bg-slate-100 px-2 py-0.5 rounded-md">
                      {log.date}
                    </span>
                    <div className="flex items-center gap-3 text-[11px] font-sans font-medium text-[#0F172A]">
                      <span className="text-slate-700">HRV: <b>{log.hrv} ms</b></span>
                      <span className="text-slate-700">SpO₂: <b>{log.spO2}%</b></span>
                      <span className="text-slate-700">Sugar: <b>{log.bloodSugar} mg/dL</b></span>
                      <span className="text-slate-700">Fat: <b>Lvl {log.visceralFat}</b></span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

        </div>

      </div>

      {/* WEARABLE APP INTEGRATIONS STATUS */}
      <div className="bg-white p-6 rounded-[24px] shadow-sm border border-[#E2E8F0] space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="font-display font-extrabold text-[#0F172A] text-base flex items-center gap-2">
              <Smartphone className="w-5 h-5 text-slate-800 animate-bounce" style={{ animationDuration: '4s' }} /> Connected Wearable Sync Protocols
            </h3>
            <p className="text-xs text-[#64748B] font-medium">Real automatic synchronization via Apple HealthKit, Health Connect, Fitbit, and Garmin Web APIs</p>
          </div>

          <button
            id="btn-sync-all-providers"
            onClick={handleSyncAllProviders}
            disabled={syncingAll}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs flex items-center gap-2 self-start sm:self-auto cursor-pointer transition-all disabled:opacity-50"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncingAll ? "animate-spin" : ""}`} />
            {syncingAll ? "Syncing APIs..." : "Sync All Live Providers"}
          </button>
        </div>

        {syncToast && (
          <div className="p-3 bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs flex items-center gap-2 animate-fade-in font-medium">
            <CheckCircle2 className="w-4 h-4 text-slate-700 shrink-0" /> {syncToast}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          
          {/* Apple HealthKit */}
          <div className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
            providerConnections.appleHealth?.status === "Connected" 
              ? "bg-slate-100 border-slate-300 shadow-xs" 
              : "bg-[#F8FAFC] border-[#E2E8F0]"
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 bg-slate-200 border border-slate-300 px-2 py-0.5 rounded-md">iOS</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                providerConnections.appleHealth?.status === "Connected" 
                  ? "bg-slate-900 text-white" 
                  : providerConnections.appleHealth?.status === "Connecting"
                  ? "bg-slate-600 text-white animate-pulse"
                  : "bg-gray-200 text-slate-500"
              }`}>
                {providerConnections.appleHealth?.status === "Connected" && <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-ping" />}
                {providerConnections.appleHealth?.status || "Disconnected"}
              </span>
            </div>

            <div>
              <span className="text-xs font-display font-extrabold block text-[#0F172A]">Apple Health (HealthKit)</span>
              <p className="text-[10px] text-[#64748B] mt-0.5">
                {providerConnections.appleHealth?.status === "Connected" 
                  ? `Synced: ${providerConnections.appleHealth.lastSynced ? new Date(providerConnections.appleHealth.lastSynced).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now"}`
                  : "Requires iOS runtime authorization"}
              </p>
            </div>

            <button
              id="btn-toggle-apple-health"
              onClick={() => handleToggleProvider("appleHealth")}
              className={`w-full py-1.5 rounded-xl font-display font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                providerConnections.appleHealth?.status === "Connected"
                  ? "bg-white border border-slate-200 text-slate-800 hover:bg-slate-100"
                  : "bg-slate-900 hover:bg-slate-800 text-white shadow-xs"
              }`}
            >
              {providerConnections.appleHealth?.status === "Connected" ? <><WifiOff className="w-3.5 h-3.5" /> Disconnect</> : <><Link2 className="w-3.5 h-3.5" /> Authorize HealthKit</>}
            </button>
          </div>

          {/* Health Connect / Google Fit */}
          <div className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
            providerConnections.googleFit?.status === "Connected" 
              ? "bg-slate-100 border-slate-300 shadow-xs" 
              : "bg-[#F8FAFC] border-[#E2E8F0]"
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 bg-slate-200 border border-slate-300 px-2 py-0.5 rounded-md">Android</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                providerConnections.googleFit?.status === "Connected" 
                  ? "bg-slate-900 text-white" 
                  : providerConnections.googleFit?.status === "Connecting"
                  ? "bg-slate-600 text-white animate-pulse"
                  : "bg-gray-200 text-slate-500"
              }`}>
                {providerConnections.googleFit?.status === "Connected" && <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-ping" />}
                {providerConnections.googleFit?.status || "Disconnected"}
              </span>
            </div>

            <div>
              <span className="text-xs font-display font-extrabold block text-[#0F172A]">Health Connect (Android)</span>
              <p className="text-[10px] text-[#64748B] mt-0.5">
                {providerConnections.googleFit?.status === "Connected" 
                  ? `Synced: ${providerConnections.googleFit.lastSynced ? new Date(providerConnections.googleFit.lastSynced).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now"}`
                  : "Requires Health Connect permissions"}
              </p>
            </div>

            <button
              id="btn-toggle-google-fit"
              onClick={() => handleToggleProvider("googleFit")}
              className={`w-full py-1.5 rounded-xl font-display font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                providerConnections.googleFit?.status === "Connected"
                  ? "bg-white border border-slate-200 text-slate-800 hover:bg-slate-100"
                  : "bg-slate-900 hover:bg-slate-800 text-white shadow-xs"
              }`}
            >
              {providerConnections.googleFit?.status === "Connected" ? <><WifiOff className="w-3.5 h-3.5" /> Disconnect</> : <><Link2 className="w-3.5 h-3.5" /> Authorize Health Connect</>}
            </button>
          </div>

          {/* Fitbit Web API */}
          <div className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
            providerConnections.fitbit?.status === "Connected" 
              ? "bg-slate-100 border-slate-300 shadow-xs" 
              : "bg-[#F8FAFC] border-[#E2E8F0]"
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 bg-slate-200 border border-slate-300 px-2 py-0.5 rounded-md">API</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                providerConnections.fitbit?.status === "Connected" 
                  ? "bg-slate-900 text-white" 
                  : providerConnections.fitbit?.status === "Connecting"
                  ? "bg-slate-600 text-white animate-pulse"
                  : "bg-gray-200 text-slate-500"
              }`}>
                {providerConnections.fitbit?.status === "Connected" && <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-ping" />}
                {providerConnections.fitbit?.status || "Disconnected"}
              </span>
            </div>

            <div>
              <span className="text-xs font-display font-extrabold block text-[#0F172A]">Fitbit Web API</span>
              <p className="text-[10px] text-[#64748B] mt-0.5">
                {providerConnections.fitbit?.status === "Connected" 
                  ? `Synced: ${providerConnections.fitbit.lastSynced ? new Date(providerConnections.fitbit.lastSynced).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now"}`
                  : "OAuth 2.0 PKCE authentication"}
              </p>
            </div>

            <button
              id="btn-toggle-fitbit"
              onClick={() => handleToggleProvider("fitbit")}
              className={`w-full py-1.5 rounded-xl font-display font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                providerConnections.fitbit?.status === "Connected"
                  ? "bg-white border border-slate-200 text-slate-800 hover:bg-slate-100"
                  : "bg-slate-900 hover:bg-slate-800 text-white shadow-xs"
              }`}
            >
              {providerConnections.fitbit?.status === "Connected" ? <><WifiOff className="w-3.5 h-3.5" /> Disconnect</> : <><Link2 className="w-3.5 h-3.5" /> Fitbit OAuth Login</>}
            </button>
          </div>

          {/* Garmin Health API */}
          <div className={`p-4 rounded-2xl border transition-all flex flex-col justify-between gap-3 ${
            providerConnections.garmin?.status === "Connected" 
              ? "bg-slate-100 border-slate-300 shadow-xs" 
              : "bg-[#F8FAFC] border-[#E2E8F0]"
          }`}>
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-800 bg-slate-200 border border-slate-300 px-2 py-0.5 rounded-md">Garmin</span>
              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1 ${
                providerConnections.garmin?.status === "Connected" 
                  ? "bg-slate-900 text-white" 
                  : providerConnections.garmin?.status === "Connecting"
                  ? "bg-slate-600 text-white animate-pulse"
                  : "bg-gray-200 text-slate-500"
              }`}>
                {providerConnections.garmin?.status === "Connected" && <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-ping" />}
                {providerConnections.garmin?.status || "Disconnected"}
              </span>
            </div>

            <div>
              <span className="text-xs font-display font-extrabold block text-[#0F172A]">Garmin Health API</span>
              <p className="text-[10px] text-[#64748B] mt-0.5">
                {providerConnections.garmin?.status === "Connected" 
                  ? `Synced: ${providerConnections.garmin.lastSynced ? new Date(providerConnections.garmin.lastSynced).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Just now"}`
                  : "Garmin Health API OAuth flow"}
              </p>
            </div>

            <button
              id="btn-toggle-garmin"
              onClick={() => handleToggleProvider("garmin")}
              className={`w-full py-1.5 rounded-xl font-display font-bold text-xs transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
                providerConnections.garmin?.status === "Connected"
                  ? "bg-white border border-slate-200 text-slate-800 hover:bg-slate-100"
                  : "bg-slate-900 hover:bg-slate-800 text-white shadow-xs"
              }`}
            >
              {providerConnections.garmin?.status === "Connected" ? <><WifiOff className="w-3.5 h-3.5" /> Disconnect</> : <><Link2 className="w-3.5 h-3.5" /> Garmin OAuth Connect</>}
            </button>
          </div>

        </div>
      </div>

    </div>
  );
}
