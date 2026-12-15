const API_BASE_URL = import.meta.env.VITE_API_URL || "/api";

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

export async function loginUser(email, password) {
  const normalizedEmail = email.trim().toLowerCase();
  try {
    const response = await fetch(`${API_BASE_URL}/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: normalizedEmail, password }),
    });

    const json = await response.json();
    if (!response.ok) {
      throw new Error(json.detail || "Correo o contraseña incorrectos.");
    }
    if (json.status === "success" && json.user) {
      return json.user;
    }
    throw new Error("Respuesta inválida del servidor");
  } catch (error) {
    if (error.message.includes("incorrectos")) throw error;
    const fallbackUser = DEMO_ACCOUNTS_FALLBACK[normalizedEmail];
    if (fallbackUser && password === "demo123") {
      return fallbackUser;
    }
    throw error;
  }
}

export async function registerUser({ fullName, email, password, stellarPublicKey, useDemoPortfolio }) {
  const response = await fetch(`${API_BASE_URL}/register`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      full_name: fullName,
      email: email.trim().toLowerCase(),
      password,
      stellar_public_key: stellarPublicKey?.trim() || null,
      use_demo_portfolio: Boolean(useDemoPortfolio),
    }),
  });

  const json = await response.json();
  if (!response.ok) {
    throw new Error(json.detail || "No se pudo crear la cuenta.");
  }
  return json.user;
}

export async function updateUserWallet(email, stellarPublicKey) {
  const response = await fetch(`${API_BASE_URL}/wallet`, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email,
      stellar_public_key: stellarPublicKey?.trim() || null,
    }),
  });

  const json = await response.json();
  if (!response.ok) {
    throw new Error(json.detail || "No se pudo actualizar la wallet.");
  }
  return json.user;
}

export async function fetchPortfolioAssets(userEmail = "inversionista@portfo.ia") {
  try {
    const response = await fetch(
      `${API_BASE_URL}/assets?email=${encodeURIComponent(userEmail)}`
    );
    if (!response.ok) throw new Error("Backend no disponible");
    const json = await response.json();
    if (json.status === "success" && Array.isArray(json.data)) {
      return json.data;
    }
    throw new Error("Estructura de datos no válida");
  } catch (error) {
    console.warn("Usando datos Mock para Assets (en MXN):", error);
    return [
      {
        id: 1,
        symbol: "XLM",
        name: "Stellar Lumens",
        platform: "Red Stellar",
        category: "CRYPTO",
        amount: "1,500.00",
        price: "$3.29 MXN",
        value: 4935.0,
        trend: "up",
        change: "+0.52%",
        allocation: 25,
      },
      {
        id: 2,
        symbol: "BTC",
        name: "Bitcoin",
        platform: "Binance",
        category: "CRYPTO",
        amount: "0.005",
        price: "$1,184,000.00 MXN",
        value: 5920.0,
        trend: "up",
        change: "+2.1%",
        allocation: 45,
      },
      {
        id: 3,
        symbol: "ETH",
        name: "Ethereum",
        platform: "Uniswap V3",
        category: "CRYPTO",
        amount: "0.08",
        price: "$48,500.00 MXN",
        value: 3880.0,
        trend: "down",
        change: "-0.8%",
        allocation: 30,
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
    const json = await response.json();
    if (json.status === "success") return json.data;
    throw new Error("Estructura no válida");
  } catch (error) {
    return {
      health_score: 88,
      recommendation:
        "Mantener posiciones actuales y monitorear el soporte de XLM en la Testnet de Soroban.",
      diversification_tip:
        "Tu portafolio presenta una distribución óptima en activos de capa 1.",
      actions: [
        { symbol: "XLM", action: "buy", confidence: 85, reason: "Tendencia alcista sobre soporte en MXN." },
        { symbol: "BTC", action: "hold", confidence: 90, reason: "Consolidación en rango." },
        { symbol: "ETH", action: "buy", confidence: 78, reason: "Divergencia positiva detectada." },
      ],
    };
  }
}

export async function fetchStellarAccount(publicKey) {
  if (!publicKey) {
    return {
      configured: false,
      network: "testnet",
      message: "Sin wallet vinculada. Conecta tu dirección pública de Stellar (G...) abajo.",
    };
  }
  try {
    const response = await fetch(`${API_BASE_URL}/stellar?public_key=${encodeURIComponent(publicKey)}`);
    if (!response.ok) throw new Error("Backend no disponible");
    const json = await response.json();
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
    const json = await response.json();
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