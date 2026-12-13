#!/usr/bin/env bash
# 딜브릿지 시장분석 → CM 시장분석 동기화 (사용법·원리는 scripts/sync_from_dealbridge.py 머리말과 README 참고)
#
#   ./scripts/sync_from_dealbridge.sh                          # GitHub main 최신에서 받아 갱신
#   ./scripts/sync_from_dealbridge.sh --source ~/Jk-asset--map  # 로컬 딜브릿지 저장소에서
#   ./scripts/sync_from_dealbridge.sh --check                   # 파일 안 쓰고 검사만
set -euo pipefail
cd "$(dirname "$0")/.."
exec python3 scripts/sync_from_dealbridge.py "$@"
