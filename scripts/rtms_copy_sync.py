#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""국토부 실거래 CM 사본 갱신 — GitHub Actions 용

  python3 scripts/rtms_copy_sync.py

  Jk-asset--map 저장소 main 의 data/rtms_deals_YYYY.json (공개)을 그대로 받아
  이 저장소의 assets/market/rtms_deals_YYYY.json 사본과 비교하고, 다르면 바꿔 쓴다.
  (기존 픽클 스케줄 액션의 마지막 단계 'CM 사본 복사'와 같은 동작 — 파일만 복사한다.)

  2027-01-01 404 원인과 보강
    · 06:05 KST 복사가 해 파일(data/rtms_deals_2027.json)을 요청했는데, 해가 바뀐 1월 1일에는
      상대 저장소의 rtms-deals-daily 가 아직 2027 파일을 만들기 전이었다(그날은 GitHub Actions
      지연 + nrg·rh·sh 타임아웃으로 11:06 KST 에 push). raw.githubusercontent 가 HTTP 404 를
      돌려줬고, 예전 코드는 예외 트레이스만 남겨 URL·HTTP 상태를 알 수 없었다.
    · 이제 요청 URL·HTTP 상태·응답 앞부분을 그대로 로그에 남기고, 404·5xx·네트워크 오류는
      간격을 두고 몇 번 더 받아 본다(기본 15·30·45초 뒤, RTMS_RETRY_WAITS 로 조정).
    · 그래도 해 파일이 아직 없으면 오류가 아니라 '원본 미게시(source_not_ready)'로 표시하고
      ready=0 · exit 0 으로 끝낸다 — 아직 안 올라온 것과 실제 장애를 구별하고, 뒤에 붙은 회차가
      받아 간다. 연결 실패·5xx·깨진 JSON 이면 내용을 찍고 exit 1.

  · GITHUB_OUTPUT: changed=0/1, ready=0/1, stale=0/1, asOf=..., msg=...
  · COMMIT_MSG_FILE: 커밋 메시지 한 줄
"""
import datetime
import json
import os
import sys
import time
import urllib.error
import urllib.request

SRC_URL = os.environ.get('RTMS_SRC_URL') or "https://raw.githubusercontent.com/rnjswnsdh-lab/Jk-asset--map/main/data/rtms_deals_%s.json"
KST = datetime.timezone(datetime.timedelta(hours=9))
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RETRY_WAITS = [float(x) for x in (os.environ.get('RTMS_RETRY_WAITS') or '15,30,45').split(',') if x.strip()]


def fetch(url, timeout=90):
    """(status, body, note). HTTPError·네트워크 오류도 예외로 올리지 않고 상태로 돌려준다."""
    req = urllib.request.Request(url, headers={'User-Agent': 'cm-rtms-copy'})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, r.read(), None
    except urllib.error.HTTPError as e:
        body = b''
        try:
            body = e.read() or b''
        except Exception:
            pass
        return e.code, body, 'HTTPError %s %s' % (e.code, e.reason)
    except Exception as e:  # URLError·타임아웃 등
        return None, b'', '%s: %s' % (type(e).__name__, e)


def put_out(key, value):
    gh_out = os.environ.get('GITHUB_OUTPUT')
    if gh_out:
        with open(gh_out, 'a', encoding='utf-8') as f:
            f.write('%s=%s\n' % (key, value))


def main():
    today = datetime.datetime.now(KST).strftime('%Y-%m-%d')
    year = today[:4]
    dst = os.path.join(ROOT, 'assets', 'market', 'rtms_deals_%s.json' % year)
    url = SRC_URL % year

    raw, status, last_note, tries = None, None, None, 0
    for attempt in range(len(RETRY_WAITS) + 1):
        tries = attempt + 1
        status, body, note = fetch(url)
        detail = (' ' + note) if note else ''
        if status and status != 200:
            detail += ' body=' + body[:200].decode('utf-8', 'replace').replace('\n', ' ').strip()
        print('try %d/%d: GET %s -> %s%s' % (tries, len(RETRY_WAITS) + 1, url,
                                              status if status is not None else 'NO RESPONSE', detail), flush=True)
        if status == 200:
            raw = body
            break
        last_note = (note or ('HTTP %s' % status))
        if attempt < len(RETRY_WAITS):
            time.sleep(RETRY_WAITS[attempt])

    if raw is None:
        if status == 404:
            print('원본 미게시 — %s 가 아직 없다(%s). 상대 rtms-deals-daily 가 해 파일을 아직 만들지 않았거나 지연 중이다.' % (url, last_note))
            print('::warning title=CM 실거래 사본 대기::원본 data/rtms_deals_%s.json 이 아직 없다 — 다음 회차에 다시 받는다.' % year)
            put_out('changed', 0)
            put_out('ready', 0)
            put_out('msg', 'source_not_ready')
            return 0
        print('원본을 받지 못했다: %s (%s)' % (url, last_note))
        put_out('changed', 0)
        put_out('ready', 0)
        put_out('msg', 'fetch_failed')
        return 1

    try:
        d = json.loads(raw.decode('utf-8'))
    except Exception as e:
        print('원본 JSON 파싱 실패: %s / body=%s' % (e, raw[:300].decode('utf-8', 'replace')))
        put_out('changed', 0)
        put_out('ready', 0)
        put_out('msg', 'invalid_json')
        return 1
    meta = d.get('meta') or {}
    if not meta.get('asOf') or not isinstance(d.get('deals'), list):
        print('원본 JSON 형식이 맞지 않다 (meta.asOf=%r, deals=%s)' % (meta.get('asOf'), type(d.get('deals')).__name__))
        put_out('changed', 0)
        put_out('ready', 0)
        put_out('msg', 'invalid_shape')
        return 1
    c = meta.get('counts') or {}
    stale = 1 if str(meta.get('asOf')) != today else 0
    print('source %s — asOf=%s deals=%s assets=%s unmatched=%s (%d bytes, 시도 %d회%s)' % (
        url, meta.get('asOf'), c.get('deals'), c.get('assets'), c.get('unmatched'), len(raw), tries,
        ', 오늘 asOf 아님' if stale else ''))
    if stale:
        print('::warning title=CM 실거래 사본 오늘 아님::원본 asOf=%s (오늘 %s) — 상대 수집이 아직 오늘치를 올리지 않았다.' % (meta.get('asOf'), today))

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
    put_out('changed', 1 if changed else 0)
    put_out('ready', 1)
    put_out('stale', stale)
    put_out('asOf', meta.get('asOf'))
    put_out('msg', msg)
    msg_file = os.environ.get('COMMIT_MSG_FILE')
    if msg_file:
        with open(msg_file, 'w', encoding='utf-8') as f:
            f.write(msg + '\n')
    print(msg)
    return 0


if __name__ == '__main__':
    sys.exit(main())
