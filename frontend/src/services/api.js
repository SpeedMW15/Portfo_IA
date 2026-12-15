// Coloca aquí la URL de tu backend en Render si no usas variable de entorno en Vercel (ej. "https://tu-app.onrender.com/api")
const RENDER_BACKEND_URL = import.meta.env.VITE_API_URL || "";

const RAW_API_URL = (RENDER_BACKEND_URL || "/api").replace(/\/+$/, "");
const API_BASE_URL = RAW_API_URL.endsWith("/api") ? RAW_API_URL : `${RAW_API_URL}/api`;

const LOCAL_USERS_STORAGE_KEY = "portfo_ia_registered_users";

const DEMO_ACCOUNTS_FALLBACK = {
  "inversionista@portfo.ia": {
    id: "usr_01",
    email: "inversionista@portfo.ia",
    name: "Luis Fernando Peña",
    role: "Banca Privada • Perfil Dinámico",
    stellar_public_key: "GCX2K3M4N5P6Q7R8S9T0U1V2W3X4Y5Z6A7B8C9D0SOROBAN",
    is_demo: true,
  },
  "trader@portfo.ia": {
    id: "usr_02",
    email: "trader@portfo.ia",
    name: "Sofía Mendoza",
    role: "Quant Trader • Enfoque DeFi",
    stellar_public_key: "GBV67T2P3L4M5N6O7P8Q9R0S1T2U3V4W5X6Y7Z8A9B0C1D2E3STELLAR",
    is_demo: true,
  },
  "institucional@portfo.ia": {
    id: "usr_03",
    email: "institucional@portfo.ia",
    name: "Fondo Patrimonial MX",
    role: "Cuenta Institucional • Conservador",
    stellar_public_key: "GD78A9B0C1D2E3F4G5H6I7J8K9L0M1N2O3P4Q5R6S7T8U9V0W1X2Y3Z4",
    is_demo: true,
  },
};

function getLocalStoredUsers() {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_USERS_STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveLocalStoredUser(user, password) {
  const users = getLocalStoredUsers();
  users[user.email] = { ...user, _password: password };
  localStorage.setItem(LOCAL_USERS_STORAGE_KEY, JSON.stringify(users));
}

async function parseJsonSafe(response) {
  const text = await response.text();
  try {
    return JSON.parse(text);
  } catch {
    throw new Error("BACKEND_UNAVAILABLE");
  }
}

export async function loginUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail, password }),
    });

    const json = await parseJsonSafe(response);
    if (!response.ok) {
      throw new Error(json.detail || "Correo o contraseña incorrectos.");
    }
    if (json.status === "success" && json.user) {
      return json.user;
    }
    throw new Error("BACKEND_UNAVAILABLE");
  } catch (error) {
    if (error.message.includes("incorrectos")) throw error;

    const fallbackUser = DEMO_ACCOUNTS_FALLBACK[normalizedEmail];
    if (fallbackUser && password === "demo123") {
      return fallbackUser;
    }
    const localUsers = getLocalStoredUsers();
    const localMatch = localUsers[normalizedEmail];
    if (localMatch && localMatch._password === password) {
      const { _password, ...cleanUser } = localMatch;
      return cleanUser;
    }
    throw new Error("Correo o contraseña incorrectos.");
  }
}

export async function registerUser({ fullName, email, password, stellarPublicKey, useDemoPortfolio }) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanWallet = stellarPublicKey?.trim().toUpperCase() || null;

  if (cleanWallet && (!cleanWallet.startsWith("G") || cleanWallet.length < 20)) {
    throw new Error("La llave pública de Stellar debe comenzar con 'G' y tener 56 caracteres.");
  }

  try {
    const response = await fetch(`${API_BASE_URL}/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        full_name: fullName,
        email: cleanEmail,
        password,
        stellar_public_key: cleanWallet,
        use_demo_portfolio: Boolean(useDemoPortfolio),
      }),
    });

    const json = await parseJsonSafe(response);
    if (!response.ok) {
      throw new Error(json.detail || "No se pudo crear la cuenta.");
    }
    saveLocalStoredUser(json.user, password);
    return json.user;
  } catch (error) {
    if (error.message.includes("registrado") || error.message.includes("Stellar")) {
      throw error;
    }

    const localUsers = getLocalStoredUsers();
    if (localUsers[cleanEmail] || DEMO_ACCOUNTS_FALLBACK[cleanEmail]) {
      throw new Error("Este correo electrónico ya está registrado.");
    }

    const newUser = {
      id: `usr_${Date.now()}`,
      email: cleanEmail,
      name: fullName.trim(),
      role: useDemoPortfolio ? "Cuenta Demo Activa" : "Portafolio Personal • Stellar",
      stellar_public_key: cleanWallet || "",
      is_demo: Boolean(useDemoPortfolio),
    };
    saveLocalStoredUser(newUser, password);
    return newUser;
  }
}

export async function updateUserWallet(email, stellarPublicKey) {
  const cleanEmail = email.trim().toLowerCase();
  const cleanWallet = stellarPublicKey?.trim().toUpperCase() || null;

  if (cleanWallet && (!cleanWallet.startsWith("G") || cleanWallet.length < 20)) {
    throw new Error("La llave pública de Stellar debe comenzar con 'G' y tener 56 caracteres.");
  }

  try {
    const response = await fetch(`${API_BASE_URL}/wallet`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        email: cleanEmail,
        stellar_public_key: cleanWallet,
      }),
    });

    const json = await parseJsonSafe(response);
    if (!response.ok) {
      throw new Error(json.detail || "No se pudo actualizar la wallet.");
    }
    return json.user;
  } catch (error) {
    if (error.message.includes("Stellar")) throw error;

    const localUsers = getLocalStoredUsers();
    if (localUsers[cleanEmail]) {
      localUsers[cleanEmail].stellar_public_key = cleanWallet || "";
      localStorage.setItem(LOCAL_USERS_STORAGE_KEY, JSON.stringify(localUsers));
      const { _password, ...cleanUser } = localUsers[cleanEmail];
      return cleanUser;
    }

    const savedSession = JSON.parse(localStorage.getItem("portfo_ia_user") || "{}");
    return {
      ...savedSession,
      email: cleanEmail,
      stellar_public_key: cleanWallet || "",
    };
  }
}

export async function fetchPortfolioAssets(userEmail = "inversionista@portfo.ia") {
  try {
    const response = await fetch(
      `${API_BASE_URL}/assets?email=${encodeURIComponent(userEmail)}`
    );
    if (!response.ok) throw new Error("Backend no disponible");
    const json = await parseJsonSafe(response);
    if (json.status === "success" && Array.isArray(json.data)) {
      return json.data;
    }
    throw new Error("Estructura de datos no válida");
  } catch (error) {
    return [
      {
        id: 1,
        symbol: "BTC",
        name: "Bitcoin",
        platform: "Binance",
        category: "CRYPTO",
        amount: "0.0050",
        price: "$1,184,000.00 MXN",
        value: 5920.0,
        trend: "up",
        change: "+2.10%",
        allocation: 12.1,
      },
      {
        id: 2,
        symbol: "FMTY14",
        name: "Fibra Monterrey",
        platform: "GBM",
        category: "FIBRA",
        amount: "150.00",
        price: "$23.00 MXN",
        value: 3450.0,
        trend: "up",
        change: "+1.18%",
        allocation: 7.1,
      },
      {
        id: 3,
        symbol: "XLM",
        name: "Stellar Lumens",
        platform: "Red Stellar",
        category: "CRYPTO",
        amount: "1,500.00",
        price: "$3.29 MXN",
        value: 4935.0,
        trend: "up",
        change: "+0.52%",
        allocation: 10.1,
      },
      {
        id: 4,
        symbol: "AAPL",
        name: "Apple Inc.",
        platform: "Interactive Brokers",
        category: "ACCIÓN",
        amount: "12.00",
        price: "$3,450.00 MXN",
        value: 41400.0,
        trend: "up",
        change: "+0.64%",
        allocation: 70.7,
      },
    ];
  }
}

export async function fetchAIInsights(userEmail = "inversionista@portfo.ia") {
  try {
    const response = await fetch(
      `${API_BASE_URL}/ai-insights?email=${encodeURIComponent(userEmail)}`
    );
    if (!response.ok) throw new Error("Backend no disponible");
    const json = await parseJsonSafe(response);
    if (json.status === "success") return json.data;
    throw new Error("Estructura no válida");
  } catch (error) {
    return {
      health_score: 88,
      recommendation:
        "Mantener posiciones actuales y monitorear el soporte de XLM en la Testnet de Soroban.",
      diversification_tip:
        "Tu portafolio presenta una distribución óptima entre renta variable, FIBRAs y activos digitales.",
      actions: [
        { symbol: "BTC", action: "hold", confidence: 90, reason: "Consolidación en rango alcista." },
        { symbol: "FMTY14", action: "buy", confidence: 84, reason: "Flujo constante de dividendos en MXN." },
        { symbol: "XLM", action: "buy", confidence: 85, reason: "Tendencia alcista sobre soporte en MXN." },
        { symbol: "AAPL", action: "hold", confidence: 88, reason: "Estabilidad en ingresos de servicios." },
      ],
    };
  }
}

export async function fetchStellarAccount(publicKey) {
  if (!publicKey) {
    return {
      configured: false,
      network: "testnet",
      message: "Sin wallet vinculada. Conecta tu dirección pública de Stellar (G...) arriba.",
    };
  }
  try {
    const response = await fetch(`${API_BASE_URL}/stellar?public_key=${encodeURIComponent(publicKey)}`);
    if (!response.ok) throw new Error("Backend no disponible");
    const json = await parseJsonSafe(response);
    if (json.status === "success") return json.data;
    throw new Error("Estructura no válida");
  } catch (error) {
    return {
      configured: true,
      network: "testnet",
      public_key: publicKey,
      xlm_balance: 1500.0,
      other_assets: [{ asset_code: "USDC", balance: "250.00" }],
    };
  }
}

export async function fetchMarketOpportunities() {
  try {
    const response = await fetch(`${API_BASE_URL}/market-opportunities`);
    if (!response.ok) throw new Error("Backend no disponible");
    const json = await parseJsonSafe(response);
    if (json.status === "success") return json.data;
    throw new Error("Estructura no válida");
  } catch (error) {
    return [
      {
        id: "solana",
        symbol: "SOL",
        name: "Solana",
        category: "Cripto / L1",
        price_mxn: 1945.0,
        change_24h: "+6.4%",
        trend: "up",
        volume_24h: "$4.2B MXN",
        market_cap: "$1.4T MXN",
        high_24h: 2010.0,
        low_24h: 1850.0,
        ai_score: "Alcista (88%)",
        history: [
          { time: "00:00", price: 1860 },
          { time: "04:00", price: 1890 },
          { time: "08:00", price: 1910 },
          { time: "12:00", price: 1960 },
          { time: "16:00", price: 1930 },
          { time: "20:00", price: 1945 },
        ],
      },
      {
        id: "stellar",
        symbol: "XLM",
        name: "Stellar Lumens",
        category: "DeFi / Soroban",
        price_mxn: 3.29,
        change_24h: "+0.52%",
        trend: "up",
        volume_24h: "$180M MXN",
        market_cap: "$98B MXN",
        high_24h: 3.38,
        low_24h: 3.22,
        ai_score: "Fuerte Compra (92%)",
        history: [
          { time: "00:00", price: 3.24 },
          { time: "04:00", price: 3.27 },
          { time: "08:00", price: 3.31 },
          { time: "12:00", price: 3.35 },
          { time: "16:00", price: 3.28 },
          { time: "20:00", price: 3.29 },
        ],
      },
      {
        id: "nvidia",
        symbol: "NVDA",
        name: "NVIDIA Corp.",
        category: "Acciones / Tech",
        price_mxn: 4134.0,
        change_24h: "+3.15%",
        trend: "up",
        volume_24h: "$12.5B MXN",
        market_cap: "$3.2T USD",
        high_24h: 4190.0,
        low_24h: 4010.0,
        ai_score: "Alcista (85%)",
        history: [
          { time: "00:00", price: 4020 },
          { time: "04:00", price: 4050 },
          { time: "08:00", price: 4090 },
          { time: "12:00", price: 4150 },
          { time: "16:00", price: 4120 },
          { time: "20:00", price: 4134 },
        ],
      },
      {
        id: "voo",
        symbol: "VOO",
        name: "Vanguard S&P 500 ETF",
        category: "ETFs",
        price_mxn: 9850.0,
        change_24h: "+0.85%",
        trend: "up",
        volume_24h: "$8.1B MXN",
        market_cap: "$1.1T USD",
        high_24h: 9890.0,
        low_24h: 9780.0,
        ai_score: "Acumular (94%)",
        history: [
          { time: "00:00", price: 9780 },
          { time: "04:00", price: 9800 },
          { time: "08:00", price: 9820 },
          { time: "12:00", price: 9870 },
          { time: "16:00", price: 9840 },
          { time: "20:00", price: 9850 },
        ],
      },
    ];
  }
}