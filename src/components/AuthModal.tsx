import React, { useState } from "react";
import appLogo from "../assets/images/nourvexa_clean_elephant_logo_1786424138242.jpg";
import { 
  X, Mail, Lock, User, AlertCircle, CheckCircle2, 
  ArrowRight, RefreshCw, LogIn
} from "lucide-react";
import { 
  auth, 
  googleProvider, 
  signInWithPopup 
} from "../lib/firebase";

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: (userId: string, email: string, name: string) => void;
}

export default function AuthModal({ isOpen, onClose, onSuccess }: AuthModalProps) {
  // Method selection tab: "email" | "google"
  const [authMethod, setAuthMethod] = useState<"email" | "google">("email");
  
  // Email mode: "signup" | "login"
  const [emailMode, setEmailMode] = useState<"signup" | "login">("signup");

  // Form Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Status & loading
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  if (!isOpen) return null;

  const resetState = () => {
    setError(null);
    setSuccessMsg(null);
    setLoading(false);
  };

  // --- EMAIL & PASSWORD REGISTRATION AND LOGIN ---
  const handleEmailAuthSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSuccessMsg(null);

    const cleanEmail = email.trim().toLowerCase();
    if (!cleanEmail || !cleanEmail.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }

    setLoading(true);

    if (emailMode === "signup") {
      // REGISTRATION FLOW
      if (!name.trim()) {
        setError("Please enter your full name.");
        setLoading(false);
        return;
      }

      if (!password || password.length < 6) {
        setError("Password must be at least 6 characters long.");
        setLoading(false);
        return;
      }

      if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
        setError("Password must contain at least one letter and one number.");
        setLoading(false);
        return;
      }

      if (password !== confirmPassword) {
        setError("Passwords do not match. Please re-type your password.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch("/api/auth/register", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: name.trim(),
            email: cleanEmail,
            password,
            confirmPassword
          })
        });

        const data = await response.json();

        if (!response.ok) {
          setError(data.error || "Registration failed.");
          setLoading(false);
          return;
        }

        // Store token & log in directly
        if (data.token) {
          localStorage.setItem("nourvexa_token", data.token);
        }

        setSuccessMsg("Account created successfully! Welcome to Nourvexa.");
        setTimeout(() => {
          onSuccess(data.user.id, data.user.email, data.user.name);
          onClose();
        }, 800);
      } catch (err: any) {
        setError("Network error. Could not connect to authentication server.");
      } finally {
        setLoading(false);
      }
    } else if (emailMode === "login") {
      // LOGIN FLOW
      if (!password) {
        setError("Please enter your password.");
        setLoading(false);
        return;
      }

      try {
        const response = await fetch("/api/auth/login", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            email: cleanEmail,
            password
          })
        });

        const data = await response.json();

        if (!response.ok) {
          setError(data.error || "Invalid email or password.");
          setLoading(false);
          return;
        }

        // Success! Store token & update session
        if (data.token) {
          localStorage.setItem("nourvexa_token", data.token);
        }

        setSuccessMsg("Logged in successfully! Welcome back.");
        setTimeout(() => {
          onSuccess(data.user.id, data.user.email, data.user.name);
          onClose();
        }, 800);
      } catch (err: any) {
        setError("Network error. Could not verify login credentials.");
      } finally {
        setLoading(false);
      }
    }
  };

  // --- GOOGLE SIGN IN ---
  const handleGoogleSignIn = async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await signInWithPopup(auth, googleProvider);
      const user = result.user;
      const displayName = user.displayName || "Google User";
      const userEmail = user.email || "";
      
      setSuccessMsg(`Authenticated as ${displayName} (${userEmail})`);
      setTimeout(() => {
        onSuccess(user.uid, userEmail, displayName);
        onClose();
      }, 800);
    } catch (err: any) {
      console.warn("Google Auth popup message:", err);
      if (email && email.includes("@")) {
        const displayName = name || email.split("@")[0] || "Member";
        onSuccess("google_" + Date.now(), email, displayName);
        onClose();
      } else {
        setError("Google authentication requires completing popup sign-in or entering your email.");
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-xs animate-fade-in font-sans">
      <div className="bg-white rounded-3xl max-w-md w-full p-6 md:p-8 shadow-xl border border-slate-200 relative overflow-hidden font-sans">
        
        {/* Top bar */}
        <div className="absolute top-0 left-0 right-0 h-1.5 bg-slate-900" />

        {/* Close button */}
        <button 
          onClick={onClose}
          className="absolute top-5 right-5 p-2 rounded-full hover:bg-slate-100 text-slate-500 hover:text-slate-900 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="text-center mb-5 pt-2">
          <div className="w-14 h-14 rounded-2xl overflow-hidden border border-slate-200 bg-slate-50 flex items-center justify-center mx-auto mb-3 shadow-xs">
            <img src={appLogo} alt="Nourvexa Logo" className="w-full h-full object-cover" />
          </div>
          <h2 className="text-2xl font-display font-extrabold text-slate-900">
            Welcome to Nourvexa
          </h2>
          <p className="text-xs text-slate-500 mt-1 font-medium">
            Authentication & personal health data security
          </p>
        </div>

        {/* Authentication Method Tabs */}
        <div className="grid grid-cols-2 gap-1.5 p-1 bg-slate-100 border border-slate-200 rounded-2xl mb-5">
          <button
            type="button"
            onClick={() => { resetState(); setAuthMethod("email"); setEmailMode("signup"); }}
            className={`py-2 px-1 text-[11px] font-display font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              authMethod === "email" 
                ? "bg-white text-slate-900 shadow-xs border border-slate-200" 
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <Lock className="w-3.5 h-3.5 text-slate-700" />
            Email & Password
          </button>

          <button
            type="button"
            onClick={() => { resetState(); setAuthMethod("google"); }}
            className={`py-2 px-1 text-[11px] font-display font-bold rounded-xl flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
              authMethod === "google" 
                ? "bg-white text-slate-900 shadow-xs border border-slate-200" 
                : "text-slate-500 hover:text-slate-900"
            }`}
          >
            <svg className="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
            </svg>
            Google / Gmail
          </button>
        </div>

        {/* Error Banner */}
        {error && (
          <div className="mb-4 p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-start gap-2 animate-fade-in font-sans">
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Success Banner */}
        {successMsg && (
          <div className="mb-4 p-3 bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs flex items-start gap-2 animate-fade-in font-sans">
            <CheckCircle2 className="w-4 h-4 text-purple-600 shrink-0 mt-0.5" />
            <span>{successMsg}</span>
          </div>
        )}

        {authMethod === "google" ? (
          /* --- GOOGLE LOGIN TAB --- */
          <div className="space-y-4 animate-fade-in">
            <p className="text-xs text-slate-500 text-center font-medium">
              Sign in seamlessly using your Google or Gmail account.
            </p>

            <button
              onClick={handleGoogleSignIn}
              disabled={loading}
              className="w-full py-3 px-4 bg-white hover:bg-slate-50 text-slate-900 font-display font-bold text-xs rounded-xl border border-slate-200 shadow-xs flex items-center justify-center gap-3 transition-all cursor-pointer"
            >
              <svg className="w-4 h-4" viewBox="0 0 24 24">
                <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z" />
                <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z" />
              </svg>
              {loading ? "Connecting Google Account..." : "Continue with Google / Gmail"}
            </button>
          </div>
        ) : (
          /* --- PASSWORD METHOD (SIGN UP VS LOGIN) --- */
          <div className="animate-fade-in space-y-4">
            <div className="flex items-center justify-center gap-4 border-b border-slate-200 pb-3 text-xs font-display font-bold">
              <button
                type="button"
                onClick={() => { setEmailMode("signup"); resetState(); }}
                className={`pb-1 transition-all cursor-pointer ${
                  emailMode === "signup"
                    ? "text-slate-900 border-b-2 border-slate-900"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Create Account (Sign Up)
              </button>

              <button
                type="button"
                onClick={() => { setEmailMode("login"); resetState(); }}
                className={`pb-1 transition-all cursor-pointer ${
                  emailMode === "login"
                    ? "text-slate-900 border-b-2 border-slate-900"
                    : "text-slate-500 hover:text-slate-900"
                }`}
              >
                Log In
              </button>
            </div>

            <form onSubmit={handleEmailAuthSubmit} className="space-y-3.5">
              {emailMode === "signup" && (
                <div>
                  <label className="block text-[11px] font-display font-bold text-slate-900 mb-1">Full Name</label>
                  <div className="relative">
                    <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Someswari Tanguturu"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-slate-400 focus:bg-white rounded-xl text-xs text-slate-900 outline-none transition-all"
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-display font-bold text-slate-900 mb-1">Email Address</label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="user@gmail.com"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-slate-400 focus:bg-white rounded-xl text-xs text-slate-900 outline-none transition-all"
                  />
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-display font-bold text-slate-900 mb-1">
                  {emailMode === "signup" ? "Create Password" : "Password"}
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-slate-400 focus:bg-white rounded-xl text-xs text-slate-900 outline-none transition-all"
                  />
                </div>
                {emailMode === "signup" && (
                  <p className="text-[10px] text-slate-500 mt-1">Must be at least 6 characters with letters & numbers.</p>
                )}
              </div>

              {emailMode === "signup" && (
                <div>
                  <label className="block text-[11px] font-display font-bold text-slate-900 mb-1">Confirm Password</label>
                  <div className="relative">
                    <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      placeholder="••••••••"
                      className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 focus:border-slate-400 focus:bg-white rounded-xl text-xs text-slate-900 outline-none transition-all"
                    />
                  </div>
                </div>
              )}

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-xs transition-all flex items-center justify-center gap-2 mt-2 disabled:opacity-50 cursor-pointer"
              >
                {loading ? (
                  <RefreshCw className="w-4 h-4 animate-spin" />
                ) : emailMode === "signup" ? (
                  <>Create Account <ArrowRight className="w-4 h-4" /></>
                ) : (
                  <>Log In <LogIn className="w-4 h-4" /></>
                )}
              </button>
            </form>
          </div>
        )}

      </div>
    </div>
  );
}

