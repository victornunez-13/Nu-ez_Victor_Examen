import os
from contextlib import asynccontextmanager

import uvicorn
from dotenv import load_dotenv
from fastapi import FastAPI, Request, Response
from fastapi.responses import JSONResponse

from db import check_db
from backend.routes.Vuelos import router as vuelos_router

load_dotenv()

API_PORT = int(os.getenv("API_PORT", 3000))
ENV = os.getenv("ENV", "development")

ADMIN_ORIGINS = [
    o.strip() for o in os.getenv("CORS_ADMIN_ORIGINS", "http://localhost:8080").split(",") if o.strip()
]
PUBLIC_ORIGINS = [
    o.strip() for o in os.getenv("CORS_PUBLIC_ORIGINS", "*").split(",") if o.strip()
]
PUBLIC_METHODS = [
    m.strip().upper() for m in os.getenv("CORS_PUBLIC_METHODS", "GET").split(",") if m.strip()
]
ADMIN_METHODS = ["GET", "POST", "PUT", "DELETE", "OPTIONS"]


@asynccontextmanager
async def lifespan(app: FastAPI):
    check_db()
    yield


app = FastAPI(title="Gestión de Vuelos API", lifespan=lifespan)


@app.middleware("http")
async def cors_por_permisos(request: Request, call_next):
    origin = request.headers.get("origin")

    if origin in ADMIN_ORIGINS:
        allowed_origin = origin
        allowed_methods = ADMIN_METHODS
    elif origin and ("*" in PUBLIC_ORIGINS or origin in PUBLIC_ORIGINS):
        allowed_origin = origin
        allowed_methods = list(dict.fromkeys(PUBLIC_METHODS + ["OPTIONS"]))
    else:
        allowed_origin = None
        allowed_methods = []

    if request.method == "OPTIONS":
        if not allowed_origin:
            return Response(status_code=403)
        return Response(
            status_code=204,
            headers={
                "Access-Control-Allow-Origin": allowed_origin,
                "Access-Control-Allow-Methods": ", ".join(allowed_methods),
                "Access-Control-Allow-Headers": "Content-Type, Authorization",
            },
        )

    if origin and allowed_origin and request.method not in allowed_methods:
        return JSONResponse(
            status_code=403,
            content={
                "success": False,
                "message": f"Permiso denegado para este origen. Métodos permitidos: {', '.join(PUBLIC_METHODS)}.",
            },
            headers={"Access-Control-Allow-Origin": allowed_origin},
        )

    response = await call_next(request)

    if allowed_origin:
        response.headers["Access-Control-Allow-Origin"] = allowed_origin
        response.headers["Access-Control-Allow-Methods"] = ", ".join(allowed_methods)
        response.headers["Access-Control-Allow-Headers"] = "Content-Type, Authorization"

    return response


app.include_router(vuelos_router)

@app.get("/api/health")
def health():
    return {"success": True, "message": "API funcionando"}


@app.api_route("/api/{path:path}", methods=["GET", "POST", "PUT", "DELETE", "PATCH"])
def api_not_found(path: str):
    return JSONResponse(
        status_code=404,
        content={"success": False, "message": "Ruta de API no encontrada."},
    )


if __name__ == "__main__":
    uvicorn.run("main:app", host="0.0.0.0", port=API_PORT, reload=(ENV == "development"))