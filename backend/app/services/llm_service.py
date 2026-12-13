import os
from typing import List, Tuple
import httpx


async def generate_suggestions(
    mode: str,
    title: str,
    notes: str | None = None,
    skill_name: str | None = None,
    level: int | None = None,
) -> Tuple[List[str], str]:
    """Optional OpenAI-compatible LLM collaborator with 100% deterministic fallback."""
    base_url = os.getenv("LLM_BASE_URL", "").strip().rstrip("/")
    api_key = os.getenv("LLM_API_KEY", "").strip()
    model = os.getenv("LLM_MODEL", "llama3.2").strip()

    if base_url:
        prompt = (
            f"Break down the household task '{title}' into 4 tiny, low-friction 5-10 minute micro-steps. "
            f"Notes: {notes or 'none'}. Return only a plain newline-separated list."
            if mode == "breakdown"
            else f"Suggest 3 short 5-10 minute practice drills for skill '{skill_name or title}' at level {level or 1}/16. "
            f"Return only a plain newline-separated list."
        )
        headers = {"Content-Type": "application/json"}
        if api_key:
            headers["Authorization"] = f"Bearer {api_key}"
        try:
            async with httpx.AsyncClient(timeout=8.0) as client:
                resp = await client.post(
                    f"{base_url}/chat/completions",
                    headers=headers,
                    json={
                        "model": model,
                        "messages": [{"role": "user", "content": prompt}],
                        "temperature": 0.4,
                    },
                )
                resp.raise_for_status()
                content = resp.json()["choices"][0]["message"]["content"]
                lines = [
                    line.lstrip("-*0123456789. ").strip()
                    for line in content.splitlines()
                    if line.strip()
                ]
                if lines:
                    return lines[:5], "llm"
        except Exception:
            pass

    # Deterministic fallback
    if mode == "breakdown":
        return [
            f"Gather tools or info needed for: {title}",
            f"Do a 5-minute starter pass on: {title}",
            f"Complete the main step of: {title}",
            f"Quick tidy-up & wrap-up for: {title}",
        ], "deterministic"

    target = skill_name or title
    return [
        f"5m MVS: Warm up with one familiar pattern in {target}",
        f"10m Standard: Practice one focused drill in {target}",
        f"5m Explore/Prep: Queue or skim next resource for {target}",
    ], "deterministic"
