# Pi live video services

Use the approved FastAPI, MediaMTX, FFmpeg and Tailscale design for one camera.
Keep camera access opt-in. The native Android client is a separate project.

1. Test the HTTP contract in backend/test_app.py. Implement status and a
   fixed camera WHEP endpoint in backend/app.py. Serve frontend/dist last.
2. Add deploy/mediamtx.yml and a publisher for synthetic or H.264 camera input.
   Bind locally by default. Keep remote media on the Tailscale address.
3. Exercise real playback with Playwright, including loss and recovery.
   Connect the React live viewer, retaining the explicit photo demo.
4. Add systemd units, an installation script and Ubuntu setup, remote access
   and troubleshooting pages. Verify the build, local service stack and unit syntax.
