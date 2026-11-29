from fastapi import APIRouter, Depends, HTTPException
from domain import RegisterModel
from registry.model_registry import ModelRegistry
from db.database import database
from api.routers.auth import require_auth
from services.auth_service import is_auth_enabled

router = APIRouter(prefix="/api/v1/registry", tags=["Registry"])
registry = ModelRegistry()
ModelPromoteSchema = RegisterModel


@router.get("/models")
def list_models_endpoint(user: dict = Depends(require_auth)):
    with database() as c:
        if is_auth_enabled():
            rows = [
                dict(r)
                for r in c.execute(
                    "SELECT m.id,m.name,m.version,m.run_id,m.test_accuracy,m.latency_ms,m.status,m.sha256,m.created_at, "
                    "COALESCE(json_extract(m.manifest_json,'$.originating_run.approach_name'),r.approach_name) AS source_approach, "
                    "COALESCE(json_extract(m.manifest_json,'$.configuration.dataset_name'),json_extract(r.config_json,'$.dataset_name')) AS dataset_name, "
                    "json_extract(m.manifest_json,'$.decision.status') AS decision_status "
                    "FROM models m LEFT JOIN runs r ON r.id=m.run_id "
                    "LEFT JOIN experiments e ON e.id=r.experiment_id "
                    "WHERE m.user_id=? OR e.user_id=? "
                    "ORDER BY m.created_at DESC,m.id",
                    (user["id"], user["id"]),
                )
            ]
        else:
            rows = [
                dict(r)
                for r in c.execute(
                    "SELECT m.id,m.name,m.version,m.run_id,m.test_accuracy,m.latency_ms,m.status,m.sha256,m.created_at, "
                    "COALESCE(json_extract(m.manifest_json,'$.originating_run.approach_name'),r.approach_name) AS source_approach, "
                    "COALESCE(json_extract(m.manifest_json,'$.configuration.dataset_name'),json_extract(r.config_json,'$.dataset_name')) AS dataset_name, "
                    "json_extract(m.manifest_json,'$.decision.status') AS decision_status "
                    "FROM models m LEFT JOIN runs r ON r.id=m.run_id ORDER BY m.created_at DESC,m.id"
                )
            ]
        active = c.execute("SELECT model_id FROM serving WHERE id=1").fetchone()
    active_id = active[0] if active and any(r["id"] == active[0] for r in rows) else None
    return {"models": rows, "active_model_id": active_id}


@router.post("/register", status_code=201)
@router.post("/promote", status_code=201, deprecated=True)
def promote_model_endpoint(payload: RegisterModel):
    try:
        return {
            "model": registry.promote_candidate(**payload.model_dump()),
            "message": "Version registered. Activate it separately for inference.",
        }
    except ValueError as e:
        raise HTTPException(409, str(e)) from e


@router.post("/{model_id}/activate")
def activate(model_id: str):
    try:
        return registry.activate(model_id)
    except (ValueError, KeyError, RuntimeError) as e:
        raise HTTPException(409, str(e)) from e


@router.get("/{model_id}/lineage")
def get_model_lineage_endpoint(model_id: str):
    try:
        return registry.get_lineage(model_id)
    except ValueError as e:
        raise HTTPException(404, str(e)) from e
