import React, { useState, useEffect } from "react";
import appLogo from "./assets/images/nourvexa_clean_elephant_logo_1786424138242.jpg";
import { 
  Home, Compass, Scan, Dumbbell, User as UserIcon, Sparkles, Bot, 
  Heart, CloudRain, ShieldCheck, HelpCircle, SunDim, LogIn, LogOut, CheckCircle2
} from "lucide-react";
import { AppTab, HealthState, UserProfileData } from "./types";
import { auth, onAuthStateChanged, signOut } from "./lib/firebase";
import { initializeOrFetchUserProfile, DEFAULT_LIFESTYLE } from "./lib/userDataService";

// Modular tab components
import HomeTab from "./components/HomeTab";
import DiscoverTab from "./components/DiscoverTab";
import ScanTab from "./components/ScanTab";
import FitnessTab from "./components/FitnessTab";
import ProfileTab from "./components/ProfileTab";
import AiCompanion from "./components/AiCompanion";
import AuthModal from "./components/AuthModal";

export default function App() {
  const [currentTab, setCurrentTab] = useState<AppTab>("home");
  
  // Auth state & User Profile
  const [userProfile, setUserProfile] = useState<UserProfileData | null>(() => {
    try {
      const saved = localStorage.getItem("nourvexa_user") || localStorage.getItem("bitebetter_user");
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // App-wide user health state (Fresh initial day state: 0 steps, 0 ml water, 0 calories, 0 weight)
  const [health, setHealth] = useState<HealthState>({
    steps: 0,
    caloriesBurned: 0,
    waterIntakeMl: 0,
    waterTargetMl: 3000,
    sleepHours: 0,
    sleepScore: 0,
    mood: "Balanced",
    heartRate: 72,
    stressLevel: 0,
    weightKg: 0,
    bodyFatPercent: 0,
    activeStreak: 1,
    xp: 0,
    level: 1,
    coins: 0
  });

  // Background Sync Worker: Automatically syncs connected wearable data every 30 seconds
  useEffect(() => {
    let syncTimer: any;
    async function syncWearableData() {
      try {
        const userId = userProfile?.uid || "guest_user";
        const res = await fetch(`/api/health/today?userId=${encodeURIComponent(userId)}`);
        if (res.ok) {
          const data = await res.json();
          if (data && data.today) {
            setHealth(prev => {
              if (data.today.lastUpdated !== prev.lastSyncedAt) {
                return {
                  ...prev,
                  ...data.today,
                  lastSyncedAt: data.today.lastUpdated
                };
              }
              return prev;
            });
          }
        }
      } catch (err) {
        // Silent sync catch
      }
    }

    syncWearableData();
    syncTimer = setInterval(syncWearableData, 30000);
    return () => clearInterval(syncTimer);
  }, [userProfile?.uid]);

  // Listen for Firebase Auth changes
  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (firebaseUser) => {
      if (firebaseUser) {
        try {
          const profile = await initializeOrFetchUserProfile(
            firebaseUser.uid, 
            firebaseUser.email || "", 
            firebaseUser.displayName || "Nourvexa Member"
          );
          setUserProfile(profile);
          localStorage.setItem("nourvexa_user", JSON.stringify(profile));
          if (profile.health) {
            setHealth(profile.health);
          }
        } catch (err) {
          console.warn("Error fetching user profile:", err);
        }
      }
    });
    return () => unsubscribe();
  }, []);

  // Auth Callbacks
  const handleAuthSuccess = async (uid: string, email: string, displayName: string) => {
    try {
      const profile = await initializeOrFetchUserProfile(uid, email, displayName);
      setUserProfile(profile);
      localStorage.setItem("nourvexa_user", JSON.stringify(profile));
      if (profile.health) {
        setHealth(profile.health);
      }
    } catch (err) {
      console.warn("Fallback auth profile creation:", err);
      const fallbackProfile: UserProfileData = {
        uid,
        displayName: displayName || "Nourvexa Member",
        email,
        createdAt: new Date().toISOString(),
        lifestyle: DEFAULT_LIFESTYLE,
        health: health,
        progressLogs: [],
        savedScans: [],
        completedWorkouts: [],
        mealHistory: []
      };
      setUserProfile(fallbackProfile);
      localStorage.setItem("nourvexa_user", JSON.stringify(fallbackProfile));
    }
  };

  const handleLogout = async () => {
    try {
      await signOut(auth);
    } catch (err) {
      console.warn("Logout error:", err);
    }
    setUserProfile(null);
    localStorage.removeItem("nourvexa_user");
    localStorage.removeItem("bitebetter_user");
  };

  // Dynamic Weather Preset (Clean text, no emojis)
  const weatherPresets = [
    "Rainy Monsoon Breeze",
    "Sunny Summer Sunrise",
    "Foggy Winter Morning",
    "Humid Overcast Afternoon"
  ];
  const [currentWeather, setCurrentWeather] = useState(weatherPresets[1]);

  useEffect(() => {
    const rand = weatherPresets[Math.floor(Math.random() * weatherPresets.length)];
    setCurrentWeather(rand);
  }, []);

  // Safe tab contents renderer
  const renderTabContent = () => {
    switch (currentTab) {
      case "home":
        return (
          <HomeTab 
            health={health} 
            setHealth={setHealth} 
            weather={currentWeather} 
            userProfile={userProfile} 
            onOpenAuthModal={() => setIsAuthModalOpen(true)} 
          />
        );
      case "discover":
        return <DiscoverTab health={health} setHealth={setHealth} userProfile={userProfile} setUserProfile={setUserProfile} />;
      case "scan":
        return <ScanTab health={health} setHealth={setHealth} userProfile={userProfile} setUserProfile={setUserProfile} />;
      case "fitness":
        return <FitnessTab health={health} setHealth={setHealth} userProfile={userProfile} setUserProfile={setUserProfile} />;
      case "profile":
        return (
          <ProfileTab 
            health={health} 
            setHealth={setHealth} 
            userProfile={userProfile} 
            setUserProfile={setUserProfile}
            onOpenAuthModal={() => setIsAuthModalOpen(true)} 
            onLogout={handleLogout} 
          />
        );
      default:
        return (
          <HomeTab 
            health={health} 
            setHealth={setHealth} 
            weather={currentWeather} 
            userProfile={userProfile} 
            onOpenAuthModal={() => setIsAuthModalOpen(true)} 
          />
        );
    }
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col max-w-5xl mx-auto relative border-x border-slate-200 shadow-xl font-sans text-slate-900">
      
      {/* Upper Brand Header */}
      <header className="px-5 py-3.5 bg-white border-b border-slate-200 flex items-center justify-between sticky top-0 z-40 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center shrink-0 shadow-xs">
            <img src={appLogo} alt="Nourvexa Logo" className="w-full h-full object-cover" />
          </div>
          <div>
            <h1 className="text-lg font-display font-extrabold text-slate-900 flex items-center gap-2">
              Nourvexa <span className="text-[9px] bg-slate-100 text-slate-700 font-bold px-2.5 py-0.5 rounded-full tracking-wider border border-slate-200">SMART HEALTH APP</span>
            </h1>
            <p className="text-[11px] text-slate-500 tracking-tight font-medium">Mindful Nutrition & Health Ecosystem</p>
          </div>
        </div>

        {/* Auth Profile Button / Indicator */}
        <div className="flex items-center gap-2.5">
          {userProfile ? (
            <div className="flex items-center gap-2">
              <div className="text-right hidden sm:block">
                <p className="text-xs font-display font-bold text-slate-900">{userProfile.displayName}</p>
                <span className="text-[9px] text-slate-500 font-bold block">● Account Synced</span>
              </div>
              <button
                onClick={() => setCurrentTab("profile")}
                className="w-9 h-9 rounded-xl bg-slate-100 border border-slate-200 text-slate-800 flex items-center justify-center font-display font-bold text-sm shadow-xs hover:bg-slate-200 transition-all cursor-pointer"
                title="View Profile"
              >
                {userProfile.displayName.charAt(0).toUpperCase()}
              </button>
            </div>
          ) : (
            <button
              onClick={() => setIsAuthModalOpen(true)}
              className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
            >
              <LogIn className="w-3.5 h-3.5" /> Sign In / Sign Up
            </button>
          )}
        </div>
      </header>

      {/* Main Tab Area */}
      <main className="flex-1 p-4 md:p-6 pb-24">
        {renderTabContent()}
      </main>

      {/* Embedded Global Empathetic AI Floating Assistant */}
      <AiCompanion currentMood={health.mood} health={health} userProfile={userProfile} />

      {/* Navigation Header Alert Notice */}
      <div className="fixed bottom-18 left-1/2 -translate-x-1/2 bg-white/95 backdrop-blur-md border border-slate-200 py-1.5 px-4 rounded-full shadow-md text-[10px] text-slate-500 flex items-center gap-1.5 z-40 select-none pointer-events-none hidden md:flex font-sans">
        <ShieldCheck className="w-3.5 h-3.5 text-slate-700" /> Nourvexa Health • AI Vision & Biomarker Engine
      </div>

      {/* Bottom Sticky Tab Bar */}
      <nav className="fixed bottom-0 left-0 right-0 max-w-5xl mx-auto bg-white border-t border-slate-200 py-2 px-4 flex justify-around items-center z-40 rounded-t-2xl shadow-lg">
        
        {/* Home tab button */}
        <button
          id="btn-tab-home"
          onClick={() => setCurrentTab("home")}
          className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-xl transition-all cursor-pointer ${
            currentTab === "home" 
              ? "bg-slate-900 text-white font-bold shadow-xs" 
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <Home className="w-5 h-5" />
          <span className="text-[10px] font-display font-semibold mt-1">Home</span>
        </button>

        {/* Discover tab button */}
        <button
          id="btn-tab-discover"
          onClick={() => setCurrentTab("discover")}
          className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-xl transition-all cursor-pointer ${
            currentTab === "discover" 
              ? "bg-slate-900 text-white font-bold shadow-xs" 
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <Compass className="w-5 h-5" />
          <span className="text-[10px] font-display font-semibold mt-1">Discover</span>
        </button>

        {/* Scan tab button */}
        <button
          id="btn-tab-scan"
          onClick={() => setCurrentTab("scan")}
          className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-xl transition-all cursor-pointer ${
            currentTab === "scan" 
              ? "bg-slate-900 text-white font-bold shadow-xs" 
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <Scan className="w-5 h-5" />
          <span className="text-[10px] font-display font-semibold mt-1">Scanner</span>
        </button>

        {/* Fitness tab button */}
        <button
          id="btn-tab-fitness"
          onClick={() => setCurrentTab("fitness")}
          className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-xl transition-all cursor-pointer ${
            currentTab === "fitness" 
              ? "bg-slate-900 text-white font-bold shadow-xs" 
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <Dumbbell className="w-5 h-5" />
          <span className="text-[10px] font-display font-semibold mt-1">Fitness</span>
        </button>

        {/* Profile tab button */}
        <button
          id="btn-tab-profile"
          onClick={() => setCurrentTab("profile")}
          className={`flex flex-col items-center justify-center py-1.5 px-4 rounded-xl transition-all cursor-pointer ${
            currentTab === "profile" 
              ? "bg-slate-900 text-white font-bold shadow-xs" 
              : "text-slate-500 hover:text-slate-900"
          }`}
        >
          <UserIcon className="w-5 h-5" />
          <span className="text-[10px] font-display font-semibold mt-1">Profile</span>
        </button>

      </nav>

      {/* Authentication Modal */}
      <AuthModal 
        isOpen={isAuthModalOpen} 
        onClose={() => setIsAuthModalOpen(false)} 
        onSuccess={handleAuthSuccess} 
      />

    </div>
  );
}

