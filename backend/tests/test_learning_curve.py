from app.data.dispute_scenarios import HERO_DISPUTE
from app.services.groq_service import GroqReasoningService
from app.services.hindsight_service import HindsightMemoryService
from app.services.solver_agent import DisputeSolverAgent


def test_hero_case_stateless_loses_and_memory_wins() -> None:
    memory = HindsightMemoryService()
    memory._client = None
    llm = GroqReasoningService()
    llm._client = None

    agent = DisputeSolverAgent(memory=memory, llm=llm)
    result = agent.solve_comparison(HERO_DISPUTE, run_learning=True)

    assert result.stateless_verdict.won is False
    assert result.stateless_verdict.status == "LOST"
    assert result.memory_verdict.won is True
    assert result.memory_verdict.status == "WON"
    assert result.memory_verdict.amount_recovered_usd == 2400.0
    assert any("TKT-4410" in m.text for m in result.recalled_memories)
    assert any("FEDEX-7729104" in m.text for m in result.recalled_memories)


def test_learning_curve_and_3way_ablation_metrics() -> None:
    memory = HindsightMemoryService()
    memory._client = None
    llm = GroqReasoningService()
    llm._client = None

    agent = DisputeSolverAgent(memory=memory, llm=llm)
    sim = agent.run_learning_curve_simulation(reset_first=True)

    assert sim.total_disputes == 30
    assert sim.unseen_holdout_count == 6
    assert sim.is_simulated_benchmark is True
    assert sim.memory_win_rate > sim.retrieval_only_win_rate >= sim.stateless_win_rate
    assert sim.memory_win_rate > sim.stateless_win_rate + 35.0
    assert sim.unseen_memory_win_rate > sim.unseen_stateless_win_rate
    assert len(sim.ablation_tracks) == 3
    assert len(sim.final_directives) >= 3
    assert len(sim.final_mental_models) == 3
    assert sim.points[-1].memory_won is True
