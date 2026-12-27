from app.services.hindsight_service import _LocalMemoryMirror, validate_directive_rule


def test_local_mirror_retain_is_idempotent_for_document_id() -> None:
    mirror = _LocalMemoryMirror()

    mirror.retain("merchant-a", "Original event", doc_id="event-1")
    mirror.retain("merchant-a", "Changed duplicate event", doc_id="event-1")

    assert len(mirror.memories["merchant-a"]) == 1
    assert mirror.memories["merchant-a"][0]["text"] == "Original event"


def test_local_mirror_recall_follows_shared_entity_tag() -> None:
    mirror = _LocalMemoryMirror()
    mirror.retain(
        "merchant-a",
        "Order ORD-1 was created for the primary buyer.",
        tags=["ORD-1", "dev_fp_abc"],
        doc_id="order-1",
        source_channel="order",
    )
    mirror.retain(
        "merchant-a",
        "Support ticket came from an alternate account.",
        tags=["dev_fp_abc"],
        doc_id="support-1",
        source_channel="support_chat",
    )

    recalled = mirror.recall("merchant-a", ["ORD-1"])

    assert {item.id for item in recalled} == {"order-1", "support-1"}
    assert all(item.is_simulated for item in recalled)


def test_local_mirror_keeps_memory_banks_isolated() -> None:
    mirror = _LocalMemoryMirror()
    mirror.retain("merchant-a", "Private event for A", doc_id="a-1")

    assert mirror.recall("merchant-b", ["Private"]) == []


def test_directive_validation_requires_actionable_evidence_rule() -> None:
    valid, reason = validate_directive_rule("Require signed POD and verify delivery evidence.")
    invalid, invalid_reason = validate_directive_rule("Use good evidence.")

    assert valid is True
    assert reason.startswith("Validated:")
    assert invalid is False
    assert invalid_reason.startswith("Rejected:")


def test_directive_addition_is_validated_and_deduplicated() -> None:
    mirror = _LocalMemoryMirror()

    first = mirror.add_directive(
        "issuer_chase",
        "Require signed POD and verify delivery evidence.",
        "DSP-1",
    )
    duplicate = mirror.add_directive(
        "issuer_chase",
        "  require signed pod and verify delivery evidence.  ",
        "DSP-2",
    )
    rejected = mirror.add_directive("issuer_chase", "Short rule", "DSP-3")

    assert first is not None
    assert duplicate is first
    assert rejected is None
    assert len(mirror.directives["issuer_chase"]) == 1


def test_mental_model_updates_preserve_version_history() -> None:
    mirror = _LocalMemoryMirror()
    initial = mirror.get_or_init_mental_model("issuer_chase", "playbook", "Baseline rules")

    updated = mirror.update_mental_model(
        "issuer_chase",
        "playbook",
        "Require signed delivery evidence and a chronological summary.",
        "DSP-2",
        "Added delivery evidence requirement",
    )

    assert initial.version == 1
    assert updated.version == 2
    assert [entry.version for entry in updated.history] == [1, 2]
    assert updated.history[-1].trigger_dispute_id == "DSP-2"
