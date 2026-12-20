#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""국토부 실거래 CM 사본 갱신 — GitHub Actions 용

  python3 scripts/rtms_copy_sync.py

  Jk-asset--map 저장소 main 의 data/rtms_deals_YYYY.json (공개)을 그대로 받아
  이 저장소의 assets/market/rtms_deals_YYYY.json 사본과 비교하고, 다르면 바꿔 쓴다.
  (기존 픽클 스케줄 액션의 마지막 단계 'CM 사본 복사'와 같은 동작 — 파일만 복사한다.)

  · GITHUB_OUTPUT: changed=0/1, msg=...  /  COMMIT_MSG_FILE: 커밋 메시지 한 줄
"""
import datetime
import json
import os
import sys
import urllib.request

SRC_URL = "https://raw.githubusercontent.com/rnjswnsdh-lab/Jk-asset--map/main/data/rtms_deals_%s.json"
KST = datetime.timezone(datetime.timedelta(hours=9))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main():
    today = datetime.datetime.now(KST).strftime('%Y-%m-%d')
    year = today[:4]
    dst = os.path.join(ROOT, 'assets', 'market', 'rtms_deals_%s.json' % year)
    url = SRC_URL % year

    req = urllib.request.Request(url, headers={'User-Agent': 'cm-rtms-copy'})
    with urllib.request.urlopen(req, timeout=120) as r:
        raw = r.read()
    d = json.loads(raw.decode('utf-8'))
    meta = d.get('meta') or {}
    c = meta.get('counts') or {}
    print('source %s — asOf=%s deals=%s assets=%s unmatched=%s' % (
        url, meta.get('asOf'), c.get('deals'), c.get('assets'), c.get('unmatched')))

    old = None
    if os.path.exists(dst):
        with open(dst, 'rb') as f:
            old = f.read()
    changed = old != raw
    if changed:
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with open(dst + '.tmp', 'wb') as f:
            f.write(raw)
        os.replace(dst + '.tmp', dst)
        print('사본 갱신: assets/market/rtms_deals_%s.json' % year)
    else:
        print('사본과 같음 — 변경 없음')

    msg = '📡 국토부 실거래 신고분 자동 반영(GitHub Actions) — CM 사본 갱신 (매칭 %s건·물건 %s개·미매칭 %s건, asOf %s)' % (
        c.get('deals'), c.get('assets'), c.get('unmatched'), meta.get('asOf'))
    gh_out = os.environ.get('GITHUB_OUTPUT')
    if gh_out:
        with open(gh_out, 'a', encoding='utf-8') as f:
            f.write('changed=%d\n' % (1 if changed else 0))
            f.write('msg=%s\n' % msg)
    msg_file = os.environ.get('COMMIT_MSG_FILE')
    if msg_file:
        with open(msg_file, 'w', encoding='utf-8') as f:
            f.write(msg + '\n')
    print(msg)
    return 0


if __name__ == '__main__':
    sys.exit(main())
