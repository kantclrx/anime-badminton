#!/bin/bash
# วัดสมดุลทุกแบบพร้อมกัน   tools/all.sh [จำนวนแมตช์]
cd "$(dirname "$0")/.."; N=${1:-10}
{ for p in "easy easy" "mid mid" "hard hard" "mid easy" "hard mid"; do echo "echo '== $p'; node tools/duel.mjs $p $N"; done; node tools/cheese.mjs | while read -r k; do echo "node tools/cheese.mjs '$k' $N"; done; } | xargs -d '\n' -P "$(nproc)" -I{} bash -c 'o=$({}); echo "$o"'
