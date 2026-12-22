from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.auth import router as auth_router
from app.api.cases import router as cases_router
from app.api.evidence import router as evidence_router
from app.core.config import settings

app = FastAPI(
    title="AI-Based Digital Forensics and Incident Reconstruction System",
    description="Backend API for digital evidence analysis and incident reconstruction.",
    version=settings.APP_VERSION,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(cases_router)
app.include_router(evidence_router)


@app.get("/")
def root():
    return {
        "message": "Digital Forensics Backend is running",
        "status": "success",
    }


@app.get("/health")
def health():
    return {
        "status": "healthy",
        "service": "digital-forensics-backend",
    }





