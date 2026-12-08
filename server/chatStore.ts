import fs from "fs";
import path from "path";

export interface ChatHistoryRecord {
  id: string;
  user_id: string;
  user_message: string;
  ai_response: string;
  timestamp: string;
}

const DATA_DIR = path.join(process.cwd(), "data");
const CHAT_FILE = path.join(DATA_DIR, "chat_history.json");

let chatRecords: ChatHistoryRecord[] = [];

if (!fs.existsSync(DATA_DIR)) {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  } catch (err) {
    console.warn("Could not create data folder:", err);
  }
}

function loadChatHistory() {
  try {
    if (fs.existsSync(CHAT_FILE)) {
      const data = fs.readFileSync(CHAT_FILE, "utf-8");
      chatRecords = JSON.parse(data);
    }
  } catch (err) {
    console.warn("Error loading chat history:", err);
  }
}

function saveChatHistory() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    fs.writeFileSync(CHAT_FILE, JSON.stringify(chatRecords, null, 2), "utf-8");
  } catch (err) {
    console.warn("Error saving chat history to disk:", err);
  }
}

loadChatHistory();

export function saveChatMessage(userId: string, userMessage: string, aiResponse: string): ChatHistoryRecord {
  const newRecord: ChatHistoryRecord = {
    id: "chat_" + Date.now() + "_" + Math.floor(Math.random() * 10000),
    user_id: userId || "guest_user",
    user_message: userMessage,
    ai_response: aiResponse,
    timestamp: new Date().toISOString()
  };

  chatRecords.push(newRecord);
  saveChatHistory();
  return newRecord;
}

export function getUserChatHistory(userId: string): ChatHistoryRecord[] {
  const cleanId = userId || "guest_user";
  return chatRecords.filter((record) => record.user_id === cleanId);
}
