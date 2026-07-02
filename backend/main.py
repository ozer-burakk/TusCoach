from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv

from routers import mockexam, plan, progress, qbank

load_dotenv()

app = FastAPI(title="TusCoach API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(qbank.router)
app.include_router(progress.router)
app.include_router(plan.router)
app.include_router(mockexam.router)
