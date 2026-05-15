import { useState, useRef, useEffect } from "react";
import axios from "axios";

// ─── API SETUP ────────────────────────────────────────────────────────────────
const api = axios.create({
  baseURL: "http://localhost:8080",
});

// Attach JWT token to every request automatically
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// ─── CONSTANTS ────────────────────────────────────────────────────────────────
const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: "⬡" },
  { id: "repositories", label: "Repositories", icon: "◫" },
  { id: "upload", label: "Upload Repo", icon: "↑" },
  { id: "chat", label: "AI Chat", icon: "⬡" },
  { id: "analytics", label: "Analytics", icon: "∿" },
];

const LANG_COLORS = {
  TypeScript: "#3178c6",
  Java: "#b07219",
  Python: "#3572A5",
  Go: "#00ADD8",
};

// ─── SMALL COMPONENTS ─────────────────────────────────────────────────────────
const ScoreRing = ({ score, size = 56 }) => {
  const s = score || 0;
  const r = size / 2 - 5;
  const circ = 2 * Math.PI * r;
  const fill = (s / 100) * circ;
  const color = s >= 90 ? "#22c55e" : s >= 70 ? "#f59e0b" : "#ef4444";
  return (
    <svg width={size} height={size} style={{ transform: "rotate(-90deg)" }}>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke="rgba(128,128,128,0.15)" strokeWidth="4"/>
      <circle cx={size/2} cy={size/2} r={r} fill="none" stroke={color} strokeWidth="4"
        strokeDasharray={`${fill} ${circ}`} strokeLinecap="round" style={{ transition: "stroke-dasharray 0.6s ease" }}/>
      <text x={size/2} y={size/2} textAnchor="middle" dominantBaseline="middle"
        fill={color} fontSize="13" fontWeight="600"
        style={{ transform: "rotate(90deg)", transformOrigin: `${size/2}px ${size/2}px` }}>
        {s}
      </text>
    </svg>
  );
};

const StatusBadge = ({ status }) => {
  const map = { clean: ["#16a34a","#dcfce7"], issues: ["#dc2626","#fee2e2"], reviewed: ["#2563eb","#dbeafe"] };
  const [fg, bg] = map[status] || ["#6b7280","#f3f4f6"];
  return (
    <span style={{ background: bg, color: fg, fontSize: 11, fontWeight: 600, padding: "2px 8px",
      borderRadius: 99, letterSpacing: "0.04em", textTransform: "uppercase" }}>
      {status || "pending"}
    </span>
  );
};

const BarChart = ({ data }) => {
  const max = Math.max(...data.map(d => d.value), 1);
  return (
    <div style={{ display: "flex", alignItems: "flex-end", gap: 6, height: 80, padding: "0 4px" }}>
      {data.map((d, i) => (
        <div key={i} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
          <div style={{ width: "100%", background: d.color || "#6366f1", borderRadius: "3px 3px 0 0",
            height: `${(d.value / max) * 64}px`, transition: "height 0.5s ease", opacity: 0.85 }}/>
          <span style={{ fontSize: 9, color: "#9ca3af", whiteSpace: "nowrap" }}>{d.label}</span>
        </div>
      ))}
    </div>
  );
};

const ErrorBox = ({ msg }) => msg ? (
  <div style={{ padding: "10px 14px", background: "#1a0000", border: "1px solid #7f1d1d",
    borderRadius: 8, fontSize: 12, color: "#f87171", marginBottom: 12 }}>
    ⚠ {msg}
  </div>
) : null;

// ─── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [page, setPage] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(true);

  // Auth
  const [isLoggedIn, setIsLoggedIn] = useState(!!localStorage.getItem("token"));
  const [authPage, setAuthPage] = useState("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [username, setUsername] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [authError, setAuthError] = useState("");

  // Repositories
  const [repos, setRepos] = useState([]);
  const [reposLoading, setReposLoading] = useState(false);
  const [reposError, setReposError] = useState("");

  // Upload
  const [repoUrl, setRepoUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadDone, setUploadDone] = useState(false);

  // Chat
  const [activeRepo, setActiveRepo] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const chatEndRef = useRef(null);

  // Analytics
  const [analytics, setAnalytics] = useState(null);

  useEffect(() => { chatEndRef.current?.scrollIntoView({ behavior: "smooth" }); }, [messages]);

  // Load repos when logged in
  useEffect(() => {
    if (isLoggedIn) fetchRepos();
  }, [isLoggedIn]);

  // Load repos when switching to relevant pages
  useEffect(() => {
    if (isLoggedIn && (page === "repositories" || page === "dashboard" || page === "analytics")) {
      fetchRepos();
    }
  }, [page]);

  // ── API CALLS ──────────────────────────────────────────────────────────────

  const fetchRepos = async () => {
    setReposLoading(true);
    setReposError("");
    try {
      const res = await api.get("/api/repositories");
      setRepos(res.data || []);
    } catch (err) {
      setReposError(err.response?.data?.message || "Failed to load repositories");
    } finally {
      setReposLoading(false);
    }
  };

  const handleLogin = async () => {
    if (!email.trim() || !password.trim()) {
      setAuthError("Please enter email and password");
      return;
    }
    setAuthLoading(true);
    setAuthError("");
    try {
      const res = await api.post("/api/auth/login", { email, password });
      localStorage.setItem("token", res.data.token);
      setIsLoggedIn(true);
    } catch (err) {
      setAuthError(err.response?.data?.message || "Invalid email or password");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleSignup = async () => {
    if (!username.trim() || !email.trim() || !password.trim()) {
      setAuthError("Please fill all fields");
      return;
    }
    setAuthLoading(true);
    setAuthError("");
    try {
      const res = await api.post("/api/auth/register", { username, email, password });
      localStorage.setItem("token", res.data.token);
      setIsLoggedIn(true);
    } catch (err) {
      setAuthError(err.response?.data?.message || "Registration failed. Email may already exist.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("token");
    setIsLoggedIn(false);
    setRepos([]);
    setMessages([]);
    setActiveRepo(null);
  };

  const handleUpload = async () => {
    if (!repoUrl.trim()) return;
    setUploading(true);
    setUploadError("");
    setUploadDone(false);
    try {
      await api.post("/api/repositories/scan", { repoUrl });
      setUploadDone(true);
      setRepoUrl("");
      fetchRepos();
    } catch (err) {
      setUploadError(err.response?.data?.message || "Failed to scan repository. Check the URL and try again.");
    } finally {
      setUploading(false);
    }
  };

  const sendMessage = async () => {
    if (!input.trim() || !activeRepo) return;
    const userMsg = { role: "user", text: input };
    setMessages(m => [...m, userMsg]);
    setInput("");
    setChatLoading(true);
    try {
      const res = await api.post("/api/ai/chat", {
        repositoryId: activeRepo.id,
        message: input,
      });
      const aiReply = res.data.response || res.data.message || "No response received.";
      setMessages(m => [...m, { role: "ai", text: aiReply }]);
    } catch (err) {
      setMessages(m => [...m, {
        role: "ai",
        text: "⚠ " + (err.response?.data?.message || "Failed to get AI response. Check your backend and OpenAI key."),
      }]);
    } finally {
      setChatLoading(false);
    }
  };

  const openRepoChat = async (repo) => {
    setActiveRepo(repo);
    setMessages([]);
    setPage("chat");
    // Load chat history for this repo
    try {
      const res = await api.get(`/api/ai/chat/history/${repo.id}`);
      if (res.data && res.data.length > 0) {
        setMessages(res.data.map(h => ({ role: h.sender === "USER" ? "user" : "ai", text: h.message })));
      } else {
        setMessages([{ role: "ai", text: `Repository \`${repo.repoName || repo.name}\` loaded. Ask me anything about the codebase.` }]);
      }
    } catch {
      setMessages([{ role: "ai", text: `Repository \`${repo.repoName || repo.name}\` loaded. Ask me anything about the codebase.` }]);
    }
  };

  // ── AUTH SCREEN ───────────────────────────────────────────────────────────
  if (!isLoggedIn) {
    return (
      <div style={{ minHeight: "100vh", background: "#0a0a0f", display: "flex", alignItems: "center",
        justifyContent: "center", fontFamily: "'DM Mono', monospace", padding: 20 }}>
        <style>{`
          @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@400;600;700;800&display=swap');
          * { box-sizing: border-box; margin: 0; }
          ::selection { background: #6366f140; }
        `}</style>
        <div style={{ width: "100%", maxWidth: 420 }}>
          <div style={{ marginBottom: 40, textAlign: "center" }}>
            <div style={{ display: "inline-flex", alignItems: "center", gap: 10, marginBottom: 16 }}>
              <div style={{ width: 36, height: 36, background: "linear-gradient(135deg,#6366f1,#a855f7)",
                borderRadius: 10, display: "flex", alignItems: "center", justifyContent: "center" }}>
                <span style={{ color: "#fff", fontSize: 18, fontWeight: 700 }}>⬡</span>
              </div>
              <span style={{ fontFamily: "'Syne',sans-serif", fontSize: 22, fontWeight: 800, color: "#fff", letterSpacing: "-0.5px" }}>CodeMind</span>
            </div>
            <p style={{ color: "#6b7280", fontSize: 13 }}>AI-powered code intelligence platform</p>
          </div>

          <div style={{ background: "#111118", border: "1px solid #1f1f2e", borderRadius: 16, padding: 32 }}>
            <div style={{ display: "flex", gap: 0, marginBottom: 28, background: "#0a0a0f", borderRadius: 8, padding: 3 }}>
              {["login","signup"].map(t => (
                <button key={t} onClick={() => { setAuthPage(t); setAuthError(""); }} style={{
                  flex: 1, padding: "7px 0", background: authPage === t ? "#1a1a2e" : "transparent",
                  border: authPage === t ? "1px solid #2a2a3e" : "1px solid transparent", borderRadius: 6,
                  color: authPage === t ? "#e2e8f0" : "#6b7280", fontSize: 13, fontFamily: "inherit",
                  cursor: "pointer", fontWeight: authPage === t ? 500 : 400, transition: "all 0.2s" }}>
                  {t === "login" ? "Sign In" : "Sign Up"}
                </button>
              ))}
            </div>

            <ErrorBox msg={authError} />

            {authPage === "signup" && (
              <div style={{ marginBottom: 14 }}>
                <label style={{ display: "block", fontSize: 11, color: "#6b7280", marginBottom: 6,
                  letterSpacing: "0.08em", textTransform: "uppercase" }}>Username</label>
                <input value={username} onChange={e => setUsername(e.target.value)}
                  placeholder="johndoe"
                  style={{ width: "100%", background: "#0a0a0f", border: "1px solid #1f1f2e", borderRadius: 8,
                    padding: "10px 14px", color: "#e2e8f0", fontSize: 14, fontFamily: "inherit", outline: "none" }}
                  onFocus={e => e.target.style.borderColor = "#6366f1"}
                  onBlur={e => e.target.style.borderColor = "#1f1f2e"} />
              </div>
            )}

            <div style={{ marginBottom: 14 }}>
              <label style={{ display: "block", fontSize: 11, color: "#6b7280", marginBottom: 6,
                letterSpacing: "0.08em", textTransform: "uppercase" }}>Email</label>
              <input type="email" value={email} onChange={e => setEmail(e.target.value)}
                placeholder="you@example.com"
                onKeyDown={e => e.key === "Enter" && (authPage === "login" ? handleLogin() : handleSignup())}
                style={{ width: "100%", background: "#0a0a0f", border: "1px solid #1f1f2e", borderRadius: 8,
                  padding: "10px 14px", color: "#e2e8f0", fontSize: 14, fontFamily: "inherit", outline: "none" }}
                onFocus={e => e.target.style.borderColor = "#6366f1"}
                onBlur={e => e.target.style.borderColor = "#1f1f2e"} />
            </div>

            <div style={{ marginBottom: 20 }}>
              <label style={{ display: "block", fontSize: 11, color: "#6b7280", marginBottom: 6,
                letterSpacing: "0.08em", textTransform: "uppercase" }}>Password</label>
              <input type="password" value={password} onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                onKeyDown={e => e.key === "Enter" && (authPage === "login" ? handleLogin() : handleSignup())}
                style={{ width: "100%", background: "#0a0a0f", border: "1px solid #1f1f2e", borderRadius: 8,
                  padding: "10px 14px", color: "#e2e8f0", fontSize: 14, fontFamily: "inherit", outline: "none" }}
                onFocus={e => e.target.style.borderColor = "#6366f1"}
                onBlur={e => e.target.style.borderColor = "#1f1f2e"} />
            </div>

            <button
              onClick={authPage === "login" ? handleLogin : handleSignup}
              disabled={authLoading}
              style={{ width: "100%", padding: "11px 0",
                background: authLoading ? "#1a1a2e" : "linear-gradient(135deg, #6366f1, #a855f7)",
                border: "none", borderRadius: 8, color: authLoading ? "#4b5563" : "#fff",
                fontSize: 14, fontWeight: 600, fontFamily: "inherit",
                cursor: authLoading ? "not-allowed" : "pointer", transition: "opacity 0.2s" }}>
              {authLoading ? "Please wait..." : authPage === "login" ? "Sign In →" : "Create Account →"}
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── MAIN APP ──────────────────────────────────────────────────────────────
  const userEmail = email || "User";
  const userInitial = userEmail[0]?.toUpperCase() || "U";

  // Dashboard stats derived from real repos
  const totalBugs = repos.reduce((s, r) => s + (r.bugCount || 0), 0);
  const avgScore = repos.length ? Math.round(repos.reduce((s, r) => s + (r.qualityScore || 0), 0) / repos.length) : 0;

  return (
    <div style={{ display: "flex", height: "100vh", background: "#0a0a0f",
      fontFamily: "'DM Mono', monospace", overflow: "hidden" }}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Mono:wght@300;400;500&family=Syne:wght@400;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: transparent; }
        ::-webkit-scrollbar-thumb { background: #2a2a3e; border-radius: 2px; }
        textarea, input { outline: none; }
        button:active { transform: scale(0.98); }
      `}</style>

      {/* ── Sidebar ── */}
      <div style={{ width: sidebarOpen ? 220 : 60, background: "#0d0d14", borderRight: "1px solid #1a1a2e",
        display: "flex", flexDirection: "column", transition: "width 0.25s ease", overflow: "hidden" }}>
        <div style={{ padding: "20px 16px 16px", display: "flex", alignItems: "center", gap: 10, borderBottom: "1px solid #1a1a2e" }}>
          <div style={{ width: 30, height: 30, background: "linear-gradient(135deg,#6366f1,#a855f7)", borderRadius: 8,
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
            <span style={{ color: "#fff", fontSize: 15 }}>⬡</span>
          </div>
          {sidebarOpen && <span style={{ fontFamily: "'Syne',sans-serif", fontSize: 16, fontWeight: 800, color: "#e2e8f0", whiteSpace: "nowrap" }}>CodeMind</span>}
        </div>

        <nav style={{ flex: 1, padding: "12px 8px" }}>
          {NAV_ITEMS.map(item => (
            <button key={item.id} onClick={() => setPage(item.id)} style={{
              width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "9px 10px",
              background: page === item.id ? "#1a1a2e" : "transparent",
              border: page === item.id ? "1px solid #2a2a3e" : "1px solid transparent",
              borderRadius: 8, color: page === item.id ? "#818cf8" : "#6b7280",
              fontSize: 12, fontFamily: "inherit", cursor: "pointer", marginBottom: 2,
              transition: "all 0.15s", whiteSpace: "nowrap" }}>
              <span style={{ fontSize: 14, flexShrink: 0 }}>{item.icon}</span>
              {sidebarOpen && item.label}
            </button>
          ))}
        </nav>

        <div style={{ padding: "12px 8px", borderTop: "1px solid #1a1a2e" }}>
          <button onClick={() => setSidebarOpen(o => !o)} style={{
            width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "8px 10px",
            background: "transparent", border: "1px solid transparent", borderRadius: 8,
            color: "#6b7280", fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}>
            <span style={{ fontSize: 14 }}>{sidebarOpen ? "◀" : "▶"}</span>
            {sidebarOpen && "Collapse"}
          </button>
          <button onClick={handleLogout} style={{
            width: "100%", display: "flex", alignItems: "center", gap: 10, padding: "8px 10px",
            background: "transparent", border: "1px solid transparent", borderRadius: 8,
            color: "#6b7280", fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}>
            <span style={{ fontSize: 14 }}>⏻</span>
            {sidebarOpen && "Sign Out"}
          </button>
        </div>
      </div>

      {/* ── Main Content ── */}
      <div style={{ flex: 1, overflow: "auto", display: "flex", flexDirection: "column" }}>
        {/* Top Bar */}
        <div style={{ height: 52, background: "#0d0d14", borderBottom: "1px solid #1a1a2e",
          display: "flex", alignItems: "center", justifyContent: "space-between", padding: "0 24px", flexShrink: 0 }}>
          <h1 style={{ fontFamily: "'Syne',sans-serif", fontSize: 15, fontWeight: 700, color: "#e2e8f0", textTransform: "capitalize" }}>
            {page === "upload" ? "Upload Repository" : page}
          </h1>
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#22c55e", boxShadow: "0 0 6px #22c55e" }}/>
            <span style={{ fontSize: 11, color: "#6b7280" }}>Backend Connected</span>
            <div style={{ width: 28, height: 28, borderRadius: "50%", background: "linear-gradient(135deg,#6366f1,#a855f7)",
              display: "flex", alignItems: "center", justifyContent: "center", fontSize: 11, color: "#fff", fontWeight: 600 }}>
              {userInitial}
            </div>
          </div>
        </div>

        {/* Page Content */}
        <div style={{ flex: 1, padding: 24, overflow: "auto" }}>

          {/* ── DASHBOARD ── */}
          {page === "dashboard" && (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(4,1fr)", gap: 14, marginBottom: 24 }}>
                {[
                  { label: "Repositories", value: repos.length.toString(), sub: "Total indexed", color: "#6366f1" },
                  { label: "AI Reviews", value: repos.filter(r => r.aiReport).length.toString(), sub: "Completed", color: "#a855f7" },
                  { label: "Bugs Found", value: totalBugs.toString(), sub: "Across all repos", color: "#ef4444" },
                  { label: "Avg Score", value: avgScore.toString(), sub: "Code quality", color: "#22c55e" },
                ].map(card => (
                  <div key={card.label} style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12, padding: "16px 18px" }}>
                    <p style={{ fontSize: 11, color: "#6b7280", marginBottom: 8, letterSpacing: "0.06em", textTransform: "uppercase" }}>{card.label}</p>
                    <p style={{ fontSize: 28, fontWeight: 700, color: card.color, fontFamily: "'Syne',sans-serif", lineHeight: 1 }}>{card.value}</p>
                    <p style={{ fontSize: 11, color: "#4b5563", marginTop: 4 }}>{card.sub}</p>
                  </div>
                ))}
              </div>

              {reposLoading && <p style={{ color: "#6b7280", fontSize: 12, marginBottom: 16 }}>Loading repositories...</p>}
              <ErrorBox msg={reposError} />

              {repos.length > 0 && (
                <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 24 }}>
                  <div style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12, padding: 20 }}>
                    <p style={{ fontSize: 12, color: "#9ca3af", marginBottom: 16, letterSpacing: "0.06em", textTransform: "uppercase" }}>Bug Density / Repo</p>
                    <BarChart data={repos.slice(0,6).map(r => ({
                      label: (r.repoName || r.name || "repo").slice(0,8),
                      value: (r.bugCount || 0) + 1,
                      color: (r.bugCount || 0) > 5 ? "#ef4444" : (r.bugCount || 0) > 2 ? "#f59e0b" : "#22c55e"
                    }))} />
                  </div>
                  <div style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12, padding: 20 }}>
                    <p style={{ fontSize: 12, color: "#9ca3af", marginBottom: 16, letterSpacing: "0.06em", textTransform: "uppercase" }}>Quality Scores</p>
                    <BarChart data={repos.slice(0,6).map(r => ({
                      label: (r.repoName || r.name || "repo").slice(0,8),
                      value: r.qualityScore || 0,
                      color: "#6366f1"
                    }))} />
                  </div>
                </div>
              )}

              <div style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12, padding: 20 }}>
                <p style={{ fontSize: 12, color: "#9ca3af", marginBottom: 16, letterSpacing: "0.06em", textTransform: "uppercase" }}>Your Repositories</p>
                {repos.length === 0 && !reposLoading && (
                  <p style={{ fontSize: 12, color: "#4b5563" }}>No repositories yet. Upload one to get started.</p>
                )}
                {repos.slice(0,4).map((repo, i) => (
                  <div key={repo.id} onClick={() => openRepoChat(repo)}
                    style={{ display: "flex", alignItems: "center", gap: 12, padding: "10px 0",
                      borderBottom: i < Math.min(repos.length, 4) - 1 ? "1px solid #1a1a2e" : "none",
                      cursor: "pointer" }}>
                    <span style={{ fontSize: 14, color: "#6366f1", flexShrink: 0 }}>◫</span>
                    <span style={{ flex: 1, fontSize: 12, color: "#9ca3af" }}>{repo.repoName || repo.name}</span>
                    <StatusBadge status={repo.status || "pending"} />
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── REPOSITORIES ── */}
          {page === "repositories" && (
            <div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
                <p style={{ fontSize: 12, color: "#6b7280" }}>{repos.length} repositories indexed</p>
                <div style={{ display: "flex", gap: 8 }}>
                  <button onClick={fetchRepos} style={{ padding: "8px 14px", background: "transparent",
                    border: "1px solid #2a2a3e", borderRadius: 8, color: "#9ca3af", fontSize: 12,
                    fontFamily: "inherit", cursor: "pointer" }}>
                    ↻ Refresh
                  </button>
                  <button onClick={() => setPage("upload")} style={{ padding: "8px 16px",
                    background: "linear-gradient(135deg,#6366f1,#a855f7)", border: "none", borderRadius: 8,
                    color: "#fff", fontSize: 12, fontFamily: "inherit", cursor: "pointer", fontWeight: 600 }}>
                    + Add Repository
                  </button>
                </div>
              </div>

              {reposLoading && <p style={{ color: "#6b7280", fontSize: 12, marginBottom: 16 }}>Loading...</p>}
              <ErrorBox msg={reposError} />

              {repos.length === 0 && !reposLoading && (
                <div style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12,
                  padding: 40, textAlign: "center" }}>
                  <p style={{ fontSize: 13, color: "#6b7280", marginBottom: 12 }}>No repositories found</p>
                  <button onClick={() => setPage("upload")} style={{ padding: "8px 20px",
                    background: "linear-gradient(135deg,#6366f1,#a855f7)", border: "none", borderRadius: 8,
                    color: "#fff", fontSize: 12, fontFamily: "inherit", cursor: "pointer" }}>
                    Upload your first repo →
                  </button>
                </div>
              )}

              <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
                {repos.map(repo => (
                  <div key={repo.id} onClick={() => openRepoChat(repo)}
                    style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12,
                      padding: "16px 20px", cursor: "pointer", transition: "border-color 0.15s",
                      display: "flex", alignItems: "center", gap: 16 }}
                    onMouseEnter={e => e.currentTarget.style.borderColor = "#6366f1"}
                    onMouseLeave={e => e.currentTarget.style.borderColor = "#1a1a2e"}>
                    <ScoreRing score={repo.qualityScore || 0} />
                    <div style={{ flex: 1 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 4 }}>
                        <span style={{ fontSize: 14, fontWeight: 600, color: "#e2e8f0", fontFamily: "'Syne',sans-serif" }}>
                          {repo.repoName || repo.name}
                        </span>
                        <StatusBadge status={repo.status || "pending"} />
                        {repo.language && (
                          <span style={{ fontSize: 10, padding: "2px 7px", borderRadius: 99, background: "#1a1a2e",
                            color: LANG_COLORS[repo.language] || "#9ca3af",
                            border: `1px solid ${LANG_COLORS[repo.language] || "#2a2a3e"}33` }}>
                            {repo.language}
                          </span>
                        )}
                      </div>
                      <p style={{ fontSize: 11, color: "#6b7280" }}>{repo.repoUrl || repo.url}</p>
                    </div>
                    <div style={{ display: "flex", gap: 20, textAlign: "center" }}>
                      <div>
                        <p style={{ fontSize: 18, fontWeight: 700, fontFamily: "'Syne',sans-serif",
                          color: (repo.bugCount||0) > 5 ? "#ef4444" : (repo.bugCount||0) > 0 ? "#f59e0b" : "#22c55e" }}>
                          {repo.bugCount || 0}
                        </p>
                        <p style={{ fontSize: 10, color: "#6b7280" }}>bugs</p>
                      </div>
                    </div>
                    <span style={{ color: "#6b7280", fontSize: 16 }}>→</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── UPLOAD ── */}
          {page === "upload" && (
            <div style={{ maxWidth: 560, margin: "0 auto" }}>
              <div style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 16, padding: 32 }}>
                <p style={{ fontSize: 12, color: "#6b7280", marginBottom: 24, lineHeight: 1.8 }}>
                  Paste a GitHub repository URL. CodeMind will clone, index, and run AI analysis automatically.
                </p>

                <ErrorBox msg={uploadError} />

                <div style={{ marginBottom: 16 }}>
                  <label style={{ display: "block", fontSize: 11, color: "#6b7280", marginBottom: 8,
                    letterSpacing: "0.08em", textTransform: "uppercase" }}>Repository URL</label>
                  <input value={repoUrl} onChange={e => setRepoUrl(e.target.value)}
                    placeholder="https://github.com/username/repository"
                    style={{ width: "100%", background: "#0a0a0f", border: "1px solid #1f1f2e", borderRadius: 8,
                      padding: "11px 14px", color: "#e2e8f0", fontSize: 13, fontFamily: "inherit" }}
                    onFocus={e => e.target.style.borderColor = "#6366f1"}
                    onBlur={e => e.target.style.borderColor = "#1f1f2e"} />
                </div>

                <div style={{ marginBottom: 20, display: "flex", flexDirection: "column", gap: 8 }}>
                  {["Detect bugs & vulnerabilities","Generate documentation","Code quality scoring","RAG indexing for AI chat"].map(opt => (
                    <label key={opt} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12, color: "#9ca3af", cursor: "pointer" }}>
                      <input type="checkbox" defaultChecked style={{ accentColor: "#6366f1" }} /> {opt}
                    </label>
                  ))}
                </div>

                {uploading && (
                  <div style={{ marginBottom: 16, padding: "12px 16px", background: "#0a0a0f",
                    border: "1px solid #1f1f2e", borderRadius: 8 }}>
                    <p style={{ fontSize: 12, color: "#818cf8", marginBottom: 8 }}>
                      Scanning repository... this may take a minute.
                    </p>
                    <div style={{ height: 4, background: "#1a1a2e", borderRadius: 2, overflow: "hidden" }}>
                      <div style={{ height: "100%", background: "linear-gradient(90deg,#6366f1,#a855f7)",
                        borderRadius: 2, width: "100%", animation: "slide 1.5s infinite" }}/>
                    </div>
                    <style>{`@keyframes slide { 0%{transform:translateX(-100%)} 100%{transform:translateX(100%)} }`}</style>
                  </div>
                )}

                {uploadDone && (
                  <div style={{ marginBottom: 16, padding: "12px 16px", background: "#052e16",
                    border: "1px solid #166534", borderRadius: 8, fontSize: 12, color: "#22c55e" }}>
                    ✓ Repository scanned successfully! View results in Repositories.
                  </div>
                )}

                <button onClick={handleUpload} disabled={uploading || !repoUrl.trim()}
                  style={{ width: "100%", padding: "12px 0",
                    background: uploading || !repoUrl.trim() ? "#1a1a2e" : "linear-gradient(135deg,#6366f1,#a855f7)",
                    border: "none", borderRadius: 8,
                    color: uploading || !repoUrl.trim() ? "#4b5563" : "#fff",
                    fontSize: 13, fontWeight: 600, fontFamily: "inherit",
                    cursor: uploading || !repoUrl.trim() ? "not-allowed" : "pointer" }}>
                  {uploading ? "Scanning..." : "Scan Repository →"}
                </button>
              </div>

              <div style={{ marginTop: 16, padding: "16px 20px", background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12 }}>
                <p style={{ fontSize: 11, color: "#6b7280", marginBottom: 10, letterSpacing: "0.06em", textTransform: "uppercase" }}>Supported Languages</p>
                {["TypeScript / JavaScript / React / Next.js","Java / Spring Boot","Python / FastAPI / Flask","Go / Rust / C++"].map(lang => (
                  <div key={lang} style={{ display: "flex", alignItems: "center", gap: 8, padding: "5px 0" }}>
                    <div style={{ width: 5, height: 5, borderRadius: "50%", background: "#22c55e" }}/>
                    <span style={{ fontSize: 12, color: "#9ca3af" }}>{lang}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ── AI CHAT ── */}
          {page === "chat" && (
            <div style={{ height: "calc(100vh - 100px)", display: "flex", gap: 16 }}>
              {/* Repo Sidebar */}
              <div style={{ width: 200, flexShrink: 0, display: "flex", flexDirection: "column", gap: 8 }}>
                <p style={{ fontSize: 11, color: "#6b7280", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 4 }}>
                  Repositories
                </p>
                {repos.length === 0 && (
                  <p style={{ fontSize: 11, color: "#4b5563" }}>No repos yet</p>
                )}
                {repos.map(r => (
                  <button key={r.id} onClick={() => openRepoChat(r)} style={{
                    width: "100%", padding: "10px 12px",
                    background: activeRepo?.id === r.id ? "#1a1a2e" : "transparent",
                    border: `1px solid ${activeRepo?.id === r.id ? "#6366f1" : "#1a1a2e"}`,
                    borderRadius: 8, textAlign: "left", cursor: "pointer", transition: "all 0.15s" }}>
                    <p style={{ fontSize: 12, color: activeRepo?.id === r.id ? "#818cf8" : "#9ca3af",
                      fontFamily: "inherit", marginBottom: 2 }}>{r.repoName || r.name}</p>
                    <p style={{ fontSize: 10, color: "#4b5563", fontFamily: "inherit" }}>{r.language || "unknown"}</p>
                  </button>
                ))}
              </div>

              {/* Chat Window */}
              <div style={{ flex: 1, display: "flex", flexDirection: "column", background: "#111118",
                border: "1px solid #1a1a2e", borderRadius: 12, overflow: "hidden" }}>
                <div style={{ padding: "14px 18px", borderBottom: "1px solid #1a1a2e",
                  display: "flex", alignItems: "center", gap: 10 }}>
                  <div style={{ width: 8, height: 8, borderRadius: "50%", background: activeRepo ? "#22c55e" : "#6b7280" }}/>
                  <span style={{ fontSize: 12, color: "#9ca3af" }}>
                    {activeRepo ? `Chatting with` : "Select a repository"}
                  </span>
                  {activeRepo && (
                    <span style={{ fontSize: 12, color: "#818cf8", fontWeight: 600 }}>
                      {activeRepo.repoName || activeRepo.name}
                    </span>
                  )}
                </div>

                {!activeRepo && (
                  <div style={{ flex: 1, display: "flex", alignItems: "center", justifyContent: "center" }}>
                    <p style={{ fontSize: 13, color: "#4b5563" }}>← Select a repository to start chatting</p>
                  </div>
                )}

                {activeRepo && (
                  <>
                    <div style={{ flex: 1, overflow: "auto", padding: "16px 18px",
                      display: "flex", flexDirection: "column", gap: 14 }}>
                      {messages.map((msg, i) => (
                        <div key={i} style={{ display: "flex", gap: 10, alignItems: "flex-start",
                          flexDirection: msg.role === "user" ? "row-reverse" : "row" }}>
                          <div style={{ width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
                            background: msg.role === "ai" ? "linear-gradient(135deg,#6366f1,#a855f7)" : "#1a1a2e",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: 11, color: msg.role === "ai" ? "#fff" : "#9ca3af", fontWeight: 600 }}>
                            {msg.role === "ai" ? "⬡" : userInitial}
                          </div>
                          <div style={{ maxWidth: "75%",
                            background: msg.role === "user" ? "#1a1a2e" : "#0d0d14",
                            border: `1px solid ${msg.role === "user" ? "#2a2a3e" : "#1a1a2e"}`,
                            borderRadius: msg.role === "user" ? "12px 4px 12px 12px" : "4px 12px 12px 12px",
                            padding: "10px 14px" }}>
                            <p style={{ fontSize: 12, color: "#c9cad6", lineHeight: 1.7, whiteSpace: "pre-wrap" }}>
                              {msg.text}
                            </p>
                          </div>
                        </div>
                      ))}
                      {chatLoading && (
                        <div style={{ display: "flex", gap: 10, alignItems: "flex-start" }}>
                          <div style={{ width: 26, height: 26, borderRadius: "50%",
                            background: "linear-gradient(135deg,#6366f1,#a855f7)",
                            display: "flex", alignItems: "center", justifyContent: "center",
                            fontSize: 11, color: "#fff" }}>⬡</div>
                          <div style={{ background: "#0d0d14", border: "1px solid #1a1a2e",
                            borderRadius: "4px 12px 12px 12px", padding: "10px 14px" }}>
                            <p style={{ fontSize: 12, color: "#6b7280" }}>Thinking...</p>
                          </div>
                        </div>
                      )}
                      <div ref={chatEndRef} />
                    </div>

                    <div style={{ padding: 14, borderTop: "1px solid #1a1a2e", display: "flex", gap: 8 }}>
                      <input value={input} onChange={e => setInput(e.target.value)}
                        onKeyDown={e => e.key === "Enter" && !chatLoading && sendMessage()}
                        placeholder={`Ask about ${activeRepo.repoName || activeRepo.name}...`}
                        disabled={chatLoading}
                        style={{ flex: 1, background: "#0a0a0f", border: "1px solid #1f1f2e", borderRadius: 8,
                          padding: "10px 14px", color: "#e2e8f0", fontSize: 12, fontFamily: "inherit" }}
                        onFocus={e => e.target.style.borderColor = "#6366f1"}
                        onBlur={e => e.target.style.borderColor = "#1f1f2e"} />
                      <button onClick={sendMessage} disabled={chatLoading || !input.trim()}
                        style={{ padding: "10px 16px",
                          background: chatLoading || !input.trim() ? "#1a1a2e" : "linear-gradient(135deg,#6366f1,#a855f7)",
                          border: "none", borderRadius: 8,
                          color: chatLoading || !input.trim() ? "#4b5563" : "#fff",
                          fontSize: 12, fontFamily: "inherit",
                          cursor: chatLoading || !input.trim() ? "not-allowed" : "pointer", fontWeight: 600 }}>
                        Send
                      </button>
                    </div>
                  </>
                )}
              </div>
            </div>
          )}

          {/* ── ANALYTICS ── */}
          {page === "analytics" && (
            <div>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 14, marginBottom: 24 }}>
                {[
                  { label: "Total Repositories", value: repos.length.toString(), delta: "indexed" },
                  { label: "Total Bugs Found", value: totalBugs.toString(), delta: "detected" },
                  { label: "Average Quality", value: avgScore + "%", delta: "score" },
                ].map(c => (
                  <div key={c.label} style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12, padding: "18px 20px" }}>
                    <p style={{ fontSize: 11, color: "#6b7280", marginBottom: 8, textTransform: "uppercase", letterSpacing: "0.06em" }}>{c.label}</p>
                    <div style={{ display: "flex", alignItems: "baseline", gap: 10 }}>
                      <span style={{ fontSize: 26, fontWeight: 700, color: "#e2e8f0", fontFamily: "'Syne',sans-serif" }}>{c.value}</span>
                      <span style={{ fontSize: 11, color: "#22c55e" }}>{c.delta}</span>
                    </div>
                  </div>
                ))}
              </div>

              <div style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12, padding: 20, marginBottom: 16 }}>
                <p style={{ fontSize: 12, color: "#9ca3af", marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.06em" }}>Repository Health Overview</p>
                {repos.length === 0 && <p style={{ fontSize: 12, color: "#4b5563" }}>No repositories to show.</p>}
                <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                  {repos.map(repo => (
                    <div key={repo.id} style={{ display: "flex", alignItems: "center", gap: 14 }}>
                      <span style={{ fontSize: 12, color: "#9ca3af", width: 140, flexShrink: 0, overflow: "hidden",
                        textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                        {repo.repoName || repo.name}
                      </span>
                      <div style={{ flex: 1, height: 6, background: "#1a1a2e", borderRadius: 3 }}>
                        <div style={{ height: "100%", borderRadius: 3, width: `${repo.qualityScore || 0}%`,
                          background: (repo.qualityScore||0) >= 90 ? "#22c55e" : (repo.qualityScore||0) >= 70 ? "#f59e0b" : "#ef4444",
                          transition: "width 0.6s ease" }}/>
                      </div>
                      <span style={{ fontSize: 12, color: "#6b7280", width: 30, textAlign: "right" }}>
                        {repo.qualityScore || 0}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div style={{ background: "#111118", border: "1px solid #1a1a2e", borderRadius: 12, padding: 20 }}>
                <p style={{ fontSize: 12, color: "#9ca3af", marginBottom: 16, textTransform: "uppercase", letterSpacing: "0.06em" }}>Status Breakdown</p>
                <div style={{ display: "grid", gridTemplateColumns: "repeat(3,1fr)", gap: 10 }}>
                  {[
                    { cat: "Clean", count: repos.filter(r => r.status === "clean").length, color: "#22c55e" },
                    { cat: "Issues", count: repos.filter(r => r.status === "issues").length, color: "#ef4444" },
                    { cat: "Reviewed", count: repos.filter(r => r.status === "reviewed").length, color: "#6366f1" },
                  ].map(c => (
                    <div key={c.cat} style={{ background: "#0a0a0f", border: "1px solid #1a1a2e",
                      borderRadius: 10, padding: "14px 16px", textAlign: "center" }}>
                      <p style={{ fontSize: 24, fontWeight: 700, color: c.color, fontFamily: "'Syne',sans-serif" }}>{c.count}</p>
                      <p style={{ fontSize: 11, color: "#6b7280", marginTop: 4 }}>{c.cat}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

        </div>
      </div>
    </div>
  );
}
