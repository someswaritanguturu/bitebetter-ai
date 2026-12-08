import React, { useState, useRef, useEffect } from "react";
import { 
  Scan, Camera, FileText, Sparkles, ShieldCheck, ShieldAlert, Zap, 
  RotateCcw, Flame, Activity, Clock, ThumbsUp, Heart, Dumbbell, PlusCircle, CheckCircle2,
  Upload, Video, XCircle, RefreshCw, Image as ImageIcon
} from "lucide-react";
import { FoodReport, HealthState, UserProfileData } from "../types";
import { saveUserProfile } from "../lib/userDataService";

interface ScanTabProps {
  health?: HealthState;
  setHealth?: React.Dispatch<React.SetStateAction<HealthState>>;
  userProfile?: UserProfileData | null;
  setUserProfile?: React.Dispatch<React.SetStateAction<UserProfileData | null>>;
}

export default function ScanTab({ health, setHealth, userProfile, setUserProfile }: ScanTabProps) {
  const [foodName, setFoodName] = useState("Avocado Toast");
  const [customInput, setCustomInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [report, setReport] = useState<FoodReport | null>(null);
  const [loggedToast, setLoggedToast] = useState(false);

  // Barcode Scanner State
  const [barcodeResult, setBarcodeResult] = useState<any | null>(null);
  const [loadingBarcode, setLoadingBarcode] = useState(false);

  // Real Camera & Image Upload State
  const [isCameraActive, setIsCameraActive] = useState(false);
  const [cameraStream, setCameraStream] = useState<MediaStream | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [capturedImage, setCapturedImage] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Cleanup camera stream on unmount
  useEffect(() => {
    return () => {
      if (cameraStream) {
        cameraStream.getTracks().forEach(track => track.stop());
      }
    };
  }, [cameraStream]);

  // Start device camera
  const handleStartCamera = async () => {
    setCameraError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment", width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play();
      }
      setCameraStream(stream);
      setIsCameraActive(true);
    } catch (err: any) {
      console.error("Camera access error:", err);
      setCameraError("Camera permission denied or unavailable on this device. You can upload a photo file below.");
      setIsCameraActive(false);
    }
  };

  // Stop device camera
  const handleStopCamera = () => {
    if (cameraStream) {
      cameraStream.getTracks().forEach(track => track.stop());
      setCameraStream(null);
    }
    setIsCameraActive(false);
  };

  // Capture frame from live video feed
  const handleCapturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;
    const video = videoRef.current;
    const canvas = canvasRef.current;
    canvas.width = video.videoWidth || 640;
    canvas.height = video.videoHeight || 480;
    const ctx = canvas.getContext("2d");
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
      setCapturedImage(dataUrl);
      handleStopCamera();
      analyzeImage(dataUrl, "Captured Meal Photo");
    }
  };

  // Handle uploaded photo file
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (dataUrl) {
        setCapturedImage(dataUrl);
        handleStopCamera();
        analyzeImage(dataUrl, file.name.replace(/\.[^/.]+$/, ""));
      }
    };
    reader.readAsDataURL(file);
  };

  // Analyze captured or uploaded image
  const analyzeImage = async (dataUrl: string, nameHint: string) => {
    setLoading(true);
    setBarcodeResult(null);
    setReport(null);
    setFoodName(nameHint);
    try {
      const response = await fetch("/api/scan-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foodName: nameHint, imageBase64: dataUrl })
      });
      const data = await response.json();
      setReport(data.report);
    } catch (error) {
      console.error("Image analysis failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handleClearCapturedImage = () => {
    setCapturedImage(null);
    setReport(null);
    setBarcodeResult(null);
  };

  const handleLogMeal = (calories: number, name: string) => {
    if (setHealth) {
      setHealth(prev => ({
        ...prev,
        caloriesIntake: (prev.caloriesIntake || 0) + calories,
        xp: prev.xp + 15,
        coins: prev.coins + 5
      }));
    }

    if (userProfile && setUserProfile && report) {
      const updatedScans = [report, ...(userProfile.savedScans || []).filter(s => s.foodName !== report.foodName)].slice(0, 15);
      const updatedProfile: UserProfileData = {
        ...userProfile,
        savedScans: updatedScans,
        mealHistory: [
          { id: Date.now().toString(), name, calories, timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) },
          ...(userProfile.mealHistory || [])
        ],
        health: {
          ...(userProfile.health || health!),
          caloriesIntake: ((userProfile.health?.caloriesIntake || health?.caloriesIntake || 0) + calories),
          xp: (userProfile.health?.xp || 0) + 15,
          coins: (userProfile.health?.coins || 0) + 5
        }
      };
      setUserProfile(updatedProfile);
      saveUserProfile(updatedProfile);
    }

    setLoggedToast(true);
    setTimeout(() => setLoggedToast(false), 3500);
  };

  // Pre-loaded food presets
  const presets = [
    { name: "Avocado Toast", val: "avocado toast" },
    { name: "Neapolitan Pizza", val: "pizza" },
    { name: "Green Salad", val: "salad" },
    { name: "Cheeseburger", val: "cheeseburger" }
  ];

  const presetsBarcode = [
    { name: "Organic Roasted Almonds (UPC: 890123)", type: "clean" },
    { name: "Sugar-free Diet Cola Soda (UPC: 890456)", type: "processed" },
    { name: "Gluten-free Protein Bar (UPC: 890789)", type: "mixed" }
  ];

  const triggerScan = async (nameToScan: string) => {
    setLoading(true);
    setBarcodeResult(null);
    setCapturedImage(null);
    try {
      const response = await fetch("/api/scan-food", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ foodName: nameToScan })
      });
      const data = await response.json();
      setReport(data.report);
    } catch (error) {
      console.error("Scan failed", error);
    } finally {
      setLoading(false);
    }
  };

  const triggerBarcodeScan = (type: string) => {
    setLoadingBarcode(true);
    setReport(null);
    setCapturedImage(null);
    setTimeout(() => {
      setLoadingBarcode(false);
      if (type === "clean") {
        setBarcodeResult({
          productName: "Crisp Organic Roasted Almonds",
          ingredients: "Organic Whole California Almonds, Rock Sea Salt, Cold-pressed Avocado Oil",
          healthScore: 92,
          ultraProcessedRating: "Minimal Processing",
          additives: ["None"],
          cleanerAlternatives: "Already exceptional choice! Pair with light green tea.",
          warning: "No artificial colors or industrial preservatives detected. Excellent whole fat fuel."
        });
      } else if (type === "processed") {
        setBarcodeResult({
          productName: "Industrial Diet Caramel Cola",
          ingredients: "Carbonated water, Caramel Color IV, Aspartame, Phosphoric Acid, Potassium Benzoate, Caffeine",
          healthScore: 24,
          ultraProcessedRating: "Ultra-Processed (NOVA 4)",
          additives: ["Aspartame (E951)", "Caramel Color IV (E150d)", "Phosphoric Acid (E338)"],
          cleanerAlternatives: "Lemon Hibiscus Iced Tea, Sparkling water with freshly squeezed lime slices",
          warning: "Contains phosphoric acid which limits calcium absorption and caramel color."
        });
      } else {
        setBarcodeResult({
          productName: "Gluten-Free Chocolate Chunk Fudge Protein Bar",
          ingredients: "Soy Protein Isolate, Maltitol syrup, Palm Kernel Oil, Glycerin, Artificial Chocolate Flavor, Sucralose",
          healthScore: 52,
          ultraProcessedRating: "Moderately Processed (NOVA 3)",
          additives: ["Maltitol (sweetener)", "Sucralose (sweetener)", "Glycerin"],
          cleanerAlternatives: "Homemade Oats Dates energy spheres, or raw walnuts with cacao",
          warning: "Sugar alcohols (Maltitol) might trigger slight abdominal bloating in sensitive digestive systems."
        });
      }
    }, 800);
  };

  const getScoreColor = (score: number) => {
    if (score >= 80) return "text-slate-900 border-slate-300 bg-slate-50";
    if (score >= 50) return "text-amber-800 border-amber-200 bg-amber-50";
    return "text-rose-800 border-rose-200 bg-rose-50";
  };

  return (
    <div className="space-y-8 pb-20 animate-fade-in font-sans text-slate-900">
      <canvas ref={canvasRef} className="hidden" />

      {/* Header Banner */}
      <div className="bg-white border border-slate-200 p-6 rounded-2xl flex flex-col md:flex-row items-center justify-between gap-6 shadow-xs">
        <div className="space-y-1.5 text-left">
          <span className="text-[10px] bg-slate-100 border border-slate-200 text-slate-800 font-bold px-3 py-1 rounded-full font-display tracking-wider">
            GEMINI VISION API ACTIVE
          </span>
          <h2 className="text-2xl font-extrabold font-display text-slate-900">
            Nourvexa Smart Food & Ingredient Scanner
          </h2>
          <p className="text-xs text-slate-500 leading-relaxed max-w-lg font-sans font-medium">
            Point your camera at real food, snap or upload a meal photo, or scan barcodes. Nourvexa analyzes metabolic impact and clean alternatives.
          </p>
        </div>

        {/* Camera Scanner icon holder */}
        <div className="w-16 h-16 rounded-2xl bg-slate-50 border border-slate-200 flex items-center justify-center shrink-0 shadow-xs">
          <Camera className="w-8 h-8 text-slate-800" />
        </div>
      </div>

      {/* Grid of options */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        
        {/* Left Control Panel: Camera, File Upload, Text Query, Barcode */}
        <div className="lg:col-span-5 bg-white p-6 rounded-2xl shadow-xs border border-slate-200 space-y-6">
          
          {/* CAMERA SCANNER SECTION */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-slate-900 text-base flex items-center gap-2">
                  <Camera className="w-4.5 h-4.5 text-slate-800" /> Live Camera Scanner
                </h3>
                <p className="text-xs text-slate-500">Scan food directly using your device camera</p>
              </div>
            </div>

            {/* Live Camera Viewframe */}
            {isCameraActive ? (
              <div className="relative rounded-2xl overflow-hidden bg-black border border-slate-800 shadow-md aspect-video flex items-center justify-center">
                <video 
                  ref={videoRef} 
                  autoPlay 
                  playsInline 
                  muted 
                  className="w-full h-full object-cover" 
                />
                
                {/* Viewfinder Scanning Grid Overlay */}
                <div className="absolute inset-4 border-2 border-dashed border-white/60 rounded-xl pointer-events-none flex items-center justify-center">
                  <div className="w-full h-0.5 bg-slate-300/80 animate-pulse shadow-sm" />
                </div>

                {/* Control Actions on Video */}
                <div className="absolute bottom-3 left-0 right-0 flex items-center justify-center gap-3 px-4">
                  <button
                    id="btn-capture-photo"
                    onClick={handleCapturePhoto}
                    className="px-5 py-2 bg-slate-900 hover:bg-slate-800 text-white font-display font-bold text-xs rounded-xl shadow-lg flex items-center gap-2 bouncy-hover"
                  >
                    <Camera className="w-4 h-4" /> Snap & Analyze
                  </button>

                  <button
                    id="btn-stop-camera"
                    onClick={handleStopCamera}
                    className="p-2 bg-black/60 hover:bg-black/80 text-white rounded-xl backdrop-blur-xs transition-colors"
                    title="Close Camera"
                  >
                    <XCircle className="w-5 h-5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5">
                <button
                  id="btn-start-camera"
                  onClick={handleStartCamera}
                  className="p-3.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-display font-bold text-xs flex flex-col items-center justify-center gap-1.5 transition-all shadow-xs bouncy-hover cursor-pointer"
                >
                  <Video className="w-5 h-5 text-slate-200" />
                  <span>Open Camera</span>
                </button>

                <button
                  id="btn-trigger-upload"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-3.5 bg-slate-100 border border-slate-200 hover:bg-slate-200 text-slate-800 rounded-xl font-display font-bold text-xs flex flex-col items-center justify-center gap-1.5 transition-all cursor-pointer"
                >
                  <Upload className="w-5 h-5 text-slate-700" />
                  <span>Upload Image</span>
                </button>

                <input 
                  type="file" 
                  ref={fileInputRef} 
                  onChange={handleFileUpload} 
                  accept="image/*" 
                  className="hidden" 
                />
              </div>
            )}

            {cameraError && (
              <div className="p-3 bg-slate-100 border border-slate-200 text-slate-800 rounded-xl text-xs flex items-center gap-2 font-medium">
                <ShieldAlert className="w-4 h-4 text-slate-600 shrink-0" />
                {cameraError}
              </div>
            )}
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-3">
            <div>
              <h3 className="font-display font-bold text-slate-900 text-sm">Or Select Standard Food Presets</h3>
              <p className="text-xs text-slate-500">Instant metabolic reports for baseline meals</p>
            </div>

            <div className="grid grid-cols-2 gap-2">
              {presets.map((p) => (
                <button
                  key={p.val}
                  onClick={() => {
                    setFoodName(p.val);
                    triggerScan(p.val);
                  }}
                  className={`p-3 rounded-xl text-xs font-display font-bold text-center border cursor-pointer transition-all ${
                    foodName === p.val && !capturedImage
                      ? "border-slate-900 bg-slate-900 text-white shadow-xs" 
                      : "border-slate-200 bg-slate-50 text-slate-800 hover:bg-slate-100"
                  }`}
                >
                  {p.name}
                </button>
              ))}
            </div>
          </div>

          <div className="border-t border-slate-200 pt-4 space-y-2">
            <span className="text-[10px] font-display text-slate-400 uppercase tracking-wider font-bold block">Type Custom Meal Name</span>
            <div className="flex gap-1.5">
              <input
                id="food-input-text"
                type="text"
                value={customInput}
                onChange={(e) => setCustomInput(e.target.value)}
                placeholder="e.g. Greek yogurt with blueberry"
                className="flex-1 bg-slate-50 border border-slate-200 outline-none focus:border-slate-400 px-3.5 py-2 rounded-xl text-xs text-slate-900 font-medium"
              />
              <button
                id="btn-scan-custom"
                onClick={() => {
                  if (customInput.trim()) {
                    setFoodName(customInput);
                    triggerScan(customInput);
                  }
                }}
                className="p-2.5 bg-slate-900 text-white rounded-xl hover:bg-slate-800 transition-all cursor-pointer shadow-xs"
              >
                <Scan className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Barcode Simulator Panel */}
          <div className="border-t border-slate-200 pt-4 space-y-2">
            <div>
              <h4 className="font-display font-bold text-sm text-slate-900">Packaged Barcode Scanner</h4>
              <p className="text-[10px] text-slate-500">Scan packaged items for additive detection</p>
            </div>
            
            <div className="flex flex-col gap-1.5 pt-1">
              {presetsBarcode.map((item, idx) => (
                <button
                  key={idx}
                  onClick={() => triggerBarcodeScan(item.type)}
                  className="w-full py-2.5 px-3 text-left bg-slate-50 hover:bg-slate-100 border border-slate-200 rounded-xl text-xs font-display font-bold text-slate-800 transition-all flex items-center justify-between cursor-pointer"
                >
                  <span className="truncate">{item.name}</span>
                  <Zap className="w-3.5 h-3.5 text-slate-700 shrink-0 ml-1" />
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right Output Panel */}
        <div className="lg:col-span-7 space-y-6">
          
          {/* Captured / Uploaded Image Preview Box */}
          {capturedImage && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex items-center justify-between gap-4 animate-fade-in">
              <div className="flex items-center gap-3">
                <div className="w-16 h-16 rounded-xl overflow-hidden border border-slate-200 shrink-0 bg-slate-100">
                  <img src={capturedImage} alt="Captured Meal" className="w-full h-full object-cover" />
                </div>
                <div>
                  <span className="text-[10px] bg-slate-100 text-slate-800 border border-slate-200 font-bold px-2 py-0.5 rounded-full font-display">
                    MEAL SNAPSHOT CAPTURED
                  </span>
                  <h4 className="font-display font-bold text-sm text-slate-900 mt-1">{foodName || "Custom Food Photo"}</h4>
                  <p className="text-[11px] text-slate-500 font-sans font-medium">Processed by Gemini Vision model</p>
                </div>
              </div>

              <button
                id="btn-clear-captured-image"
                onClick={handleClearCapturedImage}
                className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-display font-bold flex items-center gap-1.5 transition-colors cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" /> Retake
              </button>
            </div>
          )}

          {/* Loading Screen */}
          {loading && (
            <div className="bg-white p-12 rounded-2xl shadow-xs border border-slate-200 flex flex-col items-center justify-center space-y-4 text-center h-full min-h-[380px]">
              <span className="relative flex h-10 w-10">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-slate-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-10 w-10 bg-slate-900"></span>
              </span>
              <div className="space-y-1">
                <h4 className="font-display font-bold text-base text-slate-900">Nourvexa Analysis in Progress...</h4>
                <p className="text-xs text-slate-500 font-sans max-w-sm font-medium">
                  Evaluating nutrient ratios, predicting glycemic impacts, and building clean meal recommendations.
                </p>
              </div>
            </div>
          )}

          {/* Loading Barcode */}
          {loadingBarcode && (
            <div className="bg-white p-12 rounded-2xl shadow-xs border border-slate-200 flex flex-col items-center justify-center space-y-4 text-center h-full min-h-[380px]">
              <div className="w-16 h-1 bg-slate-900 animate-pulse rounded-full"></div>
              <h4 className="font-display font-bold text-sm text-slate-900">Scanning Barcode Database...</h4>
              <p className="text-xs text-slate-500 font-sans font-medium">Checking ingredients against clean food standards.</p>
            </div>
          )}

          {/* EMPTY STATE */}
          {!report && !barcodeResult && !loading && !loadingBarcode && (
            <div className="bg-white p-12 rounded-2xl shadow-xs border border-slate-200 flex flex-col items-center justify-center text-center h-full min-h-[380px] space-y-3">
              <div className="w-12 h-12 rounded-2xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-700">
                <Scan className="w-6 h-6" />
              </div>
              <div>
                <h4 className="font-display font-bold text-slate-900 text-base">Awaiting Camera or Food Selection</h4>
                <p className="text-xs text-slate-500 max-w-xs mt-1 leading-relaxed font-sans font-medium">
                  Tap "Open Camera" to snap a live photo, upload a meal image, or choose a preset to receive your Nourvexa report.
                </p>
              </div>
            </div>
          )}

          {/* FOOD REPORT CARD */}
          {report && !loading && (
            <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 space-y-6 animate-fade-in text-slate-900">
              
              {/* Header breakdown */}
              <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                <div>
                  <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2.5 py-0.5 rounded-full font-display uppercase border border-slate-200">
                    Nourvexa Nutritional Report
                  </span>
                  <h3 className="text-xl font-display font-extrabold text-slate-900 mt-1">{report.foodName}</h3>
                  <p className="text-xs text-slate-500 font-sans font-medium">Serving: {report.servingSize} • Process Level: <b>{report.processingLevel}</b></p>
                  
                  {/* Log Meal Button */}
                  <div className="mt-3">
                    <button
                      id="btn-log-scanned-meal"
                      onClick={() => handleLogMeal(report.calories, report.foodName)}
                      className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-display font-bold flex items-center gap-2 shadow-xs transition-all cursor-pointer"
                    >
                      <PlusCircle className="w-4 h-4" /> Log Meal (+{report.calories} kcal)
                    </button>
                    {loggedToast && (
                      <p className="text-xs text-slate-800 font-bold mt-1.5 flex items-center gap-1 font-sans animate-fade-in">
                        <CheckCircle2 className="w-3.5 h-3.5 text-slate-800" /> Saved to your daily log! (+15 XP)
                      </p>
                    )}
                  </div>
                </div>

                {/* Main Health circular rating */}
                <div className={`p-4 rounded-2xl border text-center font-display font-bold flex flex-col items-center justify-center shrink-0 w-24 h-24 ${getScoreColor(report.healthScore)}`}>
                  <span className="text-3xl font-black">{report.healthScore}</span>
                  <span className="text-[9px] uppercase tracking-wider font-extrabold">Health Score</span>
                </div>
              </div>

              {/* Three Mini Circular meters */}
              <div className="grid grid-cols-3 gap-3 bg-slate-50 p-4 rounded-2xl border border-slate-200">
                
                <div className="text-center space-y-1">
                  <p className="text-[10px] font-display font-bold text-slate-400 uppercase tracking-wider">Satiety Score</p>
                  <p className="text-base font-display font-bold text-slate-900">{report.satietyScore}%</p>
                  <p className="text-[9px] text-slate-500 font-sans leading-none">Fullness Index</p>
                </div>

                <div className="text-center space-y-1 border-x border-slate-200">
                  <p className="text-[10px] font-display font-bold text-slate-400 uppercase tracking-wider">Processing</p>
                  <p className="text-base font-display font-bold text-slate-900">{report.ultraProcessedScore}%</p>
                  <p className="text-[9px] text-slate-500 font-sans leading-none">Additive Rating</p>
                </div>

                <div className="text-center space-y-1">
                  <p className="text-[10px] font-display font-bold text-slate-400 uppercase tracking-wider">Inflammation</p>
                  <p className="text-base font-display font-bold text-slate-900">{report.inflammationScore}/100</p>
                  <p className="text-[9px] text-slate-500 font-sans leading-none">Metabolic Load</p>
                </div>

              </div>

              {/* Chemical Ingredients & Additives */}
              <div className="space-y-2">
                <h4 className="font-display font-bold text-sm text-slate-900">Ingredients & Components</h4>
                <div className="flex flex-wrap gap-1.5">
                  {report.ingredients.map((ing, i) => (
                    <span key={i} className="text-xs bg-slate-50 border border-slate-200 text-slate-700 px-2.5 py-1 rounded-lg font-sans font-medium">
                      {ing}
                    </span>
                  ))}
                  {report.additives.length > 0 && report.additives[0] !== "None" && report.additives.map((add, idx) => (
                    <span key={idx} className="text-xs bg-slate-100 text-slate-800 border border-slate-200 px-2.5 py-1 rounded-lg font-sans font-bold">
                      Additive: {add}
                    </span>
                  ))}
                </div>
              </div>

              {/* Macros Panel */}
              <div className="space-y-2">
                <h4 className="font-display font-bold text-sm text-slate-900">Nutrient Breakdown</h4>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
                    <span className="text-[10px] text-slate-400 font-display font-bold">Calories</span>
                    <p className="font-display font-bold text-base text-slate-900 mt-0.5">{report.calories} kcal</p>
                  </div>
                  <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
                    <span className="text-[10px] text-slate-400 font-display font-bold">Protein</span>
                    <p className="font-display font-bold text-base text-slate-900 mt-0.5">{report.protein}g</p>
                  </div>
                  <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
                    <span className="text-[10px] text-slate-400 font-display font-bold">Fiber</span>
                    <p className="font-display font-bold text-base text-slate-900 mt-0.5">{report.fiber}g</p>
                  </div>
                  <div className="p-3 bg-white border border-slate-200 rounded-xl text-center">
                    <span className="text-[10px] text-slate-400 font-display font-bold">Fat</span>
                    <p className="font-display font-bold text-base text-slate-900 mt-0.5">{report.fat}g</p>
                  </div>
                </div>
              </div>

              {/* Micro specs */}
              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 flex items-center gap-2.5 text-xs text-slate-600 font-sans font-medium">
                <Clock className="w-5 h-5 text-slate-700 shrink-0" />
                <span>
                  Estimated digestion timeline: <b>{report.digestionTime}</b>. Glycemic index: <b>{report.estimatedGlycemicIndex}</b>. Allergens: <b>{report.allergens.join(", ") || "None"}</b>.
                </span>
              </div>

              {/* Scientific Explanation */}
              <div className="space-y-1.5">
                <h4 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <Activity className="w-4 h-4 text-slate-800" /> Metabolic Insights
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed font-sans font-medium">
                  {report.scientificExplanation}
                </p>
              </div>

              {/* Exercise needed to burn equivalent */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-2xl flex items-center justify-between gap-4">
                <div className="space-y-0.5">
                  <p className="text-[10px] font-display text-slate-400 uppercase tracking-wide font-bold">Energy Offset Activity</p>
                  <p className="text-xs text-slate-900 font-sans font-medium">
                    To offset this energy intake: <b>{report.exerciseNeededToBurn}</b>.
                  </p>
                </div>
                <div className="p-2 bg-white rounded-xl text-slate-800 border border-slate-200 shrink-0 shadow-xs">
                  <Dumbbell className="w-5 h-5" />
                </div>
              </div>

              {/* Better Alternatives */}
              <div className="space-y-2 border-t border-slate-200 pt-4">
                <h4 className="font-display font-bold text-sm text-slate-900 flex items-center gap-1.5">
                  <Sparkles className="w-4 h-4 text-slate-800" /> Recommended Swaps
                </h4>
                <div className="space-y-1.5">
                  {report.betterAlternatives.map((alt, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs font-sans font-semibold text-slate-800">
                      <ThumbsUp className="w-3.5 h-3.5 text-slate-800" />
                      <span>{alt}</span>
                    </div>
                  ))}
                </div>
              </div>

              {/* Quick Recipe Option */}
              {report.quickRecipe && (
                <div className="bg-slate-50 p-4.5 rounded-2xl border border-slate-200 space-y-2">
                  <h5 className="font-display font-bold text-[10px] text-slate-400 uppercase tracking-wide">Quick Preparation Guide</h5>
                  <p className="font-display font-bold text-sm text-slate-900">{report.quickRecipe.title}</p>
                  <div className="space-y-1 pl-1">
                    {report.quickRecipe.steps.map((st, sidx) => (
                      <p key={sidx} className="text-xs text-slate-600 font-sans leading-relaxed font-medium">
                        <b className="text-slate-900 font-mono">{sidx+1}.</b> {st}
                      </p>
                    ))}
                  </div>
                </div>
              )}

            </div>
          )}

          {/* BARCODE RESULT */}
          {barcodeResult && !loadingBarcode && (
            <div className="bg-white p-6 rounded-2xl shadow-xs border border-slate-200 space-y-5 animate-fade-in text-slate-900">
              <div className="flex justify-between items-start">
                <div>
                  <span className="text-[10px] bg-slate-100 text-slate-700 font-bold px-2.5 py-0.5 rounded-full font-display uppercase border border-slate-200">
                    Scanned Product
                  </span>
                  <h3 className="text-lg font-display font-extrabold text-slate-900 mt-1">{barcodeResult.productName}</h3>
                  <p className="text-xs text-slate-500 font-sans font-medium">Processing: <b>{barcodeResult.ultraProcessedRating}</b></p>
                </div>

                <div className={`p-3 rounded-2xl border text-center font-display font-bold flex flex-col justify-center shrink-0 w-20 h-20 ${getScoreColor(barcodeResult.healthScore)}`}>
                  <span className="text-2xl font-black">{barcodeResult.healthScore}</span>
                  <span className="text-[9px] uppercase font-extrabold">Cleanliness</span>
                </div>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-xl border border-slate-200 space-y-1.5">
                <span className="text-[10px] text-slate-400 font-display uppercase font-bold">Ingredients</span>
                <p className="text-xs font-sans text-slate-600 leading-relaxed font-medium">{barcodeResult.ingredients}</p>
              </div>

              {/* Warning Flag */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl flex gap-2.5 text-xs text-slate-800 font-sans font-medium">
                {barcodeResult.healthScore < 50 ? <ShieldAlert className="w-5 h-5 text-slate-700 shrink-0" /> : <ShieldCheck className="w-5 h-5 text-slate-800 shrink-0" />}
                <span>{barcodeResult.warning}</span>
              </div>

              <div className="space-y-1.5">
                <span className="text-[10px] text-slate-400 font-display uppercase font-bold block">Additives</span>
                <div className="flex flex-wrap gap-1.5">
                  {barcodeResult.additives.map((add: string, i: number) => (
                    <span key={i} className="text-xs bg-slate-100 text-slate-800 font-bold border border-slate-200 px-2.5 py-1 rounded-lg font-sans">
                      {add}
                    </span>
                  ))}
                </div>
              </div>

              <div className="space-y-1 border-t border-slate-200 pt-4">
                <span className="text-[10px] text-slate-400 font-display uppercase font-bold">Cleaner Swaps</span>
                <p className="text-xs text-slate-800 font-bold flex items-center gap-1 font-sans">
                  <ThumbsUp className="w-4 h-4 text-slate-800" /> {barcodeResult.cleanerAlternatives}
                </p>
              </div>

            </div>
          )}

        </div>
      </div>

    </div>
  );
}
