import React, { useState, useRef, useEffect } from "react";
import { MessageSquare, Send, X, Bot, Sparkles, Heart, Activity } from "lucide-react";
import { ChatMessage, HealthState, UserProfileData } from "../types";

interface AiCompanionProps {
  currentMood: string;
  health?: HealthState;
  userProfile?: UserProfileData | null;
}

export default function AiCompanion({ currentMood, health, userProfile }: AiCompanionProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "model",
      text: "Hi there! I am your Nourvexa health coach. I understand how real cravings can be and how important mindful choices are. What is on your mind? Ask me about your nutrition, protein targets, or health goals!",
      timestamp: new Date()
    }
  ]);
  const [inputText, setInputText] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const activeUserId = userProfile?.uid || "guest_user";

  const presets = [
    "What should I eat for healthy weight gain?",
    "How much protein do I need daily?",
    "Suggest a nutritious snack idea",
    "How can I manage sweet cravings?",
    "Give me a quick high-protein breakfast idea"
  ];

  // Fetch persistent chat history for active user on open
  useEffect(() => {
    if (!isOpen) return;

    async function loadHistory() {
      try {
        const res = await fetch(`/api/chat/history?userId=${encodeURIComponent(activeUserId)}`);
        if (res.ok) {
          const data = await res.json();
          if (data.history && data.history.length > 0) {
            const formattedMessages: ChatMessage[] = [];
            
            // Add welcome message first
            formattedMessages.push({
              id: "welcome",
              role: "model",
              text: `Hi ${userProfile?.displayName || "there"}! I am your Nourvexa health coach. Ask me anything about nutrition, protein requirements, weight goals, or meal planning!`,
              timestamp: new Date()
            });

            data.history.forEach((rec: any) => {
              formattedMessages.push({
                id: rec.id + "_u",
                role: "user",
                text: rec.user_message.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ''),
                timestamp: new Date(rec.timestamp)
              });
              formattedMessages.push({
                id: rec.id + "_a",
                role: "model",
                text: rec.ai_response.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ''),
                timestamp: new Date(rec.timestamp)
              });
            });

            setMessages(formattedMessages);
          }
        }
      } catch (err) {
        console.warn("Could not load chat history:", err);
      }
    }

    loadHistory();
  }, [isOpen, activeUserId]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  };

  useEffect(() => {
    if (isOpen) {
      setTimeout(scrollToBottom, 100);
    }
  }, [messages, isOpen]);

  const handleSendMessage = async (textToSend: string) => {
    const cleanText = textToSend.replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, '').trim();
    if (!cleanText || isLoading) return;

    const userMsg: ChatMessage = {
      id: Math.random().toString(),
      role: "user",
      text: cleanText,
      timestamp: new Date()
    };

    setMessages(prev => [...prev, userMsg]);
    setInputText("");
    setIsLoading(true);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: activeUserId,
          message: cleanText,
          history: messages.slice(-6).map(m => ({ role: m.role, text: m.text })),
          userContext: {
            uid: activeUserId,
            displayName: userProfile?.displayName || "Member",
            goal: userProfile?.lifestyle.goal || "Metabolic Balance",
            dietaryPref: userProfile?.lifestyle.dietaryPref || "Balanced",
            steps: health?.steps || 0,
            waterIntakeMl: health?.waterIntakeMl || 0,
            caloriesIntake: health?.caloriesIntake || 0,
            caloriesBurned: health?.caloriesBurned || 0,
            weightKg: health?.weightKg || 65,
            activeStreak: health?.activeStreak || 1,
            mood: health?.mood || currentMood
          }
        })
      });

      const data = await response.json();
      
      const aiMsg: ChatMessage = {
        id: Math.random().toString(),
        role: "model",
        text: (data.text || "I am always here to support your health journey with Nourvexa.").replace(/[\uD800-\uDBFF][\uDC00-\uDFFF]/g, ''),
        timestamp: new Date()
      };
      
      setMessages(prev => [...prev, aiMsg]);
    } catch (error) {
      console.error("Chat error:", error);
      const errMsg: ChatMessage = {
        id: Math.random().toString(),
        role: "model",
        text: "My connection had a brief issue. Please try again. Hydration and steady movement are great ways to manage energy levels throughout the day.",
        timestamp: new Date()
      };
      setMessages(prev => [...prev, errMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <>
      {/* Floating Action Button - Positioned 1 inch (bottom-28) above bottom nav bar for clear Profile button access */}
      <button
        id="btn-floating-ai"
        onClick={() => setIsOpen(true)}
        className="fixed bottom-28 right-5 z-50 px-4 py-3 bg-[#0F172A] hover:bg-slate-800 text-white rounded-2xl shadow-xl hover:shadow-2xl bouncy-hover flex items-center justify-center gap-2 border border-slate-700"
      >
        <span className="relative flex h-3 w-3">
          <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-purple-400 opacity-75"></span>
          <span className="relative inline-flex rounded-full h-3 w-3 bg-purple-500"></span>
        </span>
        <Bot className="w-5 h-5 text-purple-300" />
        <span className="text-xs font-display font-bold hidden sm:inline">Nourvexa Coach</span>
      </button>

      {/* AI Chat drawer */}
      {isOpen && (
        <div className="fixed inset-0 z-50 bg-black/20 backdrop-blur-xs flex justify-end transition-opacity duration-300">
          <div
            id="chat-drawer-container"
            className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col relative animate-slide-in border-l border-slate-200"
          >
            {/* Header */}
            <div className="p-5 bg-slate-900 text-white flex items-center justify-between border-b border-slate-800">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-purple-600/30 border border-purple-500/30 rounded-xl flex items-center justify-center">
                  <Bot className="w-5 h-5 text-purple-300" />
                </div>
                <div>
                  <h3 className="font-display font-extrabold text-base flex items-center gap-1.5 text-white">
                    Nourvexa Companion
                  </h3>
                  <p className="text-xs text-slate-400 font-sans flex items-center gap-1">
                    <Heart className="w-3 h-3 text-purple-400" /> Intelligent Health Assistant
                  </p>
                </div>
              </div>
              <button
                id="btn-close-chat"
                onClick={() => setIsOpen(false)}
                className="p-1.5 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-white transition-all cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Current Mood Ribbon */}
            <div className="px-4 py-2 bg-slate-50 text-xs text-slate-600 border-b border-slate-200 flex items-center justify-between font-sans">
              <span className="flex items-center gap-1.5 font-medium">
                <Activity className="w-3.5 h-3.5 text-purple-600" /> Goal Context: <b className="text-slate-900">{currentMood}</b>
              </span>
              <span className="text-[10px] bg-purple-50 border border-purple-200 text-purple-700 px-2 py-0.5 rounded-full font-bold">LIVE AI</span>
            </div>

            {/* Chat Messages */}
            <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/50">
              {messages.map((msg, index) => {
                const isModel = msg.role === "model";
                return (
                  <div
                    key={msg.id || index}
                    className={`flex gap-2.5 max-w-[88%] ${
                      isModel ? "mr-auto" : "ml-auto flex-row-reverse"
                    }`}
                  >
                    {isModel && (
                      <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center shrink-0 self-start">
                        <Bot className="w-4 h-4 text-purple-700" />
                      </div>
                    )}
                    <div className="flex flex-col">
                      <div
                        className={`p-3.5 rounded-2xl text-xs sm:text-sm font-sans whitespace-pre-wrap leading-relaxed shadow-xs ${
                          isModel
                            ? "bg-white text-slate-800 rounded-tl-none border border-slate-200"
                            : "bg-slate-900 text-white rounded-tr-none"
                        }`}
                      >
                        {msg.text}
                      </div>
                      <span className="text-[10px] text-slate-400 mt-1 px-1 self-end">
                        {msg.timestamp.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                );
              })}
              {isLoading && (
                <div className="flex gap-2.5 max-w-[85%] mr-auto">
                  <div className="w-8 h-8 rounded-xl bg-purple-50 border border-purple-200 flex items-center justify-center shrink-0">
                    <Bot className="w-4 h-4 text-purple-700" />
                  </div>
                  <div className="bg-white border border-slate-200 p-3.5 rounded-2xl rounded-tl-none flex items-center gap-2">
                    <span className="text-xs text-slate-500 font-sans">Nourvexa is analyzing</span>
                    <span className="flex gap-1">
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '0ms' }}></span>
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '150ms' }}></span>
                      <span className="w-1.5 h-1.5 bg-slate-400 rounded-full animate-bounce" style={{ animationDelay: '300ms' }}></span>
                    </span>
                  </div>
                </div>
              )}
              <div ref={scrollToBottom} />
            </div>

            {/* Presets */}
            {messages.length < 3 && (
              <div className="px-5 py-3 bg-white border-t border-slate-200">
                <p className="text-[10px] font-display font-bold text-slate-400 uppercase tracking-wider mb-2">Suggested Topics</p>
                <div className="flex flex-wrap gap-1.5">
                  {presets.map((preset) => (
                    <button
                      key={preset}
                      onClick={() => handleSendMessage(preset)}
                      className="text-xs bg-slate-50 hover:bg-purple-50 text-slate-700 hover:text-purple-700 px-3 py-1.5 rounded-xl border border-slate-200 hover:border-purple-200 transition-all font-sans cursor-pointer text-left"
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {/* Input Bar */}
            <div className="p-4 bg-white border-t border-slate-200 flex items-center gap-2">
              <input
                id="chat-input-text"
                type="text"
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && handleSendMessage(inputText)}
                placeholder="Ask Nourvexa Coach anything..."
                className="flex-1 bg-slate-50 border border-slate-200 focus:border-slate-400 outline-none px-4 py-2.5 rounded-xl text-xs sm:text-sm text-slate-900 placeholder:text-slate-400"
              />
              <button
                id="btn-send-chat"
                onClick={() => handleSendMessage(inputText)}
                disabled={!inputText.trim() || isLoading}
                className="p-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl transition-all cursor-pointer disabled:opacity-40 shrink-0"
              >
                <Send className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

