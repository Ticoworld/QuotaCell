#!/usr/bin/env bash
set -euo pipefail

if [[ $# != 3 ]]; then
    echo 'usage: bash build_local_sender.sh <run-directory> <cargo-target-directory> <sender-output>' >&2
    exit 2
fi
experiment=$(cd -- "$(dirname -- "$0")" && pwd)
upstream="$experiment/../ckb-faucet-retricsu"
run=$1
export CARGO_TARGET_DIR=$2
output=$3
source=$(mktemp -d "$HOME/retricsu-sender-src.XXXXXX")
git -C "$upstream" archive 137db56 faucet | tar -x -C "$source"
python3 - "$run/kdep.json" "$source/faucet/src/pudge.rs" <<'PY'
import json
from pathlib import Path
import re
import sys

dependency = json.loads(Path(sys.argv[1]).read_text())
assert dependency['out_point']['index'] == '0x0'
dep_hash = dependency['out_point']['tx_hash']
assert re.fullmatch(r'0x[0-9a-f]{64}', dep_hash)
source = Path(sys.argv[2])
pinned = '0xf8de3bb47d055cdf460d93a2a6e1b05f7432f9777c8c474abf4eec1d4aee5d37'
body = source.read_text()
assert body.count(pinned) == 1
source.write_text(body.replace(pinned, dep_hash))
PY
cargo build --locked --manifest-path "$source/faucet/Cargo.toml" --features local-mock --bin faucet
install -m 700 "$CARGO_TARGET_DIR/debug/faucet" "$output"
