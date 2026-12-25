from dataclasses import dataclass


@dataclass(frozen=True)
class DifficultySpec:
    level: int
    name: str
    description: str
    severity_multiplier: float
    recommended_max_steps: int


DIFFICULTY_LEVELS: dict[int, DifficultySpec] = {
    1: DifficultySpec(
        level=1,
        name="Foundational Response",
        description="Single disaster, small road network, abundant resources.",
        severity_multiplier=0.90,
        recommended_max_steps=100,
    ),
    2: DifficultySpec(
        level=2,
        name="Moderate Urban Load",
        description="Single disaster, moderate population, limited resources.",
        severity_multiplier=1.05,
        recommended_max_steps=110,
    ),
    3: DifficultySpec(
        level=3,
        name="Blocked Corridors",
        description="Multiple rescue priorities and initial road closures.",
        severity_multiplier=1.20,
        recommended_max_steps=120,
    ),
    4: DifficultySpec(
        level=4,
        name="Severe Disruption",
        description="Severe disasters, infrastructure disruptions, and resource shortages.",
        severity_multiplier=1.35,
        recommended_max_steps=120,
    ),
    5: DifficultySpec(
        level=5,
        name="Cascading Crisis",
        description="Cascading multi-disasters and competing emergency objectives.",
        severity_multiplier=1.50,
        recommended_max_steps=120,
    ),
}
