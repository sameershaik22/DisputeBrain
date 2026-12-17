from app.services.critic_agent import IndependentCriticAgent
from app.services.groq_service import GroqReasoningService
from app.services.hindsight_service import HindsightMemoryService
from app.services.security import SecurityService
from app.services.solver_agent import DisputeSolverAgent

# Shared application singletons
security_service = SecurityService()
memory_service = HindsightMemoryService(security=security_service)
groq_service = GroqReasoningService(security=security_service)
critic_agent = IndependentCriticAgent()
solver_agent = DisputeSolverAgent(
    memory=memory_service,
    llm=groq_service,
    critic=critic_agent,
    security=security_service,
)
