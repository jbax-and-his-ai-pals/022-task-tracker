from fastapi import APIRouter
from ..schemas import AssistantSuggestRequest, AssistantSuggestResponse
from ..services.llm_service import generate_suggestions

router = APIRouter(tags=["assistant"])


@router.post("/api/assistant/suggest", response_model=AssistantSuggestResponse)
async def suggest(payload: AssistantSuggestRequest):
    suggestions, source = await generate_suggestions(
        mode=payload.mode,
        title=payload.title,
        notes=payload.notes,
        skill_name=payload.skill_name,
        level=payload.level,
    )
    return {"suggestions": suggestions, "source": source}
