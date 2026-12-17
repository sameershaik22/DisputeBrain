from fastapi.testclient import TestClient

from app.main import app
from band_mcp_server import TOOLS, _handle_call

client = TestClient(app)


def test_health_and_api_endpoints() -> None:
    health_res = client.get("/health")
    assert health_res.status_code == 200
    assert health_res.json()["status"] == "ok"

    integ_res = client.get("/api/integrations/health")
    assert integ_res.status_code == 200
    integ = integ_res.json()
    assert integ["adjudicator"]["is_simulated"] is True
    assert integ["security"]["approval_hash_integrity"] is True

    list_res = client.get("/api/disputes")
    assert list_res.status_code == 200
    assert len(list_res.json()) == 30

    hero_res = client.post("/api/disputes/hero?bootstrap_history=true")
    assert hero_res.status_code == 200
    data = hero_res.json()
    assert data["stateless_verdict"]["status"] == "LOST"
    assert data["memory_verdict"]["status"] == "WON"
    assert data["is_simulated_adjudication"] is True
    assert len(data["active_directives"]) >= 1
    assert len(data["graph_nodes"]) >= 3
    assert len(data["graph_edges"]) >= 2
    assert len(data["band_room_messages"]) == 5
    assert len(data["execution_trace"]) == 5
    assert data["forensic_investigation"]["evidence_quality"]["quality_score"] >= 70
    assert len(data["critic_assessment"]["alternative_explanations"]) >= 1

    xray_res = client.get("/api/memory/xray/issuer_chase")
    assert xray_res.status_code == 200
    xray = xray_res.json()
    assert xray["bank_id"] == "issuer_chase"
    assert len(xray["mental_models"]) >= 1
    assert len(xray["directives"]) >= 1
    assert len(xray["mental_model_history"]) >= 2

    hist_res = client.get("/api/disputes/history")
    assert hist_res.status_code == 200
    assert len(hist_res.json()) >= 1


def test_band_human_approval_hash_and_staleness() -> None:
    hero_res = client.post("/api/disputes/hero?bootstrap_history=true")
    ehash = hero_res.json()["evidence_hash"]

    approve_res = client.post(
        "/api/disputes/approve",
        json={
            "dispute_id": "DSP-2026-030",
            "issuer_bank": "chase",
            "amount_usd": 2400.0,
            "evidence_hash": ehash,
            "approver": "Lead Ops Reviewer",
        },
    )
    assert approve_res.status_code == 200
    body = approve_res.json()
    assert body["status"] == "approved"
    assert body["approved_evidence_hash"] == ehash

    # Re-solve with new retained evidence -> evidence_hash changes -> approval becomes STALE!
    client.post(
        "/api/memory/retain-event",
        json={
            "event_id": "EVT-NEW-CHANGE-1",
            "timestamp": "2026-12-17T13:00:00Z",
            "channel": "telemetry",
            "customer_email": "rohan.mehta94@gmail.com",
            "entity_tags": ["ORD-89412", "dev_fp_99a2"],
            "summary": "Additional telemetry session logged for ORD-89412 on device dev_fp_99a2.",
        },
    )
    re_hero = client.post("/api/disputes/solve/DSP-2026-030").json()
    assert re_hero["evidence_hash"] != ehash
    assert re_hero["approval_status"]["is_stale"] is True
    assert re_hero["approval_status"]["status"] == "stale_reapproval_required"


def test_band_mcp_bridge_tools() -> None:
    tool_names = [t["name"] for t in TOOLS]
    assert "disputebrain_investigate_dispute" in tool_names
    assert "disputebrain_retain_event" in tool_names
    assert "disputebrain_bank_xray" in tool_names
    assert "disputebrain_run_benchmark" in tool_names
    assert "disputebrain_approve_dispute" in tool_names

    result = _handle_call("disputebrain_investigate_dispute", {"dispute_id": "DSP-2026-030"})
    assert result["memory_verdict"]["status"] == "WON"

    xray = _handle_call("disputebrain_bank_xray", {"bank_id": "issuer_chase"})
    assert xray["bank_id"] == "issuer_chase"


def test_live_retain_and_custom_dispute() -> None:
    retain_res = client.post(
        "/api/memory/retain-event",
        json={
            "event_id": "EVT-TEST-LIVE-1",
            "timestamp": "2026-12-17T12:00:00Z",
            "channel": "support_chat",
            "customer_email": "alt.tester@example.com",
            "entity_tags": ["ORD-TEST-77", "dev_fp_test77", "103.21.55.1"],
            "summary": "Ticket #TKT-9001 from alt.tester@example.com (device dev_fp_test77, IP 103.21.55.1): Carrier POD FEDEX-551100 arrived.",
        },
    )
    assert retain_res.status_code == 200

    custom_res = client.post(
        "/api/disputes/solve-custom",
        json={
            "dispute_id": "DSP-TEST-77",
            "day_index": 31,
            "order_id": "ORD-TEST-77",
            "customer_name": "Test Buyer",
            "customer_email": "buyer.test@example.com",
            "amount_usd": 1200.0,
            "issuer_bank": "chase",
            "reason_code": "13.1",
            "reason_label": "Not Received",
            "claim_text": "Never got ORD-TEST-77",
            "dispute_date": "2026-12-17",
            "is_hero_case": False,
        },
    )
    assert custom_res.status_code == 200
    assert custom_res.json()["memory_verdict"]["status"] == "WON"
