import { db, doc, getDoc, setDoc, updateDoc, onSnapshot } from "./firebase";
import { UserProfileData, HealthState, LifestyleGoal, DailyProgressLog, FoodReport } from "../types";

export const DEFAULT_LIFESTYLE: LifestyleGoal = {
  goal: "Metabolic Balance",
  dietaryPref: "Balanced",
  activityLevel: "Moderate",
  targetWaterMl: 3000,
  targetCalories: 2000,
  targetSteps: 8000
};

export const DEFAULT_HEALTH: HealthState = {
  steps: 0,
  caloriesBurned: 0,
  waterIntakeMl: 0,
  waterTargetMl: 3000,
  sleepHours: 0,
  sleepScore: 0,
  mood: "Happy",
  heartRate: 72,
  stressLevel: 0,
  weightKg: 0,
  bodyFatPercent: 0,
  activeStreak: 1,
  xp: 0,
  level: 1,
  coins: 0
};

export const INITIAL_PROGRESS_LOGS: DailyProgressLog[] = [];

/**
 * Save user profile to both LocalStorage and Firestore
 */
export function saveUserProfile(profile: UserProfileData) {
  try {
    localStorage.setItem("bitebetter_user", JSON.stringify(profile));
  } catch (err) {
    console.warn("localStorage save error:", err);
  }
  if (profile && profile.uid) {
    const userRef = doc(db, "users", profile.uid);
    setDoc(userRef, profile, { merge: true }).catch(err => {
      console.warn("Firestore sync error:", err);
    });
  }
}

/**
 * Initialize or fetch user profile from Firestore
 */
export async function initializeOrFetchUserProfile(
  uid: string,
  email: string,
  displayName: string
): Promise<UserProfileData> {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);

  if (snap.exists()) {
    return snap.data() as UserProfileData;
  } else {
    // Create new isolated document for this user
    const newProfile: UserProfileData = {
      uid,
      displayName: displayName || "BiteBetter Member",
      email: email || "",
      createdAt: new Date().toISOString(),
      lifestyle: DEFAULT_LIFESTYLE,
      health: DEFAULT_HEALTH,
      progressLogs: INITIAL_PROGRESS_LOGS,
      savedScans: [],
      completedWorkouts: []
    };

    await setDoc(userRef, newProfile);
    return newProfile;
  }
}

/**
 * Subscribe to real-time updates for user profile
 */
export function subscribeToUserProfile(
  uid: string,
  onUpdate: (data: UserProfileData) => void
) {
  const userRef = doc(db, "users", uid);
  return onSnapshot(userRef, (docSnap) => {
    if (docSnap.exists()) {
      onUpdate(docSnap.data() as UserProfileData);
    }
  });
}

/**
 * Update Health state in Firestore
 */
export async function updateFirestoreHealthState(
  uid: string,
  newHealth: HealthState
) {
  const userRef = doc(db, "users", uid);
  await updateDoc(userRef, { health: newHealth });
}

/**
 * Update Lifestyle goals in Firestore
 */
export async function updateFirestoreLifestyleGoals(
  uid: string,
  newLifestyle: LifestyleGoal
) {
  const userRef = doc(db, "users", uid);
  await updateDoc(userRef, { lifestyle: newLifestyle });
}

/**
 * Record daily progress entry in Firestore
 */
export async function recordDailyProgress(
  uid: string,
  entry: DailyProgressLog
) {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) return;

  const currentData = snap.data() as UserProfileData;
  const existingLogs = currentData.progressLogs || [];
  
  // Replace if date exists, else append
  const index = existingLogs.findIndex(l => l.date === entry.date);
  let updatedLogs = [...existingLogs];
  if (index >= 0) {
    updatedLogs[index] = entry;
  } else {
    updatedLogs.push(entry);
  }

  await updateDoc(userRef, { progressLogs: updatedLogs });
}

/**
 * Save a food scan report to user profile
 */
export async function saveFoodScanToProfile(
  uid: string,
  foodReport: FoodReport
) {
  const userRef = doc(db, "users", uid);
  const snap = await getDoc(userRef);
  if (!snap.exists()) return;

  const currentData = snap.data() as UserProfileData;
  const currentScans = currentData.savedScans || [];
  const updatedScans = [foodReport, ...currentScans.slice(0, 19)]; // keep latest 20

  await updateDoc(userRef, { savedScans: updatedScans });
}
