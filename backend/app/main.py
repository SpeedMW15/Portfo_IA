from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .services.exchange_service import (
    fetch_live_prices,
    fetch_stellar_account,
    fetch_market_opportunities,
)
from .services.auth_services import (
    login_user,
    register_user,
    update_user_wallet,
)
from .services.ai_service import generate_portfolio_insight

app = FastAPI(title="PortfoIA Quant API", version="1.4")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class LoginRequest(BaseModel):
    email: str
    password: str


class RegisterRequest(BaseModel):
    full_name: str
    email: str
    password: str
    stellar_public_key: Optional[str] = None
    use_demo_portfolio: bool = True


class WalletUpdateRequest(BaseModel):
    email: str
    stellar_public_key: Optional[str] = None


@app.post("/api/login")
async def login(credentials: LoginRequest):
    user = login_user(credentials.email, credentials.password)
    if not user:
        raise HTTPException(status_code=401, detail="Correo o contraseña incorrectos.")
    return {"status": "success", "user": user}


@app.post("/api/register")
async def register(payload: RegisterRequest):
    try:
        user = register_user(
            full_name=payload.full_name,
            email=payload.email,
            password=payload.password,
            stellar_public_key=payload.stellar_public_key,
            use_demo_portfolio=payload.use_demo_portfolio,
        )
        return {"status": "success", "user": user}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.put("/api/wallet")
async def update_wallet(payload: WalletUpdateRequest):
    try:
        user = update_user_wallet(
            email=payload.email,
            stellar_public_key=payload.stellar_public_key,
        )
        return {"status": "success", "user": user}
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/api/assets")
async def get_assets(email: Optional[str] = "inversionista@portfo.ia"):
    assets = await fetch_live_prices(user_email=email)
    return {"status": "success", "data": assets}


@app.get("/api/ai-insights")
async def get_ai_insights(email: Optional[str] = "inversionista@portfo.ia"):
    assets = await fetch_live_prices(user_email=email)
    insights = await generate_portfolio_insight(assets)
    return {"status": "success", "data": insights}


@app.get("/api/stellar")
async def get_stellar_account(public_key: Optional[str] = None):
    account = await fetch_stellar_account(public_key=public_key)
    return {"status": "success", "data": account}


@app.get("/api/market-opportunities")
async def get_market_opportunities():
    opportunities = await fetch_market_opportunities()
    return {"status": "success", "data": opportunities}