#!/bin/sh
# sh loop.sh FRAMES_DIR ../media/NAME  makes NAME.mp4 and NAME.jpg
# The frames are the slow way back up. The pull uses every other one, so it's twice as fast, with a short stop at each end
set -e; cd "$(dirname "$1")"; F="$(pwd)/$(basename "$1")"; cd - >/dev/null; N=$(ls "$F" | grep -c '^frame_'); L="$F/list.txt"; : > "$L"
put() { printf "file '%s/frame_%03d.png'\nduration 0.0416667\n" "$F" "$1" >> "$L"; }
i=0; while [ $i -lt 10 ]; do put 0; i=$((i+1)); done
i=1; while [ $i -lt "$N" ]; do put $i; i=$((i+1)); done
i=0; while [ $i -lt 6 ]; do put $((N-1)); i=$((i+1)); done
i=$((N-3)); while [ $i -gt 0 ]; do put $i; i=$((i-2)); done
ffmpeg -y -v error -f concat -safe 0 -i "$L" -vf "fps=24,format=yuv420p" -c:v libx264 -crf 20 -preset slow -tune animation -movflags +faststart -an "$2.mp4"
ffmpeg -y -v error -i "$F/frame_000.png" -q:v 2 "$2.jpg"; ls -l "$2.mp4" "$2.jpg"
