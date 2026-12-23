from fastapi import APIRouter, Header, HTTPException
from pydantic import BaseModel
from .cancellation import mark_cancelled

router = APIRouter()

class CancelRequest(BaseModel):
    jobId: str

@router.post("/cancel")
def cancel(req: CancelRequest, x_extractor_secret: str | None = Header(default=None)):
    from .main import require_auth, config
    require_auth(x_extractor_secret)
    mark_cancelled(config, req.jobId)
    return {"cancelled": True, "jobId": req.jobId}
