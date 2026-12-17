from unittest.mock import MagicMock

from app.data.dispute_scenarios import HERO_DISPUTE
from app.models.schemas import RecalledMemoryItem
from app.services.groq_service import GroqReasoningService


def test_groq_falls_back_gracefully_on_function_calling_error() -> None:
    """Ensure Groq tool/JSON exceptions fall back cleanly without crashing."""
    svc = GroqReasoningService()
    mock_client = MagicMock()
    mock_client.chat.completions.create.side_effect = RuntimeError("tool_use_failed: invalid JSON")
    svc._client = mock_client

    recalled = [
        RecalledMemoryItem(
            id="EVT-1002",
            text="Carrier POD FEDEX-7729104 signed by R. Mehta at 42 Indiranagar.",
            memory_type="world",
            timestamp="2026-11-09T14:42:00Z",
            source_channel="carrier_pod",
            relevance_score=3.0,
        ),
        RecalledMemoryItem(
            id="EVT-1003",
            text="Ticket #TKT-4410 from r.mehta@apexworks.in (device dev_fp_99a2): Apex Studio Pro arrived on Nov 9.",
            memory_type="experience",
            timestamp="2026-11-13T09:18:00Z",
            source_channel="support_chat",
            relevance_score=2.5,
        ),
    ]

    dossier = svc.generate_dossier(
        dispute=HERO_DISPUTE,
        mode="hindsight_memory",
        recalled_memories=recalled,
        mental_model_text="Chase 13.1 requires POD + device/IP link upfront.",
        directives=["Always lead with POD and device fingerprint."],
    )

    assert dossier.mode == "hindsight_memory"
    assert "FEDEX-7729104" in dossier.executive_summary
    assert dossier.confidence_score >= 60
    assert dossier.llm_provider_used == "deterministic-hindsight-synthesizer"
