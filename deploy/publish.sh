#!/usr/bin/env bash
set -euo pipefail

# Send one encoded feed to MediaMTX, regardless of the number of viewers.
fps=${CAMERA_FPS:-15}
output=(-f rtsp -rtsp_transport tcp rtsp://127.0.0.1:8554/camera)
case "${CAMERA_SOURCE:-simulation}" in
  simulation)
    # Baseline H.264 with no B-frames and frequent keyframes for WebRTC.
    exec ffmpeg -nostdin -loglevel warning -re -f lavfi -i "testsrc2=size=640x360:rate=$fps" \
      -c:v libx264 -preset ultrafast -tune zerolatency -profile:v baseline -g "$fps" \
      -pix_fmt yuv420p "${output[@]}"
    ;;
  camera)
    # The Pi encodes once. FFmpeg only repackages the H.264 stream.
    rpicam-vid -n -t 0 --codec h264 --profile baseline --inline --width 1280 \
      --height 720 --framerate "$fps" --intra "$fps" --bitrate 1500000 -o - |
      ffmpeg -loglevel warning -f h264 -i pipe:0 -c:v copy "${output[@]}"
    ;;
  *) echo "Expected CAMERA_SOURCE=simulation or camera" >&2; exit 2 ;;
esac
