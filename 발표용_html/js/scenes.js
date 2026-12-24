// 발표 전체의 순서. 한 줄이 장면 하나다.
//   part      담당과 목표 시간의 단위. 1~3은 관, 4는 마무리. 관에 들어가기 전 로비부터 다음 담당이 맡는다
//   place     화면이 있는 곳: curtain, lobby, hall, closing
//   beats     다음 키를 누를 때마다 보이는 것. 발표자 창의 안내로도 쓴다
//   pages     D로 여는 PPT 본편 쪽. appendix는 그 뒤에 붙는 부록 번호
globalThis.SCENES = [
  { id: 'start', part: 1, place: 'curtain', name: '시작', pages: [1], appendix: [],
    beats: ['닫힌 커튼. 다음을 누르면 팀 로고 영상 10초', '표지'] },
  { id: 'lobby-1', part: 1, place: 'lobby', name: '로비', pages: [2, 3], appendix: [],
    beats: ['로비. 1관 포스터가 밝음. 입장 영상 10초'] },
  { id: '1-1', part: 1, place: 'hall', name: '모델', pages: [4], appendix: [],
    beats: ['유전자 8개 가운데 변이 2개가 켜짐', '암종 라벨 26개가 펼쳐짐'] },
  { id: '1-2', part: 1, place: 'hall', name: '인허가', pages: [5], appendix: [13],
    beats: ['전체 1,709칸', '영상의학이 꺼지고 414칸만 남음, 24.2%', '유전체 9칸만 빨강, 0.5%', '어려운 이유 세 가지'] },
  { id: '1-3', part: 1, place: 'hall', name: '허가 사례', pages: [6], appendix: [],
    beats: ['Pathwork', '2026년 12월 15일 Galleri와 기사', '우리 제안'] },
  { id: '1-4', part: 1, place: 'hall', name: '특이도', pages: [7], appendix: [1, 12],
    beats: ['Galleri의 두 전략', '다섯 암종과 특이도'] },
  { id: '1-5', part: 1, place: 'hall', name: '세 방안', pages: [8], appendix: [],
    beats: ['세 방안'] },
  { id: '1-6', part: 1, place: 'hall', name: '방안 1', pages: [9], appendix: [],
    beats: ['원발 불명암 진단 보조: 0.7%, 27.3%'] },
  { id: '1-7', part: 1, place: 'hall', name: '방안 2', pages: [10], appendix: [],
    beats: ['환자 A의 결과 화면', '화면에 담는 세 가지'] },
  { id: '1-8', part: 1, place: 'hall', name: '방안 3', pages: [11], appendix: [8, 4],
    beats: ['100칸 가운데 20칸 보류', '적중률과 비용', '방안 1만 남음'] },

  { id: 'lobby-2', part: 2, place: 'lobby', name: '로비', pages: [12], appendix: [],
    beats: ['로비. 교대하고 2관으로. 입장 영상 9초'] },
  { id: '2-1', part: 2, place: 'hall', name: '대상 환자', pages: [13], appendix: [2],
    beats: ['몸에 전이가 켜짐', '처음 생긴 곳은 불분명', '제안 대상'] },
  { id: '2-2', part: 2, place: 'hall', name: '자리와 흐름', pages: [14, 15], appendix: [7],
    beats: ['진료 다섯 단계', '우리 자리가 켜짐', '사용 흐름 여섯 단계'] },
  { id: '2-3', part: 2, place: 'hall', name: '환자 A', pages: [16], appendix: [],
    beats: ['어두운 관에 보고서 한 장', '후보 3개가 한 줄씩', '화면이 어두워지고 라벨 칸만 남음', '기록 라벨 공개: 유방암, 후보 2위'] },
  { id: '2-4', part: 2, place: 'hall', name: '환자 B', pages: [17], appendix: [],
    beats: ['후보 3개', '라벨 공개: 대장암, 후보에 없음'] },
  { id: '2-5', part: 2, place: 'hall', name: '환자 C', pages: [17], appendix: [],
    beats: ['1위 점수가 기준값에 못 미쳐 보류', '라벨 공개: 육종'] },
  { id: '2-6', part: 2, place: 'hall', name: '보류율', pages: [18], appendix: [4, 8, 12],
    beats: ['환자 카드가 100칸으로, 보류율 0%', '보류율 20%', '보류율 40%'] },

  { id: 'lobby-3', part: 3, place: 'lobby', name: '로비', pages: [19], appendix: [],
    beats: ['로비. 교대하고 3관으로. 입장 영상 22초'] },
  { id: '3-1', part: 3, place: 'hall', name: '적은 단서', pages: [20], appendix: [10],
    beats: ['팝콘이 변이 점으로 바뀜, 14개', '87%는 처음 보는 조합'] },
  { id: '3-2', part: 3, place: 'hall', name: '네 계층', pages: [], notes: [21], appendix: [],
    beats: ['12명', '360명', '1,299명', '1,770명'] },
  { id: '3-3', part: 3, place: 'hall', name: '독이 든 성배', pages: [], notes: [22], appendix: [3, 14],
    beats: ['잘못된 묶기 하나와 해결', '잘못된 묶기 둘과 해결', '잘못된 묶기 셋과 해결'] },
  { id: '3-4', part: 3, place: 'hall', name: '세 장치', pages: [], notes: [23], appendix: [],
    beats: ['배경 변이가 쏟아져도 핵심이 남음', '장치 하나', '장치 둘', '장치 셋'] },
  { id: '3-5', part: 3, place: 'hall', name: '두 언어모델', pages: [], notes: [24, 25], appendix: [10],
    beats: ['이름의 뜻을 빌리는 모델', '변이 하나가 토큰 하나', '조합을 읽는 모델'] },
  { id: '3-6', part: 3, place: 'hall', name: '최종 모델', pages: [], notes: [26], appendix: [11],
    beats: ['모델 18개가 차례로', '하나로 결합'] },
  { id: '3-7', part: 3, place: 'hall', name: '쓰지 않은 아이디어', pages: [], notes: [27], appendix: [],
    beats: ['네 가지와 이유', '채용 조건'] },
  // 여기부터 01_아이디어_온톨로지와_양변환계산기 폴더의 묶음. 빼려면 그 장면의 줄을 지운다
  { id: '3-a1', part: 3, place: 'hall', name: '두 가지 과제', pages: [], appendix: [], beats: ['목숨이 걸린 암종 혼동, 온톨로지', '처음 보는 변이 87%, 양변환 계산기'] },
  { id: '3-a2', part: 3, place: 'hall', name: '온톨로지', pages: [21], appendix: [], beats: ['변이를 넓은 묶음으로', '암종을 장기 묶음으로', '위험한 혼동 네 가지, 604건'] },
  { id: '3-a3', part: 3, place: 'hall', name: '혼동의 네 단계', pages: [], appendix: [], beats: ['0단계 포함 관계', '1단계 같은 장기계', '2단계 다른 장기계', '3단계 위험한 혼동'] },
  { id: '3-a4', part: 3, place: 'hall', name: '모두에게 답할 때', pages: [], appendix: [], beats: ['정확도 61.0%', '위험한 혼동 597건'] },
  { id: '3-a5', part: 3, place: 'hall', name: '임상 모드', pages: [], appendix: [], beats: ['지어낸 환자의 1~3위 점수', '확정, 감별, 불명의 조건', '상위 3개 합 0.78, 감별로'] },
  { id: '3-a6', part: 3, place: 'hall', name: '임상 모드의 결과', pages: [22], appendix: [11], beats: ['확정 14.4%, 감별 28.0%, 보류 57.6%', '위험한 혼동 604건에서 1건'] },
  { id: '3-a7', part: 3, place: 'hall', name: '온톨로지로 안 된 것', pages: [], appendix: [], beats: ['세 가지와 대신 한 일'] },
  { id: '3-a8', part: 3, place: 'hall', name: '트랜지스터 계산기', pages: [23], appendix: [], beats: ['10진수 입력', '2진수로 변환', '2진수로 계산', '10진수로 출력'] },
  { id: '3-a9', part: 3, place: 'hall', name: '계산기와 모델의 짝', pages: [24], appendix: [], beats: ['10진수 입력 = 유전자 변이 표', '2진수로 변환 = 변이 토큰, 암종별 근거 26칸', '2진수로 계산 = 토큰 비교, 근거 더하기', '10진수로 출력 = 암종 이름 하나'] },
  { id: '3-a10', part: 3, place: 'hall', name: '두 가지 변환', pages: [], appendix: [], beats: ['변이 하나를 토큰 하나로', '학습 정답을 근거 26칸으로'] },
  { id: '3-a11', part: 3, place: 'hall', name: '변환한 형식으로 계산', pages: [], appendix: [], beats: ['변이끼리 비교', '근거를 더해 가장 큰 칸'] },
  { id: '3-a12', part: 3, place: 'hall', name: '처음 보는 변이', pages: [25], appendix: [], beats: ['같은 표기는 기록 없음', '가까운 자리와 종류의 근거', '6 대 4로 더함', '예측은 암종 가'] },
  { id: '3-a13', part: 3, place: 'hall', name: '처음 보는 유전자', pages: [], appendix: [], beats: ['이름의 뜻을 빌리는 lm', '이름을 가리고 연습한 lmo'] },
  { id: '3-a14', part: 3, place: 'hall', name: '효과', pages: [26], appendix: [], beats: ['리더보드 0.51105에서 0.52316', '변이 유전자 4~29개에서 강함'] },
  { id: '3-a15', part: 3, place: 'hall', name: '계산기로 안 된 것', pages: [], appendix: [], beats: ['세 가지와 남은 일'] },
  { id: '3-a16', part: 3, place: 'hall', name: '한 장 정리', pages: [], appendix: [], beats: ['두 아이디어', '다음 과제: 하나로 합치기'] },
  // 여기부터 02_최종모델과_마지막밤 폴더의 묶음. 빼려면 그 장면의 줄을 지운다
  { id: '3-31', part: 3, place: 'hall', name: '모델의 구성', beats: ['표 부품 다섯', '트랜스포머 부품 하나', '평균과 규칙 둘을 거쳐 답 하나'], pages: [], appendix: [] },
  { id: '3-32', part: 3, place: 'hall', name: '부품이 보는 것', beats: ['표 부품 다섯', '트랜스포머 부품'], pages: [], appendix: [] },
  { id: '3-33', part: 3, place: 'hall', name: '혼자와 함께', beats: ['부품 하나씩', '평균'], pages: [], appendix: [] },
  { id: '3-34', part: 3, place: 'hall', name: '쌍둥이 조회', beats: ['기록이 같은 두 환자', 'Public 0.388에서 0.468', '조회에 안 걸린 사실도 단서'], pages: [], appendix: [] },
  { id: '3-35', part: 3, place: 'hall', name: '점수가 온 길', beats: ['기준선에서 S-016까지', 'w6를 더한 V-213'], pages: [], appendix: [] },
  { id: '3-36', part: 3, place: 'hall', name: 'CV와 Public', beats: ['CV는 넷 다 오름', 'Public은 하나만 오름'], pages: [], appendix: [] },
  { id: '3-37', part: 3, place: 'hall', name: '잣대 찾기', beats: ['train으로 만든 검증 판 11개', 'Public은 반대'], pages: [], appendix: [] },
  { id: '3-38', part: 3, place: 'hall', name: '닫은 실험', beats: ['해 보고 접은 여섯 가지'], pages: [], appendix: [] },
  { id: '3-39', part: 3, place: 'hall', name: '다시 읽은 규칙', beats: ['참여서약서의 두 문장', '장치마다 물은 세 가지'], pages: [], appendix: [] },
  { id: '3-40', part: 3, place: 'hall', name: '시간 순서', beats: ['기록에 남은 시각', '비교가 먼저, 안내가 나중'], pages: [], appendix: [] },
  { id: '3-41', part: 3, place: 'hall', name: '받은 안내', beats: ['내용과 받은 방식'], pages: [], appendix: [] },
  { id: '3-42', part: 3, place: 'hall', name: '장치 다섯', beats: ['하는 일과 넣은 계기', 'V-213s에서 끈 것과 남긴 것'], pages: [], appendix: [] },
  { id: '3-43', part: 3, place: 'hall', name: '계기와 근거', beats: ['사본 장치의 두 칸', '상한 장치에 걸린 학습 행'], pages: [], appendix: [] },
  { id: '3-44', part: 3, place: 'hall', name: '끄고 다시 배우기', beats: ['점수를 보기 전에 정한 구성', '나온 결과'], pages: [], appendix: [] },
  { id: '3-45', part: 3, place: 'hall', name: '최종 선택', beats: ['표 모델과 최종 모델', '최종 선택'], pages: [27], appendix: [14] },
  { id: '3-46', part: 3, place: 'hall', name: '임상 모드', beats: ['확정, 감별, 불명', '위험 혼동 597건에서 1건으로'], pages: [], appendix: [] },
  { id: '3-47', part: 3, place: 'hall', name: '재현', beats: ['코드 파일 하나', '다시 돌린 결과'], pages: [], appendix: [] },

  { id: 'lobby-4', part: 4, place: 'lobby', name: '로비', pages: [2], appendix: [],
    beats: ['로비. 세 관 모두 상영 종료, 마무리로'] },
  { id: '4-1', part: 4, place: 'closing', name: '후속 검증', pages: [28], appendix: [9, 3],
    beats: ['입력 호환성', '원발을 아는 전이암 검체', '나중에 원발이 밝혀진 환자', '끝내 원발을 모르는 환자'] },
  { id: '4-2', part: 4, place: 'closing', name: '마지막 문장', pages: [29], appendix: [5, 6],
    beats: ['표지 햄스터와 한 문장', '엔딩크레딧', '감사 화면'] },
];

// 3관에서 쓸 장면 고르기. USE_3에 아래 이름 하나를 적는다. 'all'이면 위의 장면이 모두 나온다
//   all  모두
//   a    3관 목표 6분 45초에 맞춘 순서. 장면 9개. 입장 영상 22초와 이어 주는 말까지 6분 53초쯤
//   b    3관을 10분쯤으로 늘릴 때의 순서. 장면 14개
//   c    최종 순서 (2026-12-24). 3관 장면 8개에 마무리 2개를 더해 열 쪽. 3-a1을 뺐고 87%는 3-1이 말한다. 이 여덟 장면의 숫자만 V-213z 기준이다
// 장면은 여기 적힌 순서대로 나온다. 목록을 직접 고쳐도 된다. 3-1은 빼지 않는다 (로비에서 3을 누르면 3-1로 간다)
{
  const LINEUPS_3 = {
    a: ['3-1', '3-a1', '3-a2', '3-a6', '3-a8', '3-a9', '3-a12', '3-a14', '3-45'],
    b: ['3-1', '3-a1', '3-a2', '3-a5', '3-a6', '3-a8', '3-a9', '3-a12', '3-a13', '3-a14', '3-31', '3-34', '3-45', '3-a16'],
    c: ['3-1', '3-a2', '3-a6', '3-a8', '3-a9', '3-a12', '3-a14', '3-45'],
  };
  const USE_3 = 'c';
  const all = globalThis.SCENES, ids = LINEUPS_3[USE_3];
  if (ids) {
    const pick = ids.map(id => all.find(s => s.id === id)).filter(Boolean);
    const at = all.findIndex(s => s.id.startsWith('3-'));
    const rest = all.filter(s => !s.id.startsWith('3-'));
    rest.splice(at, 0, ...pick);
    all.splice(0, all.length, ...rest);
  }
}

globalThis.APPENDICES = [
  'Galleri 심사 숫자와 분모', '원발 부위 불명암의 규모와 치료 연구', '병원 패널과 우리 유전자 비교', '보류율별 결과',
  '예상 질문: 모델링', '예상 질문: 의료와 서비스', '입력 확인과 전문의 검토', '후보 보류 규칙',
  '아직 검증하지 못한 세 가지', '유전자 이름이 바뀐 이유', '같은 변이 목록 조회 규칙', '암종별 후보 3개 민감도',
  '유전체 기반 AI 의료기기 9건', '전사체 번호 정리',
];
