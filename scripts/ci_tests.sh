#!/usr/bin/env bash
# Run every test file alone, each in its own process namespace: a test that signals "every process" can only
# reach its own box, and the log names it. Usage: scripts/ci_tests.sh SHARD SHARDS
set -u
shard=$1 shards=$2 i=0 bad=0
for f in tests/test_*.py; do
    if (( i++ % shards != shard )); then continue; fi
    echo "== $f"
    out=$(sudo unshare --pid --fork --mount-proc --kill-child sudo -E -u "$USER" env "PATH=$PATH" \
          "LD_LIBRARY_PATH=${LD_LIBRARY_PATH:-}" timeout -s KILL 300 python -m pytest "$f" -q -rfE -p no:cacheprovider --timeout 120 2>&1)
    rc=$?
    if (( rc != 0 && rc != 5 )); then
        bad=1
        echo "BAD rc=$rc $f"
        echo "$out" | grep -E "^(FAILED|ERROR)|^E  |passed|failed|Timeout" | cut -c1-400 | head -25
    fi
done
exit $bad
