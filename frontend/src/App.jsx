import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  loginUser,
  registerUser,
  updateUserWallet,
  fetchPortfolioAssets,
  fetchAIInsights,
  fetchStellarAccount,
  fetchMarketOpportunities
} from './services/api';
import {
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  AreaChart,
  Area,
  XAxis,
  YAxis
} from 'recharts';

const LIGHT_COLORS = ['#B58A42', '#059669', '#64748B', '#2563EB'];
const DARK_COLORS = ['#D6B36A', '#10B981', '#64748B', '#60A5FA'];

const DISPLAY_FONT = "'Fraunces', 'Iowan Old Style', 'Georgia', serif";
const REFRESH_INTERVAL_MS = 45000;

const DEMO_PRESETS = [
  {
    label: 'Luis F. Peña (Dinámico)',
    email: 'inversionista@portfo.ia',
    walletTag: 'GCX2K3...OROBAN'
  },
  {
    label: 'Sofía Mendoza (DeFi Trader)',
    email: 'trader@portfo.ia',
    walletTag: 'GBV67T...TELLAR'
  },
  {
    label: 'Fondo Patrimonial MX',
    email: 'institucional@portfo.ia',
    walletTag: 'GD78A9...1X2Y3Z4'
  }
];

function useCountUp(target, duration = 1400) {
  const [value, setValue] = useState(0);

  useEffect(() => {
    if (typeof target !== 'number' || Number.isNaN(target)) return undefined;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      setValue(target);
      return undefined;
    }

    let frame;
    let start = null;

    function tick(timestamp) {
      if (start === null) start = timestamp;
      const progress = Math.min((timestamp - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setValue(target * eased);
      if (progress < 1) frame = requestAnimationFrame(tick);
    }

    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [target, duration]);

  return value;
}

const ACTION_LABELS = { buy: 'Comprar', sell: 'Vender', hold: 'Mantener' };

function AiActionBadge({ action, isDark }) {
  if (!action) return null;
  const key = ACTION_LABELS[action.action] ? action.action : 'hold';
  const palette = {
    buy: isDark
      ? 'text-emerald-400 bg-emerald-400/[0.06] border-emerald-400/15'
      : 'text-emerald-600 bg-emerald-500/[0.06] border-emerald-500/15',
    sell: isDark
      ? 'text-rose-400 bg-rose-400/[0.06] border-rose-400/15'
      : 'text-rose-600 bg-rose-500/[0.06] border-rose-500/15',
    hold: isDark
      ? 'text-[#D6B36A] bg-[#D6B36A]/[0.06] border-[#D6B36A]/15'
      : 'text-[#8A6A32] bg-[#B58A42]/[0.07] border-[#B58A42]/20'
  }[key];

  return (
    <span
      className={`group/badge relative inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg border text-[9px] font-medium uppercase tracking-[0.1em] cursor-help ${palette}`}
      title={action.reason || ''}
    >
      <span className="w-1.5 h-1.5 rounded-full bg-current" />
      {ACTION_LABELS[key]}
      {typeof action.confidence === 'number' && (
        <span className="opacity-60 font-mono normal-case tracking-normal">{action.confidence}%</span>
      )}
    </span>
  );
}

// ============================================================
// PANTALLA DE LOGIN Y REGISTRO (SQLITE BACKEND)
// ============================================================
function AuthScreen({ onAuthSuccess, isDark, toggleTheme }) {
  const [mode, setMode] = useState('login');
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('inversionista@portfo.ia');
  const [password, setPassword] = useState('demo123');
  const [stellarWallet, setStellarWallet] = useState('');
  const [useDemoPortfolio, setUseDemoPortfolio] = useState(true);
  const [authLoading, setAuthLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const switchMode = (newMode) => {
    setMode(newMode);
    setErrorMsg('');
    if (newMode === 'register') {
      setEmail('');
      setPassword('');
    } else {
      setEmail('inversionista@portfo.ia');
      setPassword('demo123');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (authLoading) return;
    setErrorMsg('');
    setAuthLoading(true);
    try {
      if (mode === 'login') {
        const userData = await loginUser(email, password);
        onAuthSuccess(userData);
      } else {
        const userData = await registerUser({
          fullName,
          email,
          password,
          stellarPublicKey: stellarWallet,
          useDemoPortfolio
        });
        onAuthSuccess(userData);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Ocurrió un error al procesar la solicitud.');
    } finally {
      setAuthLoading(false);
    }
  };

  const handleQuickSelect = async (presetEmail) => {
    setErrorMsg('');
    setAuthLoading(true);
    try {
      const userData = await loginUser(presetEmail, 'demo123');
      onAuthSuccess(userData);
    } catch (err) {
      setErrorMsg(err.message);
    } finally {
      setAuthLoading(false);
    }
  };

  const pageBg = isDark ? 'bg-[#080A0C]' : 'bg-[#F5F4F0]';
  const primaryText = isDark ? 'text-white' : 'text-[#17191A]';
  const secondaryText = isDark ? 'text-white/50' : 'text-slate-500';
  const mutedText = isDark ? 'text-white/30' : 'text-slate-400';
  const subtleBorder = isDark ? 'border-white/[0.08]' : 'border-slate-200/80';
  const cardBg = isDark ? 'bg-[#0D1012]' : 'bg-white';
  const inputBg = isDark
    ? 'bg-white/[0.03] border-white/10 text-white focus:border-[#D6B36A]'
    : 'bg-[#FAF9F5] border-slate-200 text-slate-900 focus:border-[#B58A42]';

  return (
    <div className={`min-h-screen ${pageBg} ${primaryText} flex flex-col justify-between relative overflow-hidden transition-colors duration-500 px-5 py-8`}>
      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className={`absolute -top-40 -left-40 w-[550px] h-[550px] rounded-full blur-[150px] ${isDark ? 'bg-emerald-500/[0.04]' : 'bg-emerald-500/[0.05]'}`} />
        <div className={`absolute bottom-[-200px] right-[-100px] w-[600px] h-[600px] rounded-full blur-[160px] ${isDark ? 'bg-amber-400/[0.03]' : 'bg-amber-400/[0.06]'}`} />
      </div>

      <div className="relative z-10 max-w-5xl w-full mx-auto flex justify-between items-center">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-[#D8BA78] via-[#B99651] to-[#80612D] p-[1px]">
            <div className={`w-full h-full rounded-[11px] flex items-center justify-center ${isDark ? 'bg-[#0C0F11]' : 'bg-white'}`}>
              <span className="text-[#E3C47F] text-base font-bold" style={{ fontFamily: DISPLAY_FONT }}>Π</span>
            </div>
          </div>
          <span className="text-base font-semibold tracking-[0.14em]" style={{ fontFamily: DISPLAY_FONT }}>
            PORTFO<span className="text-[#D6B36A]">.IA</span>
          </span>
        </div>

        <button
          type="button"
          onClick={toggleTheme}
          className={`h-9 px-3.5 rounded-full border text-[10px] uppercase tracking-wider font-medium transition-all ${isDark ? 'bg-[#14181A] border-white/10 text-[#D6B36A]' : 'bg-white border-slate-200 text-[#8A6A32] shadow-sm'}`}
        >
          {isDark ? '🌙 Oscuro' : '☀️ Claro'}
        </button>
      </div>

      <div className={`relative z-10 max-w-md w-full mx-auto my-6 rounded-[28px] border ${subtleBorder} ${cardBg} p-8 sm:p-9 shadow-[0_30px_100px_rgba(0,0,0,.22)]`}>
        <div className={`grid grid-cols-2 p-1 rounded-2xl border mb-6 ${isDark ? 'bg-white/[0.02] border-white/[0.07]' : 'bg-[#F5F4F0] border-slate-200'}`}>
          <button
            type="button"
            onClick={() => switchMode('login')}
            className={`py-2 rounded-xl text-[10px] uppercase tracking-[0.16em] font-semibold transition-all ${
              mode === 'login'
                ? isDark
                  ? 'bg-[#1A2023] text-[#E3C47F] shadow'
                  : 'bg-white text-[#8A6A32] shadow-sm'
                : mutedText
            }`}
          >
            Iniciar Sesión
          </button>
          <button
            type="button"
            onClick={() => switchMode('register')}
            className={`py-2 rounded-xl text-[10px] uppercase tracking-[0.16em] font-semibold transition-all ${
              mode === 'register'
                ? isDark
                  ? 'bg-[#1A2023] text-[#E3C47F] shadow'
                  : 'bg-white text-[#8A6A32] shadow-sm'
                : mutedText
            }`}
          >
            Crear Registro
          </button>
        </div>

        <div className="text-center mb-6">
          <h2 className="text-2xl font-medium tracking-tight" style={{ fontFamily: DISPLAY_FONT }}>
            {mode === 'login' ? 'Bóveda Patrimonial' : 'Alta de Inversionista'}
          </h2>
          <p className={`text-xs mt-1.5 ${secondaryText}`}>
            {mode === 'login'
              ? 'Accede a tu portafolio consolidado y análisis cuantitativo.'
              : 'Crea tu cuenta personal. La wallet Stellar es completamente opcional.'}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className={`block text-[9px] uppercase tracking-[0.2em] mb-1 ${mutedText}`}>
                Nombre completo
              </label>
              <input
                type="text"
                required
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                placeholder="Ej. Carlos Ramírez"
                className={`w-full px-4 py-2.5 rounded-xl border text-xs outline-none transition-colors ${inputBg}`}
              />
            </div>
          )}

          <div>
            <label className={`block text-[9px] uppercase tracking-[0.2em] mb-1 ${mutedText}`}>
              Correo electrónico
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              className={`w-full px-4 py-2.5 rounded-xl border text-xs font-mono outline-none transition-colors ${inputBg}`}
            />
          </div>

          <div>
            <label className={`block text-[9px] uppercase tracking-[0.2em] mb-1 ${mutedText}`}>
              Contraseña
            </label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className={`w-full px-4 py-2.5 rounded-xl border text-xs font-mono outline-none transition-colors ${inputBg}`}
            />
          </div>

          {mode === 'register' && (
            <>
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label className={`text-[9px] uppercase tracking-[0.2em] ${mutedText}`}>
                    Wallet Stellar (Opcional)
                  </label>
                  <span className="text-[8px] uppercase tracking-wider text-emerald-500">Solo lectura</span>
                </div>
                <input
                  type="text"
                  value={stellarWallet}
                  onChange={(e) => setStellarWallet(e.target.value)}
                  placeholder="G... (Dejar vacío para vincular después)"
                  className={`w-full px-4 py-2.5 rounded-xl border text-[11px] font-mono outline-none transition-colors ${inputBg}`}
                />
              </div>

              <label
                className={`flex items-start gap-3 p-3 rounded-xl border cursor-pointer transition-colors ${
                  isDark
                    ? 'border-white/[0.08] bg-white/[0.02] hover:border-[#D6B36A]/30'
                    : 'border-slate-200 bg-[#FAF9F5] hover:border-[#B58A42]/30'
                }`}
              >
                <input
                  type="checkbox"
                  checked={useDemoPortfolio}
                  onChange={(e) => setUseDemoPortfolio(e.target.checked)}
                  className="mt-0.5 accent-[#D6B36A]"
                />
                <div>
                  <p className={`text-[11px] font-medium ${primaryText}`}>
                    Activar portafolio demo precargado
                  </p>
                  <p className={`text-[10px] leading-relaxed ${mutedText}`}>
                    Inicia con posiciones simuladas (BTC, XLM, FMTY14, AAPL) para probar la IA al instante.
                  </p>
                </div>
              </label>
            </>
          )}

          {errorMsg && (
            <div className="px-3.5 py-2.5 rounded-xl border border-rose-500/20 bg-rose-500/10 text-rose-400 text-[11px]">
              {errorMsg}
            </div>
          )}

          <button
            type="submit"
            disabled={authLoading}
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#D8BA78] via-[#C49E56] to-[#9E7B3B] text-[#0D1012] font-semibold text-xs uppercase tracking-[0.18em] shadow-[0_10px_30px_rgba(214,179,106,.22)] hover:opacity-95 transition-all disabled:opacity-50"
          >
            {authLoading
              ? 'Verificando bóveda...'
              : mode === 'login'
                ? 'Entrar a la Bóveda'
                : 'Crear Cuenta e Ingresar'}
          </button>
        </form>

        {mode === 'login' && (
          <div className={`mt-6 pt-5 border-t ${subtleBorder}`}>
            <p className={`text-[9px] uppercase tracking-[0.2em] text-center mb-2.5 ${mutedText}`}>
              Acceso rápido con cuentas demo
            </p>
            <div className="space-y-2">
              {DEMO_PRESETS.map((preset) => (
                <button
                  key={preset.email}
                  type="button"
                  disabled={authLoading}
                  onClick={() => handleQuickSelect(preset.email)}
                  className={`w-full flex items-center justify-between px-3.5 py-2 rounded-xl border text-left transition-all ${
                    isDark
                      ? 'border-white/[0.07] bg-white/[0.02] hover:border-[#D6B36A]/40'
                      : 'border-slate-200 bg-[#FAF9F5] hover:border-[#B58A42]/40'
                  }`}
                >
                  <div>
                    <p className={`text-[11px] font-medium ${primaryText}`}>{preset.label}</p>
                    <p className={`text-[9px] font-mono ${mutedText}`}>{preset.email}</p>
                  </div>
                  <span className="px-2 py-0.5 rounded-md text-[9px] font-mono bg-[#D6B36A]/10 text-[#B58A42] border border-[#D6B36A]/20">
                    {preset.walletTag}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>

      <p className={`relative z-10 text-center text-[9px] uppercase tracking-[0.22em] ${mutedText}`}>
        Bóveda Cuantitativa • Red Stellar Testnet & Groq AI
      </p>
    </div>
  );
}

// ============================================================
// DASHBOARD PRINCIPAL
// ============================================================
export default function PortfolioDashboard() {
  const [currentUser, setCurrentUser] = useState(() => {
    try {
      const saved = localStorage.getItem('portfo_ia_user');
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });

  const [assets, setAssets] = useState([]);
  const [insights, setInsights] = useState(null);
  const [stellar, setStellar] = useState(null);
  const [opportunities, setOpportunities] = useState([]);
  const [selectedCategory, setSelectedCategory] = useState('Todos');
  const [selectedAsset, setSelectedAsset] = useState(null);
  const [loading, setLoading] = useState(true);
  const [lastUpdated, setLastUpdated] = useState(null);
  const [now, setNow] = useState(() => Date.now());
  const [insightsLoading, setInsightsLoading] = useState(false);

  const [editingWallet, setEditingWallet] = useState(false);
  const [walletInput, setWalletInput] = useState('');
  const [walletSaving, setWalletSaving] = useState(false);
  const [walletError, setWalletError] = useState('');

  const [theme, setTheme] = useState(() => {
    const savedTheme = localStorage.getItem('portfolio-theme');
    if (savedTheme === 'light' || savedTheme === 'dark') return savedTheme;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  });

  const isDark = theme === 'dark';

  useEffect(() => {
    localStorage.setItem('portfolio-theme', theme);
    document.documentElement.classList.toggle('dark', isDark);
  }, [theme, isDark]);

  const toggleTheme = () => {
    setTheme((current) => (current === 'dark' ? 'light' : 'dark'));
  };

  useEffect(() => {
    if (document.getElementById('portfolio-font-link')) return;
    const link = document.createElement('link');
    link.id = 'portfolio-font-link';
    link.rel = 'stylesheet';
    link.href =
      'https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,400;9..144,500;9..144,600&display=swap';
    document.head.appendChild(link);
  }, []);

  const handleAuthSuccess = (userData) => {
    localStorage.setItem('portfo_ia_user', JSON.stringify(userData));
    setInsights(null);
    setEditingWallet(false);
    setCurrentUser(userData);
  };

  const handleLogout = () => {
    localStorage.removeItem('portfo_ia_user');
    setCurrentUser(null);
    setAssets([]);
    setStellar(null);
    setInsights(null);
  };

  const loadData = useCallback(
    async (isInitial) => {
      if (!currentUser) return;
      try {
        if (isInitial) setLoading(true);

        const [liveAssets, liveStellar, liveOpps] = await Promise.all([
          fetchPortfolioAssets(currentUser.email),
          fetchStellarAccount(currentUser.stellar_public_key),
          fetchMarketOpportunities()
        ]);

        setAssets(liveAssets);
        setStellar(liveStellar);
        setOpportunities(liveOpps);
        setSelectedAsset((prev) => prev || (liveOpps.length > 0 ? liveOpps[0] : null));
        setLastUpdated(Date.now());
      } catch (error) {
        console.error('Error al cargar el portafolio:', error);
      } finally {
        if (isInitial) setLoading(false);
      }
    },
    [currentUser]
  );

  const handleSaveWallet = async (e) => {
    e.preventDefault();
    if (!currentUser || walletSaving) return;
    setWalletError('');
    setWalletSaving(true);
    try {
      const updatedUser = await updateUserWallet(currentUser.email, walletInput);
      localStorage.setItem('portfo_ia_user', JSON.stringify(updatedUser));
      setCurrentUser(updatedUser);
      setEditingWallet(false);
    } catch (err) {
      setWalletError(err.message);
    } finally {
      setWalletSaving(false);
    }
  };

  const handleAnalyzeWithAI = async () => {
    if (insightsLoading || !currentUser) return;
    setInsightsLoading(true);
    try {
      const liveInsights = await fetchAIInsights(currentUser.email);
      setInsights(liveInsights);
    } catch (error) {
      console.error('Error al consultar la IA:', error);
    } finally {
      setInsightsLoading(false);
    }
  };

  useEffect(() => {
    if (!currentUser) return undefined;
    loadData(true);
    const interval = setInterval(() => loadData(false), REFRESH_INTERVAL_MS);
    return () => clearInterval(interval);
  }, [currentUser, loadData]);

  useEffect(() => {
    const clock = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(clock);
  }, []);

  const totalPortfolioValue = useMemo(
    () => assets.reduce((acc, item) => acc + item.value, 0),
    [assets]
  );

  const animatedTotal = useCountUp(totalPortfolioValue);
  const COLORS = isDark ? DARK_COLORS : LIGHT_COLORS;

  const actionsBySymbol = useMemo(() => {
    const map = {};
    (insights?.actions || []).forEach((a) => {
      map[a.symbol] = a;
    });
    return map;
  }, [insights]);

  const filteredOpportunities = useMemo(() => {
    if (selectedCategory === 'Todos') return opportunities;
    return opportunities.filter((opp) => opp.category === selectedCategory);
  }, [opportunities, selectedCategory]);

  const secondsSinceUpdate = lastUpdated ? Math.max(0, Math.round((now - lastUpdated) / 1000)) : null;
  const updatedLabel =
    secondsSinceUpdate === null
      ? '—'
      : secondsSinceUpdate < 5
        ? 'justo ahora'
        : secondsSinceUpdate < 60
          ? `hace ${secondsSinceUpdate}s`
          : `hace ${Math.round(secondsSinceUpdate / 60)} min`;

  if (!currentUser) {
    return (
      <AuthScreen
        onAuthSuccess={handleAuthSuccess}
        isDark={isDark}
        toggleTheme={toggleTheme}
      />
    );
  }

  const pageBg = isDark ? 'bg-[#080A0C]' : 'bg-[#F5F4F0]';
  const primaryText = isDark ? 'text-white' : 'text-[#17191A]';
  const secondaryText = isDark ? 'text-white/50' : 'text-slate-500';
  const mutedText = isDark ? 'text-white/25' : 'text-slate-400';
  const subtleBorder = isDark ? 'border-white/[0.08]' : 'border-slate-200/80';
  const cardBg = isDark ? 'bg-[#0D1012]' : 'bg-white';

  const motionStyles = `
    @keyframes fadeUp {
      from { opacity: 0; transform: translateY(16px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes shimmerLine {
      0% { background-position: -200% 0; }
      100% { background-position: 200% 0; }
    }
    @keyframes driftGlow {
      0%, 100% { transform: translate3d(0,0,0) scale(1); }
      50% { transform: translate3d(0,-14px,0) scale(1.04); }
    }
    .reveal {
      opacity: 0;
      animation: fadeUp 0.7s cubic-bezier(0.16, 1, 0.3, 1) forwards;
    }
    .shimmer-line {
      background-size: 200% 100%;
      animation: shimmerLine 4.5s linear infinite;
    }
    .drift {
      animation: driftGlow 12s ease-in-out infinite;
    }
    .drift-slow {
      animation: driftGlow 18s ease-in-out infinite;
      animation-delay: -4s;
    }
  `;

  if (loading) {
    return (
      <div className={`min-h-screen flex items-center justify-center relative overflow-hidden transition-colors duration-500 ${isDark ? 'bg-[#080A0C] text-white' : 'bg-[#F6F5F1] text-slate-900'}`}>
        <style>{motionStyles}</style>
        <div className="relative z-10 flex flex-col items-center">
          <div className="relative mb-8">
            <div className={`w-16 h-16 rounded-2xl flex items-center justify-center backdrop-blur-xl transition-colors duration-500 ${isDark ? 'border border-white/10 bg-white/[0.035] shadow-2xl' : 'border border-slate-200 bg-white shadow-[0_20px_60px_rgba(0,0,0,.08)]'}`}>
              <span className="text-transparent bg-clip-text bg-gradient-to-br from-[#F2D18A] via-[#D6B36A] to-[#8A6A32] text-2xl font-black" style={{ fontFamily: DISPLAY_FONT }}>
                Π
              </span>
            </div>
            <div className="absolute inset-0 rounded-2xl border border-emerald-400/20 animate-ping" />
          </div>
          <div className="text-center reveal" style={{ animationDelay: '120ms' }}>
            <p className={`text-[10px] uppercase tracking-[0.45em] mb-3 ${isDark ? 'text-white/40' : 'text-slate-400'}`}>
              Cargando perfil de {currentUser.name}
            </p>
            <p className="text-xs uppercase tracking-[0.25em] text-emerald-500 font-medium">
              Inicializando Bóveda
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={`min-h-screen ${pageBg} ${primaryText} relative overflow-hidden transition-colors duration-500 selection:bg-emerald-400 selection:text-black`}>
      <style>{motionStyles}</style>

      <div className="fixed inset-0 pointer-events-none overflow-hidden">
        <div className={`drift absolute -top-40 -left-40 w-[600px] h-[600px] rounded-full blur-[150px] ${isDark ? 'bg-emerald-500/[0.035]' : 'bg-emerald-500/[0.035]'}`} />
        <div className={`drift-slow absolute top-[35%] -right-60 w-[650px] h-[650px] rounded-full blur-[160px] ${isDark ? 'bg-amber-400/[0.025]' : 'bg-amber-400/[0.045]'}`} />
        <div className={`absolute bottom-[-300px] left-[25%] w-[600px] h-[600px] rounded-full blur-[160px] ${isDark ? 'bg-blue-500/[0.025]' : 'bg-blue-500/[0.02]'}`} />
      </div>

      <div className="relative z-10 max-w-[1600px] mx-auto px-5 sm:px-8 lg:px-12 py-6 lg:py-9">

        {/* HEADER */}
        <header className={`reveal flex flex-col lg:flex-row lg:items-center lg:justify-between gap-7 pb-8 border-b ${subtleBorder}`}>
          <div className="flex items-center gap-4">
            <div className="relative group">
              <div className="w-12 h-12 rounded-2xl bg-gradient-to-br from-[#D8BA78] via-[#B99651] to-[#80612D] p-[1px] shadow-[0_10px_40px_rgba(214,179,106,.16)] transition-transform duration-500 group-hover:-rotate-6 group-hover:scale-105">
                <div className={`w-full h-full rounded-[15px] flex items-center justify-center ${isDark ? 'bg-[#0C0F11]' : 'bg-white'}`}>
                  <span className="text-[#E3C47F] text-lg font-bold" style={{ fontFamily: DISPLAY_FONT }}>
                    Π
                  </span>
                </div>
              </div>
              <div className={`absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full ${isDark ? 'bg-[#080A0C]' : 'bg-[#F5F4F0]'} p-[3px]`}>
                <div className="w-full h-full rounded-full bg-emerald-400 shadow-[0_0_12px_rgba(52,211,153,.8)]" />
              </div>
            </div>

            <div>
              <h1 className={`text-xl sm:text-2xl font-semibold tracking-[0.12em] ${primaryText}`} style={{ fontFamily: DISPLAY_FONT }}>
                PORTFO
                <span className="text-transparent bg-clip-text bg-gradient-to-r from-[#F1D28C] to-[#B58A42]">
                  .IA
                </span>
              </h1>
              <p className={`text-[9px] sm:text-[10px] uppercase tracking-[0.3em] mt-1 ${mutedText}`}>
                {currentUser.role}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className={`flex items-center gap-2.5 px-3.5 py-2 rounded-xl border ${isDark ? 'bg-white/[0.025] border-white/[0.08]' : 'bg-white border-slate-200 shadow-sm'}`}>
              <span className="w-2 h-2 rounded-full bg-emerald-400" />
              <div>
                <p className={`text-[11px] font-medium leading-none ${primaryText}`}>{currentUser.name}</p>
                <p className={`text-[9px] font-mono mt-1 ${mutedText}`}>{currentUser.email}</p>
              </div>
            </div>

            <button
              type="button"
              onClick={toggleTheme}
              aria-label={isDark ? 'Cambiar a modo claro' : 'Cambiar a modo oscuro'}
              className={`group relative h-10 w-[78px] rounded-full border transition-all duration-300 focus:outline-none focus:ring-2 focus:ring-[#D6B36A]/30 ${isDark ? 'bg-[#14181A] border-white/[0.1] hover:border-[#D6B36A]/30' : 'bg-white border-slate-200 hover:border-[#B58A42]/40 shadow-sm'}`}
            >
              <div className={`absolute top-1 w-8 h-8 rounded-full flex items-center justify-center transition-all duration-500 ${isDark ? 'left-[41px] bg-[#1C2224] shadow-[0_4px_15px_rgba(0,0,0,.4)]' : 'left-1 bg-[#F8F6EF] shadow-[0_4px_15px_rgba(0,0,0,.12)]'}`}>
                <span className="text-sm inline-block transition-transform duration-500" style={{ transform: isDark ? 'rotate(0deg)' : 'rotate(180deg)' }}>
                  {isDark ? '🌙' : '☀️'}
                </span>
              </div>
              <span className={`absolute left-2.5 top-1/2 -translate-y-1/2 text-[8px] transition-opacity duration-300 ${isDark ? 'opacity-100 text-[#D6B36A]' : 'opacity-0'}`}>OSCURO</span>
              <span className={`absolute right-2.5 top-1/2 -translate-y-1/2 text-[8px] transition-opacity duration-300 ${isDark ? 'opacity-0' : 'opacity-100 text-[#8A6A32]'}`}>CLARO</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className={`px-3.5 py-2.5 rounded-xl border text-[10px] font-medium uppercase tracking-[0.15em] transition-all ${
                isDark
                  ? 'border-rose-500/20 bg-rose-500/[0.06] text-rose-400 hover:bg-rose-500/[0.14]'
                  : 'border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100'
              }`}
            >
              Cerrar sesión
            </button>

            {insights && (
              <div className={`relative px-4 py-2.5 rounded-xl border backdrop-blur-xl transition-all duration-300 hover:border-[#D6B36A]/40 ${isDark ? 'border-[#D6B36A]/20 bg-gradient-to-br from-[#D6B36A]/[0.07] to-transparent' : 'border-[#B58A42]/20 bg-gradient-to-br from-[#D6B36A]/[0.08] to-white'}`}>
                <div className="flex items-center gap-3">
                  <div>
                    <p className={`text-[8px] uppercase tracking-[0.2em] ${mutedText}`}>Salud del portafolio</p>
                    <p className="text-lg font-semibold text-transparent bg-clip-text bg-gradient-to-r from-[#F0D28D] to-[#B38A44] leading-none mt-1" style={{ fontFamily: DISPLAY_FONT }}>
                      {insights.health_score}
                      <span className={`text-[9px] font-normal ${mutedText}`}>/100</span>
                    </p>
                  </div>
                  <div className="w-8 h-8 rounded-full border border-[#D6B36A]/20 flex items-center justify-center">
                    <span className="text-[#D6B36A] text-xs">✦</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </header>

        {/* HERO GRID */}
        <section className="grid grid-cols-1 xl:grid-cols-[1.6fr_1fr] gap-5 mt-7">
          {/* TOTAL VALUE */}
          <div className={`reveal relative overflow-hidden rounded-[28px] border ${subtleBorder} transition-shadow duration-500 hover:shadow-[0_35px_120px_rgba(214,179,106,.1)] ${isDark ? 'bg-gradient-to-br from-[#101416] via-[#0D1012] to-[#090B0D] shadow-[0_30px_100px_rgba(0,0,0,.35)]' : 'bg-gradient-to-br from-white via-white to-[#F8F6EF] shadow-[0_25px_70px_rgba(30,30,20,.08)]'}`}>
            <div className="shimmer-line absolute top-0 left-0 right-0 h-px" style={{ backgroundImage: 'linear-gradient(90deg, transparent, rgba(214,179,106,.7), transparent)' }} />

            <div className="relative p-7 sm:p-9 lg:p-10">
              <div className="flex flex-wrap justify-between items-start gap-4">
                <div>
                  <div className="flex items-center gap-2 mb-3">
                    <span className="w-1.5 h-1.5 rounded-full bg-[#D6B36A] shadow-[0_0_8px_rgba(214,179,106,.8)]" />
                    <span className={`text-[9px] uppercase tracking-[0.28em] ${mutedText}`}>Valor Neto Consolidado (NAV)</span>
                  </div>
                  <p className={`text-[10px] uppercase tracking-[0.16em] ${mutedText}`}>Titular: {currentUser.name}</p>
                </div>

                <div className={`px-3 py-1.5 rounded-full border ${isDark ? 'border-emerald-400/15 bg-emerald-400/[0.04]' : 'border-emerald-500/15 bg-emerald-500/[0.05]'}`}>
                  <span className="text-[9px] uppercase tracking-[0.15em] text-emerald-500">● En vivo · {updatedLabel}</span>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-end gap-4">
                <h2 className={`text-4xl sm:text-5xl lg:text-6xl font-medium tracking-[-0.03em] tabular-nums ${primaryText}`} style={{ fontFamily: DISPLAY_FONT }}>
                  ${animatedTotal.toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 })} MXN
                </h2>

                <div className={`mb-1 px-3 py-1.5 rounded-lg border ${isDark ? 'bg-emerald-400/[0.06] border-emerald-400/10' : 'bg-emerald-500/[0.06] border-emerald-500/10'}`}>
                  <span className="text-xs font-medium text-emerald-500">+3.42%</span>
                  <span className={`text-[9px] ml-1.5 uppercase tracking-wider ${mutedText}`}>24h</span>
                </div>
              </div>

              <div className={`h-px bg-gradient-to-r from-transparent via-white/10 to-transparent my-8 ${isDark ? '' : 'opacity-60'}`} />

              <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
                <div>
                  <p className={`text-[9px] uppercase tracking-[0.18em] mb-2 ${mutedText}`}>Posiciones activas</p>
                  <p className={`text-xl font-medium ${primaryText}`} style={{ fontFamily: DISPLAY_FONT }}>
                    {assets.length.toString().padStart(2, '0')}
                  </p>
                </div>

                <div>
                  <p className={`text-[9px] uppercase tracking-[0.18em] mb-2 ${mutedText}`}>Moneda base</p>
                  <p className={`text-xl font-medium ${primaryText}`} style={{ fontFamily: DISPLAY_FONT }}>MXN</p>
                </div>

                <div className="hidden sm:block">
                  <p className={`text-[9px] uppercase tracking-[0.18em] mb-2 ${mutedText}`}>Estado del mercado</p>
                  <p className="text-xl font-medium text-emerald-500" style={{ fontFamily: DISPLAY_FONT }}>Abierto</p>
                </div>
              </div>

              {insights && (
                <div className={`mt-8 rounded-2xl border overflow-hidden transition-colors duration-300 ${isDark ? 'border-white/[0.07] bg-white/[0.018] hover:border-[#D6B36A]/20' : 'border-slate-200 bg-[#FAF9F5] hover:border-[#B58A42]/25'}`}>
                  <div className="flex">
                    <div className="w-1 bg-gradient-to-b from-[#D6B36A] to-emerald-400" />
                    <div className="p-5">
                      <div className="flex items-center gap-2 mb-2.5">
                        <span className="text-[#D6B36A] text-xs">✦</span>
                        <span className="text-[9px] font-medium uppercase tracking-[0.22em] text-[#B58A42]">Reporte de inteligencia</span>
                      </div>
                      <p className={`text-xs sm:text-sm leading-6 ${secondaryText}`}>{insights.recommendation}</p>
                      {insights.diversification_tip && (
                        <p className={`text-xs sm:text-sm leading-6 mt-2 pt-2 border-t ${isDark ? 'border-white/[0.06] text-white/70' : 'border-slate-200 text-slate-600'}`}>
                          <span className="text-emerald-500 font-medium">Sugerencia →</span> {insights.diversification_tip}
                        </p>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* ALLOCATION */}
          <div className={`reveal relative overflow-hidden rounded-[28px] border ${subtleBorder} ${cardBg} shadow-[0_30px_100px_rgba(0,0,0,.12)]`}>
            <div className="shimmer-line absolute top-0 left-0 right-0 h-px" style={{ backgroundImage: 'linear-gradient(90deg, transparent, rgba(214,179,106,.4), transparent)' }} />

            <div className="p-7 sm:p-8 h-full flex flex-col">
              <div className="flex justify-between items-center">
                <div>
                  <p className={`text-[9px] uppercase tracking-[0.28em] ${mutedText}`}>Asignación de activos</p>
                  <p className={`text-xs mt-1 ${secondaryText}`}>Mix actual del portafolio</p>
                </div>
                <span className="text-[9px] uppercase tracking-[0.15em] text-[#B58A42]">Optimizado</span>
              </div>

              <div className="relative h-[240px] mt-2">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={assets} dataKey="value" nameKey="symbol" cx="50%" cy="50%" innerRadius={68} outerRadius={91} paddingAngle={4} stroke="none">
                      {assets.map((entry, index) => (
                        <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        background: isDark ? '#101416' : '#FFFFFF',
                        border: isDark ? '1px solid rgba(255,255,255,.08)' : '1px solid #E2E8F0',
                        borderRadius: '14px',
                        color: isDark ? '#fff' : '#17191A',
                        padding: '12px 14px'
                      }}
                      formatter={(value) => [`$${Number(value).toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN`, 'Valor']}
                    />
                  </PieChart>
                </ResponsiveContainer>

                <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                  <div className="text-center">
                    <p className={`text-[8px] uppercase tracking-[0.2em] ${mutedText}`}>Activos</p>
                    <p className={`text-lg font-semibold mt-1 ${primaryText}`} style={{ fontFamily: DISPLAY_FONT }}>
                      {assets.length}
                    </p>
                    <p className={`text-[8px] uppercase tracking-wider ${mutedText}`}>totales</p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 mt-auto">
                {assets.map((item, idx) => (
                  <div key={item.symbol} className={`group rounded-xl border px-3 py-3 transition-all duration-300 ${isDark ? 'border-white/[0.06] bg-white/[0.018]' : 'border-slate-200 bg-[#FAFAF8]'}`}>
                    <div className="flex items-center gap-2">
                      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: COLORS[idx % COLORS.length] }} />
                      <span className={`text-[9px] uppercase tracking-[0.15em] ${mutedText}`}>{item.symbol}</span>
                    </div>
                    <p className={`text-sm font-medium mt-2 ${primaryText}`} style={{ fontFamily: DISPLAY_FONT }}>
                      {item.allocation}%
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* AI ADVISOR + STELLAR NETWORK */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-5 mt-5">

          {/* AI ADVISOR */}
          <div className={`reveal relative overflow-hidden rounded-[28px] border ${subtleBorder} ${cardBg} shadow-lg p-7 sm:p-8`}>
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-5">
              <div>
                <p className={`text-[9px] uppercase tracking-[0.28em] ${mutedText}`}>Asesor de IA</p>
                <p className={`text-xs mt-1 ${secondaryText}`}>Señales de compra / venta por activo</p>
              </div>

              <button
                type="button"
                onClick={handleAnalyzeWithAI}
                disabled={insightsLoading}
                className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-xl border text-[10px] font-medium uppercase tracking-[0.15em] transition-all duration-300 ${
                  insightsLoading
                    ? 'opacity-60 border-[#D6B36A]/20 bg-[#D6B36A]/[0.05] text-[#D6B36A]'
                    : isDark
                      ? 'border-[#D6B36A]/30 bg-[#D6B36A]/[0.08] text-[#E3C47F] hover:bg-[#D6B36A]/[0.15]'
                      : 'border-[#B58A42]/30 bg-[#B58A42]/[0.08] text-[#8A6A32] hover:bg-[#B58A42]/[0.15]'
                }`}
              >
                <span className={`text-xs ${insightsLoading ? 'animate-spin' : ''}`}>✦</span>
                <span>{insightsLoading ? 'Analizando...' : 'Analizar con IA'}</span>
              </button>
            </div>

            {!insights && !insightsLoading && (
              <div className={`rounded-xl border border-dashed px-5 py-6 text-center ${isDark ? 'border-white/[0.1]' : 'border-slate-300'}`}>
                <p className={`text-xs leading-6 ${secondaryText}`}>
                  Haz clic en <strong>"Analizar con IA"</strong> para generar las señales cuantitativas de {currentUser.name}.
                </p>
              </div>
            )}

            {insights && (
              <div className="space-y-2">
                {assets.map((item) => {
                  const action = actionsBySymbol[item.symbol];
                  return (
                    <div key={item.symbol} className={`flex items-center justify-between gap-3 rounded-xl border px-4 py-3 ${isDark ? 'border-white/[0.06] bg-white/[0.018]' : 'border-slate-200 bg-[#FAFAF8]'}`}>
                      <div className="min-w-0">
                        <p className={`text-xs font-medium ${primaryText}`}>{item.symbol}</p>
                        <p className={`text-[10px] mt-0.5 truncate ${mutedText}`}>{action?.reason || 'Sin señal disponible'}</p>
                      </div>
                      <AiActionBadge action={action} isDark={isDark} />
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* STELLAR NETWORK + VINCULACIÓN DE WALLET */}
          <div className={`reveal relative overflow-hidden rounded-[28px] border ${subtleBorder} ${cardBg} shadow-lg p-7 sm:p-8`}>
            <div className="flex items-center justify-between mb-5">
              <div>
                <p className={`text-[9px] uppercase tracking-[0.28em] ${mutedText}`}>Red Stellar</p>
                <p className={`text-xs mt-1 ${secondaryText}`}>Billetera on-chain vinculada</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setWalletInput(currentUser.stellar_public_key || '');
                    setWalletError('');
                    setEditingWallet((prev) => !prev);
                  }}
                  className={`px-3 py-1 rounded-lg border text-[9px] uppercase tracking-wider font-medium transition-all ${
                    isDark
                      ? 'border-[#D6B36A]/30 bg-[#D6B36A]/10 text-[#E3C47F] hover:bg-[#D6B36A]/20'
                      : 'border-[#B58A42]/30 bg-[#B58A42]/10 text-[#8A6A32] hover:bg-[#B58A42]/20'
                  }`}
                >
                  {editingWallet ? 'Cancelar' : stellar?.configured ? 'Cambiar Wallet' : '+ Conectar Wallet'}
                </button>
                <span className={`px-2.5 py-1 rounded-full border text-[8px] uppercase tracking-[0.15em] ${isDark ? 'border-blue-400/20 text-blue-300 bg-blue-400/[0.05]' : 'border-blue-500/20 text-blue-600 bg-blue-500/[0.05]'}`}>
                  {stellar?.network === 'mainnet' ? 'Mainnet' : 'Testnet'}
                </span>
              </div>
            </div>

            {editingWallet ? (
              <form onSubmit={handleSaveWallet} className="space-y-3">
                <div>
                  <label className={`block text-[9px] uppercase tracking-[0.18em] mb-1.5 ${mutedText}`}>
                    Llave Pública Stellar (Comienza con G...)
                  </label>
                  <input
                    type="text"
                    value={walletInput}
                    onChange={(e) => setWalletInput(e.target.value)}
                    placeholder="GCX2K3M4N5P6Q7R8S9T0U1V2W3X4Y5Z6..."
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-[11px] font-mono outline-none ${
                      isDark
                        ? 'bg-white/[0.03] border-white/15 text-white focus:border-[#D6B36A]'
                        : 'bg-[#FAF9F5] border-slate-200 text-slate-900 focus:border-[#B58A42]'
                    }`}
                  />
                </div>
                {walletError && <p className="text-[11px] text-rose-400">{walletError}</p>}
                <div className="flex gap-2">
                  <button
                    type="submit"
                    disabled={walletSaving}
                    className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#D8BA78] to-[#9E7B3B] text-[#0D1012] text-[10px] font-semibold uppercase tracking-wider"
                  >
                    {walletSaving ? 'Guardando...' : 'Guardar Wallet'}
                  </button>
                </div>
              </form>
            ) : stellar?.configured ? (
              <div className="space-y-4">
                <div className="flex items-baseline gap-2">
                  <span className={`text-3xl font-medium tracking-[-0.02em] tabular-nums ${primaryText}`} style={{ fontFamily: DISPLAY_FONT }}>
                    {Number(stellar.xlm_balance).toLocaleString('es-MX', { maximumFractionDigits: 4 })}
                  </span>
                  <span className={`text-xs uppercase tracking-wider ${mutedText}`}>XLM nativo</span>
                </div>

                <div className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-[10px] font-mono ${isDark ? 'border-white/[0.07] bg-white/[0.02] text-white/50' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                  <span className="truncate">{stellar.public_key}</span>
                </div>

                {stellar.other_assets?.length > 0 && (
                  <div>
                    <p className={`text-[9px] uppercase tracking-[0.18em] mb-2 ${mutedText}`}>Otros trustlines</p>
                    <div className="flex flex-wrap gap-2">
                      {stellar.other_assets.map((a) => (
                        <span key={a.asset_code} className={`px-2.5 py-1 rounded-lg border text-[10px] font-mono ${isDark ? 'border-white/[0.07] bg-white/[0.02] text-white/60' : 'border-slate-200 bg-slate-50 text-slate-600'}`}>
                          {a.asset_code}: {Number(a.balance).toLocaleString('es-MX', { maximumFractionDigits: 2 })}
                        </span>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className={`rounded-xl border border-dashed px-5 py-6 text-center ${isDark ? 'border-white/[0.1]' : 'border-slate-300'}`}>
                <p className={`text-xs leading-6 mb-3 ${secondaryText}`}>
                  {stellar?.message || 'Aún no tienes una billetera Stellar vinculada a esta cuenta.'}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setWalletInput('');
                    setEditingWallet(true);
                  }}
                  className="px-4 py-2 rounded-xl border border-[#D6B36A]/40 bg-[#D6B36A]/10 text-[#B58A42] text-[10px] font-semibold uppercase tracking-wider"
                >
                  Vincular Wallet Stellar ahora
                </button>
              </div>
            )}
          </div>
        </section>

        {/* SECCIÓN: OPORTUNIDADES DE INVERSIÓN Y GRÁFICAS EN TIEMPO REAL */}
        <section className={`reveal relative mt-8 overflow-hidden rounded-[28px] border ${subtleBorder} ${cardBg} p-7 sm:p-9 shadow-xl`}>
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-6">
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="text-[#D6B36A] text-xs">✦</span>
                <span className="text-[9px] font-semibold uppercase tracking-[0.25em] text-[#B58A42]">Explorador de Mercado</span>
              </div>
              <h3 className={`text-lg font-semibold ${primaryText}`} style={{ fontFamily: DISPLAY_FONT }}>
                Oportunidades de Inversión Destacadas
              </h3>
            </div>

            <div className="flex flex-wrap gap-2">
              {['Todos', 'Cripto / L1', 'DeFi / Soroban', 'Acciones / Tech', 'ETFs'].map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`px-3 py-1.5 rounded-xl border text-[10px] uppercase tracking-wider transition-all duration-300 ${
                    selectedCategory === cat
                      ? 'border-[#D6B36A] bg-[#D6B36A]/10 text-[#D6B36A] font-semibold'
                      : 'border-slate-200/40 text-slate-400 hover:border-[#D6B36A]/30'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            <div className="space-y-3 lg:col-span-1">
              {filteredOpportunities.map((opp) => (
                <div
                  key={opp.id}
                  onClick={() => setSelectedAsset(opp)}
                  className={`cursor-pointer p-4 rounded-2xl border transition-all duration-300 ${
                    selectedAsset?.id === opp.id
                      ? isDark
                        ? 'border-[#D6B36A] bg-white/[0.04]'
                        : 'border-[#B58A42] bg-[#FAF9F5]'
                      : isDark
                        ? 'border-white/[0.06] bg-white/[0.015] hover:border-white/[0.15]'
                        : 'border-slate-200 bg-white hover:border-slate-300'
                  }`}
                >
                  <div className="flex justify-between items-start mb-2">
                    <div>
                      <span className={`text-xs font-semibold ${primaryText}`}>{opp.symbol}</span>
                      <p className={`text-[10px] ${mutedText}`}>{opp.name}</p>
                    </div>
                    <span className={`text-xs font-mono font-medium ${opp.trend === 'up' ? 'text-emerald-500' : 'text-rose-500'}`}>
                      {opp.change_24h}
                    </span>
                  </div>

                  <div className="flex justify-between items-end mt-3">
                    <div>
                      <p className={`text-[9px] uppercase ${mutedText}`}>Precio Actual</p>
                      <p className={`text-sm font-mono font-medium ${primaryText}`}>
                        ${opp.price_mxn.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                      </p>
                    </div>
                    <span className="px-2 py-0.5 rounded-md text-[8px] uppercase tracking-wider bg-[#D6B36A]/10 text-[#D6B36A] border border-[#D6B36A]/20">
                      {opp.ai_score}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            <div className={`lg:col-span-2 rounded-2xl border p-6 flex flex-col justify-between ${isDark ? 'border-white/[0.06] bg-white/[0.015]' : 'border-slate-200 bg-[#FAF9F5]'}`}>
              {selectedAsset ? (
                <>
                  <div className="flex flex-wrap justify-between items-start gap-4 mb-4">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className={`text-base font-semibold ${primaryText}`}>{selectedAsset.name}</span>
                        <span className={`text-xs font-mono ${mutedText}`}>({selectedAsset.symbol})</span>
                      </div>
                      <p className={`text-[10px] uppercase tracking-wider ${mutedText} mt-0.5`}>{selectedAsset.category}</p>
                    </div>

                    <div className="flex gap-4">
                      <div>
                        <p className={`text-[8px] uppercase tracking-wider ${mutedText}`}>Volumen 24h</p>
                        <p className={`text-xs font-mono font-medium ${primaryText}`}>{selectedAsset.volume_24h}</p>
                      </div>
                      <div>
                        <p className={`text-[8px] uppercase tracking-wider ${mutedText}`}>Máx / Mín 24h</p>
                        <p className={`text-xs font-mono font-medium ${primaryText}`}>${selectedAsset.high_24h} / ${selectedAsset.low_24h}</p>
                      </div>
                    </div>
                  </div>

                  <div className="h-[220px] w-full mt-2">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={selectedAsset.history}>
                        <defs>
                          <linearGradient id="colorPrice" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#D6B36A" stopOpacity={0.4} />
                            <stop offset="95%" stopColor="#D6B36A" stopOpacity={0.0} />
                          </linearGradient>
                        </defs>
                        <XAxis dataKey="time" stroke={isDark ? '#ffffff40' : '#00000040'} fontSize={10} tickLine={false} />
                        <YAxis stroke={isDark ? '#ffffff40' : '#00000040'} fontSize={10} tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{
                            background: isDark ? '#101416' : '#FFFFFF',
                            border: '1px solid #D6B36A',
                            borderRadius: '12px',
                            fontSize: '11px'
                          }}
                          formatter={(val) => [`$${val} MXN`, 'Precio']}
                        />
                        <Area type="monotone" dataKey="price" stroke="#D6B36A" strokeWidth={2} fillOpacity={1} fill="url(#colorPrice)" />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                </>
              ) : (
                <div className="h-full flex items-center justify-center text-slate-400 text-xs">
                  Selecciona un activo de la lista para ver su gráfica en tiempo real.
                </div>
              )}
            </div>
          </div>
        </section>

        {/* HOLDINGS TABLE COMPLETA */}
        <section className={`reveal relative mt-5 overflow-hidden rounded-[28px] border ${subtleBorder} ${cardBg} shadow-lg`}>
          <div className={`px-6 sm:px-8 py-6 border-b ${subtleBorder} flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 ${isDark ? 'bg-transparent' : 'bg-[#FCFBF8]'}`}>
            <div>
              <div className="flex items-center gap-2 mb-2">
                <span className="text-[#D6B36A] text-xs">◈</span>
                <h3 className={`text-[10px] font-semibold uppercase tracking-[0.25em] ${secondaryText}`}>Holdings activos</h3>
              </div>
              <p className={`text-[10px] tracking-wide ${mutedText}`}>Posiciones consolidadas de {currentUser.name}</p>
            </div>

            <div className="flex items-center gap-3">
              <span className={`text-[9px] uppercase tracking-[0.15em] ${mutedText}`}>Actualizado {updatedLabel}</span>
              <div className={`flex items-center gap-2 px-3 py-1.5 rounded-full border ${isDark ? 'border-emerald-400/10 bg-emerald-400/[0.035]' : 'border-emerald-500/10 bg-emerald-500/[0.04]'}`}>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,.8)]" />
                <span className="text-[8px] uppercase tracking-wider text-emerald-500/80">Activo</span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1100px] border-collapse">
              <thead>
                <tr className={`border-b ${subtleBorder} ${isDark ? 'bg-white/[0.012]' : 'bg-[#F8F7F3]'}`}>
                  {['Activo', 'Plataforma', 'Categoría', 'Cantidad', 'Precio unitario', 'Valor total', 'Cambio 24h', 'Asignación', 'Señal IA'].map((heading) => (
                    <th key={heading} className={`px-6 py-4 text-left text-[8px] font-medium uppercase tracking-[0.2em] ${mutedText}`}>
                      {heading}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {assets.map((item) => (
                  <tr key={item.id} className={`border-b last:border-b-0 transition-all duration-300 ${isDark ? 'border-white/[0.045] hover:bg-white/[0.025]' : 'border-slate-100 hover:bg-[#FAF9F5]'}`}>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-4">
                        <div className={`w-11 h-11 rounded-xl border flex items-center justify-center ${isDark ? 'border-white/[0.08] bg-white/[0.03]' : 'border-slate-200 bg-white'}`}>
                          <span className="text-[10px] font-semibold text-[#B58A42]">{item.symbol.slice(0, 3)}</span>
                        </div>
                        <div>
                          <span className={`block text-sm font-medium ${primaryText}`}>{item.symbol}</span>
                          <span className={`block text-[10px] mt-1 ${mutedText}`}>{item.name}</span>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5"><span className={`text-xs ${secondaryText}`}>{item.platform}</span></td>
                    <td className="px-6 py-5">
                      <span className={`inline-flex px-2.5 py-1 rounded-lg border text-[8px] uppercase tracking-[0.15em] ${isDark ? 'border-white/[0.07] bg-white/[0.025] text-white/40' : 'border-slate-200 bg-slate-50 text-slate-500'}`}>
                        {item.category}
                      </span>
                    </td>
                    <td className="px-6 py-5"><span className={`text-xs font-mono tabular-nums ${secondaryText}`}>{item.amount}</span></td>
                    <td className="px-6 py-5"><span className={`text-xs font-mono tabular-nums ${secondaryText}`}>{item.price}</span></td>
                    <td className="px-6 py-5">
                      <span className={`text-sm font-mono font-medium tabular-nums ${primaryText}`}>
                        ${item.value.toLocaleString('es-MX', { minimumFractionDigits: 2 })} MXN
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <span className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-[10px] font-mono font-medium tabular-nums ${item.trend === 'up' ? 'text-emerald-500 bg-emerald-500/[0.05] border-emerald-500/10' : 'text-rose-500 bg-rose-500/[0.05] border-rose-500/10'}`}>
                        <span>{item.trend === 'up' ? '↗' : '↘'}</span>
                        {item.change}
                      </span>
                    </td>
                    <td className="px-6 py-5">
                      <div className="flex items-center gap-3">
                        <span className={`text-[10px] font-mono tabular-nums w-9 ${secondaryText}`}>{item.allocation}%</span>
                        <div className={`w-24 h-1 rounded-full overflow-hidden ${isDark ? 'bg-white/[0.06]' : 'bg-slate-200'}`}>
                          <div className="h-full rounded-full bg-gradient-to-r from-[#9D793B] via-[#D6B36A] to-[#E8CD91]" style={{ width: `${item.allocation}%` }} />
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-5">
                      <AiActionBadge action={actionsBySymbol[item.symbol]} isDark={isDark} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <footer className="reveal py-8 flex flex-col sm:flex-row justify-between items-center gap-3">
          <p className={`text-[8px] uppercase tracking-[0.22em] ${mutedText}`}>PORTFO.IA — Inteligencia de Patrimonio Privado</p>
          <p className={`text-[8px] uppercase tracking-[0.18em] ${mutedText}`}>Confidencial • Seguro • Institucional</p>
        </footer>
      </div>
    </div>
  );
}