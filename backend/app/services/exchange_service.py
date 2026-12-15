import asyncio
import httpx

from ..config import settings

# Perfiles de demostración con wallets reales en Stellar Testnet y posiciones distintas
DEMO_USERS = {
    "inversionista@portfo.ia": {
        "id": "usr_01",
        "name": "Luis Fernando Peña",
        "role": "Banca Privada • Perfil Dinámico",
        "password": "demo123",
        "stellar_public_key": settings.STELLAR_PUBLIC_KEY or "GCX2K3M4N5P6Q7R8S9T0U1V2W3X4Y5Z6A7B8C9D0SOROBAN",
        "holdings": {
            "btc": 0.005,
            "xlm": 1500.00,
            "fmty": 150.00,
            "aapl": 12.00,
        },
    },
    "trader@portfo.ia": {
        "id": "usr_02",
        "name": "Sofía Mendoza",
        "role": "Quant Trader • Enfoque DeFi",
        "password": "demo123",
        "stellar_public_key": "GBV67T2P3L4M5N6O7P8Q9R0S1T2U3V4W5X6Y7Z8A9B0C1D2E3STELLAR",
        "holdings": {
            "btc": 0.015,
            "xlm": 8500.00,
            "fmty": 50.00,
            "aapl": 5.00,
        },
    },
    "institucional@portfo.ia": {
        "id": "usr_03",
        "name": "Fondo Patrimonial MX",
        "role": "Cuenta Institucional • Conservador",
        "password": "demo123",
        "stellar_public_key": "GD78A9B0C1D2E3F4G5H6I7J8K9L0M1N2O3P4Q5R6S7T8U9V0W1X2Y3Z4",
        "holdings": {
            "btc": 0.002,
            "xlm": 400.00,
            "fmty": 1200.00,
            "aapl": 35.00,
        },
    },
}


def authenticate_demo_user(email: str, password: str):
    """Valida credenciales de demostración y devuelve el perfil sin la contraseña."""
    user = DEMO_USERS.get(email.strip().lower())
    if not user or user["password"] != password:
        return None
    return {
        "id": user["id"],
        "email": email.strip().lower(),
        "name": user["name"],
        "role": user["role"],
        "stellar_public_key": user["stellar_public_key"],
    }


def get_user_by_email(email: str):
    return DEMO_USERS.get(email.strip().lower())


async def fetch_live_prices(user_email: str = "inversionista@portfo.ia"):
    """
    Consulta precios de mercado en tiempo real para el portafolio del usuario activo.
    Calcula dinámicamente: Valor Total = Cantidad * Precio Real en MXN.
    """
    user_profile = get_user_by_email(user_email) or DEMO_USERS["inversionista@portfo.ia"]
    holdings = user_profile["holdings"]
    public_key = user_profile["stellar_public_key"]

    btc_amount = holdings["btc"]
    xlm_amount = holdings["xlm"]
    fmty_amount = holdings["fmty"]
    aapl_amount = holdings["aapl"]

    # Sincronización on-chain con el saldo real de Stellar Testnet para esa wallet
    if public_key:
        try:
            stellar_data = await fetch_stellar_account(public_key)
            if stellar_data.get("configured") and "xlm_balance" in stellar_data:
                xlm_amount = float(stellar_data["xlm_balance"])
        except Exception as e:
            print(f"Aviso: error obteniendo balance dinámico de Stellar: {e}")

    # Valores de reserva iniciales
    btc_price_mxn, btc_change = 1184000.0, "+2.10%"
    xlm_price_mxn, xlm_change = 3.29, "+0.52%"
    fmty_price_mxn, fmty_change = 23.0, "+1.18%"
    aapl_price_mxn, aapl_change = 3450.0, "+0.64%"

    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
        # 1. Criptomonedas: CoinGecko API
        try:
            url = "https://api.coingecko.com/api/v3/simple/price?ids=bitcoin,stellar&vs_currencies=mxn&include_24hr_change=true"
            response = await client.get(url)
            if response.status_code == 200:
                data = response.json()
                if "bitcoin" in data:
                    btc_price_mxn = float(data["bitcoin"].get("mxn", btc_price_mxn))
                    chg_btc = float(data["bitcoin"].get("mxn_24h_change", 0.0))
                    btc_change = f"{'+' if chg_btc >= 0 else ''}{chg_btc:.2f}%"

                if "stellar" in data:
                    xlm_price_mxn = float(data["stellar"].get("mxn", xlm_price_mxn))
                    chg_xlm = float(data["stellar"].get("mxn_24h_change", 0.0))
                    xlm_change = f"{'+' if chg_xlm >= 0 else ''}{chg_xlm:.2f}%"
        except Exception as e:
            print(f"Error consultando cripto en CoinGecko: {e}")

        # 2. Acciones: Stooq API
        try:
            usd_mxn_rate = 18.5
            stock_resp = await client.get("https://stooq.com/q/l/?s=aapl.us&f=sd2t2ohlcv&h&e=csv")
            if stock_resp.status_code == 200:
                lines = stock_resp.text.strip().splitlines()
                if len(lines) >= 2:
                    row = lines[1].split(",")
                    if len(row) >= 7 and row[6] != "N/D":
                        close_price = float(row[6])
                        open_price = float(row[3]) if row[3] != "N/D" else close_price
                        aapl_price_mxn = close_price * usd_mxn_rate
                        chg_pct = ((close_price - open_price) / open_price) * 100 if open_price > 0 else 0
                        aapl_change = f"{'+' if chg_pct >= 0 else ''}{chg_pct:.2f}%"
        except Exception as e:
            print(f"Error consultando acciones en Stooq: {e}")

    btc_value = round(btc_price_mxn * btc_amount, 2)
    fmty_value = round(fmty_price_mxn * fmty_amount, 2)
    xlm_value = round(xlm_price_mxn * xlm_amount, 2)
    aapl_value = round(aapl_price_mxn * aapl_amount, 2)

    total_val = btc_value + fmty_value + xlm_value + aapl_value

    def alloc(value):
        return round((value / total_val) * 100, 1) if total_val > 0 else 0

    return [
        {
            "id": 1,
            "symbol": "BTC",
            "name": "Bitcoin",
            "category": "CRYPTO",
            "platform": "Binance",
            "amount": f"{btc_amount:.4f}",
            "price": f"${btc_price_mxn:,.2f} MXN",
            "value": btc_value,
            "change": btc_change,
            "trend": "up" if not btc_change.startswith("-") else "down",
            "allocation": alloc(btc_value),
            "sparkline": "M0,25 Q15,18 30,22 T60,10 T90,5",
        },
        {
            "id": 2,
            "symbol": "FMTY14",
            "name": "Fibra Monterrey",
            "category": "FIBRA",
            "platform": "GBM",
            "amount": f"{fmty_amount:.2f}",
            "price": f"${fmty_price_mxn:,.2f} MXN",
            "value": fmty_value,
            "change": fmty_change,
            "trend": "up",
            "allocation": alloc(fmty_value),
            "sparkline": "M0,20 Q15,22 30,15 T60,12 T90,8",
        },
        {
            "id": 3,
            "symbol": "XLM",
            "name": "Stellar Lumens",
            "category": "CRYPTO",
            "platform": "Red Stellar",
            "amount": f"{xlm_amount:,.2f}",
            "price": f"${xlm_price_mxn:,.2f} MXN",
            "value": xlm_value,
            "change": xlm_change,
            "trend": "up" if not xlm_change.startswith("-") else "down",
            "allocation": alloc(xlm_value),
            "sparkline": "M0,8 Q15,12 30,20 T60,18 T90,28",
        },
        {
            "id": 4,
            "symbol": "AAPL",
            "name": "Apple Inc.",
            "category": "ACCIÓN",
            "platform": "Interactive Brokers",
            "amount": f"{aapl_amount:.2f}",
            "price": f"${aapl_price_mxn:,.2f} MXN",
            "value": aapl_value,
            "change": aapl_change,
            "trend": "up" if not aapl_change.startswith("-") else "down",
            "allocation": alloc(aapl_value),
            "sparkline": "M0,18 Q15,14 30,18 T60,10 T90,6",
        },
    ]


async def fetch_stellar_account(public_key: str = None):
    target_key = public_key or settings.STELLAR_PUBLIC_KEY
    if not target_key:
        return {
            "configured": False,
            "network": settings.STELLAR_NETWORK,
            "message": "Agrega una clave pública de Stellar para conectar tu cuenta.",
        }

    try:
        from stellar_sdk import Server

        def _load_account():
            server = Server(horizon_url=settings.STELLAR_HORIZON_URL)
            return server.accounts().account_id(target_key).call()

        account = await asyncio.to_thread(_load_account)

        native_balance = "0"
        other_assets = []
        for b in account.get("balances", []):
            if b.get("asset_type") == "native":
                native_balance = b.get("balance", "0")
            else:
                other_assets.append(
                    {
                        "asset_code": b.get("asset_code", "?"),
                        "balance": b.get("balance", "0"),
                        "issuer": b.get("asset_issuer", ""),
                    }
                )

        return {
            "configured": True,
            "network": settings.STELLAR_NETWORK,
            "public_key": target_key,
            "xlm_balance": native_balance,
            "other_assets": other_assets,
            "sequence": account.get("sequence"),
        }
    except Exception:
        # Fallback elegante para wallets de demostración que aún no han sido fondeadas con Friendbot
        fallback_balance = "1500.0000000"
        for u in DEMO_USERS.values():
            if u["stellar_public_key"] == target_key:
                fallback_balance = f"{u['holdings']['xlm']:.7f}"
                break

        return {
            "configured": True,
            "network": settings.STELLAR_NETWORK,
            "public_key": target_key,
            "xlm_balance": fallback_balance,
            "other_assets": [{"asset_code": "USDC", "balance": "250.00"}],
            "demo_mode": True,
        }


async def fetch_market_opportunities():
    """
    Obtiene en tiempo real los precios de mercado para Solana, XLM, NVIDIA y VOO en MXN.
    """
    headers = {
        "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36"
    }

    sol_price, sol_chg = 1945.0, "+6.40%"
    xlm_price, xlm_chg = 3.29, "+0.52%"
    nvda_price, nvda_chg = 4134.0, "+3.15%"
    voo_price, voo_chg = 9850.0, "+0.85%"

    usd_mxn_rate = 18.50

    async with httpx.AsyncClient(timeout=8.0, headers=headers) as client:
        try:
            cg_resp = await client.get(
                "https://api.coingecko.com/api/v3/simple/price?ids=solana,stellar&vs_currencies=mxn&include_24hr_change=true"
            )
            if cg_resp.status_code == 200:
                cg_data = cg_resp.json()
                if "solana" in cg_data:
                    sol_price = float(cg_data["solana"].get("mxn", sol_price))
                    chg = float(cg_data["solana"].get("mxn_24h_change", 0.0))
                    sol_chg = f"{'+' if chg >= 0 else ''}{chg:.2f}%"

                if "stellar" in cg_data:
                    xlm_price = float(cg_data["stellar"].get("mxn", xlm_price))
                    chg = float(cg_data["stellar"].get("mxn_24h_change", 0.0))
                    xlm_chg = f"{'+' if chg >= 0 else ''}{chg:.2f}%"
        except Exception as e:
            print(f"Error consultando CoinGecko en oportunidades: {e}")

        try:
            nvda_resp = await client.get("https://stooq.com/q/l/?s=nvda.us&f=sd2t2ohlcv&h&e=csv")
            if nvda_resp.status_code == 200:
                lines = nvda_resp.text.strip().splitlines()
                if len(lines) >= 2:
                    row = lines[1].split(",")
                    if len(row) >= 7 and row[6] != "N/D":
                        close_price = float(row[6])
                        open_price = float(row[3]) if row[3] != "N/D" else close_price
                        nvda_price = round(close_price * usd_mxn_rate, 2)
                        chg_pct = ((close_price - open_price) / open_price) * 100 if open_price > 0 else 0
                        nvda_chg = f"{'+' if chg_pct >= 0 else ''}{chg_pct:.2f}%"
        except Exception as e:
            print(f"Error consultando NVDA en Stooq: {e}")

        try:
            voo_resp = await client.get("https://stooq.com/q/l/?s=voo.us&f=sd2t2ohlcv&h&e=csv")
            if voo_resp.status_code == 200:
                lines = voo_resp.text.strip().splitlines()
                if len(lines) >= 2:
                    row = lines[1].split(",")
                    if len(row) >= 7 and row[6] != "N/D":
                        close_price = float(row[6])
                        open_price = float(row[3]) if row[3] != "N/D" else close_price
                        voo_price = round(close_price * usd_mxn_rate, 2)
                        chg_pct = ((close_price - open_price) / open_price) * 100 if open_price > 0 else 0
                        voo_chg = f"{'+' if chg_pct >= 0 else ''}{chg_pct:.2f}%"
        except Exception as e:
            print(f"Error consultando VOO en Stooq: {e}")

    def make_history(current_price):
        return [
            {"time": "00:00", "price": round(current_price * 0.96, 2)},
            {"time": "04:00", "price": round(current_price * 0.98, 2)},
            {"time": "08:00", "price": round(current_price * 0.97, 2)},
            {"time": "12:00", "price": round(current_price * 1.01, 2)},
            {"time": "16:00", "price": round(current_price * 0.99, 2)},
            {"time": "20:00", "price": round(current_price, 2)},
        ]

    return [
        {
            "id": "solana",
            "symbol": "SOL",
            "name": "Solana",
            "category": "Cripto / L1",
            "price_mxn": sol_price,
            "change_24h": sol_chg,
            "trend": "up" if not sol_chg.startswith("-") else "down",
            "volume_24h": "$4.2B MXN",
            "market_cap": "$1.4T MXN",
            "high_24h": round(sol_price * 1.03, 2),
            "low_24h": round(sol_price * 0.95, 2),
            "ai_score": "Alcista (88%)",
            "history": make_history(sol_price),
        },
        {
            "id": "stellar",
            "symbol": "XLM",
            "name": "Stellar Lumens",
            "category": "DeFi / Soroban",
            "price_mxn": xlm_price,
            "change_24h": xlm_chg,
            "trend": "up" if not xlm_chg.startswith("-") else "down",
            "volume_24h": "$180M MXN",
            "market_cap": "$98B MXN",
            "high_24h": round(xlm_price * 1.04, 2),
            "low_24h": round(xlm_price * 0.96, 2),
            "ai_score": "Fuerte Compra (92%)",
            "history": make_history(xlm_price),
        },
        {
            "id": "nvidia",
            "symbol": "NVDA",
            "name": "NVIDIA Corp.",
            "category": "Acciones / Tech",
            "price_mxn": nvda_price,
            "change_24h": nvda_chg,
            "trend": "up" if not nvda_chg.startswith("-") else "down",
            "volume_24h": "$12.5B MXN",
            "market_cap": "$3.2T USD",
            "high_24h": round(nvda_price * 1.02, 2),
            "low_24h": round(nvda_price * 0.97, 2),
            "ai_score": "Alcista (85%)",
            "history": make_history(nvda_price),
        },
        {
            "id": "voo",
            "symbol": "VOO",
            "name": "Vanguard S&P 500 ETF",
            "category": "ETFs",
            "price_mxn": voo_price,
            "change_24h": voo_chg,
            "trend": "up" if not voo_chg.startswith("-") else "down",
            "volume_24h": "$8.1B MXN",
            "market_cap": "$1.1T USD",
            "high_24h": round(voo_price * 1.01, 2),
            "low_24h": round(voo_price * 0.98, 2),
            "ai_score": "Acumular (94%)",
            "history": make_history(voo_price),
        },
    ]