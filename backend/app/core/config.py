"""
Application configuration management
Centralized settings from environment variables
"""

import os
import cloudinary
from typing import Optional
from pydantic_settings import BaseSettings, SettingsConfigDict
from dotenv import load_dotenv

load_dotenv()


class Settings(BaseSettings):
    """Application settings loaded from .env file"""
    
    # Database
    DATABASE_URL: str = "postgresql+asyncpg://postgres:postgres@localhost:5432/taxip_db"
    DEBUG: bool = False
    
    # JWT / Security
    SECRET_KEY: str = "your-super-secret-key-change-in-production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 30
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # Google Maps API
    GOOGLE_MAPS_API_KEY: str = ""
    
    # Storage configuration
    STORAGE_TYPE: str = "local"  # local, s3, cloudinary
    STORAGE_PATH: str = "./uploads"
    
    # QR Configuration
    QR_SECRET_KEY: str = "taxip_qr_secret_2024"
    QR_EXPIRATION_MINUTES: int = 5
    
    # API Base URL (para generar QR)
    API_BASE_URL: str = "http://localhost:8000"
    
    # Route deviation
    DEVIATION_THRESHOLD_METERS: float = 100.0
    DEVIATION_CHECK_INTERVAL_SECONDS: int = 10
    
    # Frontend
    FRONTEND_URL: str = "http://localhost:3000"
    
    # Email (SMTP)
    SMTP_HOST: Optional[str] = None
    SMTP_PORT: Optional[int] = None
    SMTP_USER: Optional[str] = None
    SMTP_PASSWORD: Optional[str] = None
    SMTP_FROM: Optional[str] = None

    # ============================================================
    # Fona Horaria
    # ============================================================
    TIMEZONE: str = "America/Argentina/Buenos_Aires"
    
    # ============================================================
    # CLOUDINARY
    # ============================================================
    CLOUDINARY_CLOUD_NAME: str = os.getenv("CLOUDINARY_CLOUD_NAME", "")
    CLOUDINARY_API_KEY: str = os.getenv("CLOUDINARY_API_KEY", "")
    CLOUDINARY_API_SECRET: str = os.getenv("CLOUDINARY_API_SECRET", "")
    CLOUDINARY_UPLOAD_PRESET: str = os.getenv("CLOUDINARY_UPLOAD_PRESET", "documentos_preset")
    CLOUDINARY_FOLDER: str = os.getenv("CLOUDINARY_FOLDER", "documentos")
    CLOUDINARY_URL: str = os.getenv("CLOUDINARY_URL", "")
    
    # ============================================================
    # MERCADO PAGO OAUTH Y COBRO DIRECTO
    # ============================================================
    MP_APP_ID: str = "4866870622732729"
    MP_CLIENT_ID: str = ""  # Si está vacío, el servicio usará MP_APP_ID
    MP_CLIENT_SECRET: str = ""
    MP_REDIRECT_URI: str = "https://decor-aberdeen-mambo-liable.trycloudflare.com/api/pagos/mp/callback"
    MP_WEBHOOK_URL: str = "https://decor-aberdeen-mambo-liable.trycloudflare.com/api/pagos/webhook/mercadopago"
    MP_WEBHOOK_SECRET: str = ""
    MP_EXCLUDED_PAYMENT_TYPES: str = "credit_card"
    MP_MARKETPLACE_ACCESS_TOKEN: str = ""  # <--- Declarada dentro de la clase
    
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")


# Singleton instance
settings = Settings()

# ============================================================
# INICIALIZAR CLOUDINARY
# ============================================================
cloudinary.config(
    cloud_name=settings.CLOUDINARY_CLOUD_NAME,
    api_key=settings.CLOUDINARY_API_KEY,
    api_secret=settings.CLOUDINARY_API_SECRET
)

import logging
logging.getLogger(__name__).info(
    "Cloudinary configurado con cloud_name: %s",
    settings.CLOUDINARY_CLOUD_NAME,
)