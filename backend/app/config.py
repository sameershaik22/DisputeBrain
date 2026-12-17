from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict


ROOT_DIR = Path(__file__).resolve().parents[2]


class Settings(BaseSettings):
    """Application settings loaded from environment variables or root .env."""

    model_config = SettingsConfigDict(
        env_file=str(ROOT_DIR / ".env"),
        env_file_encoding="utf-8",
        extra="ignore",
    )

    hindsight_api_url: str = "https://api.hindsight.ai"
    hindsight_api_key: str = ""

    # Primary Groq config
    groq_api_key: str = ""
    groq_reasoning_model: str = "openai/gpt-oss-120b"
    groq_fast_model: str = "qwen/qwen3-32b"

    # Fast alternative LLM providers (no Groq login needed)
    gemini_api_key: str = ""
    gemini_model: str = "gemini-3.5-flash-lite"
    cerebras_api_key: str = ""
    cerebras_model: str = "llama-3.3-70b"
    openrouter_api_key: str = ""
    openrouter_model: str = "meta-llama/llama-3.3-70b-instruct:free"
    llm_base_url: str = ""
    llm_api_key: str = ""
    llm_model: str = ""

    disputebrain_env: str = "development"
    merchant_bank_id: str = "merchant_acme_events"


settings = Settings()
