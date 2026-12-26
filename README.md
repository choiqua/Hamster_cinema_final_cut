# 햄스터시네마 최종 제출본

OZ 부트캠프 해커톤 "암환자 유전체 데이터의 변이 정보를 활용한 암종 분류 AI 모델 개발"에 6조 햄스터시네마가 낸 최종 제출본이다.

## 들어 있는 것

| 경로 | 내용 |
|---|---|
| `final_submission_lm.py` | 최종 코드. 최종 모델 V-213z를 train.csv로 학습하고 제출 CSV를 쓴다 |
| `final_submission_lm.ipynb` | 같은 코드를 담은 노트북 |
| `6조_햄스터시네마_발표PPT.pptx` | 발표 PPT |
| `발표용_html/` | 발표 html. `index.html`을 Chrome이나 Edge로 연다 |
| `근거자료/` | 코드와 발표에 쓴 문헌과 자료의 출처 |
| `최종보고서.html`, `최종보고서.md` | 준비부터 회고까지의 전체 과정. 날짜별 경과, 점수를 올린 단계, 통하지 않은 것, 규정 문의와 모델의 내력 |
| `포트폴리오_팀.html`, `포트폴리오_팀.md` | 팀 포트폴리오. 누가 무엇을 했는지, 만든 것, 일한 방식 |
| `포트폴리오_popcorn.html`, `포트폴리오_popcorn.md` | 팀장 정재영(popcorn)의 포트폴리오 |
| `포트폴리오_movie.html`, `포트폴리오_movie.md` | 김영화(movie)의 포트폴리오 |
| `포트폴리오_hamster.html`, `포트폴리오_hamster.md` | 박진섭(hamster)의 포트폴리오 |
| `회고/` | 대회가 끝난 뒤 train만으로 양변환 계산기 구상을 시험한 1차 회고. html과 md |
| `그림/`, `회고/그림/` | md 판이 쓰는 그림 |

대회 자료(train.csv, test.csv)는 이 저장소에 없다.

## 코드 실행

```
python final_submission_lm.py --data <자료 폴더>
```

- `--data`는 train.csv, test.csv, sample_submission.csv가 있는 폴더다. 주지 않으면 `/data`를 읽고, 그 폴더가 없으면 `./data`를 읽는다.
- 제출 파일은 `<자료 폴더>/submission_<후보>.csv`로 나온다. 기본 후보는 V-213z다. `--out`으로 경로를 바꾼다.
- `--quick`은 train 앞 1,500행과 seed 하나로 끝까지 도는지만 본다.
- 나머지 인자는 `python final_submission_lm.py --help`에 있다.
- 처음 실행할 때 사전학습 모델 BiomedBERT를 Hugging Face에서 받으므로 인터넷이 필요하다. 받아 둔 캐시가 있으면 그것을 쓴다.
- 재현 기준 장비(RTX 5080)에서 처음부터 끝까지 약 35분 걸렸고, 제출한 파일과 바이트까지 같은 파일이 나왔다. 그 파일의 sha256은 `7fe25210ee227fc13e3ae5fdcd5632f8d3236183d2520b4fbe8c8f58ad0b51fe`다. GPU와 BLAS 계산은 seed를 고정해도 장비마다 조금 다르다. 라이브러리 버전은 코드 머리말에 있다.
- 노트북은 커널을 새로 시작하고 위에서부터 모두 실행한다.

## 근거자료

| 파일 | 내용 |
|---|---|
| `근거자료/참고문헌.md` | 발표와 코드에 쓴 문헌, 지침, 자료의 목록과 주소 |
| `근거자료/출처_5_문헌_다섯갈래.html` | 언어 모델 부품 lm_v6의 장치와 같은 방법을 다룬 문헌. 논문마다 해당 문장, 같은 점, 다른 점을 적었다 |

- 아미노산 성질 묶음의 출처는 Gong과 Blundell의 2010년 논문이다. 운영진 답(2026-12-24)에 따라 `final_submission_lm.py` 878행부터 적었다.
- `출처_5_문헌_다섯갈래.html`의 문헌은 2026-12-24에 찾은 것이다. 장치를 넣은 경위는 `final_submission_lm.py` 머리말의 "규칙의 경위"에 있다.
- 논문 본문 파일은 저작권 때문에 싣지 않고 주소만 적었다.

## 코드 머리말이 가리키는 문서

`final_submission_lm.py` 머리말은 `April/handoff/work_t1g/S2_organizer_answers.md`와 `April/handoff/work_t1g/provenance_lm_v6_sources.md`를 근거로 든다. 두 문서는 이 저장소에 싣지 않았고 팀이 따로 보관한다.
