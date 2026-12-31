"""
BankSafe AI — Private Python FastAPI Service (Phase 4 Foundation)

Run locally (bound strictly to localhost):
    uvicorn main:app --host 127.0.0.1 --port 8000 --reload
"""

from contextlib import asynccontextmanager

from fastapi import FastAPI, HTTPException, Request, status
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from config import get_settings
from routes.internal import router as internal_router
from services.rag_service import load_sample_policies


def create_app() -> FastAPI:
    # Disable public OpenAPI/Swagger docs in production so internal routes stay private.
    settings = get_settings()
    is_prod = settings.environment.lower() == "production"

    @asynccontextmanager
    async def lifespan(_app: FastAPI):
        if not is_prod:
            load_sample_policies()
        yield

    app = FastAPI(
        title="BankSafe AI — Internal AI Service",
        version="0.4.0",
        docs_url=None if is_prod else "/docs",
        redoc_url=None,
        openapi_url=None if is_prod else "/openapi.json",
        lifespan=lifespan,
    )

    @app.middleware("http")
    async def enforce_request_size_limit(request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length is not None:
            try:
                if int(content_length) > settings.max_request_size_bytes:
                    return JSONResponse(
                        status_code=status.HTTP_413_REQUEST_ENTITY_TOO_LARGE,
                        content={
                            "success": False,
                            "code": "PAYLOAD_TOO_LARGE",
                            "message": "Request body exceeds allowed size limit.",
                        },
                    )
            except ValueError:
                return JSONResponse(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    content={
                        "success": False,
                        "code": "INVALID_CONTENT_LENGTH",
                        "message": "Invalid Content-Length header.",
                    },
                )
        return await call_next(request)

    @app.exception_handler(HTTPException)
    async def http_exception_handler(_request: Request, exc: HTTPException):
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "success": False,
                "code": "SERVICE_AUTH_ERROR" if exc.status_code in (401, 403) else "HTTP_ERROR",
                "message": str(exc.detail),
            },
        )

    @app.exception_handler(RequestValidationError)
    async def validation_exception_handler(_request: Request, _exc: RequestValidationError):
        return JSONResponse(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            content={
                "success": False,
                "code": "VALIDATION_ERROR",
                "message": "Request payload failed schema validation.",
            },
        )

    @app.exception_handler(Exception)
    async def generic_exception_handler(_request: Request, _exc: Exception):
        # Never expose internal stack traces or secrets.
        return JSONResponse(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            content={
                "success": False,
                "code": "INTERNAL_ERROR",
                "message": "An unexpected internal service error occurred.",
            },
        )

    app.include_router(internal_router)
    return app


app = create_app()
