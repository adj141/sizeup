#!/usr/bin/env bash
# Runs every SizeUp test suite from this repo folder and prints each result and the total.
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT/tests"   # suites use ./base relative to tests/
export NODE_PATH=/usr/local/lib/pnpm/5/.pnpm/playwright-core@1.59.1/node_modules
python3 "$ROOT/build.py" >/dev/null
total=0; fails=0
for f in "$ROOT"/tests/*.js; do
  b=$(basename "$f" .js)
  case "$b" in bfframes|cmdshots|bfpix|smoke-measure|ui-reveal) echo "$b (helper, skipped)"; continue;; esac
  out=$(timeout 1200 node "$f" 2>&1); code=$?
  line=$(echo "$out" | grep -Eo '[0-9]+ pass(ed)?|PASS [0-9]+' | tail -1)
  n=$(echo "$line" | grep -Eo '[0-9]+' | head -1)
  fl=$(echo "$out" | grep -Eo '[0-9]+ fail(ed)?|FAIL [0-9]+' | tail -1 | grep -Eo '[0-9]+' | head -1)
  total=$((total + ${n:-0}))
  [ "$code" -ne 0 ] && fails=$((fails+1))
  echo "$b exit=$code pass=${n:-?} fail=${fl:-?}"
  mkdir -p /workspace/flow-research/runlogs && echo "$out" > /workspace/flow-research/runlogs/$b.log
done
echo "TOTAL $total checks, $fails suites failed"
