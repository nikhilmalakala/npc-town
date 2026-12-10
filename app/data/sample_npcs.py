"""Sample NPC test fixtures.

Used strictly for testing and demonstration — never as a hardcoded template
or restriction on supported NPC archetypes, species, or genres.
"""

from app.schemas import (
    BehaviourProfile,
    DisclosureRule,
    DynamicState,
    GoalItem,
    GoalsProfile,
    KnowledgeProfile,
    KnownFact,
    MemoryEntry,
    MemoryStore,
    NPCCreate,
    NPCIdentity,
    PersonalityProfile,
    PsychologyProfile,
    Secret,
    Skill,
    Suspicion,
    UnknownInformation,
)


def build_sample_arin_payload(npc_id: str = "npc-arin-001") -> NPCCreate:
    """Build the sample 'Arin' Merchant NPC payload for tests and examples."""
    return NPCCreate(
        identity=NPCIdentity(
            id=npc_id,
            name="Arin",
            age=30,
            species="Human",
            role="Merchant",
            background="Grew up in a trading town and learned business from an early age.",
        ),
        personality=PersonalityProfile(
            courage=65,
            intelligence=85,
            honesty=70,
            confidence=60,
            aggression=25,
            compassion=55,
            curiosity=75,
            patience=80,
            loyalty=60,
            ambition=90,
            selfishness=40,
            trustfulness=35,
            manipulativeness=50,
            humor=45,
            sociability=60,
            descriptive_labels=["shrewd", "cautious", "ambitious"],
        ),
        psychology=PsychologyProfile(
            values=["Wealth", "Independence", "Reputation"],
            beliefs=["Trust must be earned."],
            motivations=["Build a successful trading business."],
            fears=["Losing everything he has built."],
            strengths=["Negotiation", "Risk assessment", "Bookkeeping"],
            weaknesses=["Overly guarded with strangers"],
            moral_alignment="Neutral",
            decision_style="Cautious",
            risk_tolerance=40,
            emotional_control=75,
        ),
        knowledge=KnowledgeProfile(
            known_facts=[
                KnownFact(
                    content="Northern caravan routes are experiencing tariff hikes.",
                    source="merchant_guild_ledger",
                    certainty=95,
                )
            ],
            skills=[
                Skill(name="Appraisal", proficiency=85, category="commerce"),
                Skill(name="Negotiation", proficiency=80, category="social"),
            ],
            suspicions=[
                Suspicion(
                    subject="rival_syndicate",
                    hypothesis="A competitor may be undercutting prices at a temporary loss.",
                    confidence=60,
                )
            ],
            unknown_information=[
                UnknownInformation(
                    topic="guild_master_succession",
                    description="Who the merchant guild plans to appoint next season.",
                    relevance=70,
                )
            ],
            secrets=[
                Secret(
                    content="Keeps an emergency reserve ledger hidden in a rented cellar.",
                    sensitivity=85,
                )
            ],
            disclosure_rules=[
                DisclosureRule(
                    target_topic="emergency reserve ledger",
                    willingness=5,
                    conditions=["extreme_crisis", "trusted_partner_only"],
                )
            ],
        ),
        behaviour=BehaviourProfile(
            communication_style="Measured and polite",
            conflict_response="Negotiate or de-escalate",
            deception_tendency=35,
            forgiveness_level=45,
            adaptability=70,
            goal_priority=["financial_security", "reputation", "expansion"],
        ),
        goals=GoalsProfile(
            long_term=[
                GoalItem(
                    title="Establish a multi-city trading house",
                    priority=95,
                )
            ],
            short_term=[
                GoalItem(
                    title="Secure reliable spice supplier before winter",
                    priority=80,
                )
            ],
            active_goals=[
                GoalItem(
                    title="Audit quarterly caravan profit margins",
                    priority=75,
                    progress=40,
                )
            ],
        ),
        dynamic_state=DynamicState(
            current_emotion="focused",
            emotion_intensity=35,
            mood="cautiously optimistic",
            health=100,
            energy=85,
            stress=25,
            current_activity="reviewing inventory ledgers",
            current_location="market_quarter_stall",
        ),
        memory=MemoryStore(
            important_events=[
                MemoryEntry(
                    summary="Closed first independent silk contract at age twenty-four.",
                    importance=85,
                    emotional_valence=75,
                )
            ],
            learned_information=[
                MemoryEntry(
                    summary="Port customs inspect cargo manifests more strictly on Tuesdays.",
                    importance=60,
                    emotional_valence=0,
                )
            ],
        ),
    )

