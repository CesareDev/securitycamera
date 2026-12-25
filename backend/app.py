"""One private camera. Only signalling crosses HTTP, never the video packets."""
import os
from pathlib import Path
from uuid import UUID

import httpx
from fastapi import FastAPI, HTTPException, Request, Response
from fastapi.staticfiles import StaticFiles

app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
WHEP = "http://127.0.0.1:8889/camera/whep"


async def upstream(method, url, **kwargs):
    # Local camera traffic must not follow system HTTP proxy settings.
    async with httpx.AsyncClient(trust_env=False, timeout=8) as client:
        return await client.request(method, url, **kwargs)


@app.exception_handler(httpx.HTTPError)
async def unavailable(request, error):
    return Response("Video service unavailable", status_code=503)


@app.get("/api/v1/status")
async def status(response: Response):
    response.headers["Cache-Control"] = "no-store"
    path = await upstream("GET", "http://127.0.0.1:9997/v3/paths/get/camera")
    if path.status_code not in (200, 404):
        raise HTTPException(503, "Cannot check camera")
    return {"source": os.getenv("CAMERA_SOURCE", "simulation"),
            "ready": path.status_code == 200 and path.json().get("ready") is True}


@app.post("/api/v1/whep")
async def connect(request: Request):
    # Accept only a bounded SDP offer. Never expose MediaMTX administration
    # or accept a caller-supplied upstream address.
    media_type = request.headers.get("content-type", "").partition(";")[0].strip().lower()
    if media_type != "application/sdp":
        raise HTTPException(415)
    offer = bytearray()
    async for chunk in request.stream():
        if len(offer) + len(chunk) > 65536:
            raise HTTPException(413)
        offer.extend(chunk)
    answer = await upstream("POST", WHEP, content=bytes(offer),
                            headers={"Content-Type": "application/sdp"})
    if answer.status_code != 201:
        raise HTTPException(503, "Stream unavailable")
    try:
        session = UUID(answer.headers["location"].split("?")[0].split("/")[-1])
    except (ValueError, KeyError):
        raise HTTPException(502, "Invalid media session")
    return Response(answer.content, 201, media_type="application/sdp",
                    headers={"Location": f"/api/v1/whep/{session}", "Cache-Control": "no-store"})


@app.delete("/api/v1/whep/{session}")
async def disconnect(session: UUID):
    result = await upstream("DELETE", f"{WHEP}/{session}")
    # Closing the peer may have already removed the upstream session.
    if result.status_code == 404:
        return Response(status_code=204)
    return Response(status_code=result.status_code)


# Register static files last so API requests cannot be shadowed by the UI.
code = Path(__file__).resolve().parents[1]
dist = (code.parent if code.name == "bin" else code) / "frontend/dist"
app.mount("/", StaticFiles(directory=dist, html=True, check_dir=False))
