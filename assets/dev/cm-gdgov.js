/* =============================================================================
   JK 캐피탈마켓 — Project GD 18블록 · 종전부동산 276건 역산 검토 (cm-gdgov.js · 2026-12-24)
   -----------------------------------------------------------------------------
   2026-12-24 지시(원문):
     "물건 리스트를 다 분석을 지금 하고 있잖아. 수익률이나 이런 것들 기준으로 해가지고.
      프로젝트 GD랑 종전부동산 같은 경우도 이렇게 좀 검토를 해달라는 거지."
     "이거를 물건 분석 안에 넣어가지고, 지금 만기 대상 물건들 외에도. 프로젝트 GD를 눌렀을 때,
      이렇게 해서 그 부지별로, 개발 과정이나. 지금 뭐 렌트로는 아직 못 받았으니까. 일단 개발
      과정으로 해가지고, 어느 정도 가격을 뽑을 수 있을지를 돌려달라는 거고. 종전 부동산도 역시."
     "그 부분에 대해서는 실물로 한번 검토는 당연히 하는데, 개발 과정으로 해서도 똑같이.
      그러니까 지금 기존의 만기 물건 리스트처럼 그렇게 해서 풀어달라는 얘기야."

   · 화면 위치: 물건 탭 '전체' 의 [📈 역산 매각가 · 매도인 IRR 우선순위] 블록의 섹터 탭에
     'Project GD'(18) · '종전부동산'(276) 탭을 더합니다. 기존 166건 표·순위·체크박스·가정 수정은
     건드리지 않고, 두 탭을 눌렀을 때만 이 모듈이 같은 형식(같은 컬럼)의 표를 그립니다.
   · Project GD (18블록 · 대지 8,538.7평) — **개발(신축) 과정 기준**
       입력(자료에 있는 값 그대로): 대지면적(평) · 용도지역 · 현황 · 주소(강남구 → GBD).
       2026-12-24 지시: 용적률을 '용도지역 법정 기준'에서 '현행 고시·조례의 허용 + 인센티브 최대'로 재산정(GD_FAR).
         기준(고시 기준용적률) / 허용(고시 허용용적률) / 최대(허용+공개공지 등 완화) 밴드 — 기본값은 최대,
         관리자는 select(data-gdfar)로 전환, 팀 모드는 항상 최대. 용도지역 상향·미고시 상향은 제외.
       연면적 = 대지면적 × 적용 용적률. 임대면적 100%(사이트 관행과 동일).
       HBU: ① 오피스 신축 ② 4성급 호텔 컨버전(hotelDevResidual — cm-exit HOTEL_M ADR 모델) 중 토지 지불가능가가 높은 쪽.
         호텔은 객실 30실 미달 블록 배제. 우선 매각 1차 5개 블록 파랑(GD_PRIO) · 영동대로권 후순위(GD_DOWN).
       시장 임대료·공실 = **신축 prime 기준** — RSquare 2026 Q3 GBD 대형·초대형 밴드(대형 명목 123,000·
                       NOC 342,000·공실 1.4% / 초대형 명목 160,000·NOC 419,000·공실 0.6%)에서 고른 값.
                       기본 초대형(2026-12-24 사용자 승인: 초대형 16.0만 기본 · 대형/평균 전환 가능). 신축 prime을
                       연면적 규모 클래스 중형·소형으로 잡은 오류 수정).
                       관리자는 초대형/대형/평균 전환 가능(localStorage 'jkcm:devprime:v2').
                       Exit Cap = 2026 3Q 권역 기준 Cap(GBD 4.1% — cm-score.js marketOf 와 같은 값)
                       + Project GD 오피스 신축 한정 보정 −0.2%p = 3.9%(2026-12-24 사용자 지시 시나리오 —
                       시장 실측이 아닌 조정값, 호텔 컨버전 Exit Cap 5.0%는 불변). 실거래 시세(동별 중위
                       대지 평당·GBD 연면적 평당)는 기준이 다른 참고 수치로만 병기(계산 미반영).
       인허가 기간 현황 임대수익: 11·15·17·18 4개 블록(현황 건물이 있는 실물 자산)만, 개발 착수 전
                       인허가 기간 2년(가정) 동안 현황 건물에서 임대수익이 발생한다고 보고 그 현금흐름의
                       현재가치를 지불가능가에 더합니다(2026-12-24 사용자 지시). 나머지 14블록·호텔 모델·
                       종전부동산은 적용하지 않습니다.
       종전부동산의 개발(재건축) 잔여법은 기존 officeMarket(연면적 규모 클래스) 그대로 — 이 기준 미적용.
       개발비: 공사비 = 연면적 × 830만원/평 — 범CM 「건축물 유형별 공사비」 2026.02 업무시설 일반형
               상한 8,300천원/평(설계·감리 제외 · 간접비 포함) · 설계·감리 = 공사비 5%(가정).
               취득 부대비용 6.4%(오피스 가정) · 매각 부대비용 0.5% · 공사기간 3년(인허가·설계 1년 +
               공사 2년 가정) · LTV 60% · 금리 5.7% · 목표 Opportunity IRR = Project GD 전용 15.0%
               (2026-12-24 사용자 승인 — 개발 블라인드 15% 기준 기준. 전역 밸류애드 VA IRR 12.0%는 타 오피스
               166건·종전부동산 개발(재건축)용으로 그대로 유지). 호텔 HBU 모델도 같은 15.0% 적용.
       역산 매각가(토지 지불 가능가) = 매각대금 ÷ 가중계수 − (공사비 + 설계·감리), 여기서 취득 부대비용
               회수: 가중계수 = (1−LTV)(1+Opportunity IRR)^3 + LTV(1+금리)^3 — 레버드 IRR 이 목표에 닿는 최대
               총사업비를 구한 뒤 공사비를 빼고, 토지가의 취득 부대비용 6.4% 를 떼어 냅니다.
               (연도별 균등 지출·안정화 즉시 매각을 가정한 보수적 단순식 — 가정이며 확정 매각가가 아님)
       Core/Core+ 열 = 같은 연면적의 '개발 후 안정화 자산'을 기존 역산 엔진(JKCM_EXIT.evalOf · Core/Core+
               IRR 7.0% · CoC 5.5% 보수 · 보유 5년 · LTV 60% · 금리 5.7%)으로 산출한 역산 매각가(참고).
   · 종전부동산 (276건) — **실물 기준 + 개발 과정 기준 동시 검토**
       입력: 공개 자료에 적힌 대지면적(site) · 연면적(floor) 문자열만 파싱해 씁니다(없으면 미확인).
       실물(Core/Core+) = 연면적이 확인된 건만 기존 역산 엔진으로 산출(시장 임대료 가정 · 서울 주소만 —
               서울 외 지역은 RSquare 서울 지표를 쓸 수 없어 '근거 없음'으로 둡니다).
       개발(Value-Add) = 연면적이 확인된 서울 건만, 현황 연면적과 같은 규모로 재건축한다고 보고 같은
               개발 잔여법(위와 동일 가정)으로 토지 지불 가능가를 산출합니다. 용도지역 필드가 데이터에
               없어 법정 상한 용적률은 적용하지 않았습니다(→ 용도지역을 채우면 상한 기준으로 다시 산출).
       매도인 매입원본·매도인 IRR = 두 데이터 모두 매입가·매입시점 필드가 없어 '원본 미확인'입니다.
       매입·매각 금액이 원문 비고에 적힌 건(캠코 매입→매각 등)은 상태 칸 아래에 원문 그대로 병기합니다.
   · 값이 없는 항목은 추정하지 않고 '미확인 / 산출 불가(사유)'로 그대로 둡니다.
   ============================================================================= */
(function () {
  'use strict';

  /* ── 가정 상수 (화면에 그대로 표시) ─────────────────────────────────── */
  var A = {
    constrPerPy: 830,        /* 만원/평 — 범CM 2026.02 업무시설 일반형 상한 8,300천원/평 */
    constrSrc: '범CM 「건축물 유형별 공사비」 2026.02 · 업무시설 일반형 7,600~8,300천원/평 중 상한(설계·감리 제외 · 간접비 포함)',
    designPct: 5,            /* 설계·감리 = 공사비 5% (가정) */
    opexPct: 5,              /* 오피스 순 OPEX 5% (잠대 v2와 동일) */
    acqPct: 6.4,             /* 취득 부대비용 6.4% (오피스 가정) */
    exitCostPct: 0.5,        /* 매각 부대비용 0.5% */
    devYears: 3,             /* 인허가·설계 1년 + 공사 2년 (가정) */
    floorM: 4.0
  };
  var PY_M2 = 3.305785;
  var GD_TAB = 'Project GD', GOV_TAB = '종전부동산';

  /* ── 허용·상한 용적률 조사본 (2026-12-24 · 블록별 필지 전수 조회) ─────────────
     2026-12-24 지시: "허용 용적률 + 지구단위계획·인센티브까지 다 고려한 최대한의 개발 규모로 재산정."
       · 현행 고시·조례에 근거해 이미 적용 가능한 허용 용적률 + 인센티브 범위만 반영합니다.
         용도지역 상향(중심상업 전환)·미고시 지구단위 상향·특별계획구역 지정 가정은 넣지 않습니다.
       · 출처: 토지이음 토지이용계획·지구단위계획구역(건축HUB·빌딩샵AI 공개 API 경유 2026-12-24 조회, 필지별 44+필지)
         · 서울특별시고시 제2025-263호(2025-05-08) 테헤란로 지구단위계획 결정조서 원문
         · 서울특별시고시 제2026-87호(2026-02-19) 명동관광특구 등 63개 지구단위계획(관광숙박 특화) 고시 원문
         · 서울특별시고시 제2016-280호(2016-09-08) 국제교류복합지구 지구단위계획 결정조서
         · 서울특별시 도시계획조례 §48·§51②1호(시행 2026-07-13) · 건축법 §43② · 시행령 §27조의2④
       base = 기준용적률(고시), allow = 허용용적률(고시), max = 허용 + 공개공지 등 법률 완화(고시 상한 조항),
       hotel = 관광숙박시설 최대 용적률(테헤란로 2026-87 상한 1,040% · 국제교류 상업은 조례 120% 960%).
       min1k = 관광숙박 용적률 완화 대지면적 기준(1,000㎡ 만점 — 서울시 관광숙박 특례 운영기준 2014.2),
       min5k = 공개공지 설치 의무 용도 바닥면적 합계 5,000㎡(건축법 시행령 §27조의2①1호) — 블록별 충족은 면적으로 계산합니다. */
  var GD_FAR = {
    '01': { zone: '일반상업지역', du: '테헤란로 지구단위계획구역', base: 800, allow: 880, max: 1040, hotel: 1040,
      basis: '테헤란로 지구단위계획(서울특별시고시 제2025-263호, 2025-05-08) — 기준 800%·허용 880% 이하',
      maxBasis: '상한 조항: 허용 880% + 법적용적률 800%×20%(공개공지 등 완화) = 1,040% (공개공지 설치 조건)',
      hotelBasis: '관광숙박 특화구역(서울특별시고시 제2026-87호, 2026-02-19) — 관광숙박시설 건립 시 허용 800%·상한 1,040%(3성급 이상·객실비율 80% 이상·시 도시관리과 사전협의)' },
    '02': { zone: '일반상업지역', du: '테헤란로 지구단위계획구역', base: 800, allow: 880, max: 1040, hotel: 1040,
      basis: '테헤란로 지구단위계획(서울특별시고시 제2025-263호) — 기준 800%·허용 880% 이하 · 889-34~38 전 필지 일반상업지역(2026-12-24 토지이음 조회)',
      maxBasis: '허용 880% + 법적용적률 800%×20%(공개공지 등 완화) = 1,040%',
      hotelBasis: '관광숙박 특화구역(서울특별시고시 제2026-87호) — 상한 1,040%(3성급 이상·객실비율 80% 이상)' },
    '03': { zone: '제3종일반주거지역', du: '국제교류복합지구 지구단위계획구역', base: 250, allow: 250, max: 250, hotel: 250,
      basis: '국제교류복합지구 지구단위계획(서울특별시고시 제2016-280호) — 기준 250%·허용 250% 이하',
      maxBasis: '허용 = 기준 250% (추가 완화 없음) · 상한은 공공시설 기부채납 시 허용×(1+1.3×가중치×α)', hotelBasis: '주거지역 — 관광숙박 용적률 완화(조례 §51②1호) 대상 아님' },
    '04': { zone: '제2종일반주거지역', du: '국제교류복합지구 지구단위계획구역', base: 200, allow: 200, max: 200, hotel: 200,
      basis: '국제교류복합지구 지구단위계획 — 기준 200%·허용 200% 이하 (대치동 1004-1~6)',
      maxBasis: '허용 = 기준 200% (추가 완화 없음)', hotelBasis: '주거지역 — 관광숙박 용적률 완화 대상 아님' },
    '05': { zone: '제3종일반주거지역', du: '국제교류복합지구 지구단위계획구역', base: 250, allow: 250, max: 250, hotel: 250,
      basis: '국제교류복합지구 지구단위계획 — 기준 250%·허용 250% 이하',
      maxBasis: '허용 = 기준 250%', hotelBasis: '주거지역 — 관광숙박 용적률 완화 대상 아님' },
    '06': { zone: '제3종일반주거지역', du: '국제교류복합지구 지구단위계획구역', base: 250, allow: 250, max: 250, hotel: 250,
      basis: '국제교류복합지구 지구단위계획 — 기준 250%·허용 250% 이하',
      maxBasis: '허용 = 기준 250%', hotelBasis: '주거지역 — 관광숙박 용적률 완화 대상 아님' },
    '07': { zone: '제3종일반주거지역', du: '지구단위계획구역 아님', base: 250, allow: 250, max: 300, hotel: 250,
      basis: '서울특별시 도시계획조례 §48 — 제3종일반주거지역 250% 이하 (지구단위·정비구역 미해당)',
      maxBasis: '조례 250% × 1.2(공개공지 설치 완화, 건축법 §43②·시행령 §27조의2④) = 300%', hotelBasis: '주거지역 — 관광숙박 용적률 완화 대상 아님' },
    '08': { zone: '제3종일반주거지역', du: '지구단위계획구역 아님', base: 250, allow: 250, max: 300, hotel: 250,
      basis: '서울특별시 도시계획조례 §48 — 제3종일반주거지역 250% 이하',
      maxBasis: '조례 250% × 1.2(공개공지 설치 완화) = 300%', hotelBasis: '주거지역 — 관광숙박 용적률 완화 대상 아님' },
    '09': { zone: '제3종일반주거지역', du: '지구단위계획구역 아님', base: 250, allow: 250, max: 300, hotel: 250,
      basis: '서울특별시 도시계획조례 §48 — 제3종일반주거지역 250% 이하',
      maxBasis: '조례 250% × 1.2(공개공지 설치 완화) = 300%', hotelBasis: '주거지역 — 관광숙박 용적률 완화 대상 아님' },
    '10': { zone: '제3종일반주거지역', du: '지구단위계획구역 아님', base: 250, allow: 250, max: 300, hotel: 250,
      basis: '서울특별시 도시계획조례 §48 — 제3종일반주거지역 250% 이하',
      maxBasis: '조례 250% × 1.2(공개공지 설치 완화) = 300%', hotelBasis: '주거지역 — 관광숙박 용적률 완화 대상 아님' },
    '11': { zone: '일반상업지역', du: '국제교류복합지구 지구단위계획구역', base: 200, allow: 200, max: 200, hotel: 200,
      basis: '국제교류복합지구 지구단위계획 — 삼성동 77-2 허용 200% 이하 (토지이음 2026-12-24 조회 · 일반상업지역이지만 지구단위 허용 200%)',
      maxBasis: '허용 200% (고시 허용이 상한 — 관광숙박 완화는 지구단위계획 변경 필요 → 미적용)', hotelBasis: '지구단위 허용 200% — 관광숙박 완화 미적용(지구단위계획 변경 필요)' },
    '12': { zone: '제2종일반주거지역', du: '국제교류복합지구 지구단위계획구역', base: 200, allow: 200, max: 200, hotel: 200,
      basis: '국제교류복합지구 지구단위계획 — 기준 200%·허용 200% 이하',
      maxBasis: '허용 = 기준 200%', hotelBasis: '주거지역 — 관광숙박 용적률 완화 대상 아님' },
    '13': { zone: '일반상업지역', du: '국제교류복합지구 지구단위계획구역', base: 200, allow: 200, max: 200, hotel: 200,
      basis: '국제교류복합지구 지구단위계획 — 삼성동 90-9 허용 200% 이하 (일반상업지역이지만 지구단위 허용 200%)',
      maxBasis: '허용 200% (고시 허용이 상한 — 관광숙박 완화는 지구단위계획 변경 필요 → 미적용)', hotelBasis: '지구단위 허용 200% — 관광숙박 완화 미적용' },
    '14': { zone: '일반상업지역', du: '테헤란로 지구단위계획구역', base: 800, allow: 880, max: 1040, hotel: 1040,
      basis: '테헤란로 지구단위계획(서울특별시고시 제2025-263호) — 기준 800%·허용 880% 이하 (삼성동 143)',
      maxBasis: '허용 880% + 법적용적률 800%×20%(공개공지 등 완화) = 1,040%',
      hotelBasis: '관광숙박 특화구역(서울특별시고시 제2026-87호) — 상한 1,040%(3성급 이상·객실비율 80% 이상)' },
    '15': { zone: '일반상업지역', du: '테헤란로 지구단위계획구역', base: 800, allow: 880, max: 1040, hotel: 1040,
      basis: '테헤란로 지구단위계획(서울특별시고시 제2025-263호) — 기준 800%·허용 880% 이하 (삼성동 144-2)',
      maxBasis: '허용 880% + 법적용적률 800%×20%(공개공지 등 완화) = 1,040%',
      hotelBasis: '관광숙박 특화구역(서울특별시고시 제2026-87호) — 상한 1,040%(3성급 이상·객실비율 80% 이상)' },
    '16': { zone: '일반상업지역', du: '국제교류복합지구 지구단위계획구역', base: 600, allow: 800, max: 800, hotel: 960,
      basis: '국제교류복합지구 지구단위계획 — 기준 600%·허용 800% 이하 (삼성동 158-14)',
      maxBasis: '허용 800% (상한은 공공시설 기부채납 시 허용×(1+1.3×가중치×α))',
      hotelBasis: '서울특별시 도시계획조례 §51②1호 다목 — 관광숙박시설 800%의 120% = 960% 이하 (시도시계획위원회 심의 조건)' },
    '17': { zone: '일반상업지역', du: '테헤란로 지구단위계획구역', base: 800, allow: 880, max: 1040, hotel: 1040,
      basis: '테헤란로 지구단위계획(서울특별시고시 제2025-263호) — 기준 800%·허용 880% 이하 (889-33·889-40)',
      maxBasis: '허용 880% + 법적용적률 800%×20%(공개공지 등 완화) = 1,040%',
      hotelBasis: '관광숙박 특화구역(서울특별시고시 제2026-87호) — 상한 1,040%(3성급 이상·객실비율 80% 이상)' },
    '18': { zone: '일반상업지역', du: '테헤란로 지구단위계획구역', base: 800, allow: 880, max: 1040, hotel: 1040,
      basis: '테헤란로 지구단위계획(서울특별시고시 제2025-263호) — 기준 800%·허용 880% 이하 (삼성동 143-5)',
      maxBasis: '허용 880% + 법적용적률 800%×20%(공개공지 등 완화) = 1,040%',
      hotelBasis: '관광숙박 특화구역(서울특별시고시 제2026-87호) — 상한 1,040%(3성급 이상·객실비율 80% 이상)' }
  };
  /* 1차 우선 매각(파란색) · 영동대로권 후순위 — 2026-12-24 사용자 지시.
     우선 5개: 01(대치동 889 일대) · 11(삼성동 77-2) · 15(삼성동 144-2) · 17(대치동 889-33·889-40) · 18(삼성동 143-5).
     사용자가 말한 '144'는 데이터상 144 단독 블록이 없어 144-2(15)만 일치 — 143(14 한성빌딩)은 불일치로 우선에서 제외.
     영동대로권(후순위): 03·05·08(영동대로 주소)을 포함한 동측 대치동 1004~1006·삼성동 158-14·77-16·90-9 등 11개 블록. */
  var GD_PRIO = { '01': 1, '11': 1, '15': 1, '17': 1, '18': 1 };
  var GD_DOWN = { '03': 1, '04': 1, '05': 1, '06': 1, '07': 1, '08': 1, '09': 1, '10': 1, '12': 1, '13': 1, '16': 1 };
  /* 호텔 컨버전(신축) 가정 — cm-exit.js HOTEL_M(4성급 ADR 모델)과 같은 값. 신축이므로 공사비만 별도: 숙박시설 도급 801만원/평(HOTEL_M.capPerPy 주석). */
  var HOTEL_DEV = { constrPerPy: 801, designPct: 5 };

  /* ── Project GD 오피스 신축 전용 Exit Cap 보정 (2026-12-24 사용자 지시) ─────────
     사용자 지시(원문): "이 개발되는 시점이 사실 준공 시점이 한참 뒤잖아. 그러니까 4,800보다도 5,000,
      일단 5,000, 5,000은 넘어가야 돼. 5,000은 넘어가야 되고. 평당. 뭐 5,200을 갈 거냐 말 거냐는 다음 문제긴 한데."
     · 개발(준공) 시점이 멀어 시세가 오를 것을 반영해, Project GD 오피스 신축 모델에만 권역 기준 Cap
       (GBD 4.1%, cm-score.js marketOf)에서 −0.2%p 낮춘 Exit Cap 3.9%를 적용합니다.
     · 이 값은 시장 실측이 아니라 사용자 지시에 따른 시나리오 조정입니다(출처: 2026-12-24 사용자 지시).
     · 종전부동산·기존 물건·호텔 컨버전(HBU, Exit Cap 5.0%)에는 적용하지 않습니다(usePrime=true 인
       devResidual — Project GD 오피스 신축 — 에서만 더합니다).
     · 관리자 ✏️ 가정 수정의 물건별 'Exit Cap 변동'·전역 capAdj 는 이 보정 위에 그대로 더해집니다. */
  var GD_CAP_ADJ = -0.2; /* %p — 신축 프리미엄 보정 (권역 기준 4.1% → 3.9%) */
  /* 사용자 확인 회신(2026-12-24) — Exit Cap 3.9%와 함께 NOI 성장 3%/년(공사기간 3년 반영) → 연면적 평당 5,080만원.
     기본값(호텔 ADR 모델과 같은 3%/년)을 Project GD 오피스 신축에서만 더합니다(시장 실측이 아닌 시나리오 조정). */
  var GD_GROWTH_ADJ = 3.0; /* %/년 — 신축 준공 시점 반영 시나리오 */

  /* ── Project GD 전용 Opportunity IRR (2026-12-24 사용자 승인 — "GD 전용 15% 분리·적용") ──
     사용자 지시(원문): "개발이잖아. 순수 개발이면은. Opportunity지. 그러면 요구 수익률은 어쨌든 15% 기준 가져야 되지."
     · Project GD(gn18-*) 개발(신축) 잔여법의 목표 레버드 IRR 기본값 = 15.0% (Opportunity — 개발 블라인드 15% 기준).
     · 전역 밸류애드 IRR(valuation.js VA_PROFILE '밸류애드' 12.0%)은 타 오피스 166건 · 종전부동산 개발(재건축)용으로 그대로 유지합니다.
     · 호텔 HBU 모델도 같은 사이트 HBU 비교의 일관성을 위해 같은 15.0%를 적용합니다(Exit Cap 5.0%는 불변).
     · 비관리자(팀) 화면도 GD 는 15.0%로 계산됩니다. 관리자 ✏️ 가정 수정의 물건별 vaIrr 보정은 그 위에 적용.
     · valuation.js 의 프로필 키 '오퍼튜닉'(오타)는 다른 모듈이 참조할 수 있어 건드리지 않고 상수로 분리했습니다. */
  var GD_OPP_IRR = 15.0;
  function isGdKey(key) { return /^gn18-/.test(String(key || '')); }

  /* ── 인허가 기간 현황 임대수익 (2026-12-24 사용자 지시) ─────────────────────────
     사용자 지시(원문): "삼성동 144-2, 그다음에 대치동 889-33, 889-40, 그다음에 삼성동 143-5,
      삼성동 772-2(= 삼성동 77-2). 이거는 임대 수익이 일단은 발생을 한다라는 가정하에서 인허가 기간
      동안. 그거를 생각을 해서 수익률을 역산을 해."
     · 대상: 11(삼성동 77-2) · 15(삼성동 144-2) · 17(대치동 889-33·889-40) · 18(삼성동 143-5) 4개 블록만.
     · 현황 건물 연면적·임대료는 데이터에 없습니다(gn18.js 에는 주소·면적·용도지역·현황 문구만 있고
       건축물대장 연면적·임대차 자료 없음). 그래서 아래와 같이 근거 있는 값만으로 추정합니다.
         현황 연면적 = 대지면적 × 건폐율 60%(일반상업지역 · JKCM_ZONE_MASS 일반상업 bcr) × 지상층수
           (11 지상1층 / 15 지상3층 가건물 / 17 근생 4층(폐건물 3층 제외) / 18 지상3층(지하1층 제외))
         임대료 = RSquare 2026 Q3 GBD 소형 명목 81,000원/평·월 · 공실 7.3% · 순 OPEX 5%
         인허가 기간 = 2년(가정 — 인허가·설계 1년 + 명도·철거 1년, 별도 지시 없어 2년으로 명시)
       나머지 14개 블록에는 적용하지 않습니다.
     · 잔여법 반영: 연간 현황 임대 NOI 를 인허가 기간(t=1…2년) 현금흐름으로 보고, 모델 가중계수와 같은
       방식으로 t=0 현재가치로 환산 — PV = Σ NOI ÷ w_t (w_t = (1−LTV)(1+목표 IRR)^t + LTV(1+금리)^t).
       지불가능가 = (총사업비 상한 − 공사비·설계 + PV) ÷ (1 + 취득 부대비용). */
  var INTERIM = {
    'gn18-11': { floors: 1, floorBasis: '지상 1층 주택·상가(소형 건물)', excl: '' },
    'gn18-15': { floors: 3, floorBasis: '지상 3층 가건물(주차장)', excl: '' },
    'gn18-17': { floors: 4, floorBasis: '근생 4층', excl: '폐건물 3층 제외' },
    'gn18-18': { floors: 3, floorBasis: '지상 3층(주거·음식점)', excl: '지하 1층 제외' }
  };
  var INTERIM_YEARS = 2;              /* 인허가 기간 가정(년) */
  var INTERIM_BCR = 60;               /* 일반상업지역 건폐율 60% (JKCM_ZONE_MASS) */
  var INTERIM_RENT = 81000;           /* RSquare 2026 Q3 GBD 소형 명목 원/평·월 */
  var INTERIM_VAC = 7.3;              /* RSquare 2026 Q3 GBD 소형 공실률 % */
  var INTERIM_OPEX = 5;               /* 순 OPEX 5% — 오피스 모델과 같은 값 */
  var INTERIM_SRC = '현황 연면적 = 대지면적 × 건폐율 60%(일반상업지역 · JKCM_ZONE_MASS) × 지상층수(가정) · 임대료 RSquare 2026 Q3 GBD 소형 명목 81,000원/평·월 · 공실 7.3% · 순 OPEX 5% · 기간 2년 가정(인허가·설계 1년 + 명도·철거 1년) · 현황 건축물대장 연면적·임대차 자료는 데이터에 없음';

  /* 용적률 기준 전환 (관리자): 'max'(허용+인센티브 최대 · 기본) | 'allow'(허용) | 'base'(기준). 팀 모드는 항상 최대. */
  var FARMODE_KEY = 'jkcm:gdfar:v1';
  function farMode() {
    if (!isAdm()) return 'max';
    try {
      var v = window.localStorage ? window.localStorage.getItem(FARMODE_KEY) : null;
      if (v === 'max' || v === 'allow' || v === 'base') return v;
    } catch (e) { /* noop */ }
    return 'max';
  }
  function farModeSet(m) {
    if (m !== 'max' && m !== 'allow' && m !== 'base') return;
    try { if (window.localStorage) window.localStorage.setItem(FARMODE_KEY, m); } catch (e) { /* noop */ }
    CACHE = {}; CACHE_SIG = '';
  }
  function farModeLabel(m) { return m === 'base' ? '기준(조례·고시 기준용적률)' : (m === 'allow' ? '허용(고시 허용용적률)' : '최대(허용+인센티브)'); }
  function farUsedOf(f, mode) { return mode === 'base' ? f.base : (mode === 'allow' ? f.allow : f.max); }
  function hotelFarOf(f, mode) { return mode === 'base' ? f.base : (mode === 'allow' ? f.allow : f.hotel); }

  /* ── 종전부동산 허용 용적률 시범 보강 (서울 소재 · 공개 API 도로명 일치 22건 중 용적률 확인분) ──
     276건 중 서울 65건, 면적 보유는 대지 22건·연면적 15건뿐이고 용도지역 필드가 없습니다.
     2026-12-24 토지이음 조회(공개 API)로 도로명이 정확히 일치한 필지만 싣습니다. 허용용적률이 없는 건은 제외.
     재건축 규모 = max(현황 연면적, 대지면적 × 허용용적률) — 현황이 허용보다 큰 기존 건물은 기존 규모 유지로 봅니다. */
  var GOV_FAR = {
    'gm-02': { pnu: '1141010400102090000', jibun: '미근동 209', zone: '일반상업지역', du: '지구단위계획구역 아님', allow: 800, basis: '서울특별시 도시계획조례 §48 — 일반상업지역 800%' },
    'gm-38': { pnu: '1114011600101100000', jibun: '남대문로3가 110', zone: '일반상업지역', du: '북창 지구단위계획구역', allow: 600, basis: '북창 지구단위계획 — 허용 600% (상한 1,227.75%)' },
    'gm-40': { pnu: '1156011000100160001', jibun: '여의도동 16-1', zone: '일반상업지역', du: '지구단위계획구역 아님', allow: 800, basis: '서울특별시 도시계획조례 §48 — 일반상업지역 800%' },
    'gm-54': { pnu: '1168010500101640000', jibun: '삼성동 164', zone: '제3종일반주거지역', du: '국제교류복합지구 지구단위계획구역', allow: 250, basis: '국제교류복합지구 지구단위계획 — 허용 250%' },
    'gm-68': { pnu: '1159010100100470002', jibun: '노량진동 47-2', zone: '일반상업지역', du: '노량진지구 지구단위계획구역', allow: 500, basis: '노량진지구 지구단위계획 — 허용 500% 이하' },
    'gm-69': { pnu: '1121510500107770000', jibun: '자양동 777', zone: '준주거지역', du: '구의지구 지구단위계획구역', allow: 660, basis: '구의지구 지구단위계획 — 허용 660% 이하' },
    'gm-81': { pnu: '1168010100107010000', jibun: '역삼동 701', zone: '일반상업지역', du: '테헤란로 지구단위계획구역', allow: 880, basis: '테헤란로 지구단위계획(제2025-263호) — 허용 880% 이하' },
    'gm-82': { pnu: '1156011000100270002', jibun: '여의도동 27-2', zone: '일반상업지역', du: '여의도 금융중심 지구단위계획구역', allow: 880, basis: '여의도 금융중심 지구단위계획 — 허용 880% 이하' },
    'gm-83': { pnu: '1171010200100070016', jibun: '신천동 7-16', zone: '일반상업지역', du: '잠실광역중심제1지구 지구단위계획구역', allow: 880, basis: '잠실광역중심제1지구 지구단위계획 — 허용 880% 이하' },
    'gm-84': { pnu: '1144010200102540005', jibun: '공덕동 254-5', zone: '준주거지역', du: '지구단위계획구역 아님', allow: 400, basis: '서울특별시 도시계획조례 §48 — 준주거지역 400%' },
    'gm-85': { pnu: '1114010200100100000', jibun: '다동 10', zone: '일반상업지역', du: '지구단위계획구역 아님', allow: 800, basis: '서울특별시 도시계획조례 §48 — 일반상업지역 800%' },
    'gm-87': { pnu: '1165010800117030010', jibun: '서초동 1703-10', zone: '제2종일반주거지역', du: '서초로 지구단위계획구역', allow: 220, basis: '서초로 지구단위계획 — 허용 220% 이하' },
    'gm-80': { pnu: '1165010300100920006', jibun: '우면동 92-6', zone: '제1종일반주거지역', du: '지구단위계획구역 아님', allow: 100, basis: '서울특별시 도시계획조례 §48 — 제1종일반주거지역 100%' }
  };
  function govFarOf(id) { return GOV_FAR[String(id)] || null; }
  var OPEN = {};             /* 펼친 상세 key ('gd|01', 'gov|gm-38') */
  var PENDING_ALL = false;   /* 목록(지도·종전부동산 탭)에서 넘어올 때 '전체' 탭으로 되돌리는 표시 */
  var CACHE = {}, CACHE_SIG = '';

  /* ── 신축 prime 시장 임대료 기준 (2026-12-24 지시 · 초대형 기본 전환) ───────────
     사용자 지시(원문): "시장 임대료가 여기가 지금 테헤란로인데 평당 8만 9천 원?" /
     "지금 임대료도 NOC 기준으로 지금 뭐 35만 원이 넘어가는 분위기인데. 뭐 하는 거야, 이게 임대료가."
     · 개발(신축) 잔여법의 시장 임대료는 신축 연면적을 RSquare 규모 클래스(중형 89,000 ·
       소형 81,000 등)로 나눠 잡지 않고, 해당 권역 신축 prime 오피스 수준인 대형·초대형
       명목임대료를 씁니다(RSquare 2026 Q3).
         GBD 대형   : 명목 123,000원/평·월 · NOC 342,000원/전용평·월 · 공실 1.4%
         GBD 초대형 : 명목 160,000원/평·월 · NOC 419,000원/전용평·월 · 공실 0.6%
     · 기본값 = 초대형(2026-12-24 사용자 승인 — "어, 차라리 그렇게 할까." · 명목 160,000 · NOC 419,000 · 공실 0.6%).
       관리자는 초대형 / 대형(123,000 · NOC 342,000 · 공실 1.4%) / 평균(141,500 · NOC 380,500 · 공실 1.0%)을
       고를 수 있습니다(localStorage 'jkcm:devprime:v2' = 'M' | 'D' | 'A').
     · 일반(비관리자) 화면도 이 기준값(기본 초대형)으로 계산합니다.
     · localStorage 키를 v1 → v2 로 올린 이유: 옛 기본값이 'D'(대형)였고, v1 에 남아 있는 'D' 가
       새 기본값(초대형)을 덮어쓰지 않게 했습니다. v1 에서 사용자가 직접 select 로 고른 값 중
       'M'·'A' 는 v2 로 이관하고, 'D' 는 옛 기본값과 구분할 수 없어 새 기본값 'M' 으로 돌립니다.
       v2 에 저장된 선택('M'/'D'/'A')은 사용자가 직접 고른 값으로 보고 그대로 유지합니다.
     · Core/Core+ 실물 역산(기존 물건)과 종전부동산의 개발(재건축) 잔여법은 이 기준을 쓰지
       않습니다(govRows 는 기존 officeMarket 그대로). */
  var PRIME_KEY = 'jkcm:devprime:v2';
  var PRIME_OLD_KEY = 'jkcm:devprime:v1';
  var PRIME_DEFAULT = 'M';
  function primeMode() {
    try {
      var ls = window.localStorage;
      if (ls) {
        var v = ls.getItem(PRIME_KEY);
        if (v === 'D' || v === 'M' || v === 'A') return v;
        var old = ls.getItem(PRIME_OLD_KEY);
        if (old === 'M' || old === 'A') { ls.setItem(PRIME_KEY, old); ls.removeItem(PRIME_OLD_KEY); return old; }
        if (old === 'D') { ls.removeItem(PRIME_OLD_KEY); } /* 옛 기본값 D — 새 기본값 M 으로 */
      }
    } catch (e) { /* noop */ }
    return PRIME_DEFAULT;
  }
  function primeModeSet(m) {
    if (m !== 'D' && m !== 'M' && m !== 'A') return;
    try {
      if (window.localStorage) {
        window.localStorage.setItem(PRIME_KEY, m);
        window.localStorage.removeItem(PRIME_OLD_KEY);
      }
    } catch (e) { /* noop */ }
    CACHE = {}; CACHE_SIG = '';
  }
  function primeModeLabel(m) { return m === 'D' ? '대형' : (m === 'A' ? '대형·초대형 평균' : '초대형'); }
  function primeRentOf(reg) {
    var R = window.JKCM_RENT_2026Q3, g = R && R.rsquare && R.rsquare[reg];
    if (!g || !g['대형'] || !g['초대형']) return null;
    var d = g['대형'], m = g['초대형'], mode = primeMode(), rent, noc, vac;
    if (mode === 'D') { rent = Number(d.rent); noc = Number(d.noc); vac = Number(d.vac); }
    else if (mode === 'A') {
      rent = Math.round((Number(d.rent) + Number(m.rent)) / 2);
      noc = Math.round((Number(d.noc) + Number(m.noc)) / 2);
      vac = Math.round((Number(d.vac) + Number(m.vac)) * 5) / 10;
    } else { rent = Number(m.rent); noc = Number(m.noc); vac = Number(m.vac); }
    return { mode: mode, label: primeModeLabel(mode), rent: rent, noc: noc, vac: vac, d: d, m: m, reg: reg };
  }
  function devMarketOf(areaPy, where) {
    var mk = officeMarket(areaPy, where);
    if (!mk || mk.blocked) return mk;
    var pr = primeRentOf(mk.regionLabel);
    if (!pr) return mk;
    var o = {};
    for (var k in mk) if (Object.prototype.hasOwnProperty.call(mk, k)) o[k] = mk[k];
    o.baseSizeClass = mk.sizeClass;
    o.sizeClass = '신축 prime ' + pr.label;
    o.primeMode = pr.mode; o.primeLabel = pr.label;
    o.rentWon = pr.rent; o.vacPct = pr.vac; o.nocWon = pr.noc;
    o.dClassRent = Number(pr.d.rent); o.mClassRent = Number(pr.m.rent);
    o.dClassNoc = Number(pr.d.noc); o.mClassNoc = Number(pr.m.noc);
    o.dClassVac = Number(pr.d.vac); o.mClassVac = Number(pr.m.vac);
    o.rentBasis = '신축 prime 기준 · RSquare 2026 Q3 ' + mk.regionLabel + ' ' + pr.label +
      ' 명목 ' + comma(pr.rent) + '원/평·월 · NOC ' + comma(pr.noc) + '원/전용평·월' +
      ' (대형 ' + comma(pr.d.rent) + '/NOC ' + comma(pr.d.noc) + ' · 초대형 ' + comma(pr.m.rent) + '/NOC ' + comma(pr.m.noc) + ')';
    o.vacBasis = '공실 ' + c1(pr.vac) + '% · RSquare 26.3Q ' + mk.regionLabel + ' ' + pr.label;
    o.src = 'RSquare 2026 Q3 ' + mk.regionLabel + ' ' + pr.label + '(신축 prime) · ' + (mk.src || '');
    return o;
  }

  /* ── 실거래 시세 참고 (2026-12-24 조사) ────────────────────────────────────
     국토부 상업업무용 실거래 신고 · 캐마 거래사례(GBD 오피스 226건) · 동별 최근 12개월 중위
     (라온부동산중개법인 2026-12-21 · 네티스페이스 2026-11-14 · 하이빌딩 · 월간빌딩).
     "대지 평당" = 거래금액 ÷ 대지면적, "연면적 평당" = 거래금액 ÷ 연면적(지하 포함).
     시세는 잔여법 결과를 꺾거나 대체하지 않고 검증·비교 참고치로만 병기합니다. */
  var GD_DONG_MED = {
    '대치동': { landMan: 16179, n: 19, gfaPpp: 5020, src: '국토부 실거래 최근 12개월 중위 · 라온부동산중개법인 2026-12-21 · 연면적 평당은 네티스페이스 2026-11-14' },
    '삼성동': { landMan: 19855, n: 12, gfaPpp: null, src: '국토부 실거래 최근 12개월 중위 · 라온부동산중개법인 2026-12-21' }
  };
  var GD_GFA_BAND = { lo: 3833, med: 4324, hi: 4973, min: 3326, max: 5661, n: 20, n26: 5, med26: 4501,
    src: '캐마 거래사례 GBD 오피스 2025~2026년 20건 연면적 평당(만원/평) · 사분위 3,833~4,973 · 중위 4,324 · 2026년 5건 중위 4,501' };
  /* 사례 — landMan/gfaMan 은 원문 표기(만원/평), 없으면 금액÷면적으로 계산 */
  var GD_COMPS = [
    { date: '2025-04-15', name: 'SI타워', addr: '역삼동 테헤란로 203', kind: '테헤란로 본로', eok: 8971.3, landPy: 1085.1, gfaPy: 20026.2, landMan: 82676, gfaMan: 4480 },
    { date: '2026-10-07', name: '브이플렉스', addr: '삼성동 테헤란로 501', kind: '테헤란로 본로', eok: 4230, landPy: 511.6, gfaPy: 8118.8, landMan: 82674, gfaMan: 5210 },
    { date: '2026-07-16', name: '강남358타워', addr: '역삼동 강남대로 358', kind: '대로변', eok: 4450, landPy: 719.3, gfaPy: 9887.4, landMan: 61867, gfaMan: 4501 },
    { date: '2026-10-20', name: '호텔페이토', addr: '삼성동 158-13 (158-14 옆)', kind: '대로 이면', eok: 1090, landPy: 159.3, gfaPy: null, landMan: 68439, gfaMan: null },
    { date: '2026-03-18', name: '여삼빌딩', addr: '역삼동 648-23·24·25', kind: '이면', eok: 1850, landPy: 439.3, gfaPy: 4312.6, landMan: 42114, gfaMan: 4290 },
    { date: '2026-09-11', name: '역삼동 테헤란로2길', addr: '역삼동 테헤란로2길', kind: '대로 이면', eok: 292.5, landPy: 64.7, gfaPy: 605, landMan: 45184, gfaMan: 4835 },
    { date: '2026-10-29', name: '삼성동 158-25', addr: '삼성동 158-25 (테헤란로83길)', kind: '대로 이면', eok: 480, landPy: 206, gfaPy: null, landMan: 23345, gfaMan: null },
    { date: '2026-10-29', name: '삼성동 119-2', addr: '삼성동 119-2', kind: '이면', eok: 240, landPy: 92.8, gfaPy: null, landMan: 25852, gfaMan: null },
    { date: '2025-11-12', name: '삼성동 140-22·23', addr: '삼성동 140-22·23 (선릉로)', kind: '대로변', eok: 100, landPy: 43.08, gfaPy: null, landMan: 23210, gfaMan: null },
    { date: '2026-08-05', name: '삼성동 140-24', addr: '삼성동 140-24 (이면)', kind: '이면', eok: 84, landPy: 56.33, gfaPy: 141.52, landMan: 14913, gfaMan: 5935 },
    { date: '2026-10-09', name: '대치동 939-20', addr: '대치동 939-20', kind: '대로변', eok: 252, landPy: 108, gfaPy: null, landMan: 23401, gfaMan: null },
    { date: '2026-03-22', name: '대치동 913-15', addr: '대치동 913-15', kind: '이면', eok: 100, landPy: 102, gfaPy: null, landMan: 9780, gfaMan: null },
    { date: '2026-06-08', name: '역삼동 718-12', addr: '역삼동 718-12 (언주로87길)', kind: '이면', eok: 220, landPy: 103.8, gfaPy: null, landMan: 21190, gfaMan: null },
    { date: '2026-11-09', name: '역삼동 논현로 (숙박)', addr: '역삼동 논현로', kind: '이면', eok: 280, landPy: null, gfaPy: null, landMan: 20469, gfaMan: null },
    { date: '2026-11-06', name: '역삼동 일대 도지', addr: '역삼동 일대', kind: '이면', eok: 149.8, landPy: 101.2, gfaPy: null, landMan: 14796, gfaMan: null },
    { date: '2026-10-28', name: '논현동 267-3', addr: '논현동 267-3', kind: '이면', eok: 550, landPy: null, gfaPy: null, landMan: 29767, gfaMan: null },
    { date: '매물', name: '삼성동 143-3 (호가)', addr: '삼성동 143-3', kind: '대로 이면', eok: 380, landPy: 117.28, gfaPy: 574.91, landMan: 32401, gfaMan: 6610, quote: true }
  ];
  function gdDongOf(b) {
    var a = String((b && b.address) || '');
    if (/대치동/.test(a)) return '대치동';
    if (/삼성동/.test(a)) return '삼성동';
    return '';
  }
  function gdMktOf(b, gfa, dev, price, perPy) {
    var dong = gdDongOf(b), dm = GD_DONG_MED[dong] || null;
    var o = { dong: dong, medLandMan: dm ? dm.landMan : null, medSrc: dm ? dm.src : '', n: dm ? dm.n : null };
    o.perPyVsMed = (dm && perPy != null) ? Math.round(perPy / dm.landMan * 100) : null;
    o.gfaLo = gfa ? Math.round(gfa * GD_GFA_BAND.lo / 1e4) : null;
    o.gfaMed = gfa ? Math.round(gfa * GD_GFA_BAND.med / 1e4) : null;
    o.gfaHi = gfa ? Math.round(gfa * GD_GFA_BAND.hi / 1e4) : null;
    o.exitVsMed = (o.gfaMed && dev && dev.value != null) ? Math.round(dev.value / o.gfaMed * 100) : null;
    o.totalMaxVsMed = (o.gfaMed && dev && dev.totalMax != null) ? Math.round(dev.totalMax / o.gfaMed * 100) : null;
    return o;
  }

  /* ── 개발(신축·재건축) 가정 보정 — 물건별 저장 · ✏️ 가정 수정 (2026-12-24 지시) ──────────
     2026-12-24 지시(원문): "이건 개발로 봐야 되는데." — Project GD 는 개발(신축) 밸류애드
     (개발 잔여법)로만 계산하고, 호텔 패널과 같은 형식의 「📐 개발(신축) 계산 과정 + ✏️ 가정 수정」을 붙입니다.
     · 기본값 = 위 개발 잔여법 상수 A 그대로 + 전역 가정(역산 매각가 표 ✏️ 가정 수정 — LTV · 금리 ·
       Exit Cap 기준/전체 보정)을 상속합니다. Project GD(gn18-*)만 목표 Opportunity IRR 15.0%를 기본으로 씁니다
       (전역 밸류애드 IRR은 타 물건·종전부동산용). 임대료 상향 · 공실 해소 · 성장률 · Exit Cap 변동 ·
       공사기간(T)의 기본값은 0 또는 기존 값이므로 기본값에서 기존 개발 잔여법 계산값이 그대로 유지됩니다.
     · 보정값은 localStorage 'jkcm:devadj:v1:<key>' (Project GD 블록 = gn18-01 …, 종전부동산 =
       gov-gm-01 …) 에 물건별 저장하고 개발 잔여법 계산에만 씁니다. 일반(팀) 모드에서는 숨김. */
  var DADJ_PREFIX = 'jkcm:devadj:v1:';
  var DADJ_KEYS = ['uplift', 'vacancy', 'growth', 'constrPerPy', 'designPct', 'opexPct', 'exitCap', 'acqPct', 'exitCostPct', 'devYears', 'ltv', 'rate', 'vaIrr'];
  var DADJ_CACHE = {};
  var DEV_OPEN = {};
  function devBaseVaIrr(key) {
    if (isGdKey(key)) return GD_OPP_IRR;
    var C = window.NAI_VAL_CORE, P = C && C.VA_PROFILE;
    var va = P && P['밸류애드'];
    return (va && Number(va.irr) > 0) ? Number(va.irr) : 12.0;
  }
  function devDefaults(key) {
    return { uplift: 0, vacancy: 0, growth: 0, constrPerPy: A.constrPerPy, designPct: A.designPct, opexPct: A.opexPct,
      exitCap: 0, acqPct: A.acqPct, exitCostPct: A.exitCostPct, devYears: A.devYears, ltv: 60, rate: 5.7, vaIrr: devBaseVaIrr(key) };
  }
  function devLoad(key) {
    key = String(key || '');
    if (Object.prototype.hasOwnProperty.call(DADJ_CACHE, key)) return DADJ_CACHE[key];
    var o = null;
    try {
      var raw = window.localStorage ? window.localStorage.getItem(DADJ_PREFIX + key) : null;
      if (raw) { var j = JSON.parse(raw); if (j && typeof j === 'object') o = j; }
    } catch (e) { o = null; }
    DADJ_CACHE[key] = o;
    return o;
  }
  function devCount(key) {
    var sv = devLoad(key), n = 0;
    if (sv) for (var i = 0; i < DADJ_KEYS.length; i++) if (sv[DADJ_KEYS[i]] != null && isFinite(Number(sv[DADJ_KEYS[i]]))) n++;
    return n;
  }
  function devWrite(key, o) {
    key = String(key || '');
    if (!o || !Object.keys(o).length) {
      try { if (window.localStorage) window.localStorage.removeItem(DADJ_PREFIX + key); } catch (e) {}
      DADJ_CACHE[key] = null;
      return;
    }
    try { if (window.localStorage) window.localStorage.setItem(DADJ_PREFIX + key, JSON.stringify(o)); } catch (e) {}
    DADJ_CACHE[key] = o;
  }
  function devSet(key, k, v) {
    var cur = devLoad(key), o = {};
    if (cur) for (var kk in cur) if (Object.prototype.hasOwnProperty.call(cur, kk)) o[kk] = cur[kk];
    var def = devDefaults(key);
    v = Number(v);
    if (!isFinite(v)) return;
    if (Math.abs(v - Number(def[k])) < 1e-9) delete o[k]; else o[k] = v;
    devWrite(key, o);
  }
  function devReset(key) { devWrite(key, null); }
  /* 유효 가정 — ① 기본값(개발 잔여법 상수) ② 전역 exitAdj(관리자) ③ 물건별 저장 보정(관리자). */
  function devParamsOf(key) {
    var d = devDefaults(key), o = {};
    for (var k in d) if (Object.prototype.hasOwnProperty.call(d, k)) o[k] = d[k];
    if (isAdm()) {
      var ex = adjNow(), pf = profNow();
      o.ltv = ex.ltv; o.rate = ex.rate; o.vaIrr = isGdKey(key) ? GD_OPP_IRR : pf.vaIrr;
      var sv = key ? devLoad(key) : null;
      if (sv) for (var i = 0; i < DADJ_KEYS.length; i++) {
        var kk = DADJ_KEYS[i];
        if (sv[kk] != null && isFinite(Number(sv[kk]))) o[kk] = Number(sv[kk]);
      }
    }
    if (!isFinite(o.uplift)) o.uplift = d.uplift;
    if (!isFinite(o.vacancy)) o.vacancy = d.vacancy;
    if (!isFinite(o.growth)) o.growth = d.growth;
    if (!(o.constrPerPy >= 0)) o.constrPerPy = 0;
    if (!(o.designPct >= 0)) o.designPct = 0;
    if (!(o.opexPct >= 0)) o.opexPct = 0; if (o.opexPct > 95) o.opexPct = 95;
    if (!isFinite(o.exitCap)) o.exitCap = d.exitCap;
    if (!(o.acqPct >= 0)) o.acqPct = 0;
    if (!(o.exitCostPct >= 0)) o.exitCostPct = 0;
    if (!(o.devYears >= 1)) o.devYears = 1; o.devYears = Math.max(1, Math.min(20, Math.round(o.devYears)));
    if (!(o.ltv >= 0)) o.ltv = 0; if (o.ltv > 95) o.ltv = 95;
    if (!(o.rate >= 0)) o.rate = 0;
    if (!(o.vaIrr > 0)) o.vaIrr = devBaseVaIrr(key);
    return o;
  }
  function n4(v) { return (v == null || !isFinite(v)) ? '—' : (Math.round(v * 10000) / 10000).toFixed(4); }
  function devGlobalAdjCount() {
    if (!isAdm()) return 0;
    var E = exMod(), AA, DD;
    try { AA = E.exitAdj(); DD = E.exitAdjDefaults(); } catch (e) { return 0; }
    if (!AA || !DD) return 0;
    var ks = ['coreIrr', 'coreCoc', 'vaIrr', 'ltv', 'rate', 'hold', 'capOffice', 'capLog', 'capHotel', 'capAdj'], n = 0;
    for (var i = 0; i < ks.length; i++) {
      var k = ks[i];
      if (k === 'capOffice' || k === 'capLog' || k === 'capHotel') { if (AA[k] != null) n++; }
      else if (Math.abs(Number(AA[k]) - Number(DD[k])) > 1e-9) n++;
    }
    return n;
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]; }); }
  function num(v) { var n = Number(v); return isFinite(n) ? n : 0; }
  function comma(n) { if (n == null || !isFinite(n)) return '—'; return Math.round(Number(n)).toLocaleString('ko-KR'); }
  function c1(v) { return (v == null || !isFinite(v)) ? '—' : (Math.round(v * 10) / 10).toFixed(1); }
  function c2(v) { return (v == null || !isFinite(v)) ? '—' : (Math.round(v * 100) / 100).toFixed(2); }
  function px(n) { return comma(n) + '만원'; }
  function eokManTxt(man) { if (!(man > 0)) return '—'; var e = man / 10000; return (Math.round(e * 100) / 100).toFixed(2).replace(/\.?0+$/, '') + '억'; }

  function exMod() { return window.JKCM_EXIT || null; }
  function profNow() {
    var E = exMod();
    if (E && E.profile) { try { return E.profile(); } catch (e) { /* noop */ } }
    return { coreIrr: 7.0, coreCoc: 5.5, vaIrr: 12.0 };
  }
  function adjNow() {
    var E = exMod();
    if (E && E.exitAdj) { try { return E.exitAdj(); } catch (e) { /* noop */ } }
    return { coreIrr: 7.0, coreCoc: 5.5, vaIrr: 12.0, ltv: 60, rate: 5.7, hold: 5, capOffice: null, capLog: null, capHotel: null, capAdj: 0 };
  }
  function isAdm() { var E = exMod(); try { return !!(E && E.isAdmin && E.isAdmin()); } catch (e) { return false; } }
  /* Project GD 자문·진행 한 줄 — 표시 규칙(내부 이름 노출 / 배포용·팀 열람 이름 숨김)은 app.js 의 JKCM_GD_ADV_TEXT 하나만 따릅니다. */
  function gdAdvLine() {
    try { if (typeof window.JKCM_GD_ADV_TEXT === 'function') return window.JKCM_GD_ADV_TEXT(); } catch (e) { /* noop */ }
    var a = (window.JKCM_GN18 && window.JKCM_GN18.meta && window.JKCM_GN18.meta.adv) || {};
    return [a.contract === 'signed' ? '자문 계약 완료' : '', a.status].filter(Boolean).join(' · ') || a.label || '';
  }
  function sigNow() {
    var p = profNow(), a = adjNow();
    return [p.coreIrr, p.coreCoc, p.vaIrr, a.ltv, a.rate, a.hold, a.capOffice, a.capAdj].join('|');
  }
  function ensureCache() {
    var s = sigNow();
    if (s !== CACHE_SIG) { CACHE = {}; CACHE_SIG = s; }
  }

  /* ── 면적 문자열 파싱 (예: "12,277.88㎡ (약 3,714평)" → 평) ───────────── */
  function parseArea(txt) {
    var t = String(txt == null ? '' : txt).trim();
    if (!t || /미확인/.test(t)) return null;
    var m = t.match(/([\d,]+(?:\.\d+)?)\s*(?:㎡|m2|m²)/i);
    if (m) {
      var m2 = Number(m[1].replace(/,/g, ''));
      if (m2 > 0) return { py: Math.round(m2 / PY_M2 * 10) / 10, m2: m2, raw: t, approx: /약|반올림|천/.test(t) };
    }
    var p = t.match(/([\d,]+(?:\.\d+)?)\s*평/);
    if (p) { var py = Number(p[1].replace(/,/g, '')); if (py > 0) return { py: py, m2: Math.round(py * PY_M2 * 10) / 10, raw: t, approx: /약/.test(t) }; }
    return null;
  }

  /* ── 기존 역산 엔진 호출 — 시장 임대료 가정·Core/Core+ 역산 ───────────── */
  function pseudoOffice(id, name, areaPy, where) {
    return { id: id, name: name, sec: '오피스', area: areaPy, where: where, region: '', owner: '', status: '', src: [] };
  }
  function officeMarket(areaPy, where) {
    var S = window.JKCM_SCORE;
    if (!S || !S.marketOf) return null;
    try {
      var p = pseudoOffice('gdgov-mk-' + Math.round(areaPy) + '-' + String(where || '').length, 'mk', areaPy, where);
      var mk = S.marketOf(p);
      if (!mk || mk.blocked) return null;
      return mk;
    } catch (e) { return null; }
  }
  function coreOfPseudo(pseudo) {
    var E = exMod();
    if (!E || !E.evalOf) return { price: null, reason: '계산 모듈을 불러오지 못했습니다' };
    if (CACHE['core:' + pseudo.id]) return CACHE['core:' + pseudo.id];
    var o;
    try {
      var r = E.evalOf(pseudo);
      var c = (r && r.core) || {};
      o = { price: (c.price != null ? c.price : null), reason: c.reason || '', which: c.which || '', irr: c.irr, coc: c.coc, mk: c.mk || null, exitCap: c.exitCap, hold: c.hold };
    } catch (e) { o = { price: null, reason: '계산 오류' }; }
    CACHE['core:' + pseudo.id] = o;
    return o;
  }

  /* ── 개발(신축) 잔여법 — 토지 지불 가능가 (레버드 IRR = 목표 Opportunity IRR) ─────
     adjKey 가 있으면 물건별 가정 보정(devParamsOf)을 적용합니다. 기본값에서는 기존 계산과 같은 숫자입니다.
     usePrime=true(Project GD 개발 신축)이면 시장 임대료·공실을 신축 prime 기준(devMarketOf)으로 잡습니다.
     usePrime 이 없으면 기존 officeMarket(연면적 규모 클래스) 그대로 — 종전부동산 개발(재건축)·기존 호출 불변. */
  function devResidual(gfaPy, where, label, adjKey, usePrime) {
    if (!(gfaPy > 0)) return { ok: false, reason: '연면적 미확인' };
    if (!/서울/.test(String(where || ''))) return { ok: false, reason: '서울 외 권역 — 시장 임대료·Exit Cap 근거 없음' };
    var mk = usePrime ? devMarketOf(gfaPy, where) : officeMarket(gfaPy, where);
    if (!mk) return { ok: false, reason: '시장 임대료·공실·Cap 근거 없음' };
    var ex = adjNow();
    var q = devParamsOf(adjKey);
    var rentMkt = num(mk.rentWon), vacMkt = num(mk.vacPct);
    var rent = rentMkt * (1 + q.uplift / 100);
    var vac = Math.max(0, vacMkt - q.vacancy);
    var rentAnnual = gfaPy * rent * 12 / 1e8;
    var income1 = gfaPy * rent * 12 / 1e8 * (1 - vac / 100);
    var noi = income1 * (1 - q.opexPct / 100);
    var capBase = (ex.capOffice != null) ? num(ex.capOffice) : num(mk.capPct);
    var capAdj = num(ex.capAdj);
    /* Project GD 오피스 신축 한정 시나리오 보정(2026-12-24 사용자 지시 — 시장 실측 아님) */
    var gdCapAdj = usePrime ? GD_CAP_ADJ : 0;
    var gdGrowthAdj = usePrime ? GD_GROWTH_ADJ : 0;
    var cap = Math.max(0.2, Math.round((capBase + capAdj + q.exitCap + gdCapAdj) * 100) / 100);
    var T = Math.max(1, Math.min(20, Math.round(q.devYears)));
    var growthEff = q.growth + gdGrowthAdj;
    var exitNoi = noi * Math.pow(1 + growthEff / 100, T);
    var value = exitNoi / (cap / 100);
    var exitNet = value * (1 - q.exitCostPct / 100);
    var constr = gfaPy * q.constrPerPy / 1e4;
    var design = constr * q.designPct / 100;
    var C = constr + design;
    var ltv = Math.max(0, Math.min(95, num(q.ltv)));
    var rate = num(q.rate), tgt = num(q.vaIrr);
    var w = (1 - ltv / 100) * Math.pow(1 + tgt / 100, T) + (ltv / 100) * Math.pow(1 + rate / 100, T);
    var totalMax = exitNet / w;
    var landL = totalMax - C;
    /* 인허가 기간 현황 임대수익(4개 블록만) — t=1…n년 NOI 를 가중계수 w_t 로 t=0 현재가치 환산 */
    var interim = null;
    if (usePrime) {
      var im = interimOf(adjKey);
      if (im) {
        var imNoi = im.gfaEst * INTERIM_RENT * 12 * (1 - INTERIM_VAC / 100) * (1 - INTERIM_OPEX / 100) / 1e8;
        var imN = Math.min(INTERIM_YEARS, T), imPv = 0, imW = [];
        for (var it = 1; it <= imN; it++) {
          var wt = (1 - ltv / 100) * Math.pow(1 + tgt / 100, it) + (ltv / 100) * Math.pow(1 + rate / 100, it);
          imPv += imNoi / wt; imW.push(wt);
        }
        interim = { key: im.key, no: im.no, name: im.name, status: im.status, py: im.py, floors: im.floors, floorBasis: im.floorBasis, excl: im.excl,
          gfaEst: im.gfaEst, bcr: INTERIM_BCR, rent: INTERIM_RENT, vac: INTERIM_VAC, opex: INTERIM_OPEX,
          years: imN, annualNoi: imNoi, totalNoi: imNoi * imN, pv: imPv, wts: imW, src: INTERIM_SRC };
      }
    }
    landL = landL + (interim ? interim.pv : 0);
    var price0 = (totalMax - C) / (1 + q.acqPct / 100);
    var price = landL / (1 + q.acqPct / 100);
    if (interim && price > 0) {
      interim.price0 = price0;
      interim.uplift = price - price0;
      interim.yieldPct = Math.round(interim.annualNoi / price * 10000) / 100;   /* (a) 현황 임대수익 ÷ 지불가능가 */
      interim.yieldOnCostPct = Math.round(interim.annualNoi / (price * (1 + q.acqPct / 100)) * 10000) / 100;
      /* (b) 전체 프로젝트 IRR — 무차입(토지·취득·공사비 t=0, 인허가 기간 현황 NOI, T년차 매각대금) 및 레버드(모델 목표) */
      interim.projIrrUnlev = irrOf([-(price * (1 + q.acqPct / 100) + C)].concat((function () {
        var arr = []; for (var yy = 1; yy <= T; yy++) arr.push(yy <= interim.years ? interim.annualNoi : 0); arr[T - 1] += exitNet; return arr;
      })()));
      interim.projIrrLev = tgt;
      interim.irrNoInterimLev = tgt;   /* 지불가능가를 목표 IRR로 역산하므로 레버드 IRR은 목표값 그대로 성립 */
    }
    var o = {
      ok: price > 0, price: price > 0 ? price : null, reason: '', value: value, noi: noi, exitNet: exitNet,
      constr: constr, design: design, C: C, totalMax: totalMax, cap: cap, capBase: capBase, capAdj: capAdj,
      gdCapAdj: gdCapAdj, gdGrowthAdj: gdGrowthAdj, growth: growthEff, growthAdj: q.growth, usePrime: !!usePrime,
      interim: interim,
      rent: rent, rentMkt: rentMkt, vac: vac, vacMkt: vacMkt, rentAnnual: rentAnnual, income1: income1,
      exitNoi: exitNoi, landL: landL, acqAmt: landL - (price > 0 ? price : 0),
      regionLabel: mk.regionLabel || '', sizeClass: mk.sizeClass || '',
      rentBasis: mk.rentBasis || '', vacBasis: mk.vacBasis || '', capBasis: mk.capBasis || '', src: mk.src || '',
      nocWon: num(mk.nocWon), primeMode: mk.primeMode || '', primeLabel: mk.primeLabel || '',
      dClassRent: mk.dClassRent || null, mClassRent: mk.mClassRent || null,
      dClassNoc: mk.dClassNoc || null, mClassNoc: mk.mClassNoc || null,
      dClassVac: mk.dClassVac != null ? mk.dClassVac : null, mClassVac: mk.mClassVac != null ? mk.mClassVac : null,
      baseSizeClass: mk.baseSizeClass || '',
      ltv: ltv, rate: rate, tgt: tgt, T: T, w: w, gfa: gfaPy, label: label || '', q: q
    };
    if (!(price > 0)) o.reason = '산출 불가 — 총사업비 상한 ' + c1(totalMax) + '억 < 공사비·설계 ' + c1(C) + '억';
    return o;
  }

  /* 인허가 기간 현황 임대수익 대상 조회(11·15·17·18 4개 블록만) — 대지면적은 gn18.js 원문 */
  function interimOf(adjKey) {
    var key = String(adjKey || '').replace(/-base$/, '');
    var im = INTERIM[key];
    if (!im) return null;
    var blocks = (window.JKCM_GN18 && window.JKCM_GN18.blocks) || [];
    var b = null;
    for (var i = 0; i < blocks.length; i++) if (blocks[i].id === key) { b = blocks[i]; break; }
    if (!b) return null;
    var py = num(b.py);
    if (!(py > 0)) return null;
    var gfaEst = Math.round(py * INTERIM_BCR / 100 * im.floors * 10) / 10;
    return { key: key, no: b.no, name: b.name, status: b.status || '', py: py, floors: im.floors,
      floorBasis: im.floorBasis, excl: im.excl, gfaEst: gfaEst };
  }
  /* 연 IRR — 현금흐름 배열(0년차 음수, 이후 양수)의 내부수익률(이분법) */
  function irrOf(cfs) {
    function npv(r) { var s = 0; for (var i = 0; i < cfs.length; i++) s += cfs[i] / Math.pow(1 + r, i); return s; }
    var lo = -0.9, hi = 3;
    if (npv(lo) * npv(hi) > 0) return null;
    for (var k = 0; k < 200; k++) { var mid = (lo + hi) / 2; if (npv(lo) * npv(mid) <= 0) hi = mid; else lo = mid; }
    return Math.round((lo + hi) / 2 * 10000) / 100;
  }

  /* ── 호텔 신축 잔여법 — 기존 호텔 ADR 모델(cm-exit.js HOTEL_M) 그대로 ─────────────
     2026-12-24 지시: "호텔로 할지 오피스로 하는 게 좋을지 HBU 기준으로 검토".
     기존 4성급 ADR 모델 상수(객실 1실당 17.6평 · ADR 220,000원 · OCC 85% · 객실 매출 비중 77% · GOP 35% · 건물주 부담 5%
     · 성장 3% · Exit Cap 5.0% · LTV 60% · 금리 5.7% · 목표 IRR 12%)를 그대로 쓰고, 신축이므로
     공사비만 숙박시설 도급 801만원/평(HOTEL_M.capPerPy 주석) + 설계·감리 5%를 적용합니다.
     개발 잔여법 구조(매각대금 ÷ 가중계수 − 공사비 − 취득 부대비용)는 오피스와 동일합니다. */
  function hotelDevResidual(gfaPy, where, label) {
    if (!(gfaPy > 0)) return { ok: false, reason: '연면적 미확인' };
    var hm = (window.JKCM_EXIT && window.JKCM_EXIT.hotelParams) ? window.JKCM_EXIT.hotelParams('gdh-' + String(label || '').length) : null;
    if (!hm) return { ok: false, reason: '호텔 모델 가정을 불러오지 못했습니다' };
    var H = { roomPy: Number(hm.roomPy) || 17.6, adr: Number(hm.adr) || 220000, occ: Number(hm.occ) || 85,
      roomShare: Number(hm.roomShare) || 77, gopMargin: Number(hm.gopMargin) || 35, ownerCost: Number(hm.ownerCost) || 5,
      growth: Number(hm.growth), exitCap: Number(hm.exitCap) || 5.0, acqPct: Number(hm.acqPct), exitCostPct: Number(hm.exitCost),
      ltv: Number(hm.ltv), rate: Number(hm.rate), vaIrr: GD_OPP_IRR };   /* GD HBU 호텔도 같은 Opportunity IRR 15.0% 적용(Exit Cap 5.0% 불변) */
    var ex = adjNow();
    var T = A.devYears;
    var rooms = Math.max(1, Math.round(gfaPy / H.roomPy));
    var roomRev = rooms * H.adr * (H.occ / 100) * 365 / 1e8;
    var totalRev = roomRev / (H.roomShare / 100);
    var noi = totalRev * (H.gopMargin - H.ownerCost) / 100;
    var exitNoi = noi * Math.pow(1 + H.growth / 100, T);
    var value = exitNoi / (H.exitCap / 100);
    var exitNet = value * (1 - H.exitCostPct / 100);
    var constr = gfaPy * HOTEL_DEV.constrPerPy / 1e4;
    var design = constr * HOTEL_DEV.designPct / 100;
    var C = constr + design;
    var ltv = Math.max(0, Math.min(95, H.ltv));
    var w = (1 - ltv / 100) * Math.pow(1 + H.vaIrr / 100, T) + (ltv / 100) * Math.pow(1 + H.rate / 100, T);
    var totalMax = exitNet / w;
    var landL = totalMax - C;
    var price = landL / (1 + H.acqPct / 100);
    var o = { ok: price > 0, price: price > 0 ? price : null, reason: '', value: value, noi: noi, exitNet: exitNet,
      constr: constr, design: design, C: C, totalMax: totalMax, exitNoi: exitNoi, landL: landL,
      acqAmt: landL - (price > 0 ? price : 0), rooms: rooms, roomRev: roomRev, totalRev: totalRev,
      adr: H.adr, occ: H.occ, roomPy: H.roomPy, roomShare: H.roomShare, gopMargin: H.gopMargin, ownerCost: H.ownerCost,
      growth: H.growth, exitCap: H.exitCap, acqPct: H.acqPct, exitCostPct: H.exitCostPct, constrPerPy: HOTEL_DEV.constrPerPy,
      designPct: HOTEL_DEV.designPct, ltv: ltv, rate: H.rate, tgt: H.vaIrr, T: T, w: w, gfa: gfaPy, label: label || '' };
    if (!(price > 0)) o.reason = '산출 불가 — 총사업비 상한 ' + c1(totalMax) + '억 < 공사비·설계 ' + c1(C) + '억';
    return o;
  }

  function sizeClassOf(a) {
    a = num(a);
    if (a >= 20000) return '초대형';
    if (a >= 10000) return '대형';
    if (a >= 5000) return '중대형';
    if (a >= 3000) return '중형';
    return '소형';
  }
  /* 권역 표시 — 기존 cm-exit.js regionOf 재사용(데이터 표기 그대로 · 없으면 기존 권역 판정) */
  function regOf(p) {
    try { return (window.JKCM_EXIT && window.JKCM_EXIT.regionOf) ? window.JKCM_EXIT.regionOf(p) : ''; } catch (e) { return ''; }
  }
  function regBadge(r) {
    return r ? '<span class="exreg" title="권역">' + esc(r) + '</span>' : '';
  }

  /* ── Project GD 18블록 ─────────────────────────────────────────────── */
  function gdRows() {
    ensureCache();
    var blocks = (window.JKCM_GN18 && window.JKCM_GN18.blocks) || [];
    var mode = farMode();
    var out = blocks.map(function (b) {
      var py = num(b.py);
      var zm = window.JKCM_ZONE_MASS ? window.JKCM_ZONE_MASS(b.zone) : null;
      var f = GD_FAR[b.no] || null;
      var farBase = f ? f.base : (zm ? zm.far : null);
      var farAllow = f ? f.allow : farBase;
      var farMax = f ? f.max : farBase;
      var farU = f ? farUsedOf(f, mode) : farBase;
      var hFar = f ? hotelFarOf(f, mode) : farBase;
      var gfa = farU ? Math.round(py * farU / 100 * 10) / 10 : (zm ? Math.round(py * zm.far / 100 * 10) / 10 : null);
      var adjKey = b.id || ('gd-' + b.no);
      var dev = null;
      if (gfa) dev = devResidual(gfa, b.address, b.name, adjKey, true);
      else dev = { ok: false, reason: '용도지역 미확인 — 법정 기준 용적률 산출 불가' };
      /* 현행(기준 용적률 800% 등) 대비 비교용 — 물건별 보정과 분리된 기준값 */
      var baseGfa = farBase ? Math.round(py * farBase / 100 * 10) / 10 : gfa;
      var devBase = baseGfa ? devResidual(baseGfa, b.address, b.name, adjKey + '-base', true) : dev;
      var basePrice = devBase.ok ? devBase.price : null;
      var devPrice = dev.ok ? dev.price : null;
      var perPy = (devPrice != null && py > 0) ? devPrice * 10000 / py : null;
      /* HBU — 호텔 신축(기존 4성급 ADR 모델 · 용적률은 hotelFarOf) */
      var hGfa = hFar ? Math.round(py * hFar / 100 * 10) / 10 : null;
      var hDev = hGfa ? hotelDevResidual(hGfa, b.address, b.no) : { ok: false, reason: '연면적 없음' };
      var hPrice = hDev.ok ? hDev.price : null;
      var hPerPy = (hPrice != null && py > 0) ? hPrice * 10000 / py : null;
      /* 최소 요건 배제: 관광호텔업 등록은 객실 30실 이상(관광진흥법 시행령 별표1) — 미달 블록은 호텔 HBU에서 제외 */
      var hotelFeasible = hDev.ok && hDev.rooms >= 30;
      var hbuHotel = (hotelFeasible && (devPrice == null || hPrice > devPrice));
      var appPrice = hbuHotel ? hPrice : devPrice;
      var appPerPy = hbuHotel ? hPerPy : perPy;
      var hbuUpliftPct = (basePrice != null && appPrice != null) ? Math.round((appPrice / basePrice - 1) * 100) : null;
      var mkt = gdMktOf(b, gfa, dev, devPrice, perPy);
      var tier = GD_PRIO[b.no] ? 0 : (GD_DOWN[b.no] ? 2 : 1);
      return {
        key: 'gd|' + b.no, adjKey: adjKey, kind: 'GD', b: b, py: py, zm: zm, gfa: gfa, dev: dev,
        far: { base: farBase, allow: farAllow, max: farMax, used: farU, hotel: hFar, mode: mode, f: f },
        gfaBase: farBase ? Math.round(py * farBase / 100 * 10) / 10 : null,
        gfaMax: farMax ? Math.round(py * farMax / 100 * 10) / 10 : null,
        hotel: { ok: hDev.ok, feasible: hotelFeasible, price: hPrice, perPy: hPerPy, gfa: hGfa, far: hFar, dev: hDev },
        hbuUse: hbuHotel ? 'hotel' : 'office',
        appPrice: appPrice, appLabel: appPrice != null ? (hbuHotel ? '개발(신축) · 호텔 컨버전' : '개발(신축) 잔여법 · 오피스') : '',
        perPy: appPerPy, devPrice: devPrice, devPerPy: perPy, basePrice: basePrice, hbuUpliftPct: hbuUpliftPct,
        mkt: mkt, sizeClass: gfa ? sizeClassOf(gfa) : '',
        prio: !!GD_PRIO[b.no], down: !!GD_DOWN[b.no], tier: tier,
        reg: regOf({ sec: '오피스', where: b.address, region: '', zone: '' })
      };
    });
    out.sort(function (x, y) {
      if (x.tier !== y.tier) return x.tier - y.tier; /* 우선(파랑) → 일반 → 영동대로권 */
      var a = x.perPy == null ? -1 : x.perPy, c = y.perPy == null ? -1 : y.perPy;
      if (c !== a) return c - a;
      return String(x.b.no).localeCompare(String(y.b.no));
    });
    return out;
  }

  /* ── 종전부동산 276건 ──────────────────────────────────────────────── */
  function dealNoteOf(r) {
    /* 원문 비고에 적힌 매입→매각 금액만 그대로 뽑습니다(지어내지 않음). */
    var t = String(r.note || '') + ' ' + String(r.areaNote || '') + ' ' + String(r.gradeBasis || '');
    var m = t.match(/매입\s*([\d,]+(?:\.\d+)?)\s*억원?\s*[→\-~]\s*매각\s*([\d,]+(?:\.\d+)?)\s*억원?/);
    if (m) return '캠코 매입 ' + m[1] + '억 → 매각 ' + m[2] + '억(원문)';
    return '';
  }
  function govRows() {
    ensureCache();
    var list = window.JKCM_GOVMOVE || [];
    var out = list.map(function (r) {
      var site = parseArea(r.site), floor = parseArea(r.floor);
      var seoul = /서울/.test(String(r.address || ''));
      var adjKey = 'gov-' + r.id;
      var gf = govFarOf(r.id);
      var core, dev, devGfa = null, farNote = '';
      /* 허용 용적률 시범 보강(서울·도로명 일치 확인분) — 재건축 규모 = max(현황 연면적, 대지 × 허용용적률) */
      if (gf && site && site.py > 0) {
        var gAll = Math.round(site.py * gf.allow / 100 * 10) / 10;
        devGfa = (floor && floor.py > gAll) ? floor.py : gAll;
        farNote = gf.basis;
      } else if (floor && floor.py > 0) {
        devGfa = floor.py;
      }
      if (floor && floor.py > 0) {
        if (seoul) core = coreOfPseudo(pseudoOffice('gov-' + r.id + '-core', r.org, floor.py, r.address));
        else core = { price: null, reason: '서울 외 권역 — 시장 임대료·Exit Cap 근거 없음' };
      } else {
        core = { price: null, reason: '연면적 미확인 — 실물 역산 불가' };
      }
      if (devGfa && seoul) {
        dev = devResidual(devGfa, r.address, r.org, adjKey);
      } else if (!seoul && (floor || devGfa)) {
        dev = { ok: false, reason: '서울 외 권역 — 시장 임대료·Exit Cap 근거 없음' };
      } else {
        dev = { ok: false, reason: site && site.py > 0 ? '연면적 미확인 — 개발 규모 산정 불가(용도지역 미확인)' : '대지·연면적 미확인' };
      }
      var corePrice = (core && core.price != null) ? core.price : null;
      var devPrice = dev.ok ? dev.price : null;
      var appPrice = null, appLabel = '';
      if (corePrice != null && (devPrice == null || corePrice >= devPrice)) { appPrice = corePrice; appLabel = '실물 Core/Core+'; }
      if (devPrice != null && (corePrice == null || devPrice > corePrice)) { appPrice = devPrice; appLabel = '개발(재건축) 잔여법'; }
      return {
        key: 'gov|' + r.id, adjKey: adjKey, kind: 'GOV', r: r, site: site, floor: floor, seoul: seoul,
        core: core, dev: dev, corePrice: corePrice, devPrice: devPrice, devGfa: devGfa, govFar: gf, farNote: farNote,
        appPrice: appPrice, appLabel: appLabel, deal: dealNoteOf(r),
        reg: regOf({ sec: '오피스', where: (r.address && r.address !== '미확인') ? r.address : '', region: (r.region || ''), zone: '' })
      };
    });
    out.sort(function (x, y) {
      var a = x.appPrice == null ? -1 : x.appPrice, c = y.appPrice == null ? -1 : y.appPrice;
      if (c !== a) return c - a;
      return String(x.r.id).localeCompare(String(y.r.id));
    });
    return out;
  }

  /* ── 셀 HTML ───────────────────────────────────────────────────────── */
  function mut(txt) { return '<span class="exmut">' + esc(txt) + '</span>'; }
  function sub(txt) { return '<span class="scoremut">' + esc(txt) + '</span>'; }

  function gdRowHTML(x, rank, noDetail) {
    var b = x.b, mk = x.mkt || {}, f = x.far || {};
    var vaCell2;
    if (x.dev.ok || x.hotel.ok) {
      vaCell2 = '<td class="num exprice gdgov-va"><b>' + comma(x.appPrice) + '억</b>' +
        (x.perPy != null ? sub('대지 평당 ' + px(Math.round(x.perPy))) : '') +
        sub('HBU: ' + (x.hbuUse === 'hotel' ? '호텔 컨버전' : '오피스 신축') + ' · ' + (x.hbuUse === 'hotel' ? '호텔' : '오피스') + ' 적용 용적률 ' + comma(f.hotel != null && x.hbuUse === 'hotel' ? f.hotel : f.used) + '%') +
        sub('오피스 ' + (x.dev.ok ? comma(x.dev.price) + '억 (' + comma(Math.round(x.devPerPy)) + '만원/평 · 연면적 ' + comma(x.gfa) + '평)' : '산출 불가')) +
        sub('호텔 ' + (x.hotel.ok ? comma(x.hotel.price) + '억 (' + comma(Math.round(x.hotel.perPy)) + '만원/평 · ' + comma(x.hotel.dev.rooms) + '실' + (x.hotel.feasible ? '' : ' — 30실 미달로 특례·HBU 배제') + ' · 연면적 ' + comma(x.gfa) + '평' + (f.hotel && f.hotel !== f.used ? ' · 용적률 ' + f.hotel + '%' : '') + ')' : (x.hotel.dev.reason || '산출 불가'))) +
        (x.dev.interim ? sub('인허가 ' + x.dev.interim.years + '년 현황 임대수익 반영 +' + c1(x.dev.interim.pv) + '억 (PV) · 현황 수익률 ' + c1(x.dev.interim.yieldPct) + '% · 이 4개 블록만 해당') : '') +
        (mk.perPyVsMed != null ? sub(mk.dong + ' 실거래 중위 ' + eokManTxt(mk.medLandMan) + '/평 대비 ' + mk.perPyVsMed + '% (참고 · 계산 미반영)') : '') + '</td>';
    } else {
      vaCell2 = '<td class="num gdgov-va">' + mut('—') + sub(x.dev.reason || x.hotel.dev.reason || '산출 불가') + '</td>';
    }
    var on = !!OPEN[x.key];
    var cls = 'exrow gdgov-row' + (x.prio ? ' gdgov-prio' : '') + (x.down ? ' gdgov-down' : '');
    var badge = x.prio ? '<span class="gdgov-badge prio">우선 매각 1차</span>' : (x.down ? '<span class="gdgov-badge down">영동대로권 · 후순위</span>' : '');
    /* 2026-12-24 지시 — Project GD 표에서 셰어딜 열 완전 제거(Core/Core+·셰어딜 기준 없음) · 일반 7열. */
    var h = '<tr class="' + cls + '" data-gdgov-row="' + esc(x.key) + '">' +
      '<td class="num exrank gdgov-rank"><b>' + rank + '</b>' + sub(x.prio ? '우선 1차' : (x.down ? '후순위' : (x.perPy != null ? '평당 HBU 순' : '산출 불가'))) + '</td>' +
      '<td class="exname"><span class="scorename"><button type="button" class="lnk" data-gdgov-open="' + esc(x.key) + '" aria-expanded="' + (on ? 'true' : 'false') + '">' + esc(b.no + '. ' + b.name) + '</button> ' + regBadge(x.reg) + ' ' + badge + '</span>' +
      sub('Project GD · ' + b.cluster + ' · ' + b.parcels + '필지') +
      sub('대지 ' + comma(b.py) + '평 · ' + ((f.f && f.f.zone) || b.zone) + ' · ' + ((f.f && f.f.du) || '지구단위 미해당')) +
      sub('기준 ' + comma(f.base) + '% → 허용 ' + comma(f.allow) + '% → 최대 ' + comma(f.max) + '% (적용 ' + comma(f.used) + '%)') +
      (x.basePrice != null && x.appPrice != null ? sub('현행(기준 용적률) ' + comma(x.basePrice) + '억 → 최대 ' + comma(x.appPrice) + '억' + (x.hbuUpliftPct != null ? ' (+' + x.hbuUpliftPct + '%)' : '')) : '') + '</td>' +
      '<td class="num exprice">' + mut('원본 미확인') + sub('매도인 매입가·매입시점 공개 자료 없음 · 잔여법은 매입원본·감정가와 무관한 독립 값') + '</td>' +
      vaCell2 +
      '<td class="exstrategy gdgov-str">' + (x.appLabel ? '<b>' + esc(x.appLabel) + '</b>' + sub(comma(x.appPrice) + '억') : mut('—')) +
      (x.gfa ? sub('적용 용적률 ' + comma(f.used) + '% · 연면적 ' + comma(x.gfa) + '평') : '') +
      sub('근거: ' + ((f.f && f.f.du) || '조례')) + '</td>' +
      '<td class="num exirr">' + mut('원본 미확인') + sub('매입원본 없어 IRR 산출 불가') + '</td>' +
      '<td class="exst">' + sub(b.status || '미기재') + '</td></tr>';
    if (on && !noDetail) h += '<tr class="gdgov-drow" data-gdgov-detail="' + esc(x.key) + '"><td colspan="7">' + gdDetailHTML(x) + '</td></tr>';
    return h;
  }

  function govRowHTML(x, rank, noDetail) {
    var r = x.r;
    var coreCell2, vaCell2;
    if (x.corePrice != null) {
      coreCell2 = '<td class="num exprice"><b>' + comma(x.corePrice) + '억</b>' +
        (x.floor ? sub('평당 ' + px(Math.round(x.corePrice * 10000 / x.floor.py))) : '') +
        sub('실물 기준 · 연면적 ' + comma(x.floor.py) + '평 · 시장 임대료 가정') + '</td>';
    } else {
      coreCell2 = '<td class="num">' + mut('—') + sub((x.core && x.core.reason) || '산출 불가') + '</td>';
    }
    if (x.dev.ok) {
      vaCell2 = '<td class="num exprice"><b>' + comma(x.dev.price) + '억</b>' +
        (x.site && x.site.py > 0 ? sub('대지 평당 ' + px(Math.round(x.dev.price * 10000 / x.site.py))) : sub('대지면적 미확인 — 평당 산출 불가')) +
        (x.govFar ? sub('허용 용적률 기준 · 연면적 ' + comma(x.devGfa) + '평 (' + x.govFar.zone + ' 허용 ' + x.govFar.allow + '% · ' + (x.govFar.du || '') + ')') : sub('개발(재건축) 잔여법 · 현황 연면적 ' + comma(x.floor.py) + '평 기준')) + '</td>';
    } else {
      vaCell2 = '<td class="num">' + mut('—') + sub(x.dev.reason || '산출 불가') + '</td>';
    }
    var on = !!OPEN[x.key];
    var addr = (r.address && r.address !== '미확인') ? r.address : '주소 미확인';
    var h = '<tr class="exrow gdgov-row" data-gdgov-row="' + esc(x.key) + '">' +
      '<td class="num exrank"><b>' + rank + '</b>' + sub(x.appPrice != null ? '적용 매각가 순' : '산출 불가') + '</td>' +
      '<td class="exname"><span class="scorename"><button type="button" class="lnk" data-gdgov-open="' + esc(x.key) + '" aria-expanded="' + (on ? 'true' : 'false') + '">' + esc(r.org) + ' · ' + esc(r.building) + '</button> ' + regBadge(x.reg) + '</span>' +
      sub('종전부동산 · ' + (r.category || '') + ' · ' + (r.region || '') + ' · ' + (r.grade || '')) +
      sub(addr + (r.jibun && r.jibun !== '미확인' ? ' (' + r.jibun + ')' : '') + (x.floor ? ' · 연면적 ' + comma(x.floor.py) + '평' : ' · 연면적 미확인') + (x.site && x.site.py > 0 ? ' · 대지 ' + comma(x.site.py) + '평' : '')) + '</td>' +
      '<td class="num exprice">' + mut('원본 미확인') + sub('매도인 매입가·매입시점 공개 자료 없음' + (x.deal ? ' · ' + x.deal : '')) + '</td>' +
      coreCell2 +
      '<td class="num exshare">' + mut('미확인') + sub('셰어딜 가정 없음') + '</td>' +
      vaCell2 +
      '<td class="exstrategy">' + (x.appLabel ? '<b>' + esc(x.appLabel) + '</b>' + sub(comma(x.appPrice) + '억') : mut('—')) + sub(x.seoul ? '서울' : '서울 외') + '</td>' +
      '<td class="num exirr">' + mut('원본 미확인') + sub('매입원본 없어 IRR 산출 불가') + '</td>' +
      '<td class="exst">' + sub((r.stage || '미기재') + (r.timing ? ' · ' + r.timing : '')) + (x.deal ? sub(x.deal) : '') + '</td></tr>';
    if (on && !noDetail) h += '<tr class="gdgov-drow" data-gdgov-detail="' + esc(x.key) + '"><td colspan="9">' + govDetailHTML(x) + '</td></tr>';
    return h;
  }

  /* ── 상세(펼침) ─────────────────────────────────────────────────────── */
  function kv(k, v) { return '<tr><th>' + esc(k) + '</th><td>' + v + '</td></tr>'; }

  function devStepsHTML(x, dev, gfaPy) {
    if (!dev || !dev.ok) {
      return '<p class="ananote">개발(신축·재건축) 산출 불가 — ' + esc((dev && dev.reason) || '입력 없음') + '</p>';
    }
    return '<div class="scorewrap"><table class="anat excft"><thead><tr><th>개발 잔여법 단계</th><th class="num">값</th><th>근거 · 가정</th></tr></thead><tbody>' +
      '<tr><th>연면적</th><td class="num">' + comma(gfaPy) + '평</td><td>임대면적 100% 가정(사이트 관행 동일)</td></tr>' +
      '<tr><th>시장 임대료</th><td class="num">' + comma(dev.rent) + '원/평·월</td><td>' + esc(dev.rentBasis) + '</td></tr>' +
      '<tr><th>공실 · 순 OPEX</th><td class="num">' + c1(dev.vac) + '% · ' + A.opexPct + '%</td><td>' + esc(dev.vacBasis || ('RSquare 2026 Q3 ' + dev.regionLabel + ' ' + dev.sizeClass + ' 공실')) + ' · 순 OPEX 오피스 5%</td></tr>' +
      '<tr><th>안정화 NOI</th><td class="num">' + c1(dev.noi) + '억</td><td>연면적 × 임대료 × 12 × (1−공실) × (1−OPEX)</td></tr>' +
      (dev.gdGrowthAdj ? '<tr><th>NOI 성장 (준공 시점)</th><td class="num">+' + c1(dev.growth) + '%/년 × ' + dev.T + '년</td><td>Project GD 신축 오피스 시나리오 — 2026-12-24 사용자 지시 · 시장 실측 아님 · Exit NOI ' + c1(dev.exitNoi) + '억</td></tr>' : '') +
      '<tr><th>Exit Cap</th><td class="num">' + c2(dev.cap) + '%</td><td>' + esc(dev.capBasis || ('권역 기준 ' + c2(dev.capBase) + '%')) + (num(adjNow().capAdj) ? ' + 전체 보정 ' + c1(adjNow().capAdj) + '%p' : '') + (dev.gdCapAdj ? ' · <b>GD 신축 프리미엄 보정 ' + (dev.gdCapAdj > 0 ? '+' : '−') + c1(Math.abs(dev.gdCapAdj)) + '%p</b> — 2026-12-24 사용자 지시 시나리오(신축 준공 시점 반영 · 시장 실측 아님) · 호텔 Exit Cap 5.0% 불변' : '') + '</td></tr>' +
      '<tr><th>개발 후 가치</th><td class="num">' + c1(dev.value) + '억</td><td>Exit NOI ÷ Exit Cap · 매각 부대비용 ' + A.exitCostPct + '% 반영 매각대금 ' + c1(dev.exitNet) + '억</td></tr>' +
      '<tr><th>공사비</th><td class="num">' + c1(dev.constr) + '억</td><td>' + comma(A.constrPerPy) + '만원/평 × 연면적 — ' + esc(A.constrSrc) + '</td></tr>' +
      '<tr><th>설계·감리</th><td class="num">' + c1(dev.design) + '억</td><td>공사비 × ' + A.designPct + '% (가정)</td></tr>' +
      '<tr><th>총사업비 상한</th><td class="num">' + c1(dev.totalMax) + '억</td><td>매각대금 ÷ 가중계수 ' + c2(dev.w) + ' — (1−LTV ' + c1(dev.ltv) + '%)(1+Opportunity IRR ' + c1(dev.tgt) + '%)^' + dev.T + ' + LTV(1+금리 ' + c1(dev.rate) + '%)^' + dev.T + '</td></tr>' +
      '<tr><th><b>토지 지불 가능가(역산 매각가)</b></th><td class="num"><b>' + comma(dev.price) + '억</b></td><td>총사업비 상한 − 공사비·설계 − 취득 부대비용 ' + A.acqPct + '%(토지가 기준) · 공사기간 ' + dev.T + '년 가정</td></tr>' +
      '</tbody></table></div>' +
      '<p class="ananote">개발 잔여법은 입력(대지면적·허용 용적률·공사비 단가·시장 임대료·Exit Cap)에 따라 크게 달라지는 참고치입니다. 용적률은 현행 고시·조례의 허용·상한 용적률(기준·허용·최대)을 쓰고, 일조·사선·높이 제한과 공공기여 기부채납은 반영하지 않았습니다.</p>' + interimHTML(dev);
  }

  /* ── 인허가 기간 현황 임대수익 반영 표 (11·15·17·18 4개 블록만) ── */
  function interimHTML(dev) {
    var im = dev && dev.interim;
    if (!im) return '';
    var h = '<div class="scorewrap" style="margin-top:10px"><table class="anat excft"><thead><tr><th>인허가 기간 현황 임대수익 반영</th><th class="num">값</th><th>가정 · 근거</th></tr></thead><tbody>';
    h += '<tr><th>적용 대상</th><td>' + esc(im.no + '. ' + im.name) + '</td><td><b>현황 건물 실물 존재 4개 블록 한정(11·15·17·18)</b> · 2026-12-24 사용자 지시 — 나머지 14블록·호텔 HBU·종전부동산 미적용</td></tr>';
    h += '<tr><th>현황</th><td>' + esc(im.status || '—') + '</td><td>gn18.js 원문(건축물대장 연면적·임대차 자료 없음)</td></tr>';
    h += '<tr><th>현황 연면적(추정)</th><td class="num">' + comma(im.gfaEst) + '평</td><td>대지 ' + comma(im.py) + '평 × 건폐율 ' + im.bcr + '%(일반상업 · JKCM_ZONE_MASS) × ' + esc(im.floorBasis) + (im.excl ? ' (' + esc(im.excl) + ')' : '') + ' — 지상 층수·대지면적으로 추정한 가정치</td></tr>';
    h += '<tr><th>인허가 기간</th><td class="num">' + im.years + '년</td><td>가정 — 인허가·설계 1년 + 명도·철거 1년(별도 지시 없어 2년 가정)</td></tr>';
    h += '<tr><th>현황 임대료</th><td class="num">' + comma(im.rent) + '원/평·월</td><td>RSquare 2026 Q3 GBD 소형 명목 · 공실 ' + c1(im.vac) + '% · 순 OPEX ' + im.opex + '%(공실·OPEX는 오피스 모델과 같은 지표)</td></tr>';
    h += '<tr><th>연간 현황 임대 NOI</th><td class="num">' + c1(im.annualNoi) + '억</td><td>연면적 ' + comma(im.gfaEst) + '평 × ' + comma(im.rent) + '원 × 12 × (1−' + c1(im.vac) + '%) × (1−' + im.opex + '%)</td></tr>';
    h += '<tr><th>' + im.years + '년 합계 · 현재가치(PV)</th><td class="num">' + c1(im.totalNoi) + '억 · <b>' + c1(im.pv) + '억</b></td><td>PV = Σ NOI ÷ w_t (w_t = (1−LTV)(1+목표 IRR)^t + LTV(1+금리)^t · t=1…' + im.years + '년)</td></tr>';
    h += '<tr><th>지불가능가 기여</th><td class="num">+' + c1(im.uplift) + '억</td><td>' + c1(im.price0) + '억 → <b>' + c1(dev.price) + '억</b> (PV ÷ (1+취득 부대비용 ' + A.acqPct + '%))</td></tr>';
    h += '<tr><th>(a) 현황 임대수익 기준 수익률</th><td class="num">' + c1(im.yieldPct) + '%</td><td>연간 현황 임대 NOI ' + c1(im.annualNoi) + '억 ÷ 지불가능가 ' + c1(dev.price) + '억 (토지가 기준 · 취득 부대비용 포함 시 ' + c1(im.yieldOnCostPct) + '%)</td></tr>';
    h += '<tr><th>(b) 전체 프로젝트 IRR</th><td class="num">무차입 ' + c1(im.projIrrUnlev) + '% · 레버드 ' + c1(im.projIrrLev) + '%</td><td>무차입 = 토지·취득·공사비 전액 t=0 지출, 인허가 기간 현황 NOI 수입, ' + dev.T + '년차 매각대금 ' + c1(dev.exitNet) + '억 기준 내부수익률 · 레버드 = 지불가능가를 목표 Opportunity IRR로 역산하므로 목표값 그대로 성립</td></tr>';
    h += '</tbody></table></div>';
    h += '<p class="ananote"><b>인허가 기간 현황 임대수익 반영</b> — 개발 착수 전 인허가 기간 동안 현황 건물에서 임대수익이 발생한다고 보고(2026-12-24 사용자 지시), 그 현금흐름을 지불가능가에 더했습니다. <b>이 4개 블록(11·15·17·18)만 해당</b>하며 나머지 14개 블록·호텔 HBU·종전부동산은 적용하지 않습니다. 현황 건축물대장 연면적·임대차 자료가 데이터에 없어 연면적은 대지면적×건폐율 60%×지상층수로 추정했고, 임대료는 GBD 소형 명목임대료를 썼습니다 — 실제 임대차 자료를 받으면 그 값으로 교체해야 합니다. 출처: ' + esc(im.src) + '</p>';
    return h;
  }

  /* ── 📐 개발(신축·재건축) 계산 과정 패널 · ✏️ 가정 수정 (호텔 패널과 같은 형식 · 관리자 전용) ── */
  function dG(l, v, s) {
    return '<div class="exhgc"><span>' + l + '</span><b>' + v + '</b>' + (s ? '<i>' + s + '</i>' : '') + '</div>';
  }
  function dRow(step, f, v) {
    return '<tr><th>' + step + '</th><td>' + f + '</td><td class="num"><b>' + v + '</b></td></tr>';
  }
  function dadjFieldDefs() {
    return [
      { g: '개발 가정 — 임대료 · 공실 · 공사비 · 성장', items: [
        { k: 'uplift', l: '임대료 상향률', u: '%', step: 0.5, min: -50, max: 200 },
        { k: 'vacancy', l: '공실 해소', u: '%p', step: 0.5, min: -30, max: 100 },
        { k: 'growth', l: 'NOI 성장률 (공사기간 반영)', u: '%/년', step: 0.1, min: -10, max: 20 },
        { k: 'constrPerPy', l: '공사비 단가 (CapEx)', u: '만원/평', step: 10, min: 0, max: 3000 },
        { k: 'designPct', l: '설계·감리', u: '%', step: 0.5, min: 0, max: 30 },
        { k: 'opexPct', l: '순 OPEX', u: '%', step: 0.5, min: 0, max: 50 }
      ] },
      { g: '매각 · 자본조달 · 목표 수익률', items: [
        { k: 'exitCap', l: 'Exit Cap 변동', u: '%p', step: 0.1, min: -5, max: 5 },
        { k: 'acqPct', l: '취득 부대비용', u: '%', step: 0.1, min: 0, max: 30 },
        { k: 'exitCostPct', l: '매각 부대비용', u: '%', step: 0.1, min: 0, max: 20 },
        { k: 'devYears', l: '공사·보유기간 (T)', u: '년', step: 1, min: 1, max: 10 },
        { k: 'ltv', l: '선순위 LTV', u: '%', step: 1, min: 0, max: 95 },
        { k: 'rate', l: '선순위 금리', u: '%', step: 0.1, min: 0, max: 30 },
        { k: 'vaIrr', l: '목표 Opportunity IRR', u: '%', step: 0.5, min: 1, max: 60 }
      ] }
    ];
  }
  function devPanelBodyHTML(x, isGD) {
    var dev = x.dev, q = dev.q, d = devDefaults(x.adjKey);
    var b = x.b || {}, sk = x.adjKey;
    var landPy = isGD ? num(b.py) : ((x.site && x.site.py > 0) ? x.site.py : null);
    var gfa = dev.gfa;
    var perPy = (landPy && dev.price != null) ? Math.round(dev.price * 10000 / landPy) : null;
    var perGfa = (gfa > 0 && dev.price != null) ? Math.round(dev.price * 10000 / gfa) : null;
    var adjN = devCount(sk), gAdjN = devGlobalAdjCount();
    function mod(k) { return (Math.abs(Number(q[k]) - Number(d[k])) > 1e-9) ? ' <span class="exhmod">보정</span>' : ''; }
    var title = isGD ? '📐 개발(신축) 계산 과정' : '📐 개발(재건축) 계산 과정';
    var h = '';
    h += '<div class="exhhead"><b>' + title + ' <span class="exhsub">개발 잔여법 · 초기 가정(이니셜) → 결과 · 자본조달(금리) 포함</span></b>' +
      ((adjN || gAdjN) ? '<span class="exhbadge">보정 ' + (adjN + gAdjN) + '개' + (gAdjN ? ' (전역 ' + gAdjN + ')' : '') + '</span>' : '<span class="exhbadge def">기본값</span>') +
      (isAdm() ? '<button type="button" class="exhbtn exhtog" data-dadj-toggle="' + esc(x.key) + '" aria-expanded="' + (DEV_OPEN[x.key] ? 'true' : 'false') + '">✏️ 가정 수정</button>' : '') +
      '</div>';
    h += '<div class="exhsum">' +
      '<div class="exhsumc"><b>' + c1(dev.price) + '억</b><span>⑧ 역산 매각가 (토지 지불 가능가 · Opportunity IRR ' + c1(q.vaIrr) + '% 기준)</span></div>' +
      '<div class="exhsumc"><b>' + (perPy != null ? comma(perPy) : '—') + '만원</b><span>⑧ 대지 평당 금액</span></div>' +
      '<div class="exhsumc"><b>' + c1(dev.value) + '억</b><span>⑥ 개발 후 가치 (Exit Cap ' + c2(dev.cap) + '%)</span></div>' +
      '<div class="exhsumc"><b>' + c1(dev.exitNet) + '억</b><span>⑥ 매각대금 (매각 부대비용 ' + c1(q.exitCostPct) + '% 차감)</span></div>' +
      '<div class="exhsumc"><b>' + c1(dev.totalMax) + '억</b><span>⑤ 총사업비 상한 (매각대금 ÷ w)</span></div>' +
      '<div class="exhsumc"><b>' + n4(dev.w) + '</b><span>⑦ 가중계수 w (LTV ' + c1(q.ltv) + '% · 금리 ' + c1(q.rate) + '%)</span></div>' +
      '</div>';
    /* ⓪ 초기 가정 */
    h += '<div class="exhsec-t">⓪ 초기 가정 (이니셜)</div><div class="exhgrid">';
    if (isGD) {
      h += dG('대지면적', comma(b.py) + '평', esc(String(b.parcels || '')) + '필지 · ' + esc(String(b.cluster || '')));
      h += dG('용도지역 · 허용 용적률', esc(String((x.far && x.far.f && x.far.f.zone) || b.zone || '')) + ' · 기준 ' + comma(x.far.base) + '% / 허용 ' + comma(x.far.allow) + '% / 최대 ' + comma(x.far.max) + '%', esc(String((x.far.f && x.far.f.du) || '지구단위 미해당')) + ' · 적용 ' + comma(x.far.used) + '% (' + esc(farModeLabel(x.far.mode)) + ')');
    } else {
      h += dG('대지면적', landPy ? comma(landPy) + '평' : '미확인', '공개 자료 원문');
      h += dG('현황 연면적', comma(gfa) + '평', x.govFar ? '허용 용적률 기준 재건축 규모(현황과 큰 값)' : '현황과 동일 규모 재건축 가정');
    }
    h += dG('산출 연면적', comma(gfa) + '평', isGD ? '대지 × 적용 용적률 ' + comma(x.far.used) + '% · 임대면적 100%' : '임대면적 100%');
    h += dG(isGD ? '시장 임대료 (신축 prime)' : '시장 임대료', comma(dev.rentMkt) + '원/평·월', esc(String(dev.regionLabel || '')) + ' ' + esc(String(dev.sizeClass || '')) + (dev.nocWon ? ' · NOC ' + comma(dev.nocWon) + '원/전용평·월' : '') + ' · 시장 가정');
    if (isGD && dev.dClassRent) h += dG('신축 prime 밴드', comma(dev.dClassRent) + '~' + comma(dev.mClassRent) + '원/평·월', esc(String(dev.regionLabel || '')) + ' 대형·초대형 · NOC ' + comma(dev.dClassNoc) + '~' + comma(dev.mClassNoc) + ' · 공실 ' + c1(dev.mClassVac) + '~' + c1(dev.dClassVac) + '%');
    h += dG('임대료 상향률', (q.uplift > 0 ? '+' : '') + c1(q.uplift) + '%' + mod('uplift'), '기본 0% (시장 임대료 그대로)');
    h += dG('공실률 (시장)', c1(dev.vacMkt) + '%', 'RSquare 26.3Q ' + esc(String(dev.regionLabel || '')) + (isGD && dev.sizeClass ? ' ' + esc(String(dev.sizeClass)) : ''));
    h += dG('공실 해소', (q.vacancy > 0 ? '−' : (q.vacancy < 0 ? '+' : '')) + c1(Math.abs(q.vacancy)) + '%p' + mod('vacancy'), '적용 공실 ' + c1(dev.vac) + '%');
    h += dG('순 OPEX', c1(q.opexPct) + '%' + mod('opexPct'), '오피스 순 OPEX (잣대 v2 동일)');
    h += dG('NOI 성장률', (dev.gdGrowthAdj ? '+' + c1(dev.growth) : c1(q.growth)) + '%/년' + mod('growth'), dev.gdGrowthAdj ? ('Project GD 신축 오피스 시나리오 +' + c1(dev.gdGrowthAdj) + '%/년 (2026-12-24 사용자 지시 — 시장 실측 아님) + 보정 ' + (q.growth ? (q.growth > 0 ? '+' : '') + c1(q.growth) + '%/년' : '0%') + ' · 공사기간 T' + dev.T + '년 반영') : ('공사기간 T' + dev.T + '년 반영 · 기본 0%'));
    h += dG('공사비 단가', comma(q.constrPerPy) + '만원/평' + mod('constrPerPy'), 'CapEx · 범CM 2026.02 업무시설 일반형 상한');
    h += dG('설계·감리', c1(q.designPct) + '%' + mod('designPct'), '공사비 × 비율');
    h += dG('Exit Cap 기준', c2(dev.capBase) + '%', esc(String(dev.capBasis || '권역 기준 Cap')) + (dev.capAdj ? ' · 전역 보정 ' + c1(dev.capAdj) + '%p' : ''));
    h += dG('Exit Cap 변동', (q.exitCap > 0 ? '+' : '') + c1(q.exitCap) + '%p' + mod('exitCap'), '기본 0%p');
    if (dev.gdCapAdj) h += dG('GD 신축 프리미엄 보정', (dev.gdCapAdj > 0 ? '+' : '−') + c1(Math.abs(dev.gdCapAdj)) + '%p', 'Project GD 신축 오피스 한정 · 2026-12-24 사용자 지시 시나리오(신축 준공 시점 반영 — 시장 실측 아님) · 호텔 Exit Cap 5.0% 불변');
    h += dG('Exit Cap 최종', c2(dev.cap) + '%', 'Exit NOI ÷ ' + c2(dev.cap) + '%');
    h += dG('취득 부대비용', c1(q.acqPct) + '%' + mod('acqPct'), '토지가 × ' + c1(q.acqPct) + '%');
    h += dG('매각 부대비용', c1(q.exitCostPct) + '%' + mod('exitCostPct'), '개발 후 가치 × ' + c1(q.exitCostPct) + '%');
    h += dG('공사·보유기간 (T)', dev.T + '년' + mod('devYears'), '인허가·설계 1년 + 공사 2년 가정 · 가중계수 지수');
    h += dG('선순위 LTV', c1(q.ltv) + '%' + mod('ltv'), '가중계수 가중치');
    h += dG('금리', c1(q.rate) + '%' + mod('rate'), '가중계수 가중치');
    h += dG('목표 Opportunity IRR', c1(q.vaIrr) + '%' + mod('vaIrr'), isGD ? ('Project GD 전용 Opportunity IRR ' + c1(GD_OPP_IRR) + '% — 개발 블라인드 15% 기준 기준(전역 밸류애드 IRR ' + c1(profNow().vaIrr) + '%와 분리)') : '역산 매각가를 맞추는 기준 (밸류애드 IRR)');
    h += '</div>';
    /* ①~⑧ 단계 */
    var selfEq = (1 - q.ltv / 100) * Math.pow(1 + q.vaIrr / 100, dev.T);
    var debtEq = (q.ltv / 100) * Math.pow(1 + q.rate / 100, dev.T);
    h += '<div class="scorewrap"><table class="anat exhct"><thead><tr><th>단계</th><th>계산 · 수식</th><th class="num">값</th></tr></thead><tbody>';
    h += dRow('① 연면적', isGD ? ('대지면적 ' + comma(b.py) + '평 × 적용 용적률 ' + comma(x.far.used) + '% (기준 ' + comma(x.far.base) + '% → 허용 ' + comma(x.far.allow) + '% → 최대 ' + comma(x.far.max) + '%)') : ('현황 연면적 ' + comma(gfa) + '평 (허용 용적률 기준 재건축 규모)'), comma(gfa) + '평');
    h += dRow('① 표지 임대료 (상향 후)', '시장 임대료 ' + comma(dev.rentMkt) + '원/평·월 × (1 ' + (q.uplift >= 0 ? '+ ' : '− ') + c1(Math.abs(q.uplift)) + '%)', comma(Math.round(dev.rent)) + '원/평·월');
    h += dRow('① 연 임대수입 (표지)', comma(gfa) + '평 × ' + comma(Math.round(dev.rent)) + '원 × 12 ÷ 1억', c1(dev.rentAnnual) + '억');
    h += dRow('② 적용 공실률', '시장 공실 ' + c1(dev.vacMkt) + '% − 공실 해소 ' + c1(q.vacancy) + '%p', c1(dev.vac) + '%');
    h += dRow('② 공실 반영 유효임대수입', '연 임대수입 ' + c1(dev.rentAnnual) + '억 × (1 − ' + c1(dev.vac) + '%)', c1(dev.income1) + '억');
    h += dRow('③ 순 OPEX', '유효임대수입 ' + c1(dev.income1) + '억 × 순 OPEX ' + c1(q.opexPct) + '%', c1(dev.income1 - dev.noi) + '억');
    h += dRow('③ 안정화 NOI 1년차', '유효임대수입 ' + c1(dev.income1) + '억 × (1 − ' + c1(q.opexPct) + '%)', c1(dev.noi) + '억');
    h += dRow('③ 성장 → Exit NOI', 'NOI ' + c1(dev.noi) + '억 × (1 + ' + c1(dev.growth) + '%)^' + dev.T + '년' + (dev.gdGrowthAdj ? ' (GD 신축 시나리오 +' + c1(dev.gdGrowthAdj) + '%/년 포함 · 사용자 지시)' : ''), c1(dev.exitNoi) + '억');
    h += dRow('④ 공사비', '연면적 ' + comma(gfa) + '평 × ' + comma(q.constrPerPy) + '만원/평 ÷ 10,000', c1(dev.constr) + '억');
    h += dRow('④ 설계·감리', '공사비 ' + c1(dev.constr) + '억 × ' + c1(q.designPct) + '%', c1(dev.design) + '억');
    h += dRow('④ 공사비 합계', '공사비 ' + c1(dev.constr) + '억 + 설계·감리 ' + c1(dev.design) + '억', c1(dev.C) + '억');
    h += dRow('⑤ Exit Cap', '권역 기준 ' + c2(dev.capBase) + '% + 전역 보정 ' + (dev.capAdj ? '+' : '') + c1(dev.capAdj) + '%p' + (dev.gdCapAdj ? ' + GD 신축 보정 ' + (dev.gdCapAdj > 0 ? '+' : '−') + c1(Math.abs(dev.gdCapAdj)) + '%p(사용자 지시 시나리오)' : '') + ' + 변동 ' + (q.exitCap ? (q.exitCap > 0 ? '+' : '') + c1(q.exitCap) + '%p' : '0%p'), c2(dev.cap) + '%');
    h += dRow('⑥ 개발 후 가치 (Exit 매각가치)', 'Exit NOI ' + c1(dev.exitNoi) + '억 ÷ Exit Cap ' + c2(dev.cap) + '%', c1(dev.value) + '억');
    h += dRow('⑥ 매각대금', '개발 후 가치 ' + c1(dev.value) + '억 × (1 − 매각 부대비용 ' + c1(q.exitCostPct) + '%)', c1(dev.exitNet) + '억');
    h += '<tr class="exhsec"><th colspan="3">⑦ 자본조달 · 금리 — 가중계수로 Opportunity IRR ' + c1(q.vaIrr) + '%가 되는 총사업비 상한을 역산</th></tr>';
    h += dRow('⑦-1 자기자본 비중', '1 − LTV ' + c1(q.ltv) + '%', c1(100 - q.ltv) + '%');
    h += dRow('⑦-2 차입 비중', 'LTV ' + c1(q.ltv) + '%', c1(q.ltv) + '%');
    h += dRow('⑦-3 자기자본 회수계수', '(1 + Opportunity IRR ' + c1(q.vaIrr) + '%)^' + dev.T + '년', '×' + n4(selfEq));
    h += dRow('⑦-4 차입 회수계수', '(1 + 금리 ' + c1(q.rate) + '%)^' + dev.T + '년', '×' + n4(debtEq));
    h += dRow('⑦-5 가중계수 w', '(1 − LTV)(1 + Opportunity IRR)^T + LTV(1 + 금리)^T', n4(dev.w));
    h += dRow('⑦-6 총사업비 상한', '매각대금 ' + c1(dev.exitNet) + '억 ÷ 가중계수 w ' + n4(dev.w), c1(dev.totalMax) + '억');
    h += dRow('⑦-7 공사비·설계 차감', '총사업비 상한 ' + c1(dev.totalMax) + '억 − 공사비·설계 ' + c1(dev.C) + '억', c1(dev.landL) + '억');
    h += dRow('⑦-8 취득 부대비용 차감', '토지가 ' + c1(dev.landL) + '억 ÷ (1 + 취득 부대비용 ' + c1(q.acqPct) + '%) → 부대비용 ' + c1(dev.acqAmt) + '억', c1(dev.price) + '억');
    h += '<tr class="exhsec"><th colspan="3">⑧ 역산 결과</th></tr>';
    h += dRow('⑧ 역산 매각가 (토지 지불 가능가)', '총사업비 상한 − 공사비·설계 − 취득 부대비용 → Opportunity IRR ' + c1(q.vaIrr) + '%가 되는 최대 토지 지불 가능가', c1(dev.price) + '억');
    h += dRow('⑧ 대지 평당 금액', landPy ? (c1(dev.price) + '억 × 10,000 ÷ ' + comma(landPy) + '평') : '대지면적 미확인', perPy != null ? comma(perPy) + '만원/평' : '—');
    h += dRow('⑧ 연면적 평당 금액', c1(dev.price) + '억 × 10,000 ÷ ' + comma(gfa) + '평', perGfa != null ? comma(perGfa) + '만원/평' : '—');
    h += dRow('⑧ Opportunity IRR 검증', '매각대금 ' + c1(dev.exitNet) + '억 ÷ 총사업비 상한 ' + c1(dev.totalMax) + '억 = w ' + n4(dev.w) + ' → 목표 Opportunity IRR 성립', c1(q.vaIrr) + '%');
    h += '</tbody></table></div>';
    h += interimHTML(dev);
    h += '<p class="exhfoot">모든 숫자는 위 가정(개발 잔여법 상수 · 보정값)과 기존 개발 잔여법 계산에서 그대로 가져옵니다 · 결과를 거꾸로 맞추지 않습니다.' + (dev.gdGrowthAdj ? ' Project GD 신축 오피스에는 시나리오 보정(NOI 성장 +' + c1(dev.gdGrowthAdj) + '%/년 · Exit Cap ' + (dev.gdCapAdj > 0 ? '+' : '−') + c1(Math.abs(dev.gdCapAdj)) + '%p — 2026-12-24 사용자 지시, 시장 실측 아님)이 기본 포함됩니다.' : '') + ((adjN || gAdjN) ? ' 현재 <b>보정 ' + (adjN + gAdjN) + '개</b>' + (gAdjN ? ' (전역 가정 ' + gAdjN + '개 포함)' : '') + ' 적용 중 — ↺ 기본값으로 되돌릴 수 있습니다.' : '') + '</p>';
    return h;
  }
  function devEditHTML(x, isGD) {
    var q = x.dev.q, d = devDefaults(x.adjKey);
    var sk = x.adjKey;
    var h = '<div class="exhedit" id="exdevedit-' + esc(sk) + '"' + (DEV_OPEN[x.key] ? '' : ' hidden') + '>';
    h += '<div class="exhedit-t">✏️ 가정 수정 — 숫자를 바꾸면 이 ' + (isGD ? '블록' : '물건') + '의 개발(신축·재건축) 잔여법 계산(토지 지불 가능가·대지 평당·개발 후 가치·가중계수)이 바로 다시 계산됩니다. 보정값은 이 브라우저에 물건별로 저장(' + esc(DADJ_PREFIX + sk) + ')되고 개발 잔여법 산정에만 씁니다. 전역 가정(LTV · 금리 · Exit Cap 기준/보정)은 역산 매각가 표의 ✏️ 가정 수정에서 바꾸며, 여기서 물건별로 보정한 값이 전역 값보다 우선합니다.' + (isGD ? ' Project GD 는 전역 밸류애드 IRR 12%와 분리된 전용 Opportunity IRR 15.0%를 기본으로 씁니다.' : ' 목표 수익률은 전역 밸류애드 IRR을 따릅니다.') + '</div>';
    dadjFieldDefs().forEach(function (grp) {
      h += '<div class="exhfg"><h5>' + esc(grp.g) + '</h5><div class="exhgrid2">';
      grp.items.forEach(function (f) {
        var v = q[f.k];
        var isMod = Math.abs(Number(v) - Number(d[f.k])) > 1e-9;
        h += '<label class="exhf' + (isMod ? ' mod' : '') + '"><span>' + esc(f.l) + ' <em>보정</em></span>' +
          '<b><input type="number" inputmode="decimal" data-dadj="' + esc(sk + '|' + f.k) + '" value="' + esc(v) + '" step="' + f.step + '" min="' + f.min + '" max="' + f.max + '"> ' + esc(f.u) + '</b></label>';
      });
      h += '</div></div>';
    });
    h += '<div class="exhbtns"><button type="button" class="exhbtn exhreset" data-dadj-reset="' + esc(x.key) + '">↺ 기본값으로</button>' +
      '<span class="exhnote">기본값 = 개발 잔여법 상수 (공사비 ' + comma(d.constrPerPy) + '만원/평 · 설계·감리 ' + c1(d.designPct) + '% · 순 OPEX ' + c1(d.opexPct) + '% · 취득 부대비 ' + c1(d.acqPct) + '% · 매각 부대비 ' + c1(d.exitCostPct) + '% · 공사기간 ' + d.devYears + '년 · 성장률 0% · 임대료 상향 0% · 공실 해소 0%p · Exit Cap 변동 0%p)' + (isGD ? ' — Project GD 신축 오피스는 여기에 시나리오 보정(NOI 성장 +' + c1(GD_GROWTH_ADJ) + '%/년 · Exit Cap ' + GD_CAP_ADJ + '%p)이 자동 포함' : '') + ' · 목표 Opportunity IRR ' + c1(d.vaIrr) + '%' + (isGD ? '(GD 전용)' : '(밸류애드)') + ' · 전역 가정(LTV ' + c1(adjNow().ltv) + '% · 금리 ' + c1(adjNow().rate) + '%) 포함 · 되돌리면 저장된 물건별 보정값을 지웁니다.</span></div>';
    h += '</div>';
    return h;
  }
  function devPanelHTML(x, isGD) {
    if (!isAdm()) return '';
    var dev = x.dev;
    if (!dev || !dev.ok) return devStepsHTML(x, dev, isGD ? x.gfa : (x.floor ? x.floor.py : null));
    var sk = x.adjKey;
    return '<div class="excfbox exhbox" id="exdev-' + esc(sk) + '">' +
      '<div class="exhbody" id="exdevbody-' + esc(sk) + '">' + devPanelBodyHTML(x, isGD) + '</div>' +
      devEditHTML(x, isGD) + '</div>';
  }
  /* 보정값을 바꾸면 이 물건의 행(순위·지불가능가)과 계산 과정만 다시 그립니다(입력 포커스 유지). */
  function refreshDev(key, fromInput) {
    var isGD = key.indexOf('gd|') === 0;
    var rows = isGD ? gdRows() : govRows();
    var idx = -1, x = null;
    for (var i = 0; i < rows.length; i++) if (rows[i].key === key) { idx = i; x = rows[i]; break; }
    if (!x) return;
    var tr = document.querySelector('tr[data-gdgov-row="' + key + '"]');
    if (tr) {
      var tmp = document.createElement('div');
      tmp.innerHTML = '<table><tbody>' + (isGD ? gdRowHTML(x, idx + 1, true) : govRowHTML(x, idx + 1, true)) + '</tbody></table>';
      var ntr = tmp.querySelector('tr');
      if (ntr && ntr.outerHTML) tr.outerHTML = ntr.outerHTML;
    }
    var sk = x.adjKey;
    if (fromInput) {
      var bd = document.getElementById('exdevbody-' + sk);
      if (bd) {
        if (x.dev && x.dev.ok) bd.innerHTML = devPanelBodyHTML(x, isGD);
        else { var bx = document.getElementById('exdev-' + sk); if (bx && bx.parentNode) bx.parentNode.removeChild(bx); }
      }
    } else {
      var dr = document.querySelector('tr[data-gdgov-detail="' + key + '"] td');
      if (dr) dr.innerHTML = isGD ? gdDetailHTML(x) : govDetailHTML(x);
    }
  }

  function gdCompsHTML() {
    var rows = GD_COMPS.slice().sort(function (a, b) { return String(b.date).localeCompare(String(a.date)); });
    var h = '<div class="scorewrap"><table class="anat excft"><thead><tr><th>계약일</th><th>사례 · 위치</th><th>구분</th><th class="num">거래금액</th><th class="num">대지 평당</th><th class="num">연면적 평당</th></tr></thead><tbody>';
    rows.forEach(function (c) {
      var land = c.landMan != null ? c.landMan : (c.landPy ? Math.round(c.eok * 10000 / c.landPy) : null);
      var gfa = c.gfaMan != null ? c.gfaMan : (c.gfaPy ? Math.round(c.eok * 10000 / c.gfaPy) : null);
      var amt = (Math.round(c.eok * 10) / 10);
      h += '<tr><td>' + esc(c.date) + '</td><th>' + esc(c.name) + '<br><span class="scoremut">' + esc(c.addr) + (c.quote ? ' · 호가(매물)' : '') + '</span></th><td>' + esc(c.kind) + '</td>' +
        '<td class="num">' + comma(amt) + '억</td>' +
        '<td class="num">' + (land != null ? '<b>' + comma(land) + '</b>만원' : '—') + '</td>' +
        '<td class="num">' + (gfa != null ? comma(gfa) + '만원' : '—') + '</td></tr>';
    });
    h += '</tbody></table></div>';
    return h;
  }
  function gdMarketHTML(x) {
    var m = x.mkt, dev = x.dev;
    if (!m || !m.medLandMan) return '';
    var band = GD_GFA_BAND;
    var h = '<div class="excfbox" style="margin-top:10px"><b>📊 실거래 시세 비교</b> <span class="exvz exvz-yes">참고 · 잔여법 미반영</span> <span class="scoremut">기준 2026-12-24 · 국토부 상업업무용 실거래 신고 · 캐마 거래사례</span>';
    h += '<div class="exhsum">' +
      dG('지불가능가 (대지 평당)', x.perPy != null ? px(Math.round(x.perPy)) : '—', '개발(신축) 잔여법 · Opportunity IRR ' + c1(dev.tgt != null ? dev.tgt : GD_OPP_IRR) + '%') +
      dG(m.dong + ' 실거래 대지 평당 중위', px(m.medLandMan), '최근 12개월 ' + (m.n || '') + '건 중위 · 국토부 실거래') +
      dG('동 중위 대비', m.perPyVsMed != null ? m.perPyVsMed + '%' : '—', '지불가능가 ÷ ' + m.dong + ' 중위') +
      dG('GBD 오피스 연면적 평당 (2025~26)', comma(band.lo) + '~' + comma(band.hi) + '만원', '사분위 · 중위 ' + comma(band.med) + '만원 · ' + band.n + '건') +
      dG('연면적 시세 참고액', m.gfaLo != null ? comma(m.gfaLo) + '~' + comma(m.gfaHi) + '억' : '—', '연면적 ' + comma(x.gfa) + '평 × 연면적 평당 사분위') +
      dG('개발 후 가치 ÷ 시세 참고(중위)', m.exitVsMed != null ? m.exitVsMed + '%' : '—', 'Exit 가치 ' + (dev.ok ? comma(dev.value) + '억' : '—') + ' ÷ ' + comma(m.gfaMed) + '억') +
      dG('최대 총사업비 ÷ 시세 참고(중위)', m.totalMaxVsMed != null ? m.totalMaxVsMed + '%' : '—', '총사업비 상한 ' + (dev.ok ? comma(dev.totalMax) + '억' : '—') + ' ÷ ' + comma(m.gfaMed) + '억') +
      '</div>';
    h += '<p class="ananote"><b>읽는 법</b> — 테헤란로 본로 초고층 거래(대지 평당 6.19~8.27억원)는 용적률 1,375~1,846% 사례이고 연면적 평당으로는 4,480~5,210만원입니다. 용적률이 다른 블록에 대지 평당가를 그대로 대면 과대하므로, 연면적 평당 실거래와 동별 대지 평당 중위를 나란히 두고 비교합니다. 시세 참고액은 준공 자산의 거래가(토지+건물)이므로 잔여법의 토지 지불가능가가 아니라 <b>개발 후 가치(Exit)·최대 총사업비</b>와 대응시켜 봅니다. 지불가능가는 목표 Opportunity IRR을 맞추는 매수자 지불 상한이며, 실거래 시세는 이를 대체하지 않고 검증용(참고 · 계산 미반영)으로만 병기합니다. 동별 최근 12개월 중위: 대치동 ' + comma(GD_DONG_MED['대치동'].landMan) + '만원/평(' + GD_DONG_MED['대치동'].n + '건) · 삼성동 ' + comma(GD_DONG_MED['삼성동'].landMan) + '만원/평(' + GD_DONG_MED['삼성동'].n + '건).</p>';
    h += gdCompsHTML();
    h += '<p class="kv-note">출처: ' + esc(band.src) + ' · 동별 중위 ' + esc(GD_DONG_MED['대치동'].src) + ' / ' + esc(GD_DONG_MED['삼성동'].src) + ' · 개별 사례 국토부 실거래 신고(2026-12-10 · 2026-12-21 조회) 및 캐마 거래사례 집계.</p>';
    h += '</div>';
    return h;
  }

  function farTableHTML(x) {
    var f = x.far, o = f.f || {};
    var pyM2 = x.py * PY_M2;
    var min1k = pyM2 >= 1000 ? '충족 (대지 ' + comma(pyM2) + '㎡ ≥ 1,000㎡ → 계수 1.0)' : (pyM2 >= 500 ? '미충족 (500~1,000㎡ → 계수 0.95)' : '미충족 (500㎡ 미만 → 계수 0.9)');
    var gfaM2 = x.gfa ? x.gfa * PY_M2 : 0;
    var min5k = gfaM2 >= 5000 ? '충족 (연면적 ' + comma(gfaM2) + '㎡ ≥ 5,000㎡ — 공개공지 설치 의무)' : '미충족 (연면적 ' + comma(gfaM2) + '㎡ < 5,000㎡ — 공개공지 의무 아님)';
    var rooms = x.hotel.ok ? x.hotel.dev.rooms : (x.hotel.gfa ? Math.max(1, Math.round(x.hotel.gfa / 17.6)) : null);
    var min30 = rooms != null ? (rooms >= 30 ? '충족 (' + rooms + '실 ≥ 30실)' : '미충족 (' + rooms + '실 < 30실 — 관광호텔업 등록 요건 미달)') : '—';
    var h = '<div class="scorewrap"><table class="anat excft"><thead><tr><th>용적률 기준</th><th class="num">용적률</th><th class="num">연면적</th><th>근거 · 조건</th></tr></thead><tbody>' +
      '<tr><th>기준 (현행 고시·조례 기준용적률)</th><td class="num">' + comma(f.base) + '%</td><td class="num">' + comma(x.gfaBase) + '평</td><td>' + esc(o.zone || '') + ' · ' + esc(o.du || '') + '</td></tr>' +
      '<tr><th>허용 (현행 고시 허용용적률)</th><td class="num">' + comma(f.allow) + '%</td><td class="num">' + comma(f.allow ? Math.round(x.py * f.allow / 100 * 10) / 10 : 0) + '평</td><td>' + esc(o.basis || '') + '</td></tr>' +
      '<tr><th><b>최대 (허용 + 인센티브)</b></th><td class="num"><b>' + comma(f.max) + '%</b></td><td class="num"><b>' + comma(x.gfaMax) + '평</b></td><td>' + esc(o.maxBasis || '') + '</td></tr>' +
      '<tr><th>호텔 컨버전 최대</th><td class="num">' + comma(o.hotel || f.allow) + '%</td><td class="num">' + comma(x.hotel.gfa) + '평</td><td>' + esc(o.hotelBasis || '') + '</td></tr>' +
      '</tbody></table></div>' +
      '<p class="ananote"><b>적용 중:</b> ' + esc(farModeLabel(f.mode)) + ' — 기준 ' + comma(f.base) + '% / 허용 ' + comma(f.allow) + '% / 최대 ' + comma(f.max) + '% 중 <b>' + comma(f.used) + '%</b> 적용(호텔 ' + comma(f.hotel) + '%). ' +
      '<b>특례·완화 최소 요건 충족 여부</b> — ① 관광숙박 용적률 완화 대지면적 기준: ' + esc(min1k) + ' ② 공개공지 설치(건축법 시행령 §27조의2①1호, 업무·숙박 바닥면적 5,000㎡ 이상): ' + esc(min5k) + ' ③ 관광호텔업 등록 객실 30실 이상(관광진흥법 시행령 별표1): ' + esc(min30) + '. ' +
      '용도지역 상향(중심상업 전환)·미고시 지구단위 상향·특별계획구역 지정은 평가에서 제외(2026-12-24 지시). 공공시설 기부채납 인센티브는 조건·비율에 따라 달라 별도 협상 사항으로 보았습니다.</p>';
    return h;
  }
  function hbuTableHTML(x) {
    var d = x.dev, h = x.hotel, hd = h.dev;
    var t = '<div class="scorewrap"><table class="anat excft"><thead><tr><th>용도 대안 (HBU 비교)</th><th class="num">적용 용적률</th><th class="num">연면적</th><th class="num">개발 후 가치</th><th class="num">토지 지불가능가</th><th class="num">대지 평당</th><th>판정</th></tr></thead><tbody>';
    t += '<tr><th>① 오피스 신축 (신축 prime ' + esc(String(d.primeLabel || '')) + ' · Exit Cap ' + c2(d.cap) + '%)</th><td class="num">' + comma(x.far.used) + '%</td><td class="num">' + comma(x.gfa) + '평</td><td class="num">' + (d.ok ? c1(d.value) + '억' : '—') + '</td><td class="num">' + (d.ok ? '<b>' + comma(d.price) + '억</b>' : '—') + '</td><td class="num">' + (d.ok ? comma(Math.round(d.price * 10000 / x.py)) + '만원' : '—') + '</td><td>' + (x.hbuUse === 'office' ? '<b>HBU</b>' : '') + '</td></tr>';
    t += '<tr><th>② 호텔 컨버전 (4성급 ADR 모델 · Exit Cap 5.0%)</th><td class="num">' + comma(x.far.hotel) + '%</td><td class="num">' + comma(h.gfa) + '평' + (hd.rooms ? ' · ' + comma(hd.rooms) + '실' : '') + '</td><td class="num">' + (h.ok ? c1(hd.value) + '억' : '—') + '</td><td class="num">' + (h.ok ? '<b>' + comma(h.price) + '억</b>' : '—') + '</td><td class="num">' + (h.ok ? comma(Math.round(h.price * 10000 / x.py)) + '만원' : '—') + '</td><td>' + (x.hbuUse === 'hotel' ? '<b>HBU</b>' : (h.ok && !h.feasible ? '배제 — 30실 미달' : '')) + '</td></tr>';
    t += '</tbody></table></div>';
    t += '<p class="ananote"><b>HBU 논리</b> — 같은 대지·허용 용적률 범위 안에서 ① 오피스 신축(신축 prime ' + esc(String(d.primeLabel || '')) + ' 명목 ' + comma(d.rentMkt) + '원/평·월 · 공실 ' + c1(d.vacMkt) + '% · 순 OPEX ' + A.opexPct + '% · NOI 성장 +' + c1(d.growth) + '%/년 · Exit Cap ' + c2(d.cap) + '%' + (d.gdCapAdj ? '(권역 기준 ' + c2(d.capBase) + ' + GD 신축 프리미엄 보정 ' + (d.gdCapAdj > 0 ? '+' : '−') + c1(Math.abs(d.gdCapAdj)) + '%p — 2026-12-24 사용자 지시 시나리오, 시장 실측 아님)' : '') + ' · 공사비 ' + comma(A.constrPerPy) + '만원/평)과 ② 4성급 호텔(ADR 220,000원 · OCC 85% · 객실 1실당 17.6평 · 객실 매출 비중 77% · GOP 35% − 건물주 부담 5% · Exit Cap 5.0% · 공사비 801만원/평)의 토지 지불가능가를 나란히 계산해 높은 쪽을 HBU로 표시합니다. 수요·임대료·Exit Cap이 용도별로 달라 용적률이 높아도 가치가 낮으면 호텔이 밀립니다. 결과를 거꾸로 맞추지 않고 가정 그대로 산출합니다. 호텔 Exit Cap 5.0%는 이번 조정과 별개로 그대로 두었습니다.</p>';
    return t;
  }

  function gdDetailHTML(x) {
    var b = x.b, dev = x.dev;
    var h = '<div class="gdgov-det exvzbox"><b>🏗️ ' + esc(b.no + '. ' + b.name) + ' — 개발(신축) 검토</b> ' +
      '<span class="exvz ' + (dev.ok ? 'exvz-ok' : 'exvz-yes') + '">' + (dev.ok ? '역산 산출' : '산출 불가') + '</span>';
    h += '<table class="anat exvzt"><tbody>' +
      kv('주소', esc(b.address) + ' ' + regBadge(x.reg)) +
      kv('대지면적', comma(b.py) + '평 (' + esc(b.areaM2 || '') + ') · ' + esc(b.parcels) + '필지 · ' + esc(b.cluster)) +
      kv('용도지역', esc((x.far.f && x.far.f.zone) || b.zone) + ' · ' + esc((x.far.f && x.far.f.du) || '지구단위계획구역 미해당') + (x.zm ? ' · 건폐율 ' + x.zm.bcr + '%' : '')) +
      kv('산출 연면적', x.gfa ? comma(x.gfa) + '평 (대지 ' + comma(b.py) + '평 × 적용 용적률 ' + comma(x.far.used) + '%)' : '—') +
      kv('현황', esc(b.status || '미기재')) +
      '</tbody></table>';
    h += farTableHTML(x);
    h += hbuTableHTML(x);
    /* 2026-12-24 지시 — "이건 개발로 봐야 되는데." Project GD 는 개발(신축) 밸류애드로만 봅니다
       (Core/Core+ 행·역산가 없음). 관리자에게는 호텔 패널과 같은 형식의 「📐 개발(신축) 계산 과정 + ✏️ 가정 수정」. */
    if (isAdm()) h += devPanelHTML(x, true);
    else h += devStepsHTML(x, dev, x.gfa);
    h += gdMarketHTML(x);
    h += '<p class="kv-note">가정: ' + esc(A.constrSrc) + ' · 설계·감리 ' + A.designPct + '% · 취득 부대비 ' + A.acqPct + '% · 매각 부대비 ' + A.exitCostPct + '% · 공사기간 ' + A.devYears + '년 · LTV ' + c1(adjNow().ltv) + '% · 금리 ' + c1(adjNow().rate) + '% · 목표 Opportunity IRR ' + c1(GD_OPP_IRR) + '% (Project GD 전용 — 개발 블라인드 15% 기준 기준 · 전역 밸류애드 IRR ' + c1(profNow().vaIrr) + '%와 분리 · ✏️ 가정 수정이 관리자에게 적용되면 이 값도 함께 바뀝니다).</p>';
    h += '</div>';
    return h;
  }

  function govDetailHTML(x) {
    var r = x.r;
    var h = '<div class="gdgov-det exvzbox"><b>🏢 ' + esc(r.org) + ' · ' + esc(r.building) + ' — 실물·개발 검토</b> ' +
      '<span class="exvz ' + (x.appPrice != null ? 'exvz-ok' : 'exvz-yes') + '">' + (x.appPrice != null ? '역산 산출' : '입력 없음') + '</span>';
    h += '<table class="anat exvzt"><tbody>' +
      kv('주소', esc(r.address || '미확인') + (r.jibun && r.jibun !== '미확인' ? ' (' + esc(r.jibun) + ')' : '') + ' ' + regBadge(x.reg)) +
      kv('구분 · 단계', esc(r.category || '—') + ' · ' + esc(r.stage || '미확인') + (r.timing ? ' · ' + esc(r.timing) : '') + ' · 등급 ' + esc(r.grade || '미확인')) +
      kv('대지면적', x.site ? comma(x.site.py) + '평 — 원문 "' + esc(x.site.raw) + '"' : '미확인') +
      kv('연면적', x.floor ? comma(x.floor.py) + '평 — 원문 "' + esc(x.floor.raw) + '"' : '미확인') +
      kv('소유 · 처분', esc(r.tenure || '미확인') + ' · ' + esc(r.dest || '미확인')) +
      kv('실물 Core/Core+', x.corePrice != null ? '<b>' + comma(x.corePrice) + '억</b> (' + px(Math.round(x.corePrice * 10000 / x.floor.py)) + '/평 · 시장 임대료·공실 가정 · Core/Core+ IRR ' + c1(profNow().coreIrr) + '% · CoC ' + c1(profNow().coreCoc) + '% 보수 · 보유 ' + adjNow().hold + '년)' : esc((x.core && x.core.reason) || '산출 불가')) +
      kv('개발(재건축) 역산', x.dev.ok ? '<b>' + comma(x.dev.price) + '억</b>' + (x.site && x.site.py > 0 ? ' (' + px(Math.round(x.dev.price * 10000 / x.site.py)) + '/대지평)' : '') + ' — 현황 연면적 ' + comma(x.floor.py) + '평 동일 규모 재건축 가정(용도지역 필드가 없어 법정 상한 용적률은 미적용)' : esc((x.dev && x.dev.reason) || '산출 불가')) +
      (r.areaNote ? kv('면적 비고', esc(r.areaNote)) : '') +
      (r.note ? kv('비고', esc(r.note)) : '') +
      '</tbody></table>';
    if (isAdm()) h += devPanelHTML(x, false);
    else h += devStepsHTML(x, x.dev, x.floor ? x.floor.py : null);
    var subs = r.sub_assets || [];
    if (subs.length) {
      h += '<div class="scorewrap"><table class="anat excft"><thead><tr><th>하위 보유·개발 부동산</th><th>면적</th><th>상태</th><th>금액·비고</th></tr></thead><tbody>' +
        subs.map(function (s) {
          return '<tr><th>' + esc(s.name || '') + (s.address ? '<br><span class="scoremut">' + esc(s.address) + '</span>' : '') + '</th><td>' + esc(s.area || '미확인') + '</td><td>' + esc(s.status || '') + '</td><td>' + esc([s.deal_type, s.amount, s.note].filter(Boolean).join(' · ')) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    if (r.sources && r.sources.length) {
      h += '<p class="kv-note">출처: ' + r.sources.map(function (s) {
        return s.url ? '<a class="lnk" href="' + esc(s.url) + '" target="_blank" rel="noopener">' + esc(s.name || s.url) + '</a>' + (s.date ? ' (' + esc(s.date) + ')' : '') : esc(s.name || '');
      }).join(' · ') + '</p>';
    }
    h += '</div>';
    return h;
  }

  /* ── 요약 타일 ──────────────────────────────────────────────────────── */
  function tile(n, l) { return '<div class="exsumc"><b>' + n + '</b><span>' + l + '</span></div>'; }

  /* ── 메인 블록 ──────────────────────────────────────────────────────── */
  function blockHTML(sec) {
    ensureCache();
    var isGD = (sec === GD_TAB || sec === 'GD');
    var rows = isGD ? gdRows() : govRows();
    var adm = isAdm();
    var prof = profNow(), adj = adjNow();
    var tabs = (exMod() && exMod().sectorTabsHTML) ? exMod().sectorTabsHTML() : '';
    var headTxt = isGD ? ('<b>Project GD</b> ' + rows.length + '블록') : ('<b>종전부동산</b> ' + rows.length + '건');
    var h = '<div class="block scorerank exitrank gdgovrank" id="exitRankAll">' +
      '<h2>📈 역산 매각가 · 매도인 에쿼티 IRR 우선순위 — ' + headTxt + ' <span>' +
      (isGD ? ('허용(최대) 용적률 · HBU(오피스 신축 vs 호텔 컨버전) · Opportunity IRR ' + c1(GD_OPP_IRR) + '% · LTV ' + c1(adj.ltv) + '% · 금리 ' + c1(adj.rate) + '% · 우선 매각 1차 → 일반 → 영동대로권')
            : ('실물 Core/Core+ + 개발(재건축) 잔여법 · VA IRR ' + c1(prof.vaIrr) + '% · 적용 매각가 높은 순 · 매입원본 미확인')) +
      '</span></h2>' + tabs;

    if (isGD) {
      if (gdAdvLine()) h += '<p class="kv-note gdgov-adv"><b>자문·진행</b> — ' + esc(gdAdvLine()) + '</p>';
      var nDev = 0; rows.forEach(function (x) { if (x.dev.ok) nDev++; });
      var totPy = 0, totHbu = 0, totOffice = 0, totCur = 0, prioN = 0, prioPy = 0, prioHbu = 0, prioCur = 0;
      rows.forEach(function (x) {
        totPy += num(x.py); if (x.appPrice != null) totHbu += x.appPrice; if (x.dev.ok) totOffice += x.dev.price;
        if (x.basePrice != null) totCur += x.basePrice;
        if (x.prio) { prioN++; prioPy += num(x.py); if (x.appPrice != null) prioHbu += x.appPrice; if (x.basePrice != null) prioCur += x.basePrice; }
      });
      h += '<div class="exsum">' + tile(rows.length, '대상 블록') + tile(comma(totPy), '대지면적 합계(평)') +
        tile(nDev, '개발(신축) 역산 산출') +
        tile(prioN, '우선 매각 1차(파랑)') +
        tile(eokManTxt(prioHbu * 10000), '우선 1차 5개 HBU 합계(억)') +
        tile(eokManTxt(totHbu * 10000), '18블록 HBU 합계(억)') +
        tile(eokManTxt(totCur * 10000), '18블록 현행(기준 용적률) 합계(억)') +
        tile((totCur > 0 ? '+' + Math.round((totHbu / totCur - 1) * 100) : '—') + '%', '현행 대비 증감률') + '</div>';
      var pm = primeMode();
      var fm = farMode();
      var pmOpts = [['M', '초대형 160,000 · NOC 419,000 · 공실 0.6%'], ['D', '대형 123,000 · NOC 342,000 · 공실 1.4%'], ['A', '평균 141,500 · NOC 380,500 · 공실 1.0%']].map(function (o) {
        return '<option value="' + o[0] + '"' + (pm === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('');
      var fmOpts = [['max', '최대 — 허용+인센티브'], ['allow', '허용 — 고시 허용용적률'], ['base', '기준 — 기준용적률']].map(function (o) {
        return '<option value="' + o[0] + '"' + (fm === o[0] ? ' selected' : '') + '>' + esc(o[1]) + '</option>';
      }).join('');
      h += '<div class="exctl"><span class="exlegend">Project GD 18블록(강남 대치동·삼성동 · 44필지 · 대지 8,538.7평)은 임대 중인 자산이 아니라 <b>개발(신축) 과정</b> 기준으로 토지 지불 가능가(역산 매각가)를 산출했습니다. <b>용적률은 현행 고시·조례로 이미 적용 가능한 허용 용적률 + 인센티브 최대</b> 기준이며(현재 <b>' + esc(farModeLabel(fm)) + '</b>), 용도지역 상향·미고시 지구단위 상향·특별계획구역 지정은 넣지 않았습니다. 블록별로 <b>① 오피스 신축 ② 4성급 호텔 컨버전(HBU)</b>의 토지 지불가능가를 비교해 높은 쪽을 표시합니다. <b>파란 행 = 우선 매각 1차 5개 블록</b>(대치동 889 일대·889-33·40 · 삼성동 77-2·144-2·143-5), <b>회색 행 = 영동대로권 후순위</b>입니다. <b>신축 prime 임대료 기준</b>: GBD ' + esc(primeModeLabel(pm)) + ' — ' + (pm === 'D' ? '명목 123,000원/평·월 · NOC 342,000 · 공실 1.4%' : (pm === 'A' ? '명목 141,500원/평·월 · NOC 380,500 · 공실 1.0%' : '명목 160,000원/평·월 · NOC 419,000 · 공실 0.6%')) + '. 블록 이름을 누르면 용적률 근거·HBU 비교·산출 단계가 펼쳐집니다.</span>' +
        (adm ? '<label class="exlegend" style="margin-left:10px">임대료 기준 <select data-gdprime="1" aria-label="신축 prime 임대료 기준">' + pmOpts + '</select></label>' : '') +
        (adm ? '<label class="exlegend" style="margin-left:10px">용적률 기준 <select data-gdfar="1" aria-label="용적률 기준">' + fmOpts + '</select></label>' : '') + '</div>';
      h += '<div class="scorewrap exitwrap"><table class="anat scoret exitt"><thead><tr>' +
        '<th>순위<br><span class="exthsub">우선 1차 → 평당 HBU 순</span></th><th>물건</th><th class="num">매도인 매입원본<br>(부대비용 포함)</th>' +
        '<th class="num">개발(신축) 잔여법 · 토지 지불가능가 · HBU<br>(최대 용적률 · 오피스/호텔 중 높은 쪽 · Opportunity IRR ' + c1(GD_OPP_IRR) + '% 기준)</th>' +
        '<th>적용 전략</th><th class="num">매도인 에쿼티 IRR<br>(매입원본 → 매각가 · 레버드)</th><th>상태 · 실거래</th></tr></thead><tbody>' +
        rows.map(function (x, i) { return gdRowHTML(x, i + 1); }).join('') + '</tbody></table></div>';
      h += '<p class="ananote"><b>읽는 법</b> — Project GD 는 <b>개발(신축) 잔여법</b> 기준입니다. 연면적 = 대지면적 × <b>허용(최대) 용적률</b> — 2026-12-24 블록별 필지 전수 조회로 현행 고시·조례의 기준·허용·상한을 확인했습니다(테헤란로 지구단위계획 서울특별시고시 제2025-263호: 기준 800% · 허용 880% · 상한 1,040%(허용 880 + 법적용적률 800×20% 공개공지 완화) / 관광숙박 특화 서울특별시고시 제2026-87호: 호텔 상한 1,040% / 국제교류복합지구 서울특별시고시 제2016-280호: 일반상업 기준 600·허용 800, 제3종 250, 제2종 200 / 지구단위 미해당 제3종: 조례 250 × 공개공지 1.2배 = 300%). ' +
        '용도지역 상향·미고시 지구단위 상향·특별계획구역 지정은 제외(2026-12-24 지시). <b>HBU</b> = 같은 대지에서 ① 오피스 신축(신축 prime 임대료 · NOI 성장 +3%/년 · Exit Cap 3.9% · 공사비 830만원/평)과 ② 4성급 호텔 컨버전(ADR 220,000원 · OCC 85% · 객실 1실당 17.6평 · Exit Cap 5.0% · 공사비 801만원/평)의 토지 지불가능가를 비교해 높은 쪽 — 호텔은 관광호텔업 등록 최소 객실 30실 이상인 블록만 후보(HBU)로 두고 미달 블록은 배제합니다. <b>용적률 특례 최소 요건</b>(대지 1,000㎡·연면적 5,000㎡·객실 30실)은 블록을 펼쳐 충족/미충족을 봅니다. 매도인 매입원본·감정가는 계산식에 들어가지 않는 <b>독립 값</b>입니다(역산 매각가 = 매각대금 ÷ 가중계수 − 공사비 − 취득 부대비용 — 매입원가와 무관, 나중에 감정가를 넣어 비교만 합니다). 시장 임대료·공실 = <b>신축 prime 기준</b> — RSquare 2026 Q3 GBD 대형·초대형 밴드(대형 명목 123,000·NOC 342,000·공실 1.4% / 초대형 명목 160,000·NOC 419,000·공실 0.6%)에서 고른 값(현재 <b>' + esc(primeModeLabel(primeMode())) + '</b>: ' + (primeMode() === 'D' ? '명목 123,000원/평·월 · NOC 342,000원/전용평·월 · 공실 1.4%' : (primeMode() === 'A' ? '명목 141,500원/평·월 · NOC 380,500원/전용평·월 · 공실 1.0%' : '명목 160,000원/평·월 · NOC 419,000원/전용평·월 · 공실 0.6%')) + '). 신축 오피스는 연면적이 작다는 이유로 중형(89,000 · NOC 229,000)·소형(81,000 · NOC 188,000) 규모 클래스를 쓰지 않습니다. Exit Cap = 2026 3Q 권역 기준 Cap(GBD 4.1% · cm-score.js marketOf 와 같은 값) + <b>Project GD 오피스 신축 한정 신축 프리미엄 보정 −0.2%p = 3.9%</b>(2026-12-24 사용자 지시 시나리오 — 시장 실측 아님 · 호텔 Exit Cap 5.0% 불변) · <b>NOI 성장 +3%/년</b>(공사기간 3년 반영 · 2026-12-24 사용자 지시 시나리오 — 시장 실측 아님), 공사비 = 업무시설 일반형 상한 ' + comma(A.constrPerPy) + '만원/평(범CM 2026.02) + 설계·감리 ' + A.designPct + '%, LTV ' + c1(adj.ltv) + '% · 금리 ' + c1(adj.rate) + '% · 공사기간 ' + A.devYears + '년 · <b>목표 Opportunity IRR ' + c1(GD_OPP_IRR) + '%</b>(Project GD 전용 — 전역 밸류애드 IRR 12%와 분리, 호텔 HBU 동일). <b>인허가 기간 현황 임대수익</b>은 11·15·17·18 4개 블록(현황 건물 실물)만 반영합니다. ' +
        '<b>역산 매각가(토지 지불 가능가)</b> = 매각대금 ÷ [(1−LTV)(1+Opportunity IRR)^' + A.devYears + ' + LTV(1+금리)^' + A.devYears + '] − 공사비·설계 − 취득 부대비용 ' + A.acqPct + '%(토지가 기준) + <b>인허가 기간 현황 임대수익 현재가치</b>(11·15·17·18 4개 블록만 — 인허가 2년 가정 · GBD 소형 81,000원/평·월 · 현황 연면적은 건폐율 60%×지상층수 추정). ' +
        '실거래 시세는 동별 최근 12개월 중위 대지 평당(대치동 1억6,179만원·삼성동 1억9,855만원 · 국토부)과 GBD 오피스 연면적 평당(2025~26년 20건 사분위 3,833~4,973만원 · 중위 4,324만원)을 블록별로 병기해 비교합니다(잔여법 미반영). ' +
        '매도인 매입원본·매입시점은 자료에 없어 <b>원본 미확인</b>(매도인 에쿼티 IRR 산출 불가)으로 두었습니다. ' +
        '개발 건이므로 Core/Core+ 기준 역산가·순위는 표시하지 않습니다. 블록을 펼치면 「📐 개발(신축) 계산 과정」에서 ⓪ 초기 가정 → ①~⑧ 단계를 보고, 관리자는 ✏️ 가정 수정으로 물건별 보정할 수 있습니다. ' +
        '값은 가정에 기반한 내부 역산 참고치이며 실제 매각·분양가·공사비 견적으로 대체하십시오.</p>';
    } else {
      var nCore = 0, nDev = 0, nApp = 0, nNone = 0;
      rows.forEach(function (x) { if (x.corePrice != null) nCore++; if (x.dev.ok) nDev++; if (x.appPrice != null) nApp++; if (!x.floor || !x.seoul) nNone++; });
      h += '<div class="exsum">' + tile(rows.length, '대상 기관·청사') + tile(nCore, '실물(Core/Core+) 역산 산출') +
        tile(nDev, '개발(재건축) 역산 산출') + tile(nApp, '적용 매각가 산출') +
        tile(rows.length - nApp, '입력 없음·산출 불가') + tile(rows.length, '매입원본 미확인') + '</div>';
      h += '<div class="exctl"><span class="exlegend">종전부동산 276건은 공개 자료에 면적이 적힌 건만 실물(Core/Core+)과 개발(재건축) 기준으로 산출했습니다. 연면적·대지면적이 없는 건은 추정하지 않고 사유를 그대로 둡니다. 기관명을 누르면 산출 단계와 하위 부동산·출처가 펼쳐집니다.</span></div>';
      h += '<div class="scorewrap exitwrap"><table class="anat scoret exitt"><thead><tr>' +
        '<th>순위<br><span class="exthsub">적용 매각가 순</span></th><th>물건</th><th class="num">매도인 매입원본<br>(부대비용 포함)</th>' +
        '<th class="num">Core/Core+ 역산 매각가<br>(실물 기준 · 시장 임대료 가정)</th>' +
        '<th class="num">쉐어딜 기준 역산 매각가<br>(대출 승계 · 고정금리 · 만기)</th>' +
        '<th class="num">Value-Add 역산 매각가<br>(개발(재건축) 잔여법 · IRR ' + c1(prof.vaIrr) + '% 기준)</th>' +
        '<th>적용 전략</th><th class="num">매도인 에쿼티 IRR<br>(매입원본 → 매각가 · 레버드)</th><th>상태 · 실거래</th></tr></thead><tbody>' +
        rows.map(function (x, i) { return govRowHTML(x, i + 1); }).join('') + '</tbody></table></div>';
      h += '<p class="ananote"><b>읽는 법</b> — 종전부동산은 <b>실물 기준</b>과 <b>개발(재건축) 기준</b>을 같은 표에서 함께 봅니다. ' +
        '<b>실물(Core/Core+)</b> = 공개 자료에 적힌 연면적을 임대면적 100%로 보고, 주소 권역의 시장 임대료·공실(RSquare 2026 Q3)과 Exit Cap(26.3Q), LTV ' + c1(adj.ltv) + '% · 금리 ' + c1(adj.rate) + '% · 보유 ' + adj.hold + '년 · Core/Core+ IRR ' + c1(prof.coreIrr) + '%·CoC ' + c1(prof.coreCoc) + '% 보수로 기존 역산 엔진(JKCM_EXIT)이 계산합니다. ' +
        '<b>개발(재건축)</b> = 위 Project GD 와 같은 잔여법(공사비 ' + comma(A.constrPerPy) + '만원/평 · 설계·감리 ' + A.designPct + '% · 공사기간 ' + A.devYears + '년 · 목표 밸류애드 IRR ' + c1(prof.vaIrr) + '%, 종전부동산은 전역 밸류애드 IRR을 그대로 씁니다 — Project GD 전용 Opportunity IRR 15.0%와 분리)으로 토지 지불 가능가를 산출합니다. 276건에는 용도지역 필드가 없어, 2026-12-24 토지이음 조회로 도로명이 정확히 일치하고 허용 용적률이 확인된 서울 13건만 <b>허용 용적률 기준</b>(재건축 규모 = max(현황 연면적, 대지 × 허용 용적률))으로 보강했고 나머지는 현황 연면적과 같은 규모 가정입니다. ' +
        '서울 65건 중 면적 보유는 대지 22건·연면적 15건뿐입니다 — 전수 보강은 지번 기반 용도지역 일괄 조회(아래 보고 참조)가 필요합니다. ' +
        '서울 외 지역은 RSquare 서울 지표만 있어 <b>근거 없음</b>으로 두었고, 연면적이 없는 건은 <b>입력 없음</b>입니다. 매도인 매입원본·매입시점은 자료에 없어 원본 미확인이며, 원문 비고에 매입→매각 금액이 적힌 건은 상태 칸에 병기했습니다.</p>';
    }
    h += '<p class="anawarn">추정·가정에 기반한 내부 역산 참고치입니다 — 확인되지 않은 값은 지어내지 않고 사유를 그대로 두었습니다. 실제 매각가·임대차·공사비 견적으로 대체하십시오.</p>';
    h += '</div>';
    return h;
  }

  /* ── 다시 그리기 ────────────────────────────────────────────────────── */
  function rerenderBlock() {
    if (window.JKCM_APP_RERENDER && !document.getElementById('exitRankAll')) { window.JKCM_APP_RERENDER(); return; }
    var box = document.getElementById('exitRankAll');
    if (!box) return;
    var sec = (exMod() && exMod().sector) ? exMod().sector() : GD_TAB;
    if (sec !== GD_TAB && sec !== GOV_TAB) return;
    var tmp = document.createElement('div');
    tmp.innerHTML = blockHTML(sec);
    var nw = tmp.firstElementChild || tmp.firstChild;
    if (nw && nw.outerHTML) box.outerHTML = nw.outerHTML;
    var openEl = document.querySelector('.gdgov-drow');
    if (openEl && openEl.scrollIntoView) { try { openEl.scrollIntoView({ block: 'nearest' }); } catch (e) { /* noop */ } }
  }

  function counts() {
    var gd = (window.JKCM_GN18 && window.JKCM_GN18.blocks) || [];
    var gv = window.JKCM_GOVMOVE || [];
    return { gd: gd.length, gov: gv.length };
  }

  /* ── 이벤트 (문서 위임) ─────────────────────────────────────────────── */
  if (typeof document !== 'undefined' && document.addEventListener) {
    document.addEventListener('click', function (e) {
      var t = e && e.target;
      if (!t || !t.closest) return;
      var op = t.closest('[data-gdgov-open]');
      if (op) {
        e.preventDefault();
        var key = op.getAttribute('data-gdgov-open');
        OPEN[key] = !OPEN[key];
        rerenderBlock();
        return;
      }
      var jp = t.closest('[data-gdgov-jump]');
      if (jp) {
        e.preventDefault();
        var v = String(jp.getAttribute('data-gdgov-jump') || '').split('|');
        var k = v[0] + '|' + v[1];
        OPEN = {}; OPEN[k] = true;
        var tab = (v[0] === 'gd') ? GD_TAB : GOV_TAB;
        if (exMod() && exMod().sector) { try { exMod().sector(tab); } catch (e1) { /* noop */ } }
        /* 2026-12-25 — 물건 탭 하위 탭의 「역산 매각가 우선순위」 표에서 그 행을 펼쳐 보여 줍니다.
           (예전에는 #/assets 전체 표로 보내 Project GD·종전부동산 분석이 사라졌습니다.) */
        var target = (v[0] === 'gd') ? '#/assets/gn18' : '#/assets/gov';
        var want = target.replace(/^#\/?/, '');
        var hh = (location.hash || '').replace(/^#\/?/, '').split('?')[0];
        if (hh === want) {
          if (window.JKCM_APP_RERENDER) window.JKCM_APP_RERENDER();
          else rerenderBlock();
        } else {
          location.hash = target;
        }
        setTimeout(function () {
          var el = document.querySelector('.gdgov-drow');
          if (el && el.scrollIntoView) { try { el.scrollIntoView({ block: 'center' }); } catch (e2) { /* noop */ } }
        }, 180);
        return;
      }
      /* ✏️ 개발(신축·재건축) 가정 수정 펼치기/접기 */
      var dtg = t.closest('[data-dadj-toggle]');
      if (dtg) {
        e.preventDefault();
        if (!isAdm()) return;
        var dkey = dtg.getAttribute('data-dadj-toggle');
        DEV_OPEN[dkey] = !DEV_OPEN[dkey];
        var dsk = devSafeKeyOf(dkey);
        var ded = dsk ? document.getElementById('exdevedit-' + dsk) : null;
        if (ded) ded.hidden = !DEV_OPEN[dkey];
        dtg.setAttribute('aria-expanded', DEV_OPEN[dkey] ? 'true' : 'false');
        return;
      }
      /* ↺ 개발 가정 기본값으로 되돌리기 */
      var drs = t.closest('[data-dadj-reset]');
      if (drs) {
        e.preventDefault();
        if (!isAdm()) return;
        var rkey = drs.getAttribute('data-dadj-reset');
        devReset(devSafeKeyOf(rkey));
        DEV_OPEN[rkey] = true;
        refreshDev(rkey, false);
        return;
      }
    });
    document.addEventListener('input', function (e) {
      var t = e && e.target;
      if (!t || !t.hasAttribute || !t.hasAttribute('data-dadj')) return;
      if (!isAdm()) return;
      var v = String(t.getAttribute('data-dadj')).split('|');
      var sk = v[0], f = v[1];
      var numv = Number(t.value);
      if (t.value === '' || !isFinite(numv)) return;
      devSet(sk, f, numv);
      var def = devDefaults(sk);
      var lb = t.closest ? t.closest('.exhf') : null;
      if (lb) lb.className = (Math.abs(numv - Number(def[f])) < 1e-9) ? 'exhf' : 'exhf mod';
      var key = devKeyOfSafe(sk);
      if (key) refreshDev(key, true);
    });
    document.addEventListener('change', function (e) {
      var t = e && e.target;
      if (!t || !t.hasAttribute) return;
      /* 신축 prime 임대료 기준 전환 (관리자) — 대형/초대형/평균 */
      if (t.hasAttribute('data-gdprime')) {
        if (!isAdm()) return;
        primeModeSet(String(t.value || 'M'));
        rerenderBlock();
        return;
      }
      /* 용적률 기준 전환 (관리자) — 최대 / 허용 / 기준 */
      if (t.hasAttribute('data-gdfar')) {
        if (!isAdm()) return;
        farModeSet(String(t.value || 'max'));
        rerenderBlock();
        return;
      }
      if (!t.hasAttribute('data-dadj')) return;
      if (!isAdm()) return;
      var v = String(t.getAttribute('data-dadj')).split('|');
      var sk = v[0], f = v[1];
      var numv = Number(t.value);
      if (t.value === '' || !isFinite(numv)) { t.value = devParamsOf(sk)[f]; return; }
      var mn = Number(t.getAttribute('min')), mx = Number(t.getAttribute('max'));
      if (isFinite(mn) && numv < mn) numv = mn;
      if (isFinite(mx) && numv > mx) numv = mx;
      if (f === 'devYears') numv = Math.round(numv);
      t.value = numv;
      devSet(sk, f, numv);
      var def = devDefaults(sk);
      var lb = t.closest ? t.closest('.exhf') : null;
      if (lb) lb.className = (Math.abs(numv - Number(def[f])) < 1e-9) ? 'exhf' : 'exhf mod';
      var key = devKeyOfSafe(sk);
      if (key) refreshDev(key, true);
    });
  }

  function devSafeKeyOf(key) {
    if (/^gd\|/.test(key)) {
      var no = key.split('|')[1];
      var blocks = (window.JKCM_GN18 && window.JKCM_GN18.blocks) || [];
      for (var i = 0; i < blocks.length; i++) if (String(blocks[i].no) === String(no)) return blocks[i].id || ('gd-' + no);
      return 'gd-' + no;
    }
    return 'gov-' + key.split('|')[1];
  }
  function devKeyOfSafe(sk) {
    if (/^gov-/.test(sk)) return 'gov|' + sk.slice(4);
    if (/^gn18-/.test(sk)) return 'gd|' + sk.slice(5);
    if (/^gd-/.test(sk)) return 'gd|' + sk.slice(3);
    return null;
  }

  window.JKCM_GDGOV = {
    VER: 'v1',
    counts: counts,
    blockHTML: blockHTML,
    gdRows: gdRows,
    govRows: govRows,
    devParams: devParamsOf,
    devDefaults: devDefaults,
    devSet: devSet,
    devReset: devReset,
    detailHTML: function (key) {
      var isGD = /^gd\|/.test(key);
      var rows = isGD ? gdRows() : govRows();
      for (var i = 0; i < rows.length; i++) if (rows[i].key === key) return isGD ? gdDetailHTML(rows[i]) : govDetailHTML(rows[i]);
      return '';
    },
    open: function (k) { OPEN[k] = true; },
    close: function () { OPEN = {}; },
    takeJumpAll: function () { var x = PENDING_ALL; PENDING_ALL = false; return x; },
    _clear: function () { CACHE = {}; CACHE_SIG = ''; DADJ_CACHE = {}; }
  };
})();
