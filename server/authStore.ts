import fs from "fs";
import path from "path";

export interface UserRecord {
  id: string;
  name: string;
  email: string;
  password_hash: string;
  created_at: string;
  verified_status: boolean;
}

export interface OtpRecord {
  id: string;
  user_email: string;
  otp_code: string;
  expiry_time: number; // Timestamp in ms
  created_at: number; // Timestamp in ms
  used: boolean;
  attempts: number;
}

const DATA_DIR = path.join(process.cwd(), "data");
const USERS_FILE = path.join(DATA_DIR, "users.json");
const OTPS_FILE = path.join(DATA_DIR, "otps.json");

// Ensure data folder exists
if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (err) {
    console.warn("Could not create data folder:", err);
  }
}

// In-Memory state backed by file storage
let users: UserRecord[] = [];
let otps: OtpRecord[] = [];

// Load from JSON file if exists
function loadData() {
  try {
    if (fs.existsSync(USERS_FILE)) {
      const data = fs.readFileSync(USERS_FILE, "utf-8");
      users = JSON.parse(data);
    }
    if (fs.existsSync(OTPS_FILE)) {
      const data = fs.readFileSync(OTPS_FILE, "utf-8");
      otps = JSON.parse(data);
    }
  } catch (err) {
    console.warn("Error loading persistent auth store:", err);
  }
}

function saveUsers() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(USERS_FILE, JSON.stringify(users, null, 2), "utf-8");
  } catch (err) {
    console.warn("Error saving users to disk:", err);
  }
}

function saveOtps() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(OTPS_FILE, JSON.stringify(otps, null, 2), "utf-8");
  } catch (err) {
    console.warn("Error saving otps to disk:", err);
  }
}

// Initial load
loadData();

// --- USER QUERIES ---
export function findUserByEmail(email: string): UserRecord | undefined {
  const normalized = email.trim().toLowerCase();
  return users.find((u) => u.email.toLowerCase() === normalized);
}

export function findUserById(id: string): UserRecord | undefined {
  return users.find((u) => u.id === id);
}

export function createUser(data: { name: string; email: string; passwordHash: string; verified?: boolean }): UserRecord {
  const normalizedEmail = data.email.trim().toLowerCase();
  
  if (findUserByEmail(normalizedEmail)) {
    throw new Error("Email is already registered");
  }

  const newUser: UserRecord = {
    id: "usr_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    name: data.name.trim(),
    email: normalizedEmail,
    password_hash: data.passwordHash,
    created_at: new Date().toISOString(),
    verified_status: data.verified ?? false
  };

  users.push(newUser);
  saveUsers();
  return newUser;
}

export function updateUserVerified(email: string, status: boolean): boolean {
  const normalized = email.trim().toLowerCase();
  const user = users.find((u) => u.email.toLowerCase() === normalized);
  if (user) {
    user.verified_status = status;
    saveUsers();
    return true;
  }
  return false;
}

// --- OTP QUERIES ---
export function createOtp(email: string, otpCode: string): OtpRecord {
  const normalizedEmail = email.trim().toLowerCase();
  const now = Date.now();
  const expiryTime = now + 5 * 60 * 1000; // 5 Minutes Expiry

  // Invalidate any existing unused OTPs for this email
  otps.forEach((o) => {
    if (o.user_email.toLowerCase() === normalizedEmail && !o.used) {
      o.used = true;
    }
  });

  const newOtp: OtpRecord = {
    id: "otp_" + Date.now() + "_" + Math.floor(Math.random() * 1000),
    user_email: normalizedEmail,
    otp_code: otpCode,
    expiry_time: expiryTime,
    created_at: now,
    used: false,
    attempts: 0
  };

  otps.push(newOtp);
  saveOtps();
  return newOtp;
}

export function getLatestOtp(email: string): OtpRecord | undefined {
  const normalizedEmail = email.trim().toLowerCase();
  // Filter for this email, sort descending by created_at
  const list = otps
    .filter((o) => o.user_email.toLowerCase() === normalizedEmail)
    .sort((a, b) => b.created_at - a.created_at);
  return list[0];
}

export function markOtpUsed(id: string): void {
  const record = otps.find((o) => o.id === id);
  if (record) {
    record.used = true;
    saveOtps();
  }
}

export function incrementOtpAttempts(id: string): number {
  const record = otps.find((o) => o.id === id);
  if (record) {
    record.attempts = (record.attempts || 0) + 1;
    saveOtps();
    return record.attempts;
  }
  return 0;
}

export function getLastOtpRequestTime(email: string): number {
  const record = getLatestOtp(email);
  return record ? record.created_at : 0;
}
