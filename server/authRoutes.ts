import express, { Request, Response } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { 
  findUserByEmail, 
  findUserById, 
  createUser, 
  updateUserVerified, 
  createOtp, 
  getLatestOtp, 
  markOtpUsed, 
  incrementOtpAttempts, 
  getLastOtpRequestTime 
} from "./authStore";
import { sendOtpEmail } from "./mailer";

const router = express.Router();
const JWT_SECRET = process.env.JWT_SECRET || "bitebetter_super_secret_jwt_key_2026";

// Helpers
function validateEmail(email: string): boolean {
  const re = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return re.test(email.trim());
}

function validatePasswordStrength(password: string): { valid: boolean; message?: string } {
  if (password.length < 6) {
    return { valid: false, message: "Password must be at least 6 characters long." };
  }
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
    return { valid: false, message: "Password must contain at least one letter and one number." };
  }
  return { valid: true };
}

// 1. REGISTER USER
router.post("/register", async (req: Request, res: Response) => {
  try {
    const { name, email, password, confirmPassword } = req.body;

    if (!name || !name.trim()) {
      return res.status(400).json({ error: "Full Name is required." });
    }

    if (!email || !validateEmail(email)) {
      return res.status(400).json({ error: "Please provide a valid email address." });
    }

    if (!password) {
      return res.status(400).json({ error: "Password is required." });
    }

    const strengthCheck = validatePasswordStrength(password);
    if (!strengthCheck.valid) {
      return res.status(400).json({ error: strengthCheck.message });
    }

    if (confirmPassword !== undefined && password !== confirmPassword) {
      return res.status(400).json({ error: "Passwords do not match." });
    }

    // Duplicate email check
    const existingUser = findUserByEmail(email);
    if (existingUser) {
      return res.status(400).json({ error: "Email address is already registered. Please log in instead." });
    }

    // Secure password hashing
    const passwordHash = await bcrypt.hash(password, 10);

    // Save user with verified status directly
    const newUser = createUser({
      name: name.trim(),
      email: email.trim(),
      passwordHash,
      verified: true
    });

    // Generate JWT token
    const token = jwt.sign(
      { userId: newUser.id, email: newUser.email, name: newUser.name },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.status(201).json({
      success: true,
      message: "Account created successfully!",
      token,
      user: {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        verified_status: true,
        created_at: newUser.created_at
      }
    });
  } catch (error: any) {
    console.error("Register Endpoint Error:", error);
    return res.status(500).json({ error: "Registration failed. Please try again." });
  }
});

// 2. LOGIN SYSTEM
router.post("/login", async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ error: "Please enter both email and password." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = findUserByEmail(normalizedEmail);

    // If email doesn't exist -> strict failed login
    if (!user) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    // Compare entered password with hashed password
    const isPasswordCorrect = await bcrypt.compare(password, user.password_hash);
    if (!isPasswordCorrect) {
      return res.status(401).json({ error: "Invalid email or password." });
    }

    // Automatically verify user if not verified
    if (!user.verified_status) {
      updateUserVerified(user.id, true);
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, name: user.name },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      success: true,
      message: "Logged in successfully!",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        verified_status: true,
        created_at: user.created_at
      }
    });
  } catch (error: any) {
    console.error("Login Endpoint Error:", error);
    return res.status(500).json({ error: "Login failed. Please try again." });
  }
});

// 3. SEND OTP CODE
router.post("/send-otp", async (req: Request, res: Response) => {
  try {
    const { email } = req.body;

    if (!email || !validateEmail(email)) {
      return res.status(400).json({ error: "Please enter a valid email address." });
    }

    const normalizedEmail = email.trim().toLowerCase();

    // Rate Limiting: 60-second cooldown
    const lastRequest = getLastOtpRequestTime(normalizedEmail);
    const timeSinceLast = Date.now() - lastRequest;
    if (timeSinceLast < 60000) {
      const waitSeconds = Math.ceil((60000 - timeSinceLast) / 1000);
      return res.status(429).json({
        error: `Please wait ${waitSeconds} seconds before requesting another OTP code.`
      });
    }

    const otpCode = Math.floor(100000 + Math.random() * 900000).toString();
    createOtp(normalizedEmail, otpCode);

    const user = findUserByEmail(normalizedEmail);
    await sendOtpEmail(normalizedEmail, otpCode, user?.name);

    return res.json({
      success: true,
      message: `A 6-digit OTP verification code has been sent to ${normalizedEmail}`,
      cooldownSeconds: 60,
      devOtp: otpCode
    });
  } catch (error: any) {
    console.error("Send OTP Error:", error);
    return res.status(500).json({ error: "Failed to send OTP code. Please try again." });
  }
});

// 4. VERIFY OTP CODE
router.post("/verify-otp", async (req: Request, res: Response) => {
  try {
    const { email, otp } = req.body;

    if (!email || !otp) {
      return res.status(400).json({ error: "Email and OTP code are required." });
    }

    const normalizedEmail = email.trim().toLowerCase();
    const cleanOtp = otp.toString().trim();

    const latestOtp = getLatestOtp(normalizedEmail);

    if (!latestOtp || latestOtp.used) {
      return res.status(400).json({ error: "No active OTP found for this email. Please request a new OTP code." });
    }

    // Check expiry (5 minutes)
    if (Date.now() > latestOtp.expiry_time) {
      markOtpUsed(latestOtp.id);
      return res.status(400).json({ error: "OTP verification code has expired (valid for 5 minutes). Please request a new code." });
    }

    // Check max attempts (3 failed attempts)
    if (latestOtp.attempts >= 3) {
      markOtpUsed(latestOtp.id);
      return res.status(400).json({ error: "Too many failed attempts. This OTP code has been invalidated. Please request a new code." });
    }

    // Check OTP match
    if (latestOtp.otp_code !== cleanOtp) {
      const remainingAttempts = 3 - incrementOtpAttempts(latestOtp.id);
      return res.status(400).json({ 
        error: `Invalid OTP code. ${remainingAttempts > 0 ? `${remainingAttempts} attempt(s) remaining.` : 'Code invalidated.'}` 
      });
    }

    // Mark OTP as used (prevent reuse)
    markOtpUsed(latestOtp.id);

    // Ensure user exists or create verified user account if registering via OTP
    let user = findUserByEmail(normalizedEmail);
    if (user) {
      updateUserVerified(normalizedEmail, true);
      user.verified_status = true;
    } else {
      // Auto-create user if OTP-first registration
      const defaultName = normalizedEmail.split("@")[0] || "BiteBetter Member";
      const randomPasswordHash = await bcrypt.hash("AuthOtp_" + Date.now(), 10);
      user = createUser({
        name: defaultName,
        email: normalizedEmail,
        passwordHash: randomPasswordHash,
        verified: true
      });
    }

    // Generate JWT token
    const token = jwt.sign(
      { userId: user.id, email: user.email, name: user.name },
      JWT_SECRET,
      { expiresIn: "7d" }
    );

    return res.json({
      success: true,
      message: "Email verified successfully! Welcome to BiteBetter.",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        verified_status: true
      }
    });
  } catch (error: any) {
    console.error("Verify OTP Error:", error);
    return res.status(500).json({ error: "OTP verification failed. Please try again." });
  }
});

// 5. GET CURRENT USER PROFILE
router.get("/me", (req: Request, res: Response) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      return res.status(401).json({ error: "Unauthorized access token missing." });
    }

    const token = authHeader.substring(7);
    const decoded: any = jwt.verify(token, JWT_SECRET);

    const user = findUserById(decoded.userId);
    if (!user) {
      return res.status(404).json({ error: "User account not found." });
    }

    return res.json({
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        verified_status: user.verified_status,
        created_at: user.created_at
      }
    });
  } catch (error: any) {
    return res.status(401).json({ error: "Invalid or expired session token." });
  }
});

export default router;
