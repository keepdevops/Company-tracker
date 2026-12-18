#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

MODE="${1:-standard}"
LLAMA_PID=""
AGENT_PID=""
UI_PID=""

cleanup() {
  echo ""
  echo "Stopping Bret's Search Hub..."
  [[ -n "$UI_PID" ]] && kill "$UI_PID" 2>/dev/null || true
  [[ -n "$AGENT_PID" ]] && kill "$AGENT_PID" 2>/dev/null || true
  [[ -n "$LLAMA_PID" ]] && kill "$LLAMA_PID" 2>/dev/null || true
}
trap cleanup EXIT INT TERM

if [[ "$MODE" == "local" ]]; then
  LLAMA_URL="${AGENT_LOCAL_LLM_URL:-http://127.0.0.1:8080}"
  if curl -fsS "${LLAMA_URL}/health" >/dev/null 2>&1; then
    echo "Reusing running local llama-server at ${LLAMA_URL}"
  else
    LLAMA_BIN="${AGENT_LLAMA_BIN:-/Users/caribou/llama.cpp/build/bin/llama-server}"
    LLAMA_MODEL="${AGENT_LLAMA_MODEL:-/Users/caribou/agent-smith/models/phi-4-Q5_K_M.gguf}"
    if [[ ! -x "$LLAMA_BIN" || ! -f "$LLAMA_MODEL" ]]; then
      echo "Local llama-server or model not found:"
      echo "  AGENT_LLAMA_BIN=$LLAMA_BIN"
      echo "  AGENT_LLAMA_MODEL=$LLAMA_MODEL"
      exit 1
    fi
    mkdir -p data
    echo "Starting local llama-server on 127.0.0.1:8080..."
    "$LLAMA_BIN" -m "$LLAMA_MODEL" --host 127.0.0.1 --port 8080 -c 8192 >data/llama-server.log 2>&1 &
    LLAMA_PID=$!
  fi
fi

echo "Starting local Application Auto-fill Agent on http://127.0.0.1:4321 ..."
node agent/server.ts &
AGENT_PID=$!

echo "Starting Bret's Search Hub UI on http://127.0.0.1:4320 ..."
npx vite --port 4320 &
UI_PID=$!

wait "$UI_PID"
