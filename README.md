# Exploration Game with LLM Agents

A procedurally generated exploration game designed as a testbed for **LLM-based agents** that learn rules, and strategies **without hard-coded game logic**. The project explores how large language models can infer environment dynamics, plan under partial observability, and improve behavior through reflection and memory distillation.

---

## Project Goals

- Build a **minimal but expressive exploration game**
- Avoid ad-hoc rule encoding for the agent
- Let an **LLM infer game mechanics** through interaction
- Study **system-prompt learning, reflection, and memory**
- Serve as a playground for **agent architectures and training strategies**

---

## Game Overview

- **Grid-based world** with configurable width and height
- **Tile-based terrain** (resources, obstacles, unknowns)
- **Procedural generation** using random seeds
- **Exploration-first design** (no hand-holding objectives)

The game logic is intentionally simple so that **complex behavior emerges from the agent**, not the environment.


<p align="center">
  <img src="docs/game_env.png" alt="Game View" width="100%">
</p>

---


## AI / LLM Agent Philosophy

The agent is given the over arching goals of the game. The agent is expected to:
1. **Explore**
2. **Infer rules** from outcomes
3. **Form hypotheses** about the environment
4. **Plan actions** based on learned structure
5. **Reflect and improve** across episodes

---

## Agent Architecture

The system is designed to support a modular, brain-like setup:

- **Executor**  
  Takes actions in the environment. Keeps track of the inferred rules.

- **Planner**  
  Chooses high-level strategies based on the inferred rules of the game.

- **Critic / Reflector**  
  Analyzes failures and successes

- **Memory Module**  
  Distills long-term knowledge across episodes

---