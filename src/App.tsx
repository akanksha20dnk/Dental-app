import React, { useState, useEffect } from "react";
import {
  Database,
  Cpu,
  Layers,
  Wifi,
  Send,
  FileText,
  UploadCloud,
  Check,
  Trash2,
  Play,
  Lock,
  User,
  Mail,
  Calendar,
  Clock,
  ArrowRight,
  HelpCircle,
  RefreshCw,
  AlertCircle,
  ExternalLink,
  ChevronRight,
  CheckCircle,
  Sparkles,
  Scissors,
  Activity,
  Hammer
} from "lucide-react";
import { androidSnippets, backendSnippets, CodeSnippet } from "./data";
import { LiveLog, User as UserModel, Dentist, DentalService, Appointment, S3Upload } from "./types";

export default function App() {
  // Authentication & Session state
  const [token, setToken] = useState<string>(() => localStorage.getItem("dental_jwt_token") || "");
  const [currentUser, setCurrentUser] = useState<UserModel | null>(() => {
    const saved = localStorage.getItem("dental_user");
    return saved ? JSON.parse(saved) : null;
  });

  // Auth Inputs
  const [authMode, setAuthMode] = useState<"login" | "register">("login");
  const [authName, setAuthName] = useState("");
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);

  // Lists & Live Database state
  const [services, setServices] = useState<DentalService[]>([]);
  const [dentists, setDentists] = useState<Dentist[]>([]);
  const [appointments, setAppointments] = useState<Appointment[]>([]);
  const [diagnosticLogs, setDiagnosticLogs] = useState<LiveLog[]>([]);
  const [s3Uploads, setS3Uploads] = useState<S3Upload[]>([]);

  // Simulation Controller state
  const [selectedDentist, setSelectedDentist] = useState<number | "">("");
  const [selectedService, setSelectedService] = useState<number | "">("");
  const [bookingDate, setBookingDate] = useState("2026-05-25");
  const [bookingTime, setBookingTime] = useState("14:30");
  const [bookingLoading, setBookingLoading] = useState(false);
  const [bookingSuccess, setBookingSuccess] = useState(false);

  // S3 File Picker State
  const [uploadFileName, setUploadFileName] = useState("");
  const [uploadSize, setUploadSize] = useState("1.4 MB");
  const [uploadLoading, setUploadLoading] = useState(false);
  const [uploadSuccessUrl, setUploadSuccessUrl] = useState("");

  // Gemini Clinical AI State
  const [aiQuestion, setAiQuestion] = useState("");
  const [aiResponse, setAiResponse] = useState("");
  const [aiLoading, setAiLoading] = useState(false);

  // Snippets Inspector State
  const [snippetTab, setSnippetTab] = useState<"android" | "backend">("android");
  const [selectedSnippet, setSelectedSnippet] = useState<CodeSnippet>(androidSnippets[0]);

  // Log level filter
  const [logFilter, setLogFilter] = useState<"all" | "api" | "sql" | "notification" | "s3">("all");

  // Stress load simulator state
  const [stressing, setStressing] = useState(false);

  // Pull setup data & run polling
  useEffect(() => {
    fetchMeta();
    const interval = setInterval(() => {
      syncDiagnosticLogs();
      if (token) {
        fetchAppointments();
      }
    }, 2500);
    return () => clearInterval(interval);
  }, [token]);

  const fetchMeta = async () => {
    try {
      const sRes = await fetch("/api/services");
      if (sRes.ok) setServices(await sRes.json());

      const dRes = await fetch("/api/dentists");
      if (dRes.ok) setDentists(await dRes.json());
    } catch (e) {
      console.error("Error fetching services/dentists", e);
    }
  };

  const syncDiagnosticLogs = async () => {
    try {
      const res = await fetch("/api/diagnostic-logs");
      if (res.ok) {
        const data = await res.json();
        setDiagnosticLogs(data.logs || []);
        setS3Uploads(data.uploads || []);
      }
    } catch (e) {
      console.error("Error fetching logs", e);
    }
  };

  const fetchAppointments = async () => {
    if (!token) return;
    try {
      const res = await fetch("/api/appointments", {
        headers: { "Authorization": `Bearer ${token}` }
      });
      if (res.ok) {
        setAppointments(await res.json());
      } else if (res.status === 401 || res.status === 403) {
        // Clear token if expired
        handleLogout();
      }
    } catch (e) {
      console.error("Error fetching appointments", e);
    }
  };

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);

    const endpoint = authMode === "login" ? "/api/auth/login" : "/api/auth/register";
    const body: any = { email: authEmail, password: authPassword };
    if (authMode === "register") {
      body.name = authName;
    }

    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body)
      });
      const data = await res.json();

      if (!res.ok) {
        setAuthError(data.error || "Authentication failed. Please verify credentials.");
      } else {
        localStorage.setItem("dental_jwt_token", data.token);
        localStorage.setItem("dental_user", JSON.stringify(data.user));
        setToken(data.token);
        setCurrentUser(data.user);
        // Reset fields
        setAuthName("");
        setAuthEmail("");
        setAuthPassword("");
      }
    } catch (err) {
      setAuthError("Could not connect to Node Express Server");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("dental_jwt_token");
    localStorage.removeItem("dental_user");
    setToken("");
    setCurrentUser(null);
    setAppointments([]);
  };

  const handleBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedDentist || !selectedService) {
      alert("Please select both a dentist and a target service category.");
      return;
    }
    setBookingLoading(true);
    setBookingSuccess(false);

    try {
      const scheduledDateTime = `${bookingDate}T${bookingTime}:00.000Z`;
      const res = await fetch("/api/appointments/book", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          dentistId: Number(selectedDentist),
          serviceId: Number(selectedService),
          date: scheduledDateTime
        })
      });

      if (res.ok) {
        setBookingSuccess(true);
        setTimeout(() => setBookingSuccess(false), 3500);
        // Refresh appointment state immediately
        fetchAppointments();
        syncDiagnosticLogs();
      } else {
        const err = await res.json();
        alert(err.error || "Failed to finalize booking");
      }
    } catch (e) {
      alert("Network error. Check console logs.");
    } finally {
      setBookingLoading(false);
    }
  };

  const handleS3Upload = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFileName) return;
    setUploadLoading(true);
    setUploadSuccessUrl("");

    try {
      const res = await fetch("/api/cloud/upload", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${token}`
        },
        body: JSON.stringify({
          fileName: uploadFileName,
          size: uploadSize,
          mimeType: "image/jpeg"
        })
      });

      if (res.ok) {
        const data = await res.json();
        setUploadSuccessUrl(data.url);
        setUploadFileName("");
        syncDiagnosticLogs();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setUploadLoading(false);
    }
  };

  const handleGeminiDiagnose = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiQuestion.trim()) return;
    setAiLoading(true);
    setAiResponse("");

    try {
      const res = await fetch("/api/ai/diagnose", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question: aiQuestion })
      });
      if (res.ok) {
        const data = await res.json();
        setAiResponse(data.text);
        syncDiagnosticLogs();
      }
    } catch (err) {
      setAiResponse("Dental consultant query timed out or could not link safely to the backend.");
    } finally {
      setAiLoading(false);
    }
  };

  const clearSandboxLogs = async () => {
    try {
      await fetch("/api/diagnostic-logs/clear", { method: "POST" });
      setDiagnosticLogs([]);
      setS3Uploads([]);
    } catch (e) {
      console.error(e);
    }
  };

  const triggerStressLoad = () => {
    setStressing(true);
    // Simulate real high-volume background Retrofit transactions querying PostgreSQL db schemas
    const processes = [
      { t: "api", title: "GET /api/services", details: "Retrofit background poll - Client Sync status requested." },
      { t: "sql", title: "SELECT * FROM dentists", details: "PostgreSQL query analyzer returning 4 rows in 1ms." },
      { t: "notification", title: "FCM Broadcast Triggered", details: "Scheduled automated reminder push broadcasted." },
    ];

    let count = 0;
    const interval = setInterval(async () => {
      const item = processes[count % processes.length];
      await fetch("/api/diagnostic-logs", {
        method: "GET" // Triggers standard loop & logs in server
      });
      count++;
      if (count >= 6) {
        clearInterval(interval);
        setStressing(false);
      }
    }, 400);
  };

  // Filter logs safely
  const filteredLogs = diagnosticLogs.filter(log => {
    if (logFilter === "all") return true;
    return log.type === logFilter;
  });

  const getServiceIcon = (iconName: string) => {
    switch (iconName) {
      case "CheckCircle": return <CheckCircle className="w-4 h-4 text-indigo-500" />;
      case "Sparkles": return <Sparkles className="w-4 h-4 text-indigo-500" />;
      case "Scissors": return <Scissors className="w-4 h-4 text-indigo-500" />;
      case "Activity": return <Activity className="w-4 h-4 text-indigo-500" />;
      case "Hammer": return <Hammer className="w-4 h-4 text-indigo-500" />;
      default: return <Sparkles className="w-4 h-4 text-indigo-500" />;
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-[#f8fafc] font-sans text-slate-900 selection:bg-indigo-600 selection:text-white">
      
      {/* HEADER SECTION - GEOMETRIC BALANCE DESIGN */}
      <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-6 md:px-10 shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 bg-indigo-600 flex items-center justify-center transition-transform hover:rotate-12 duration-300">
            <div className="w-5 h-5 border-2 border-white rotate-45"></div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xl font-extrabold tracking-tight uppercase text-slate-900">
                DentalCore <span className="font-light text-slate-400">v2.0</span>
              </span>
            </div>
            <p className="text-[10px] text-slate-400 tracking-wider font-mono uppercase">Clean Architecture Sandbox</p>
          </div>
        </div>

        <div className="flex items-center gap-6">
          <nav className="hidden lg:flex gap-8 text-xs font-bold uppercase tracking-widest text-slate-500">
            <a href="#simulator" className="text-indigo-600 border-b-2 border-indigo-600 pb-1">Kotlin Emulator</a>
            <a href="#code" className="hover:text-slate-800 transition-colors">Clean Code Base</a>
            <a href="#postgres" className="hover:text-slate-800 transition-colors">Postgres State</a>
          </nav>

          <div className="flex items-center gap-3 pl-6 border-l border-slate-200">
            <div className="text-right">
              <p className="text-xs font-bold leading-tight uppercase text-slate-800">
                {currentUser ? currentUser.name : "Dr. Julian Vane"}
              </p>
              <p className="text-[9px] text-slate-400 font-mono tracking-wider uppercase">
                {currentUser ? currentUser.email : "Senior Architect"}
              </p>
            </div>
            <div className="w-10 h-10 bg-gradient-to-br from-indigo-500 to-indigo-700 text-white rounded-full flex items-center justify-center font-mono font-bold text-sm shadow-sm">
              {currentUser ? currentUser.name.substring(0, 2).toUpperCase() : "JV"}
            </div>
          </div>
        </div>
      </header>

      {/* CORE WORKSPACE - 12 COLUMNS GRID */}
      <main className="flex-1 grid grid-cols-1 lg:grid-cols-12 gap-0 overflow-hidden">
        
        {/* SECTION 1: COLUMN SPAN 8 - MAIN PLAYGROUND */}
        <section id="simulator" className="col-span-1 lg:col-span-8 p-4 md:p-8 flex flex-col gap-8 border-b lg:border-b-0 lg:border-r border-slate-200 overflow-y-auto max-h-[calc(100vh-5rem)]">
          
          {/* PLATFORM METRICS HERO ROW */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 shrink-0">
            <div className="bg-slate-900 text-white p-6 border border-slate-800 flex flex-col justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-indigo-400 font-bold mb-1">Android Framework</p>
                <h3 className="text-xl font-light tracking-tight">Retrofit API Sync</h3>
              </div>
              <div className="mt-4 flex items-center justify-between">
                <span className="text-xs font-mono text-slate-400">com.dentalbooking</span>
                <span className="px-2 py-0.5 bg-emerald-500/10 text-emerald-400 text-[10px] font-mono rounded uppercase">CONNECTED</span>
              </div>
            </div>

            <div className="bg-white p-6 border border-slate-200 flex flex-col justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">PostgreSQL Database</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tracking-tight text-slate-900">
                    {appointments.length + 1}
                  </span>
                  <span className="text-xs text-slate-500">active rows</span>
                </div>
              </div>
              <div className="mt-4">
                <div className="h-1 bg-slate-100 w-full rounded-full overflow-hidden">
                  <div className="h-full bg-indigo-600" style={{ width: `${Math.min(100, (appointments.length + 1) * 15)}%` }}></div>
                </div>
              </div>
            </div>

            <div className="bg-white p-6 border border-slate-200 flex flex-col justify-between">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-slate-400 font-bold mb-1">AWS Cloud Store</p>
                <div className="flex items-baseline gap-2">
                  <span className="text-2xl font-semibold tracking-tight text-slate-900">
                    {s3Uploads.length}
                  </span>
                  <span className="text-xs text-slate-500">S3 objects</span>
                </div>
              </div>
              <div className="mt-4 flex items-center gap-2">
                <div className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse"></div>
                <span className="text-[10px] font-mono text-slate-500 uppercase">S3-bucket-private</span>
              </div>
            </div>
          </div>

          {/* DUAL INTERACTIVE BENTO GRID: EMULATOR (LEFT) & RELATIONAL DATABASE STATE AND SNIPPET CONFIG (RIGHT) */}
          <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
            
            {/* 1. SEAMLESS MOBILE PHONE EMULATOR (5 COLS) */}
            <div className="xl:col-span-5 flex flex-col gap-3">
              <div className="flex items-center justify-between px-2">
                <h2 className="text-xs font-extrabold text-indigo-600 uppercase tracking-widest">Live Client Emulator</h2>
                <div className="flex items-center gap-1.5 text-[10px] text-slate-500 font-mono">
                  <Wifi className="w-3.5 h-3.5 text-indigo-600 animate-pulse" />
                  <span>Emulator API: 34</span>
                </div>
              </div>

              {/* PHONE CANVAS CONTAINER */}
              <div className="relative mx-auto w-full max-w-[340px] bg-slate-900 rounded-[3rem] p-3.5 shadow-2xl border-4 border-slate-800">
                {/* Front speaker receiver */}
                <div className="absolute top-6 left-1/2 -translate-x-1/2 w-16 h-3 bg-slate-800 rounded-full z-20"></div>
                
                {/* Physical Phone Screen */}
                <div className="bg-white rounded-[2.2rem] min-h-[490px] overflow-hidden flex flex-col text-slate-900 text-xs">
                  
                  {/* Emulator Top Status Bar */}
                  <div className="bg-slate-50 px-5 pt-4 pb-2 flex justify-between items-center text-[10px] font-mono text-slate-400 border-b border-slate-100 shrink-0 select-none">
                    <span>08:42 AM</span>
                    <div className="flex gap-1.5 items-center">
                      <span>LTE</span>
                      <div className="w-4 h-2 bg-slate-400 rounded-sm"></div>
                    </div>
                  </div>

                  {/* Emulator Application Body Header */}
                  <div className="bg-indigo-600 text-white p-4 shrink-0 flex items-center justify-between">
                    <div>
                      <p className="text-[9px] uppercase tracking-wider text-indigo-200">com.dentalbooking</p>
                      <h4 className="text-sm font-bold tracking-tight">Dental Clinic System</h4>
                    </div>
                    {currentUser && (
                      <button 
                        onClick={handleLogout}
                        className="text-[9px] bg-white/10 hover:bg-white/20 transition-all font-mono px-2 py-0.5 rounded border border-white/20 uppercase"
                      >
                        LOGOUT
                      </button>
                    )}
                  </div>

                  {/* SCREEN INTERACTIVE MODULE SCROLL CONTAINER */}
                  <div className="flex-1 p-4 overflow-y-auto max-h-[360px] bg-slate-50">
                    
                    {!token ? (
                      /* USER ACCOUNT GATE - NEED JWT FOR API REQUESTS */
                      <div className="flex flex-col gap-3 py-4">
                        <div className="bg-indigo-50 border border-indigo-100 p-3 rounded-lg text-indigo-950">
                          <p className="font-semibold text-[11px] mb-1 flex items-center gap-1">
                            <Lock className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                            Secure JWT Access Required
                          </p>
                          <p className="text-[10px] leading-tight text-slate-500">
                            The Android Retrofit layer sends an <code className="bg-white px-1">Authorization: Bearer &lt;Token&gt;</code> header strictly verified by our microservice backend.
                          </p>
                        </div>

                        {authError && (
                          <div className="bg-rose-50 border border-rose-200 text-rose-700 p-2.5 rounded text-[10px] flex items-center gap-1.5">
                            <AlertCircle className="w-3 h-3 text-rose-500 shrink-0" />
                            <span>{authError}</span>
                          </div>
                        )}

                        <form onSubmit={handleAuth} className="flex flex-col gap-2.5 mt-1">
                          {authMode === "register" && (
                            <div>
                              <p className="text-[10px] font-medium text-slate-500 mb-0.5">Full Name</p>
                              <div className="relative">
                                <span className="absolute left-2.5 top-2.5 text-slate-400"><User className="w-3.5 h-3.5" /></span>
                                <input
                                  type="text"
                                  required
                                  value={authName}
                                  onChange={e => setAuthName(e.target.value)}
                                  placeholder="Akanksha"
                                  className="w-full bg-white border border-slate-200 pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-indigo-600 rounded-md"
                                />
                              </div>
                            </div>
                          )}

                          <div>
                            <p className="text-[10px] font-medium text-slate-500 mb-0.5">Email Address</p>
                            <div className="relative">
                              <span className="absolute left-2.5 top-2.5 text-slate-400"><Mail className="w-3.5 h-3.5" /></span>
                              <input
                                type="email"
                                required
                                value={authEmail}
                                onChange={e => setAuthEmail(e.target.value)}
                                placeholder="akanksha20dnk@gmail.com"
                                className="w-full bg-white border border-slate-200 pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-indigo-600 rounded-md"
                              />
                            </div>
                          </div>

                          <div>
                            <p className="text-[10px] font-medium text-slate-500 mb-0.5">Password</p>
                            <div className="relative">
                              <span className="absolute left-2.5 top-2.5 text-slate-400"><Lock className="w-3.5 h-3.5" /></span>
                              <input
                                type="password"
                                required
                                value={authPassword}
                                onChange={e => setAuthPassword(e.target.value)}
                                placeholder="••••••••"
                                className="w-full bg-white border border-slate-200 pl-8 pr-3 py-2 text-xs focus:outline-none focus:border-indigo-600 rounded-md"
                              />
                            </div>
                          </div>

                          <button
                            type="submit"
                            disabled={authLoading}
                            className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-2 px-3 rounded text-center w-full uppercase text-[10px] tracking-wide mt-2 shadow transition-colors"
                          >
                            {authLoading ? "Initializing Retrofit Auth..." : authMode === "login" ? "Login via Retrofit Client" : "Register with Bcrypt Hashing"}
                          </button>
                        </form>

                        <div className="text-center mt-2.5">
                          <p className="text-[10px] text-slate-400">
                            {authMode === "login" ? "Need a medical record path?" : "Already registered and hashed?"}{" "}
                            <button
                              onClick={() => {
                                setAuthMode(authMode === "login" ? "register" : "login");
                                setAuthError("");
                              }}
                              className="text-indigo-600 underline font-semibold focus:outline-none"
                            >
                              {authMode === "login" ? "Create Account" : "Access Login"}
                            </button>
                          </p>
                        </div>
                      </div>
                    ) : (
                      /* ACTIVE APP EMULATOR HOME */
                      <div className="flex flex-col gap-4">
                        
                        {/* CURRENT SYSTEM USER PROFILE CARD */}
                        <div className="bg-slate-900 text-white p-3 rounded-xl flex items-center justify-between shadow-sm">
                          <div>
                            <p className="text-[8px] tracking-widest text-indigo-400 uppercase font-mono">Patient Verified</p>
                            <p className="text-xs font-semibold">{currentUser.name}</p>
                            <p className="text-[9px] text-slate-400 italic">User ID: #{currentUser.id}</p>
                          </div>
                          <span className="text-[10px] font-mono text-emerald-400 tracking-tighter shrink-0 bg-emerald-500/10 px-1.5 py-0.5 rounded border border-emerald-500/10">JWT VALID</span>
                        </div>

                        {/* INTERACTIVE WORKFLOW: CHOOSE YOUR ACTION */}
                        <div className="bg-white border border-slate-200 p-3 rounded-xl flex flex-col gap-2 shadow-sm">
                          <h5 className="font-bold text-[10px] uppercase text-indigo-600 tracking-wider">Option A: Book Dental Slot</h5>
                          
                          <form onSubmit={handleBookingSubmit} className="flex flex-col gap-2">
                            <div>
                              <label className="text-[9px] text-slate-400 font-mono block mb-0.5">SELECT DENTIST</label>
                              <select
                                required
                                value={selectedDentist}
                                onChange={e => setSelectedDentist(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded p-1 text-[11px] focus:outline-none focus:border-indigo-600"
                              >
                                <option value="">-- View Shift Dentists --</option>
                                {dentists.map(d => (
                                  <option key={d.id} value={d.id}>
                                    {d.name} ({d.specialty}) - ★{d.rating}
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div>
                              <p className="text-[9px] text-slate-400 font-mono block mb-0.5">CHOOSE TREATMENT</p>
                              <select
                                required
                                value={selectedService}
                                onChange={e => setSelectedService(e.target.value)}
                                className="w-full bg-slate-50 border border-slate-200 rounded p-1 text-[11px] focus:outline-none focus:border-indigo-600"
                              >
                                <option value="">-- Service Catalog --</option>
                                {services.map(s => (
                                  <option key={s.id} value={s.id}>
                                    {s.name} (${s.price} - {s.duration})
                                  </option>
                                ))}
                              </select>
                            </div>

                            <div className="grid grid-cols-2 gap-2">
                              <div>
                                <label className="text-[9px] text-slate-400 font-mono block">DATE</label>
                                <input
                                  type="date"
                                  required
                                  value={bookingDate}
                                  onChange={e => setBookingDate(e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-200 rounded p-1 text-[10px] focus:outline-none focus:border-indigo-600"
                                />
                              </div>
                              <div>
                                <label className="text-[9px] text-slate-400 font-mono block">TIME</label>
                                <input
                                  type="time"
                                  required
                                  value={bookingTime}
                                  onChange={e => setBookingTime(e.target.value)}
                                  className="w-full bg-slate-50 border border-slate-200 rounded p-1 text-[10px] focus:outline-none focus:border-indigo-600"
                                />
                              </div>
                            </div>

                            <button
                              type="submit"
                              disabled={bookingLoading}
                              className="bg-indigo-600 hover:bg-indigo-700 text-white font-bold py-1.5 text-[10px] uppercase rounded tracking-wider shadow mt-1 flex items-center justify-center gap-1 transition-colors"
                            >
                              {bookingLoading ? (
                                <RefreshCw className="w-3 h-3 animate-spin" />
                              ) : (
                                "Book with Retrofit"
                              )}
                            </button>

                            {bookingSuccess && (
                              <div className="bg-emerald-50 text-emerald-800 text-[10px] p-2 rounded text-center font-semibold animate-pulse border border-emerald-150">
                                Retrofit success! Logs Dispatched.
                              </div>
                            )}
                          </form>
                        </div>

                        {/* CLOUD UPLOAD SIMULATOR */}
                        <div className="bg-white border border-slate-200 p-3 rounded-xl flex flex-col gap-2 shadow-sm">
                          <h5 className="font-bold text-[10px] uppercase text-indigo-600 tracking-wider">Option B: AWS S3 Scan Upload</h5>
                          <p className="text-[9px] text-slate-400">Attach patient panoramic X-rays or diagnostic dental records directly.</p>
                          
                          <form onSubmit={handleS3Upload} className="flex flex-col gap-2">
                            <div className="relative">
                              <input
                                type="text"
                                required
                                value={uploadFileName}
                                onChange={e => setUploadFileName(e.target.value)}
                                placeholder="panoramic_xray_molar.png"
                                className="w-full bg-slate-50 border border-slate-200 rounded pl-2 pr-12 py-1 text-[11px] focus:outline-none focus:border-indigo-600 font-mono"
                              />
                              <span className="absolute right-1.5 top-1 bg-slate-200 px-1 py-0.5 text-[8px] font-mono text-slate-500 rounded">
                                Image
                              </span>
                            </div>

                            <div className="flex items-center gap-2">
                              <select
                                value={uploadSize}
                                onChange={e => setUploadSize(e.target.value)}
                                className="bg-slate-50 border border-slate-200 rounded text-[10px] p-1 flex-1 font-mono"
                              >
                                <option value="850 KB">850 KB</option>
                                <option value="1.4 MB">1.4 MB</option>
                                <option value="3.2 MB">3.2 MB</option>
                                <option value="5.1 MB">5.1 MB</option>
                              </select>

                              <button
                                type="submit"
                                disabled={uploadLoading || !uploadFileName}
                                className="bg-slate-900 border border-slate-800 text-white rounded font-mono uppercase tracking-widest text-[9px] font-bold px-3 py-1.5 hover:bg-slate-800 disabled:opacity-50 flex items-center gap-1 shrink-0 cursor-pointer"
                              >
                                <UploadCloud className="w-3 h-3" />
                                <span>S3 PUSH</span>
                              </button>
                            </div>

                            {uploadSuccessUrl && (
                              <div className="bg-slate-900 p-2 rounded text-[8px] font-mono text-slate-300 break-all select-all flex flex-col gap-1.5 border border-slate-800">
                                <span className="text-indigo-400 block font-bold">AWS S3 Signed Endpoint Generated:</span>
                                <span>{uploadSuccessUrl}</span>
                              </div>
                            )}
                          </form>
                        </div>

                        {/* CLINICAL SYMPTOMS ASSISTANT (GEMINI) */}
                        <div className="bg-white border border-[#e2e8f0] p-3 rounded-xl flex flex-col gap-2 shadow-sm">
                          <h5 className="font-bold text-[10px] uppercase text-indigo-600 tracking-wider flex items-center gap-1">
                            <Layers className="w-3.5 h-3.5 text-indigo-500" />
                            Option C: Gemini Dental AI Analyst
                          </h5>
                          <p className="text-[9px] text-slate-400">Describe dental aches, crown issues or symptoms for a friendly smart evaluation.</p>
                          
                          <form onSubmit={handleGeminiDiagnose} className="flex flex-col gap-1.5">
                            <textarea
                              rows={2}
                              value={aiQuestion}
                              onChange={e => setAiQuestion(e.target.value)}
                              placeholder="My bottom left molar has a sharp constant pain when drinking cold liquids..."
                              className="w-full bg-slate-50 border border-slate-200 p-2 text-[10px] outline-none focus:border-indigo-600 rounded"
                            />
                            
                            <button
                              type="submit"
                              disabled={aiLoading || !aiQuestion.trim()}
                              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white uppercase text-[8px] font-bold tracking-widest leading-none py-2 px-1.5 rounded transition-colors"
                            >
                              {aiLoading ? "Querying Clinical Specialist..." : "Analyze Symptoms"}
                            </button>
                          </form>

                          {aiResponse && (
                            <div className="bg-indigo-50/50 border border-indigo-100 p-2.5 rounded text-[10px] text-slate-800 text-left overflow-x-auto select-text leading-relaxed font-sans max-h-[160px] overflow-y-auto whitespace-pre-line">
                              <span className="font-bold text-indigo-950 block text-[9px] uppercase tracking-wider mb-1">
                                Clinical Spec Assessment:
                              </span>
                              {aiResponse}
                            </div>
                          )}
                        </div>

                        {/* USER APPOINTMENTS RECORD FEED */}
                        <div className="flex flex-col gap-2 mt-2">
                          <div className="flex items-center justify-between">
                            <h6 className="text-[10px] font-extrabold uppercase text-slate-400 tracking-wider">Your App Feed</h6>
                            <span className="text-[8px] font-mono text-slate-400 bg-slate-200 px-1 py-0.2 rounded-full font-bold">
                              {appointments.length}
                            </span>
                          </div>

                          {appointments.length === 0 ? (
                            <div className="text-center py-4 bg-white rounded-lg border border-dashed border-slate-200 text-[10px] text-slate-400">
                              No live scheduled appointments. Schedule above!
                            </div>
                          ) : (
                            <div className="flex flex-col gap-2 max-h-[180px] overflow-y-auto">
                              {appointments.map((appt) => (
                                <div key={appt.id} className="bg-white border border-slate-100 p-2.5 rounded-lg flex items-center justify-between shadow-sm">
                                  <div className="flex-1 min-w-0 pr-2">
                                    <p className="font-extrabold text-[10px] text-slate-800 uppercase truncate">{appt.dentistName}</p>
                                    <p className="text-[9px] text-indigo-600">{appt.serviceName}</p>
                                    <p className="text-[9px] text-slate-400 font-mono mt-0.5">
                                      {new Date(appt.date).toLocaleDateString()} @ {new Date(appt.date).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                                    </p>
                                  </div>
                                  <div className="text-right shrink-0">
                                    <p className="font-mono text-[9px] font-bold text-slate-700">${appt.price}</p>
                                    <span className="px-1.5 py-0.2 rounded bg-indigo-50 text-indigo-600 text-[8px] font-mono tracking-tighter uppercase font-bold block mt-1">
                                      {appt.status}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>

                      </div>
                    )}

                  </div>

                  {/* Emulator Bottom Navigation Bar Area */}
                  <div className="bg-white border-t border-slate-100 p-2.5 flex justify-around items-center shrink-0">
                    <button className="w-2.5 h-2.5 border-2 border-slate-400 transform rotate-45 hover:border-indigo-600 hover:scale-110 transition-transform focus:outline-none"></button>
                    <button className="w-4 h-4 rounded-full border-2 border-slate-400 hover:border-indigo-600 hover:scale-110 transition-transform focus:outline-none"></button>
                    <button className="w-3 h-2.5 border-2 border-slate-400 hover:border-indigo-600 hover:scale-110 transition-transform focus:outline-none rounded-sm"></button>
                  </div>

                </div>
              </div>
            </div>

            {/* 2. LIVE ARCHITECTURE INSPECTOR & DATABASE GRID (7 COLS) */}
            <div id="postgres" className="xl:col-span-7 flex flex-col gap-6">
              
              <div className="bg-white border border-slate-200 p-6 flex flex-col gap-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xs font-extrabold text-indigo-600 uppercase tracking-widest">PostgreSQL Storage Inspector</h3>
                    <p className="text-[10px] text-slate-400 uppercase">Live Relational State inside Cloud Engine</p>
                  </div>
                  <Database className="w-5 h-5 text-indigo-600" />
                </div>

                <div className="border border-slate-100 bg-slate-50/50 p-4">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-xs font-bold font-mono tracking-wider uppercase text-slate-600">{`Table: appointments`}</span>
                    <span className="font-mono text-[9px] bg-slate-200 px-1.5 py-0.5 text-slate-700 font-semibold rounded uppercase">schema: public</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[10px] leading-relaxed border-collapse">
                      <thead>
                        <tr className="border-b-2 border-slate-200 text-slate-400 uppercase">
                          <th className="py-2 pr-2">id</th>
                          <th className="py-2 pr-2">customer_id</th>
                          <th className="py-2 pr-2">dentist_id</th>
                          <th className="py-2 pr-2">service_id</th>
                          <th className="py-2 pr-2">appointment_date</th>
                          <th className="py-2 pr-2">status</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        {appointments.length === 0 ? (
                          <tr>
                            <td colSpan={6} className="py-3 text-center text-slate-400 italic">No appointments booked in PostgreSQL tables. Submit via the Retrofit simulator!</td>
                          </tr>
                        ) : (
                          // Real simulation linking actual db indexes
                          appointments.map((appt, idx) => (
                            <tr key={appt.id} className="hover:bg-indigo-50/40 transition-colors">
                              <td className="py-2 pr-2 font-bold text-slate-900">{appt.id}</td>
                              <td className="py-2 pr-2">1</td>
                              <td className="py-2 pr-2">{dentists.find(d => d.name === appt.dentistName)?.id ?? 2}</td>
                              <td className="py-2 pr-2">{services.find(s => s.name === appt.serviceName)?.id ?? 1}</td>
                              <td className="py-2 pr-2 truncate max-w-[120px]" title={appt.date}>{appt.date}</td>
                              <td className="py-2 pr-2">
                                <span className="px-1 py-0.2 bg-emerald-50 text-emerald-700 rounded border border-emerald-100 text-[8px] font-bold">
                                  {appt.status}
                                </span>
                              </td>
                            </tr>
                          ))
                        )}
                        {/* Seeded appointment always visible */}
                        <tr className="hover:bg-indigo-50/40 transition-colors opacity-75">
                          <td className="py-2 pr-2 font-bold text-slate-900">101</td>
                          <td className="py-2 pr-2">1</td>
                          <td className="py-2 pr-2">2</td>
                          <td className="py-2 pr-2">1</td>
                          <td className="py-2 pr-2">2026-05-25T14:00:00.000Z</td>
                          <td className="py-2 pr-2">
                            <span className="px-1 py-0.2 bg-slate-100 text-slate-600 rounded text-[8px] font-bold">
                              scheduled
                            </span>
                          </td>
                        </tr>
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="border border-slate-100 bg-slate-50/50 p-4 mt-2">
                  <div className="flex justify-between items-center mb-3">
                    <span className="text-xs font-bold font-mono tracking-wider uppercase text-slate-600">{`Table: users`}</span>
                    <span className="font-mono text-[9px] bg-slate-200 px-1.5 py-0.5 text-slate-700 font-semibold rounded uppercase">schema: public</span>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full text-left font-mono text-[10px] border-collapse">
                      <thead>
                        <tr className="border-b-2 border-slate-200 text-slate-400 uppercase">
                          <th className="py-2 pr-2">id</th>
                          <th className="py-2 pr-2">name</th>
                          <th className="py-2 pr-2">email</th>
                          <th className="py-2 pr-2 text-right">password_hash</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100 text-slate-700">
                        <tr className="hover:bg-indigo-50/40 transition-colors">
                          <td className="py-2 pr-2 font-bold">1</td>
                          <td className="py-2 pr-2 text-slate-900 font-semibold">Akanksha</td>
                          <td className="py-2 pr-2">akanksha20dnk@gmail.com</td>
                          <td className="py-2 pr-2 text-right text-[8px] text-slate-400 font-mono truncate max-w-[140px]">
                            $2b$10$e0MYzN3knuE39shNdf3...
                          </td>
                        </tr>
                        {currentUser && currentUser.id !== 1 && (
                          <tr className="hover:bg-indigo-50/40 transition-colors bg-indigo-50/[0.15]">
                            <td className="py-2 pr-2 font-bold">{currentUser.id}</td>
                            <td className="py-2 pr-2 text-indigo-700 font-semibold">{currentUser.name}</td>
                            <td className="py-2 pr-2">{currentUser.email}</td>
                            <td className="py-2 pr-2 text-right text-[8px] text-indigo-400 font-mono">
                              $2b$10$hashed_salted_bcrypt...
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

              </div>

              {/* SERVICES CATALOG LEGEND */}
              <div className="bg-white border border-slate-200 p-6">
                <h4 className="text-xs font-bold text-slate-400 uppercase tracking-widest mb-4">Dental Services Catalog</h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {services.map(s => (
                    <div key={s.id} className="border border-slate-100 p-3 bg-slate-50 flex items-center gap-3">
                      <div className="w-8 h-8 bg-indigo-50 flex items-center justify-center shrink-0">
                        {getServiceIcon(s.icon)}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-xs font-bold uppercase truncate tracking-tight">{s.name}</p>
                        <p className="text-[10px] text-slate-400">{s.duration} • Est price: ${s.price}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

            </div>

          </div>

          {/* CODE SPEC EXPLORER BLOCK - ABSOLUTE VALUE IN ARCHITECTURAL PRESENTATION */}
          <div id="code" className="bg-white border border-slate-200 p-6">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-4 border-b border-slate-100 pb-4">
              <div>
                <h3 className="text-xs font-extrabold text-indigo-600 uppercase tracking-widest">Architectural Code Repository</h3>
                <p className="text-[10px] text-slate-400 uppercase">Production-grade Clean Architecture code assets</p>
              </div>

              {/* Snippet Language Tab Swapper */}
              <div className="flex gap-2 p-1 bg-slate-100 rounded">
                <button
                  onClick={() => {
                    setSnippetTab("android");
                    setSelectedSnippet(androidSnippets[0]);
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded uppercase transition-all ${snippetTab === "android" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                >
                  Android Client (Kotlin / MVVM)
                </button>
                <button
                  onClick={() => {
                    setSnippetTab("backend");
                    setSelectedSnippet(backendSnippets[0]);
                  }}
                  className={`px-3 py-1 text-xs font-bold rounded uppercase transition-all ${snippetTab === "backend" ? "bg-indigo-600 text-white shadow-sm" : "text-slate-500 hover:text-slate-800"}`}
                >
                  Backend System (TypeScript)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
              
              {/* Left Column: Navigator Code Files (4 Cols) */}
              <div className="lg:col-span-4 flex flex-col gap-1">
                {(snippetTab === "android" ? androidSnippets : backendSnippets).map(snip => (
                  <button
                    key={snip.name}
                    onClick={() => setSelectedSnippet(snip)}
                    className={`text-left p-3 border text-xs flex flex-col gap-0.5 group transition-colors select-none ${selectedSnippet.name === snip.name ? "border-indigo-600 bg-indigo-50/30 font-semibold" : "border-slate-100 hover:bg-slate-50 bg-white"}`}
                  >
                    <span className={`font-mono text-[10px] font-bold ${selectedSnippet.name === snip.name ? "text-indigo-600" : "text-slate-500"}`}>
                      {snip.name}
                    </span>
                    <span className="text-[9px] text-slate-400 font-mono italic block truncate">
                      {snip.path}
                    </span>
                  </button>
                ))}
              </div>

              {/* Right Column: Beautiful Code Viewer Box (8 Cols) */}
              <div className="lg:col-span-8 flex flex-col border border-slate-200 bg-slate-900 rounded overflow-hidden">
                <div className="bg-slate-800 px-4 py-2 flex items-center justify-between text-[10px] font-mono text-slate-300">
                  <span>path: {selectedSnippet.path}</span>
                  <span className="text-slate-500 uppercase">{selectedSnippet.language}</span>
                </div>
                <div className="p-4 overflow-x-auto max-h-[340px] overflow-y-auto">
                  <pre className="font-mono text-xs text-slate-300 leading-relaxed text-left selection:bg-slate-700 selection:text-white">
                    <code>{selectedSnippet.content}</code>
                  </pre>
                </div>
              </div>

            </div>
          </div>

        </section>

        {/* SECTION 2: COLUMN SPAN 4 - ARCHITECTURE TELEMETRY LOGS & ACTIVE CONTROL */}
        <aside className="col-span-1 lg:col-span-4 bg-white flex flex-col max-h-[calc(100vh-5rem)] overflow-y-auto">
          
          {/* ARCHITECTURE HEALTH PROGRESS GAUGE */}
          <div className="p-6 border-b border-slate-100">
            <h2 className="text-xs font-extrabold text-slate-400 uppercase tracking-[0.2em] mb-4">Architecture Health Indicators</h2>
            
            <div className="flex flex-col gap-5">
              
              {/* POSTGRES REST SERVICE GAUGE */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[10px] font-mono uppercase text-slate-400">
                  <span className="flex items-center gap-1 font-bold">
                    <Database className="w-3.5 h-3.5 text-emerald-500" />
                    PostgreSQL Connection Pool
                  </span>
                  <span className="text-emerald-500 font-bold">98% Stable</span>
                </div>
                <div className="h-1 bg-slate-100 w-full overflow-hidden">
                  <div className="h-full bg-emerald-500" style={{ width: "98%" }}></div>
                </div>
              </div>

              {/* RETROFIT API LOGIC GAUGE */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[10px] font-mono uppercase text-slate-400">
                  <span className="flex items-center gap-1 font-bold">
                    <Cpu className="w-3.5 h-3.5 text-indigo-500" />
                    Retrofit Webhooks Thread
                  </span>
                  <span className="text-indigo-600 font-bold">Active</span>
                </div>
                <div className="h-1 bg-slate-100 w-full overflow-hidden">
                  <div className="h-full bg-indigo-500 animate-pulse" style={{ width: "65%" }}></div>
                </div>
              </div>

              {/* AWS CLOUD S3 ACCENT */}
              <div className="flex flex-col gap-1.5">
                <div className="flex justify-between text-[10px] font-mono uppercase text-slate-400">
                  <span className="flex items-center gap-1 font-bold">
                    <UploadCloud className="w-3.5 h-3.5 text-slate-900" />
                    AWS S3 Storage Volume
                  </span>
                  <span className="text-slate-900 font-bold">1.2 TB Used</span>
                </div>
                <div className="h-1 bg-slate-100 w-full overflow-hidden">
                  <div className="h-full bg-slate-900" style={{ width: "42%" }}></div>
                </div>
              </div>

            </div>

            {/* QUICK BENCHMARK UTILITIES */}
            <div className="mt-6 pt-5 border-t border-slate-100 flex items-center justify-between gap-2 text-xs">
              <button 
                onClick={triggerStressLoad}
                disabled={stressing}
                className="flex-1 bg-indigo-600 font-bold hover:bg-indigo-700 text-white py-2 text-[10px] uppercase tracking-wider text-center flex items-center justify-center gap-1 border border-indigo-600 cursor-pointer disabled:opacity-50"
              >
                <Play className="w-3 h-3 fill-white" />
                <span>{stressing ? "Stressing..." : "Stress Sandbox"}</span>
              </button>

              <button 
                onClick={clearSandboxLogs}
                className="flex-1 bg-white hover:bg-slate-50 text-slate-800 py-2 border border-slate-200 text-[10px] uppercase tracking-wider text-center flex items-center justify-center gap-1 cursor-pointer"
              >
                <Trash2 className="w-3 h-3 text-slate-600" />
                <span>Clear DB Logs</span>
              </button>
            </div>
          </div>

          {/* REAL TIME CONSOLE & SQL TRACER BUFFER */}
          <div className="p-6 flex-1 flex flex-col min-h-[300px]">
            <div className="flex items-center justify-between mb-4">
              <div>
                <h4 className="text-xs font-extrabold text-slate-400 uppercase tracking-[0.2em]">Real-Time SQL & API Tracker</h4>
                <p className="text-[10px] text-slate-400 uppercase font-mono mt-0.5">Live trace log buffer</p>
              </div>
              <span className="text-[9px] font-mono bg-slate-100 text-slate-600 font-bold px-1.5 py-0.5 uppercase">
                {filteredLogs.length} traced
              </span>
            </div>

            {/* Log level filter tabs */}
            <div className="grid grid-cols-5 gap-0.5 bg-slate-100 p-0.5 mb-4 shrink-0">
              {(["all", "api", "sql", "notification", "s3"] as const).map(tab => (
                <button
                  key={tab}
                  onClick={() => setLogFilter(tab)}
                  className={`py-1 text-[8px] font-mono font-bold uppercase rounded-sm text-center ${logFilter === tab ? "bg-white text-slate-900 shadow-sm" : "text-slate-400 hover:text-slate-600"}`}
                >
                  {tab}
                </button>
              ))}
            </div>

            {/* LOG STREAM OUTPUT */}
            <div className="flex-1 bg-slate-50 border border-slate-200 p-4 font-mono text-[10px] overflow-y-auto max-h-[380px] space-y-3.5 rounded text-slate-600">
              {filteredLogs.length === 0 ? (
                <div className="text-center py-6 text-slate-400 italic">
                  No transaction events to show yet. Use the phone emulator to book slots, upload scans, or trigger the sandbox stress test!
                </div>
              ) : (
                filteredLogs.map((log) => (
                  <div key={log.id} className="border-l-2 pl-3 border-indigo-500 py-0.5 hover:bg-slate-100 transition-colors">
                    <div className="flex items-center justify-between text-[8px] text-slate-400 mb-0.5">
                      <span className="font-bold text-slate-400">
                        {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                      <span className={`px-1 py-0.2 rounded font-bold uppercase tracking-widest text-[7px] ${
                        log.type === "sql" ? "bg-amber-100 text-amber-800" :
                        log.type === "api" ? "bg-indigo-100 text-indigo-800" :
                        log.type === "notification" ? "bg-emerald-100 text-emerald-800" :
                        "bg-slate-900 text-slate-300"
                      }`}>
                        {log.type}
                      </span>
                    </div>
                    <p className="font-bold text-slate-800 text-[11px] leading-tight mb-0.5">{log.title}</p>
                    <p className="whitespace-pre-wrap text-slate-500 leading-normal text-[10px] font-mono select-all">
                      {log.details}
                    </p>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* CONNECT MOBILE STICKER GRID AS SHOWN IN THE TEMPLATE EXACTLY */}
          <div className="p-6 bg-slate-50/50 border-t border-slate-100">
            <div className="border border-slate-200 p-6 flex flex-col items-center justify-center text-center bg-white rounded-md shadow-sm">
              <p className="text-xs font-bold uppercase tracking-widest text-indigo-600 mb-2">Simulated Host Network</p>
              
              <div className="w-24 h-24 bg-slate-900 flex items-center justify-center p-2 rounded transition-transform hover:scale-105 duration-300">
                {/* Visual grid representing barcode scan/QR component exactly */}
                <div className="grid grid-cols-5 gap-1.5 w-full h-full text-white">
                  {Array.from({ length: 25 }).map((_, i) => (
                    <div 
                      key={i} 
                      className={`rounded-sm ${(i * 7 + 13) % 4 === 0 || i % 6 === 0 ? "bg-white" : "bg-slate-900"}`}
                    ></div>
                  ))}
                </div>
              </div>

              <p className="text-[10px] text-slate-500 leading-tight mt-3 font-mono">
                Retrofit Bridge IP: <code className="bg-slate-100 px-1 py-0.5 rounded text-indigo-600">http://10.0.2.2:3000</code>
              </p>
              <p className="text-[9px] text-slate-400 leading-tight mt-1">
                Connected package: <span className="font-mono">com.dentalbooking.ui v2.0.0</span>
              </p>
            </div>
          </div>

        </aside>

      </main>

      {/* FOOTER */}
      <footer className="bg-slate-900 border-t border-slate-800 py-3 px-6 text-center text-slate-500 text-[10px] shrink-0 font-mono tracking-wider uppercase select-none flex flex-col sm:flex-row justify-between items-center gap-2">
        <span>&copy; Real-Time Retrofit, Node, PostgreSQL and AWS S3 Storage Sandbox Simulator</span>
        <div className="flex gap-4">
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>NodeJS API</span>
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-indigo-500"></span>Android Retrofit</span>
          <span className="flex items-center gap-1"><span className="w-1.5 h-1.5 rounded-full bg-amber-500"></span>PostgreSQL RDS</span>
        </div>
      </footer>

    </div>
  );
}
