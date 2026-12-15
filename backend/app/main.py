from typing import Optional
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .services.exchange_service import (
    fetch_live_prices,
    fetch_stellar_account,
    fetch_market_opportunities,
    authenticate_demo_user,
)
from .services.ai_service import generate_portfolio_insight

app = FastAPI(title="PortfoIA Quant API", version="1.2")

# Habilitar CORS para Vercel y entorno local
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


@app.post("/api/login")
async def login(credentials: LoginRequest):
    user = authenticate_demo_user(credentials.email, credentials.password)
    if not user:
        raise HTTPException(status_code=401, detail="Credenciales de acceso incorrectas.")
    return {
        "status": "success",
        "token": f"demo-jwt-{user['id']}",
        "user": user,
    }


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