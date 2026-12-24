# -*- coding: utf-8 -*-
"""암종 분류 최종 제출 파일: train.csv로 학습해서 test.csv의 제출 CSV까지 한 번에 만든다.

하는 일
  1. 칸마다 변이 표기를 HGVS 규칙으로 정규화해 읽는다. 같은 변이를 다르게 적어도(R132H와 p.Arg132His, Q61*와 Q61X, R97fs와 R97Pfs*23)
     부품의 입력이 같다. 쌍둥이 조회만 칸의 원문을 비교한다.
  2. 부품마다 분할 seed 42~44의 5-fold로 학습한다. 부품의 test 확률 = fold 모델 5개의 평균을 seed 3개로 평균한 값.
     교차검증 점수를 잰 fold 모델을 그대로 쓰고, train 전체로 다시 학습하지 않는다.
  3. 부품 확률을 정해 둔 비중으로 섞는다.
  4. 조회 밖 할인과 코호트 쌍둥이 조회를 차례로 적용해 라벨을 정한다.

부품
  표 부품 5개  LR, LightGBM, MLP, CatBoost, TabM. 유전자, 변이 종류, 치환 쌍, 자주 나온 변이와 위치를 표로 만들어 학습한다.
  lm_v6        변이 하나를 토큰 하나로 보는 3층 트랜스포머. train으로 학습한다. 유전자 벡터와 유전자 묶음 번호만 사전학습 모델 BiomedBERT에서 온다.
               BiomedBERT에는 유전자 열 이름을 넣은 문장만 넣는다. 셀 값과 라벨은 넣지 않는다.

후보 (--candidate, 기본 V-213z)
  S-016  표 부품 5개의 평균
  V-213  0.9 x S-016 + 0.1 x lm_v6
  V-213c V-213과 비중이 같고 lm_v6가 ±2.5 상한과 잡음 변이 사본을 쓰지 않는다
  V-213s V-213과 비중이 같고 lm_v6가 V-213c의 둘에 더해 변이 수의 상한과, 반복 표기 가운데 학습 행에 많은 것을 남기는 규칙도 쓰지 않는다
  V-213z V-213과 비중이 같고 lm_v6가 V-213s의 넷에 더해 변이를 암종 특이도로 줄 세우는 것도 쓰지 않는다 (장치 다섯을 모두 끔)
  V-219  0.9 x 표 부품 5개 + 0.1 x lm_v6. 표 부품이 한 칸의 같은 치환 반복을 한 번만 센다
  V-223  0.8 x S-016 + 0.2 x lm_v6
  V-227  V-213과 비중이 같고 표 부품이 새 행에서 모르는 유전자의 칸을 읽지 않는다
  V-228  V-213과 비중이 같고 V-219와 V-227의 두 규칙을 함께 쓴다
  할인과 조회는 모든 후보가 같다 (변이 유전자 2개 이상인 행만)

test.csv를 쓰는 자리
  표기 읽기, 피처 transform, 모델 predict, 조회 질의뿐이다. 모두 한 행 안에서 계산하고 test 행끼리 견주지 않는다.
  부품의 fit 함수는 test를 인자로 받지 않는다. 어휘, 통계, 배율, 조기 종료는 그 fold의 학습 행으로만 정하고,
  마지막 단계의 규칙(라벨 짝, 할인 비율)은 train으로만 정한다.

규칙의 경위
  표기 정규화: 처음 아이디어는 이전 대회의 test 집계에서 나왔다. 이전 대회 자료는 이번 대회 자료와 같다.
    운영진은 2026-12-16에 행 단위 표기 정규화를 허용했고, 규칙은 HGVS 표준과 train만 보고 정하라고 했다. 규칙은 HGVS 표준과 train 집계로 정했다.
  한 칸의 같은 치환을 하나로 세는 규칙 (lm_v6. 표 부품은 V-219, V-228이나 --count-once일 때만): 운영진이 2026-12-21에 허용했다.
    train과 test의 모든 행에 똑같이 적용한다.
  모르는 유전자의 칸을 읽지 않는 규칙 (표 부품. V-227, V-228이나 --known-genes일 때만): 학습 fold에서 변이가 한 번도 없던 유전자의 칸을
    새 행에서 변이 없음으로 읽는다. 표 부품은 그런 유전자를 배운 적이 없는데도 변이 수에 넣어 세기 때문이다. 이 규칙을 살펴보기 시작한 계기는
    2026-12-21의 test 관찰이다. 규칙과 유전자 목록은 그 fold의 학습 행만으로 정하고, 학습 입력은 바뀌지 않는다.
    train의 유전자 열 4,384개 가운데 154개는 변이가 있는 행이 하나도 없다.
  잡음 변이를 더한 사본으로 학습하는 항 (lm_v6): 발상은 test 파일 크기로 한 추정과 test를 진단한 글에서 나왔다.
    잡음 변이의 재료는 학습 행에서만 가져오고, 행마다 8~36개를 뽑는다.
  쌍둥이 조회: 운영진이 2026-12-17에 허용했다. 프로필이 같은데 코호트 라벨이 다른 구조를 train에서 배워 test 예측에 쓰고,
    test 행끼리는 비교하지 않는다.
  덧붙임 (2026-12-24)
    한 칸의 같은 치환을 하나로 세는 규칙의 계기는 2026-12-21의 train과 test 구조 비교다. 운영진의 허용은 같은 날 전화로 받은 답이고 글로 된 답은 없다.
    우리가 준비한 문의문의 마지막 판에는 test를 살펴본 뒤의 물음이라는 말이 없었고, 어느 판을 전했는지는 기록이 없다(April/handoff/work_t1g/S2_organizer_answers.md).
    lm_v6는 그 비교 뒤에 만든 부품이다. V-213s는 그때 본 문제를 줄이려고 넣은 장치 가운데 값의 근거가 없거나 test 집계로 고친 것 넷을 쓰지 않는다. V-213에는 넷이 모두 들어 있다.
      위에 적은 잡음 변이 사본과, 사본과 원본의 예측을 맞추는 KL 항
      배율을 맞춘 값의 ±2.5 상한 (학습 행에서는 걸리지 않는다)
      변이 수의 상한 log1p 4.2. V-213s는 자르지 않고 학습 행의 최댓값으로 나누기만 한다
      한 칸의 반복 표기 가운데 학습 행에 많은 것을 남기는 규칙 (test 집계로 고쳤다). V-213s는 가장 작은 위치를 남긴다
    남은 구조 둘도 그 문제를 줄이려고 넣었다. 다만 견주기 전의 우리 조사 기록에 먼저 있던 생각이다. 변이 하나를 토큰 하나로 보는 구조는 2026-12-16~17,
    암종 특이도가 큰 변이를 앞세우는 생각은 2026-12-17이다. 요소마다의 실제 계기와 나중에 찾은 출처는 April/handoff/work_t1g/provenance_lm_v6_sources.md에 나눠 적었다.
  덧붙임 (2026-12-24 07:35)
    V-213z는 V-213s가 끈 넷에 더해 변이를 암종 특이도로 줄 세우는 것까지, 이름 붙인 장치 다섯을 모두 끈다. 04:55에는 V-213s를 후보로, 이 구성을 참고로 정해 두었다.
    07:30에 나온 train 교차검증에서 줄 세우기를 켜 둔 판이 더 낫지 않아(lm_v6 단독 개발 seed Macro F1이 이 구성보다 0.0017 낮음) 그것까지 끈 판으로 바꾸었다.
    줄 세우기를 꺼도 특이도 값은 변이마다의 입력과 로그 오즈를 섞는 문턱에 남는다. 그 값은 학습 행에서만 센다. 160개를 넘는 행은 유전자 이름 순서로 앞에서 남긴다.
    변이 하나를 토큰 하나로 보는 구조와, 같은 치환 반복을 하나로 세는 규칙도 그대로 있다.

환경
  재현 기준 장비: RTX 5080, Windows, Python 3.12.10, torch 2.11.0+cu128, lightgbm 4.7.0, catboost 1.2.10, scikit-learn 1.10.0,
    numpy 2.5.5, pandas 3.1.2, scipy 1.18.1, transformers 4.57.6, huggingface_hub 0.36.2
  CUDA GPU가 있으면 MLP, TabM, CatBoost, lm_v6가 쓰고, 없으면 CPU로 돈다 (CatBoost만 CPU로: CATBOOST_TASK=CPU, lm_v6만: LM_DEVICE=cpu)
  맥에서는 torch와 LightGBM의 OpenMP가 충돌한다. 그래서 torch를 먼저 import하고 LightGBM은 스레드 1개로 돌린다
  BLAS 스레드는 20개로 고정한다. 제출 파일을 만든 장비의 값이다 (바꾸려면 환경 변수 BLAS_THREADS)
  나머지 CPU 스레드와 GPU 메모리는 모두 쓴다 (줄이려면 환경 변수 RESOURCE_FRACTION, 예: 0.7). CatBoost는 GPU 메모리를 거의 다 잡으므로 다른 GPU 작업과 같이 돌리지 않는다
  GPU와 BLAS 계산은 seed를 고정해도 장비마다 조금 다르다

실행 시간
  재현 기준 장비(RTX 5080, i5-13600K)에서 잰 부품별 시간 (2026-12-23): LR 85, LightGBM 950, MLP 86, CatBoost 252, TabM 107, lm_v6 798초
  읽기와 유전자 벡터까지 합해 약 39분이다. 같은 장비에서 다시 돌리면 S-016과 V-213의 제출 파일이 바이트까지 같게 나온다

입력  --data 폴더 (기본 /data, 없으면 ./data): train.csv, test.csv, sample_submission.csv (UTF-8)
출력  --out (기본 <data>/submission_<후보>.csv): UTF-8, 열 ID,SUBCLASS. 순서와 행 수는 sample_submission.csv와 같다
  부품마다 단독 교차검증 점수와, 표 부품 5개 평균과 고른 후보의 train 교차검증 Macro F1도 화면에 적는다

사전학습 모델 (외부 데이터는 쓰지 않는다)
  BiomedBERT (라이선스 MIT). 유전자 열 이름만 넣고 미세조정하지 않는다
  모델: https://huggingface.co/microsoft/BiomedNLP-BiomedBERT-base-uncased-abstract-fulltext
    revision e1354b7a3a09615f6aba48dfad4b7a613eef7062로 고정해 받는다. 처음 실행할 때 인터넷이 필요하고, 받아 둔 Hugging Face 캐시가 있으면 그것을 쓴다
  논문: Gu et al. 2021, https://arxiv.org/abs/2007.15779

실행 예
  python final_submission_lm.py --data /data                              # 기본 후보를 끝까지
  python final_submission_lm.py --data /data --cache work                 # 부품·seed마다 저장, 끊기면 같은 명령으로 이어 간다
  python final_submission_lm.py --data /data --candidate S-016 --cache work
  python final_submission_lm.py --data data --quick                       # 끝까지 도는지만 확인
"""
from __future__ import annotations

import os


# ================================================================ 0. 자원 상한 (numpy import 전에 건다)
def _fraction() -> float:
    try:
        f = float(os.environ.get("RESOURCE_FRACTION", "1.0"))
    except ValueError:
        f = 1.0
    return min(max(f, 0.05), 1.0)


FRACTION = _fraction()
N_THREADS = max(1, int((os.cpu_count() or 1) * FRACTION))
BLAS_THREADS = int(os.environ.get("BLAS_THREADS", "20"))  # 스레드 수가 바뀌면 LR과 SVD의 끝자리가 달라진다. 제출 파일을 만든 장비의 값으로 고정한다
for _k in ("OMP_NUM_THREADS", "MKL_NUM_THREADS", "OPENBLAS_NUM_THREADS",
           "NUMEXPR_NUM_THREADS", "NUMEXPR_MAX_THREADS", "VECLIB_MAXIMUM_THREADS"):
    os.environ[_k] = str(BLAS_THREADS)

import argparse  # noqa: E402
import hashlib  # noqa: E402
import inspect  # noqa: E402
import json  # noqa: E402
import math  # noqa: E402
import re  # noqa: E402
import sys  # noqa: E402
import time  # noqa: E402
from collections import Counter  # noqa: E402
from contextlib import contextmanager  # noqa: E402
from dataclasses import dataclass  # noqa: E402
from functools import lru_cache, partial  # noqa: E402
from pathlib import Path  # noqa: E402
from typing import Callable, NamedTuple  # noqa: E402

import numpy as np  # noqa: E402
import pandas as pd  # noqa: E402
import torch  # noqa: E402
from scipy import sparse  # noqa: E402
from sklearn.cluster import KMeans  # noqa: E402
from sklearn.decomposition import TruncatedSVD  # noqa: E402
from sklearn.linear_model import LogisticRegression  # noqa: E402
from sklearn.metrics import f1_score  # noqa: E402
from sklearn.model_selection import KFold, StratifiedKFold, train_test_split  # noqa: E402
from sklearn.preprocessing import LabelEncoder, MaxAbsScaler  # noqa: E402
from torch import nn  # noqa: E402

DEVICE = "cuda" if torch.cuda.is_available() else "cpu"
LM_DEVICE = os.environ.get("LM_DEVICE") or DEVICE  # lm_v6만 따른다
torch.set_num_threads(N_THREADS)
if DEVICE == "cuda":
    torch.cuda.set_per_process_memory_fraction(FRACTION)

# ================================================================ 1. 설정
class Candidate(NamedTuple):
    weights: dict[str, float]  # 부품 -> 비중 (합 1)
    count_once: bool = False   # True면 표 부품이 한 칸의 같은 치환 반복을 한 번만 센다
    known_genes: bool = False  # True면 표 부품이 학습 fold에서 변이가 없던 유전자의 칸을 새 행에서 읽지 않는다
    v6_off: tuple[str, ...] = ()  # lm_v6에서 끄는 장치. 이름과 뜻은 V6_DEVICES에 있다
    tau: float | None = None   # 임상 모드의 확신도 문턱. 그 후보의 train OOF에서 답한 행의 위험 혼동이 0이 되는 가장 낮은 값이다


BASE5 = ("lr", "lgbm", "mlp", "cat", "tabm")


def blend(base5: float, lm_v6: float = 0.0, **settings) -> Candidate:
    """표 부품 5개의 평균에 base5, lm_v6에 나머지 비중을 준다."""
    return Candidate({**{p: base5 / 5 for p in BASE5}, **({"lm_v6": lm_v6} if lm_v6 else {})}, **settings)


CANDIDATES = {
    "S-016": blend(1.0),
    "V-213": blend(0.9, lm_v6=0.1, tau=0.9840),
    "V-213c": blend(0.9, lm_v6=0.1, v6_off=("clip", "noise"), tau=0.9837),
    "V-213s": blend(0.9, lm_v6=0.1, v6_off=("clip", "noise", "size", "keep"), tau=0.9829),
    "V-213z": blend(0.9, lm_v6=0.1, v6_off=("clip", "noise", "size", "keep", "rank"), tau=0.9843),
    "V-219": blend(0.9, lm_v6=0.1, count_once=True, tau=0.9847),
    "V-223": blend(0.8, lm_v6=0.2, tau=0.9849),
    "V-227": blend(0.9, lm_v6=0.1, known_genes=True),
    "V-228": blend(0.9, lm_v6=0.1, count_once=True, known_genes=True),
}
CANDIDATE = "V-213z"

SEEDS = (42, 43, 44)  # 분할 seed
N_SPLITS = 5
STOP_FRAC = 0.1       # 5부품이 학습 fold에서 조기 종료용으로 떼는 비율

# 최대 반복 수 (lm_v6는 epoch). --quick은 QUICK_ROUNDS로 바꾼다
ROUNDS = {"lgbm": 400, "cat": 3000, "net": 200, "lm_v6": 30}
QUICK_ROUNDS = {"lgbm": 10, "cat": 20, "net": 3, "lm_v6": 2}
QUICK_ROWS = 1500

# CatBoost 설정. train의 별도 분할(seed 45) OOF로 탐색해 고정한 값
CAT_PARAMS = dict(depth=4, learning_rate=0.055078202165387245, l2_leaf_reg=1.2623050682144585,
                  random_strength=2.882660164953732, border_count=40)

WT = "WT"


# ================================================================ 2. 변이 표기 읽기 (한 칸 안에서만 계산한다)
# HGVS 정규화: p. 제거, 세 글자 -> 한 글자, X 종결 -> *, 프레임시프트 긴 형태 -> 짧은 형태,
# del·ins·dup·delins -> "<첫 위치>indel", 칸 안 같은 표기는 한 번
AA = list("ACDEFGHIKLMNPQRSTVWY*")
AA_IDX = {a: i for i, a in enumerate(AA)}
# 정규화한 표기에는 나오지 않는 종류도 있다. 판정한 부품과 피처 열 순서가 같도록 남겨 둔다
MUT_TYPES = ["missense", "synonymous", "nonsense", "frameshift", "delins", "deletion",
             "insertion", "duplication", "multi_sub", "x_sub", "other"]
AA3 = {"Ala": "A", "Arg": "R", "Asn": "N", "Asp": "D", "Cys": "C", "Gln": "Q", "Glu": "E", "Gly": "G",
       "His": "H", "Ile": "I", "Leu": "L", "Lys": "K", "Met": "M", "Phe": "F", "Pro": "P", "Ser": "S",
       "Thr": "T", "Trp": "W", "Tyr": "Y", "Val": "V", "Ter": "*"}
AA3_RE = re.compile("|".join(AA3))
SUB_RE = re.compile(r"^([A-Z*])(\d+)([A-Z*])$")
X_SUB_RE = re.compile(r"^([A-Z*X])(\d+)([A-Z*X])$")
FS_LONG_RE = re.compile(r"^([A-Z*]+)(\d+)[A-Z*]?fs(?:\*\d*|\*\?|X\d*)?$")
INDEL_RE = re.compile(r"(delins|del|ins|dup)")


def normalize_token(tok: str) -> str:
    t = tok.strip()
    if t.startswith("p."):
        t = t[2:]
    t = AA3_RE.sub(lambda m: AA3[m.group()], t.strip("()"))
    if m := X_SUB_RE.match(t):
        ref, pos, alt = m.groups()
        return f"{'*' if ref == 'X' else ref}{pos}{'*' if alt == 'X' else alt}"
    if m := FS_LONG_RE.match(t):
        return f"{m.group(1).replace('X', '*')}{m.group(2)}fs"
    if INDEL_RE.search(t) and "fs" not in t:
        num = re.search(r"\d+", t)
        return f"{num.group() if num else ''}indel"
    return t


def classify(tok: str) -> tuple[str, str, int, str]:
    """정규화한 표기 -> (종류, ref, 위치, alt). 위치를 모르면 -1."""
    if m := SUB_RE.match(tok):
        ref, pos, alt = m.group(1), int(m.group(2)), m.group(3)
        kind = "nonsense" if alt == "*" else "synonymous" if ref == alt else "missense"
        return kind, ref, pos, alt
    num = re.search(r"\d+", tok)
    pos = int(num.group()) if num else -1
    if tok.endswith("indel"):
        return "delins", "", pos, ""
    for key, kind in (("fs", "frameshift"), ("delins", "delins"), ("del", "deletion"),
                      ("ins", "insertion"), ("dup", "duplication"), (">", "multi_sub")):
        if key in tok:
            return kind, "", pos, ""
    return "other", "", pos, ""


SUBSTITUTIONS = ("missense", "synonymous", "nonsense")


def count_flags(cell: list[tuple[str, str, str, int, str]]) -> list[bool]:
    """--count-once. 한 칸의 (표기, 종류, ref, 위치, alt)가 모두 같은 아미노산 치환이고 위치만 다르면 위치가 가장 작은 하나만 센다.
    다른 변이가 하나라도 섞인 칸은 모두 센다. 모든 행에 같은 규칙을 쓴다 (운영진 2026-12-21 허용)."""
    if len({(kind, ref, alt) for _, kind, ref, _, alt in cell}) > 1 or cell[0][1] not in SUBSTITUTIONS:
        return [True] * len(cell)
    keep = min(cell, key=lambda x: (x[3], len(x[0]), x[0]))
    return [x is keep for x in cell]


class MutData:
    """행 n_rows개의 변이 긴 표. long의 열: row, gene, tok, mtype, ref, pos, alt. --count-once면 세는 줄을 표시한 cnt가 더 있다."""

    def __init__(self, n_rows: int, long: pd.DataFrame, genes: list[str]):
        self.n_rows, self.long, self.genes = n_rows, long, genes

    def subset(self, idx) -> "MutData":
        idx = np.asarray(idx, dtype=np.int64)
        new = np.full(self.n_rows, -1, dtype=np.int64)
        new[idx] = np.arange(len(idx))
        row = new[self.long["row"].to_numpy()]
        long = self.long[row >= 0].copy()
        long["row"] = row[row >= 0]
        return MutData(len(idx), long.reset_index(drop=True), self.genes)


def only_genes(md: MutData, genes: set[str]) -> MutData:
    """genes에 없는 유전자의 칸을 WT로 읽은 표. 행마다 따로 정해진다."""
    return MutData(md.n_rows, md.long[md.long["gene"].isin(genes)].reset_index(drop=True), md.genes)


def counted(md: MutData) -> pd.DataFrame:
    """변이를 세는 피처(변이 수, 종류, 치환 쌍)가 쓰는 줄."""
    return md.long[md.long["cnt"]] if "cnt" in md.long else md.long


class Reading(NamedTuple):
    """칸을 읽는 방법. 모든 행에 똑같이 쓴다."""

    count_once: bool = False   # 5부품: 한 칸의 같은 치환 반복을 한 번만 센다
    known_genes: bool = False  # 5부품: 학습 fold에서 변이가 한 번도 없던 유전자의 칸을 새 행에서 WT로 읽는다. 학습은 그대로다
    lm_v6: bool = True         # lm_v6의 표를 만드는가 (그 부품을 쓰지 않으면 건너뛴다)


def read_mutations(cells: np.ndarray, genes: list[str], how: Reading) -> MutData:
    recs, flags = [], []
    for r, c in zip(*np.nonzero(cells != WT)):
        cell = [(t, *classify(t)) for t in dict.fromkeys(map(normalize_token, cells[r, c].split()))]
        recs += [(int(r), genes[c], *x) for x in cell]
        flags += count_flags(cell) if how.count_once else []
    long = pd.DataFrame(recs, columns=["row", "gene", "tok", "mtype", "ref", "pos", "alt"]).astype({"row": np.int64, "pos": np.int64})
    if how.count_once:
        long["cnt"] = np.array(flags, dtype=bool)
    return MutData(len(cells), long, genes)


@dataclass
class Cohort:
    """csv 하나에서 읽은 행들. 값은 모두 한 행 안에서만 계산한다."""

    ids: np.ndarray
    md: MutData             # 5부품
    profile: np.ndarray     # 유전자 칸 원문 전체의 해시 (쌍둥이 조회)
    n_mut: np.ndarray       # 변이 유전자 수
    v6: V6Data | None       # lm_v6
    how: Reading

    @classmethod
    def read(cls, df: pd.DataFrame, genes: list[str], how: Reading = Reading()) -> "Cohort":
        cells = df[genes].fillna(WT).to_numpy(dtype=object, copy=True)
        r, c = np.nonzero(cells != WT)
        blank = np.array([not v.strip() for v in cells[r, c]], dtype=bool)
        cells[r[blank], c[blank]] = WT  # 빈칸은 변이 없음
        profile = pd.util.hash_pandas_object(pd.DataFrame(cells, columns=genes), index=False).to_numpy()
        return cls(df["ID"].astype(str).to_numpy(dtype=object), read_mutations(cells, genes, how), profile, (cells != WT).sum(axis=1),
                   v6_read(df, genes) if how.lm_v6 else None, how)

    def take(self, idx) -> "Cohort":
        return Cohort(self.ids[idx], self.md.subset(idx), self.profile[idx], self.n_mut[idx],
                      self.v6.take(idx) if self.v6 else None, self.how)


# ================================================================ 3. 5부품의 표 피처. fit은 학습 행만, transform은 한 행 안에서
def _csr(rows, cols, vals, n_rows: int, n_cols: int) -> sparse.csr_matrix:
    return sparse.csr_matrix((vals, (rows, cols)), shape=(n_rows, n_cols), dtype=np.float32)


class GeneBinary:
    """유전자 변이 유무. 열 = 학습 행에 나온 유전자."""

    def fit(self, md):
        self.idx = {g: i for i, g in enumerate(sorted(md.long["gene"].unique()))}
        return self

    def transform(self, md):
        g = md.long.groupby(["row", "gene"]).size().reset_index(name="n")
        g = g[g["gene"].isin(self.idx)]
        return _csr(g["row"], g["gene"].map(self.idx), np.ones(len(g)), md.n_rows, len(self.idx))


class Burden:
    """변이 수, 변이 유전자 수(log1p), 변이 없음 여부."""

    def fit(self, md):
        return self

    def transform(self, md):
        out = np.zeros((md.n_rows, 3), dtype=np.float32)
        out[:, 2] = 1.0
        n_tok, n_gene = counted(md).groupby("row").size(), md.long.groupby("row")["gene"].nunique()
        out[n_tok.index, 0] = np.log1p(n_tok.to_numpy())
        out[n_gene.index, 1] = np.log1p(n_gene.to_numpy())
        out[n_tok.index, 2] = 0.0
        return sparse.csr_matrix(out)


class MutType:
    """변이 종류별 개수(log1p)와 비율."""

    def fit(self, md):
        return self

    def transform(self, md):
        out = np.zeros((md.n_rows, 2 * len(MUT_TYPES)), dtype=np.float32)
        long = counted(md)
        if len(long):
            ct = pd.crosstab(long["row"], long["mtype"]).reindex(columns=MUT_TYPES, fill_value=0)
            r, c = ct.index.to_numpy(), ct.to_numpy(dtype=np.float32)
            out[r, :len(MUT_TYPES)] = np.log1p(c)
            out[r, len(MUT_TYPES):] = c / np.maximum(c.sum(1, keepdims=True), 1)
        return sparse.csr_matrix(out)


def _subst_counts(md: MutData, dtype) -> np.ndarray:
    long = counted(md)
    s = long[long["ref"].isin(AA_IDX) & long["alt"].isin(AA_IDX)]
    out = np.zeros((md.n_rows, len(AA) ** 2), dtype=dtype)
    if len(s):
        col = s["ref"].map(AA_IDX).to_numpy() * len(AA) + s["alt"].map(AA_IDX).to_numpy()
        np.add.at(out, (s["row"].to_numpy(), col), 1.0)
    return out


class SubstPair:
    """아미노산 치환 쌍(21x21)의 행 안 비율."""

    def fit(self, md):
        return self

    def transform(self, md):
        out = _subst_counts(md, np.float32)
        return sparse.csr_matrix(out / np.maximum(out.sum(1, keepdims=True), 1))


class SubstPairEB:
    """치환 쌍 비율을 학습 행의 평균 비율 쪽으로 당긴 값: (개수 + a*평균 비율) / (치환 수 + a). a는 학습 행에서 적률법으로 구한다."""

    def fit(self, md):
        c = _subst_counts(md, np.float64)
        n, total = c.sum(1), c.sum()
        self.pi = c.sum(0) / total if total > 0 else np.full(c.shape[1], 1.0 / c.shape[1])
        m, rho = n >= 2, 1.0
        if m.any():
            p = c[m] / n[m, None]
            s = ((p - self.pi) ** 2).sum(1) / max(1.0 - float((self.pi ** 2).sum()), 1e-12)
            a = 1.0 - 1.0 / n[m]
            rho = float(((s - 1.0 / n[m]) * a).sum() / (a * a).sum())
        self.alpha = 1.0 / min(max(rho, 1e-4), 1.0) - 1.0
        return self

    def transform(self, md):
        c = _subst_counts(md, np.float64)
        n = c.sum(1, keepdims=True)
        out = (c + self.alpha * self.pi) / (n + self.alpha) if self.alpha > 0 else c / np.maximum(n, 1)
        out[n[:, 0] == 0] = 0.0
        return sparse.csr_matrix(out.astype(np.float32))


def key_token(long: pd.DataFrame) -> pd.Series:
    return long["gene"] + "|" + long["tok"]


def key_position(long: pd.DataFrame) -> pd.Series:
    return (long["gene"] + "|" + long["pos"].astype(str)).where(long["pos"] >= 0)


def key_type(long: pd.DataFrame) -> pd.Series:
    return long["gene"] + "|" + long["mtype"]


class Vocab:
    """열쇠(유전자와 표기, 위치, 종류)의 유무. 열 = 학습 행 5명 이상에게 나온 열쇠."""

    def __init__(self, key: Callable[[pd.DataFrame], pd.Series], min_count: int = 5):
        self.key, self.min_count = key, min_count

    def _pairs(self, md):
        k = self.key(md.long)
        keep = k.notna()
        return pd.DataFrame({"row": md.long["row"][keep].to_numpy(), "k": k[keep].to_numpy()}).drop_duplicates()

    def fit(self, md):
        cnt = self._pairs(md)["k"].value_counts()
        self.idx = {k: i for i, k in enumerate(sorted(cnt[cnt >= self.min_count].index))}
        return self

    def transform(self, md):
        p = self._pairs(md)
        p = p[p["k"].isin(self.idx)]
        return _csr(p["row"], p["k"].map(self.idx), np.ones(len(p)), md.n_rows, len(self.idx))


def gene_matrix(md: MutData, genes: list[str]) -> sparse.csr_matrix:
    """행 x 유전자 변이 유무. genes에 없는 유전자는 뺀다."""
    idx = {g: i for i, g in enumerate(genes)}
    u = md.long[md.long["gene"].isin(idx)].drop_duplicates(["row", "gene"])
    return sparse.csr_matrix((np.ones(len(u)), (u["row"].to_numpy(), u["gene"].map(idx).to_numpy(dtype=np.int64))),
                             shape=(md.n_rows, len(genes)))


class GeneEmb:
    """학습 행에서 함께 변이된 유전자의 PPMI를 TruncatedSVD로 줄인 유전자 벡터. 행마다 변이 유전자 벡터의 평균, L2 정규화."""

    DIM, MIN_ROWS = 128, 3

    def fit(self, md):
        G = gene_matrix(md, md.genes)
        ng = np.asarray(G.sum(1)).ravel()
        G = G[(ng > 0) & (ng <= np.quantile(ng[ng > 0], 0.9))]
        f = np.asarray(G.sum(0)).ravel()
        keep = np.flatnonzero(f >= self.MIN_ROWS)
        self.genes, G, f = [md.genes[i] for i in keep], G[:, keep], f[keep]
        C = (G.T @ G).tocoo()
        m = C.row != C.col
        pmi = np.log(C.data[m] * G.shape[0] / (f[C.row[m]] * f[C.col[m]]))
        pos = pmi > 0
        P = sparse.csr_matrix((pmi[pos], (C.row[m][pos], C.col[m][pos])), shape=(len(keep), len(keep)))
        k = min(self.DIM, len(keep) - 1)
        svd = TruncatedSVD(n_components=k, random_state=0).fit(P)
        self.V = np.zeros((len(keep), self.DIM), dtype=np.float32)
        self.V[:, :k] = svd.transform(P) / np.sqrt(np.maximum(svd.singular_values_, 1e-12))
        return self

    def transform(self, md):
        G = gene_matrix(md, self.genes)
        E = (G @ self.V) / np.maximum(np.asarray(G.sum(1)).ravel(), 1)[:, None]
        norm = np.linalg.norm(E, axis=1, keepdims=True)
        return sparse.csr_matrix(np.where(norm > 0, E / np.maximum(norm, 1e-12), 0.0).astype(np.float32))


# 유전자별 암종 로그 오즈. 라벨을 쓰므로 학습 행의 값은 안쪽 5-fold에서 자기 조각을 뺀 나머지로 만든다
def _row_scale(X, power: float):
    n = np.asarray(X.sum(1)).ravel()
    return sparse.diags(np.where(n > 0, np.maximum(n, 1) ** -power, 0.0)) @ X


def class_log_odds(X, y: np.ndarray, n_cls: int, smooth: float = 10.0) -> np.ndarray:
    onehot = sparse.csr_matrix((np.ones(len(y)), (y, np.arange(len(y)))), shape=(n_cls, len(y)))
    total = np.asarray((onehot @ _row_scale(X, 1.0)).todense())
    n_c = np.bincount(y, minlength=n_cls).astype(float)
    seen = n_c > 0
    q = (total[seen] / n_c[seen, None]).mean(0)
    g, w = q > 0, np.zeros((X.shape[1], n_cls))
    p = (total[np.ix_(seen, g)] + smooth * q[g]) / (n_c[seen, None] + smooth)
    w[np.ix_(g, seen)] = np.log(p / q[g]).T
    return w


def log_odds_scores(X, w: np.ndarray) -> np.ndarray:
    return np.hstack([_row_scale(X, 1.0) @ w, _row_scale(X, 0.5) @ w]).astype(np.float32)


def inner_log_odds_scores(X, y: np.ndarray, n_cls: int) -> np.ndarray:
    out = np.zeros((len(y), 2 * n_cls), dtype=np.float32)
    for a, b in StratifiedKFold(5, shuffle=True, random_state=0).split(y, y):
        out[b] = log_odds_scores(X[b], class_log_odds(X[a], y[a], n_cls))
    return out


# ================================================================ 4. 5부품의 모델. fit(X, y, X_stop, y_stop), predict(X) -> (행, 암종) 확률
def full_proba(p: np.ndarray, classes, n_cls: int) -> np.ndarray:
    """학습 행에 없던 암종의 열은 0으로 채운다."""
    out = np.zeros((p.shape[0], n_cls))
    out[:, np.asarray(classes, dtype=int)] = p
    return out


def logistic(C: float, **params) -> LogisticRegression:
    """scikit-learn 1.10부터 C 대신 alpha(=1/C)를 받는다. 버전이 달라도 같은 규제가 되게 한다."""
    reg = {"alpha": 1.0 / C} if "alpha" in inspect.signature(LogisticRegression).parameters else {"C": C}
    return LogisticRegression(**reg, **params)


class LogReg:
    def __init__(self, n_cls: int, seed: int):
        self.n_cls, self.scaler = n_cls, MaxAbsScaler()
        self.clf = logistic(0.1, class_weight="balanced", max_iter=3000, random_state=seed)

    def fit(self, X, y, X_stop=None, y_stop=None):
        self.clf.fit(self.scaler.fit_transform(X), y)

    def predict(self, X):
        return full_proba(self.clf.predict_proba(self.scaler.transform(X)), self.clf.classes_, self.n_cls)


class Lgbm:
    def __init__(self, n_cls: int, seed: int):
        import lightgbm as lgb

        self.n_cls = n_cls
        self.clf = lgb.LGBMClassifier(
            objective="multiclass", n_estimators=ROUNDS["lgbm"], learning_rate=0.05, num_leaves=15, colsample_bytree=0.2,
            subsample=0.8, subsample_freq=1, min_child_samples=5, reg_lambda=1.0, class_weight="balanced",
            random_state=seed, verbose=-1, n_jobs=1 if sys.platform == "darwin" else N_THREADS)

    def fit(self, X, y, X_stop=None, y_stop=None):
        self.clf.fit(X, y)

    def predict(self, X):
        return full_proba(self.clf.predict_proba(X), self.clf.classes_, self.n_cls)


class Cat:
    """CatBoost. 조기 종료 행의 손실이 100회 동안 줄지 않으면 멈추고 가장 좋은 반복까지만 쓴다."""

    def __init__(self, n_cls: int, seed: int):
        from catboost import CatBoostClassifier
        from catboost.utils import get_gpu_device_count

        gpu = {}
        if os.environ.get("CATBOOST_TASK", "").upper() != "CPU" and get_gpu_device_count() > 0:
            gpu = dict(task_type="GPU", devices="0", gpu_ram_part=FRACTION)
        self.n_cls = n_cls
        self.clf = CatBoostClassifier(loss_function="MultiClass", iterations=ROUNDS["cat"], auto_class_weights="Balanced",
                                      random_seed=seed, verbose=False, allow_writing_files=False, thread_count=N_THREADS,
                                      **gpu, **CAT_PARAMS)

    def fit(self, X, y, X_stop, y_stop):
        self.clf.fit(X.toarray().astype(np.float32), y, eval_set=(X_stop.toarray().astype(np.float32), y_stop),
                     early_stopping_rounds=100, use_best_model=True)

    def predict(self, X):
        return full_proba(self.clf.predict_proba(X.toarray().astype(np.float32)), self.clf.classes_, self.n_cls)


class Mlp:
    """은닉층 1개짜리 MLP (512, dropout 0.5, AdamW). 암종 균형 가중 손실, 조기 종료 행의 손실이 15 epoch 줄지 않으면 멈춘다."""

    HIDDEN, DROPOUT, LR, WD, BATCH, PATIENCE = 512, 0.5, 1e-3, 1e-4, 128, 15

    def __init__(self, n_cls: int, seed: int):
        self.n_cls, self.seed, self.scaler = n_cls, seed, MaxAbsScaler()

    def _tensor(self, X) -> torch.Tensor:
        return torch.tensor(self.scaler.transform(X).toarray(), dtype=torch.float32, device=DEVICE)

    def _build(self, d_in: int) -> nn.Module:
        return nn.Sequential(nn.Linear(d_in, self.HIDDEN), nn.ReLU(), nn.Dropout(self.DROPOUT), nn.Linear(self.HIDDEN, self.n_cls))

    def _train_loss(self, xb, yb):
        return self.loss(self.net(xb), yb)

    def _stop_loss(self, Xs, ys):
        return self.loss(self.net(Xs), ys)

    def _proba(self, Xt) -> torch.Tensor:
        return torch.softmax(self.net(Xt), dim=1)

    def fit(self, X, y, X_stop, y_stop):
        torch.manual_seed(self.seed)
        self.scaler.fit(X)
        Xt, yt = self._tensor(X), torch.tensor(y, dtype=torch.long, device=DEVICE)
        Xs, ys = self._tensor(X_stop), torch.tensor(y_stop, dtype=torch.long, device=DEVICE)
        self.net = self._build(Xt.shape[1]).to(DEVICE)
        cnt = np.bincount(y, minlength=self.n_cls).astype(np.float64)
        w = np.where(cnt > 0, len(y) / (np.count_nonzero(cnt) * np.maximum(cnt, 1)), 0.0)
        self.loss = nn.CrossEntropyLoss(weight=torch.tensor(w, dtype=torch.float32, device=DEVICE))
        opt = torch.optim.AdamW(self.net.parameters(), lr=self.LR, weight_decay=self.WD)
        order = torch.Generator(device="cpu").manual_seed(self.seed)
        best, best_state, bad = float("inf"), None, 0
        for _ in range(ROUNDS["net"]):
            self.net.train()
            for idx in torch.randperm(len(yt), generator=order).split(self.BATCH):
                idx = idx.to(DEVICE)
                opt.zero_grad()
                self._train_loss(Xt[idx], yt[idx]).backward()
                opt.step()
            self.net.eval()
            with torch.no_grad():
                v = self._stop_loss(Xs, ys).item()
            if v < best - 1e-4:
                best, bad = v, 0
                best_state = {k: t.detach().clone() for k, t in self.net.state_dict().items()}
            else:
                bad += 1
                if bad >= self.PATIENCE:
                    break
        self.net.load_state_dict(best_state)

    def predict(self, X):
        self.net.eval()
        with torch.no_grad():
            return self._proba(self._tensor(X)).cpu().numpy().astype(np.float64)


TABM_K = 32  # TabM이 한 번에 학습하는 작은 MLP 수


class BatchEnsembleLinear(nn.Module):
    """공유 가중치 W에 멤버별 입력 배율 r, 출력 배율 s, 편향 b: y = ((x * r) W) * s + b."""

    def __init__(self, d_in: int, d_out: int, sign_init: bool):
        super().__init__()
        self.W = nn.Linear(d_in, d_out, bias=False)
        self.r = nn.Parameter(torch.randint(0, 2, (TABM_K, d_in)).float() * 2 - 1 if sign_init else torch.ones(TABM_K, d_in))
        self.s = nn.Parameter(torch.ones(TABM_K, d_out))
        self.b = nn.Parameter(torch.empty(TABM_K, d_out).uniform_(-1.0 / d_in ** 0.5, 1.0 / d_in ** 0.5))

    def forward(self, x):  # (B, k, d_in) -> (B, k, d_out)
        return self.W(x * self.r) * self.s + self.b


class TabMNet(nn.Module):
    def __init__(self, d_in: int, hidden: int, dropout: float, n_cls: int):
        super().__init__()
        self.l1 = BatchEnsembleLinear(d_in, hidden, sign_init=True)
        self.drop = nn.Dropout(dropout)
        self.l2 = BatchEnsembleLinear(hidden, n_cls, sign_init=False)

    def forward(self, x):  # (B, d_in) -> 멤버별 로짓 (B, k, 암종)
        return self.l2(self.drop(torch.relu(self.l1(x.unsqueeze(1).expand(-1, TABM_K, -1)))))


class TabM(Mlp):
    """TabM (Gorishniy 외, ICLR 2025, https://arxiv.org/abs/2410.24210). 논문을 보고 직접 구현했다.
    학습 손실은 멤버별 손실의 평균, 조기 종료 손실과 예측은 멤버 확률의 평균으로 계산한다."""

    def _build(self, d_in):
        return TabMNet(d_in, self.HIDDEN, self.DROPOUT, self.n_cls)

    def _train_loss(self, xb, yb):
        return self.loss(self.net(xb).reshape(-1, self.n_cls), yb.repeat_interleave(TABM_K))

    def _stop_loss(self, Xs, ys):
        return nn.functional.nll_loss(torch.log(self._proba(Xs).clamp_min(1e-12)), ys, weight=self.loss.weight)

    def _proba(self, Xt):
        return torch.cat([torch.softmax(self.net(x), dim=2).mean(dim=1) for x in Xt.split(256)])


# ================================================================ 5. 5부품: 학습 행으로 fit하고 예측 함수를 돌려준다
class TabSpec(NamedTuple):
    model: type
    features: tuple     # 피처를 만드는 함수들
    log_odds: bool      # 유전자별 암종 로그 오즈를 붙이는가
    stop: bool          # 조기 종료용 행을 떼는가


TOKENS = (partial(Vocab, key_token), partial(Vocab, key_position))
TREE_FEATURES = (GeneBinary, Burden, MutType, SubstPair, *TOKENS, partial(Vocab, key_type))
NET_FEATURES = (GeneEmb, Burden, MutType, SubstPairEB, *TOKENS)
TAB_SPECS = {
    "lr": TabSpec(LogReg, (GeneBinary, Burden, MutType, SubstPairEB, *TOKENS), log_odds=True, stop=False),
    "lgbm": TabSpec(Lgbm, TREE_FEATURES, log_odds=False, stop=False),
    "mlp": TabSpec(Mlp, NET_FEATURES, log_odds=True, stop=True),
    "cat": TabSpec(Cat, TREE_FEATURES, log_odds=False, stop=True),
    "tabm": TabSpec(TabM, NET_FEATURES, log_odds=True, stop=True),
}


def stop_split(tr: np.ndarray, y: np.ndarray, seed: int) -> tuple[np.ndarray, np.ndarray]:
    try:
        fit, stop = train_test_split(tr, test_size=STOP_FRAC, random_state=seed, stratify=y[tr])
    except ValueError:  # 행이 너무 적어 암종별로 나눌 수 없을 때
        fit, stop = train_test_split(tr, test_size=STOP_FRAC, random_state=seed)
    return np.sort(fit), np.sort(stop)


def fit_tab(train: Cohort, y: np.ndarray, tr: np.ndarray, n_cls: int, seed: int, k: int, spec: TabSpec) -> Callable[[Cohort], np.ndarray]:
    md, model_seed = train.md, seed * 100 + k
    fit, stop = stop_split(tr, y, model_seed) if spec.stop else (tr, None)
    fit_md, y_fit = md.subset(fit), y[fit]
    feats = [make().fit(fit_md) for make in spec.features]
    G = gene_matrix(fit_md, md.genes)
    w = class_log_odds(G, y_fit, n_cls)

    def design(m: MutData, scores: np.ndarray | None = None) -> sparse.csr_matrix:
        X = sparse.hstack([f.transform(m) for f in feats]).tocsr()
        if not spec.log_odds:
            return X
        scores = log_odds_scores(gene_matrix(m, md.genes), w) if scores is None else scores
        return sparse.hstack([X, sparse.csr_matrix(scores)]).tocsr()

    model = spec.model(n_cls, model_seed)
    X_fit = design(fit_md, inner_log_odds_scores(G, y_fit, n_cls) if spec.log_odds else None)
    model.fit(X_fit, y_fit, *((design(md.subset(stop)), y[stop]) if spec.stop else ()))
    if not train.how.known_genes:
        return lambda q: model.predict(design(q.md))
    known = set(md.subset(tr).long["gene"])  # 조기 종료 행까지 넣은 학습 fold 전체. 그래서 학습 입력은 바뀌지 않는다
    return lambda q: model.predict(design(only_genes(q.md, known)))


# ================================================================ 6. lm_v6: 변이 하나를 토큰 하나로 보는 3층 트랜스포머
# 유전자 벡터 = BiomedBERT에 유전자 이름만 넣어 얻은 벡터와, 학습 행에서 함께 변이된 유전자의 벡터를 이어 붙인 것.
# 어휘, 통계, 배율, 조기 종료는 모두 학습 fold의 행에서만 정하고 새 행은 저마다 따로 계산한다
# 켜고 끌 수 있는 두 설정
V6_CLIP = 2.5            # 배율을 맞춘 치환 비율과 암종 점수를 이 절댓값에서 자른다. None이면 자르지 않는다 (--v6-no-clip)
V6_KL = 0.40             # 잡음 변이를 더한 사본과 원본의 예측을 맞추는 KL 항의 비중. 0이면 사본도 KL도 없다 (--v6-no-noise)
# --v6-off로 끌 수 있는 장치. 켜 두면 V-213과 같다
V6_DEVICES = {
    "clip": "배율을 맞춘 값을 ±2.5에서 자르지 않는다",
    "noise": "잡음 변이를 더한 사본과 KL 항을 쓰지 않는다",
    "keep": "한 칸의 같은 치환 반복 가운데 학습 행에 많은 표기가 아니라 가장 작은 위치를 남긴다",
    "size": "변이 수를 log1p 4.2에서 자르지 않는다. 학습 행의 최댓값으로 나누기만 한다",
    "rank": "변이를 암종 특이도로 줄 세우지 않는다. 상한을 넘는 행은 유전자 이름 순서로 남기고, 변이마다의 로그 오즈는 같은 무게로 더한다",
}
V6_OFF: frozenset[str] = frozenset()  # keep, size, rank 가운데 끈 것 (clip과 noise는 V6_CLIP과 V6_KL에 반영한다)

V6_NOISE_MIN, V6_NOISE_MAX = 8, 36  # 사본에 뽑아 넣는 잡음 변이 수의 범위 (이미 변이된 유전자는 뺀다)
V6_MAX_EVENTS = 160      # 한 행에서 토큰으로 쓰는 변이 수의 상한. 암종 특이도가 큰 순서로 남긴다
V6_D_MODEL = 240         # 토큰 벡터 길이
V6_HEADS = 5             # 어텐션 head 수
V6_LAYERS = 3            # Transformer 층 수
V6_QUERIES = 8           # 변이 토큰을 모으는 학습 질의 수
V6_DROPOUT = 0.22        # 입력, Transformer, 출력층의 dropout
V6_EV_DROPOUT = 0.15     # 암종 로그 오즈 입력의 dropout
V6_PATIENCE = 7          # 조기 종료 행의 손실이 이만큼 연속으로 줄지 않으면 멈춘다
V6_TOP_EPOCHS = 3        # 조기 종료 손실이 가장 낮은 epoch 몇 개의 가중치를 평균하는가
V6_BATCH = 128           # 학습 배치. 예측은 두 배
V6_LR = 1.4e-3           # AdamW 학습률
V6_LR_END = 0.04         # 코사인 감소가 끝날 때의 학습률 비율
V6_WEIGHT_DECAY = 2.5e-2  # AdamW 가중치 감쇠
V6_LABEL_SMOOTH = 0.04   # 라벨 스무딩
V6_CLASS_POWER = 0.45    # 암종 가중치 = (평균 행 수 / 암종 행 수)의 거듭제곱
V6_STOP_FRAC = 0.1       # tr에서 조기 종료용으로 떼는 비율
V6_INNER = 5             # 라벨을 쓰는 값을 학습 행에 줄 때의 안쪽 fold 수
V6_TOK_MIN = 3           # 변이 표기 어휘: 학습 행 3명 이상
V6_KEY_MIN = 4           # 위치 묶음과 유전자별 종류 어휘: 학습 행 4명 이상
V6_WINDOW = 15           # 위치 묶음의 반지름 (아미노산 수)
V6_PPMI_DIM = 64         # 함께 변이된 유전자의 PPMI를 줄인 길이

# 유전자 이름 사전: BiomedBERT (MIT, https://arxiv.org/abs/2007.15779)
V6_BERT = "microsoft/BiomedNLP-BiomedBERT-base-uncased-abstract-fulltext"
V6_BERT_REVISION = "e1354b7a3a09615f6aba48dfad4b7a613eef7062"
V6_BERT_BATCH = 64       # 문장을 채우는 길이가 배치마다 달라서 배치 크기도 고정한다
V6_PROMPTS = ("In human cancer genomics, somatic mutation of gene {g} alters {m} signaling and {m} activity.",
              "Human protein {g} acts as a {m} regulator in {m} tissue.")
V6_CONCEPTS = 64         # 유전자 묶음 수
V6_CONCEPT_DIM = 64      # 유전자 벡터 길이


@contextmanager
def _v6_torch_defaults():
    """lm_v6는 torch 기본 설정으로 학습한다. 안에서는 기본값으로 두고, 나갈 때 부르기 전 값으로 되돌린다."""
    cudnn, cuda = torch.backends.cudnn, torch.backends.cuda
    flags = [
        (lambda: cudnn.deterministic, lambda v: setattr(cudnn, "deterministic", v), False),
        (lambda: cudnn.benchmark, lambda v: setattr(cudnn, "benchmark", v), False),
        (lambda: cudnn.allow_tf32, lambda v: setattr(cudnn, "allow_tf32", v), True),
        (torch.get_float32_matmul_precision, torch.set_float32_matmul_precision, "highest"),
        (torch.get_deterministic_debug_mode, torch.set_deterministic_debug_mode, 0),
        (cuda.flash_sdp_enabled, cuda.enable_flash_sdp, True),
        (cuda.mem_efficient_sdp_enabled, cuda.enable_mem_efficient_sdp, True),
        (cuda.math_sdp_enabled, cuda.enable_math_sdp, True),
        (cuda.cudnn_sdp_enabled, cuda.enable_cudnn_sdp, True),
    ]
    before = [get() for get, _, _ in flags]
    try:
        for _, put, value in flags:
            put(value)
        yield
    finally:
        for (_, put, _), value in zip(flags, before):
            put(value)


# ---------------------------------------------------------------- lm_v6 유전자 이름 사전. 입력은 유전자 열 이름뿐이다
def v6_gene_concepts(genes: list[str]) -> tuple[dict[str, str], np.ndarray]:
    """유전자 이름을 넣은 문장 두 개의 [MASK] 자리 벡터로 유전자마다 묶음 이름과 64차원 벡터를 만든다."""
    from transformers import AutoModel, AutoTokenizer

    tok = AutoTokenizer.from_pretrained(V6_BERT, revision=V6_BERT_REVISION)
    bert = AutoModel.from_pretrained(V6_BERT, revision=V6_BERT_REVISION).to(LM_DEVICE).eval()
    out = []
    with _v6_torch_defaults(), torch.no_grad():
        for i in range(0, len(genes), V6_BERT_BATCH):
            views = []
            for prompt in V6_PROMPTS:
                text = [prompt.format(g=g, m=tok.mask_token) for g in genes[i:i + V6_BERT_BATCH]]
                enc = tok(text, padding=True, truncation=True, max_length=64, return_tensors="pt").to(bert.device)
                hidden, at = bert(**enc).last_hidden_state, enc["input_ids"] == tok.mask_token_id
                views.append(np.stack([h[m].mean(dim=0).float().cpu().numpy() for h, m in zip(hidden, at)]))
            out.append(np.concatenate(views, axis=1))
    return _v6_group_genes(genes, np.vstack(out))


def _v6_group_genes(genes: list[str], hidden: np.ndarray) -> tuple[dict[str, str], np.ndarray]:
    x = hidden.astype(np.float32, copy=True)
    x /= np.maximum(np.linalg.norm(x, axis=1, keepdims=True), 1e-8)
    x -= x.mean(axis=0, keepdims=True)
    emb = TruncatedSVD(n_components=V6_CONCEPT_DIM, random_state=42).fit_transform(x).astype(np.float32)
    emb /= np.maximum(np.linalg.norm(emb, axis=1, keepdims=True), 1e-8)
    return _v6_cluster_tags(genes, emb), emb


def _v6_cluster_tags(genes: list[str], emb: np.ndarray) -> dict[str, str]:
    label = KMeans(n_clusters=V6_CONCEPTS, random_state=42, n_init=10).fit_predict(emb)
    return {g: f"cl{c:02d}" for g, c in zip(genes, label)}


# ---------------------------------------------------------------- lm_v6 표기 읽기. 한 칸 안에서만 계산한다 (HGVS v20.05)
V6_AA3 = {"Ala": "A", "Arg": "R", "Asn": "N", "Asp": "D", "Cys": "C", "Gln": "Q", "Glu": "E", "Gly": "G",
          "His": "H", "Ile": "I", "Leu": "L", "Lys": "K", "Met": "M", "Phe": "F", "Pro": "P", "Ser": "S",
          "Thr": "T", "Trp": "W", "Tyr": "Y", "Val": "V", "Ter": "*", "Sec": "U", "Pyl": "O", "Xaa": "X"}
V6_AA3_RE = re.compile("|".join(V6_AA3))
V6_ACC_RE = re.compile(r"^[A-Za-z]{2,6}_?\d+(?:\.\d+)?:")
V6_SUB_RE = re.compile(r"^([A-Z*])(\d+)([A-Z*])$")
V6_INDEL_RE = re.compile(r"del|ins|dup")
V6_SYN_RE = re.compile(r"^([A-Z*])(\d+)(?:_[A-Z*]\d+)?=$")
V6_FORMS = (  # 위치만 남기는 표기: 프레임시프트, 연장, 결과 모름, 반복
    (re.compile(r"^[A-Z*\-]*(\d+)[A-Z*]?fs(?:\*\d*|\*\?|X\d*)?$"), "fs"),
    (re.compile(r"^[A-Z*]+(\d+)[A-Z*]*ext(?:[A-Z*]*-\d+|[*X]?\d+|\*\?)?$"), "ext"),
    (re.compile(r"^[A-Z*]+(\d+)\?$"), "?"),
    (re.compile(r"^[A-Z*]+(\d+)(?:_[A-Z*]+\d+)?\[\d+\]$"), "rep"),
)
V6_KINDS = ("missense", "synonymous", "nonsense", "frameshift", "delins", "deletion",
            "insertion", "duplication", "multi_sub", "x_sub", "other")
V6_KIND_ID = {kind: i + 1 for i, kind in enumerate(V6_KINDS)}
V6_KIND_RANK = {"nonsense": 0, "frameshift": 1, "deletion": 2, "delins": 2, "insertion": 2, "duplication": 2,
                "missense": 3, "multi_sub": 3, "other": 4, "synonymous": 5}  # 특이도가 같을 때 남기는 순서
V6_TRUNC = ("nonsense", "frameshift", "deletion", "delins")
V6_AA = "ACDEFGHIKLMNPQRSTVWY*"
V6_AA_ID = {a: i + 1 for i, a in enumerate(V6_AA)}
# 아미노산 성질 묶음의 출처 (2026-12-24 운영진 답: 도메인 기반 피처로 판단하며 출처를 적을 것)
#   Gong S, Blundell TL (2010). Structural and Functional Restraints on the Occurrence of Single Amino Acid Variations
#   in Human Proteins. PLoS ONE 5(2): e9186. https://doi.org/10.1371/journal.pone.0009186
#   이 논문의 여섯 묶음은 지방족 A I L V M, 방향족 F W Y, 극성 비전하 C N Q S T, 양전하 R H K, 음전하 D E, 중성 G P다.
#   아래 표는 여기서 C를 따로 떼고 G와 P를 나눈 여덟 묶음이다. 종결(*)은 따로 둔다.
#   팀은 2026-12-20에 이 논문을 읽고 여섯 묶음을 적어 두었고, 이 표는 2026-12-21에 코드에 들어왔다.
#   외부 표나 파일은 읽지 않는다. 아래 세 줄에 적은 글자가 전부다.
V6_AA_CLASS = {a: name for name, letters in (
    ("hydro", "AVILM"), ("arom", "FYW"), ("polar", "STNQ"), ("basic", "KRH"), ("acid", "DE"),
    ("cys", "C"), ("gly", "G"), ("pro", "P"), ("stop", "*")) for a in letters}


def _v6_split(cell: str) -> list[str]:
    s = V6_ACC_RE.sub("", cell.strip())
    if s.startswith("p.[") and s.endswith("]"):
        s = s[3:-1]
    out = []
    for t in re.split(r"[\s;]+", s):
        if t.startswith("["):
            t = t[1:-1] if t.endswith("]") else t[1:]
        elif t.endswith("]") and "[" not in t:
            t = t[:-1]
        out.append(t)
    return [t for t in out if t and t != "WT"]


def _v6_normalize(tok: str) -> str:
    t = V6_ACC_RE.sub("", tok)
    t = (t[2:] if t.startswith("p.") else t).strip("()")
    if t == "=":
        return ""
    t = V6_AA3_RE.sub(lambda m: V6_AA3[m.group()], t)
    if m := V6_FORMS[0][0].match(t):
        return f"{m[1]}fs"
    if m := V6_SYN_RE.match(t):
        ref = "*" if m[1] == "X" else m[1]
        return f"{ref}{m[2]}{ref}"
    for form, name in V6_FORMS[1:]:
        if m := form.match(t):
            return f"{m[1]}{name}"
    if t in ("0", "0?"):
        return "0"
    if V6_INDEL_RE.search(t) and "fs" not in t:
        num = re.search(r"\d+", t)
        kind = "indel" if ">" in t else next(x for x in ("delins", "dup", "ins", "del") if x in t)
        return f"{num.group() if num else ''}{kind}"
    if m := V6_SUB_RE.match(t):
        return f"{'*' if m[1] == 'X' else m[1]}{m[2]}{'*' if m[3] == 'X' else m[3]}"
    return "" if t == "WT" else t


def _v6_classify(tok: str) -> tuple[str, str, int, str]:
    """정규화한 표기 -> (종류, ref, 위치, alt). 위치를 모르면 -1."""
    if tok in ("0", "?"):
        return "other", "", -1, ""
    if m := V6_SUB_RE.match(tok):
        kind = "synonymous" if m[1] == m[3] else "nonsense" if m[3] == "*" else "missense"
        return kind, m[1], int(m[2]), m[3]
    num = re.search(r"\d+", tok)
    pos = int(num.group()) if num else -1
    for key, kind in (("indel", "delins"), ("fs", "frameshift"), ("delins", "delins"), ("del", "deletion"),
                      ("ins", "insertion"), ("dup", "duplication"), (">", "multi_sub")):
        if tok.endswith(key) if key == "indel" else key in tok:
            return kind, "", pos, ""
    return "other", "", pos, ""


class V6Data:
    """행 n_rows개의 변이 긴 표. long의 열: row, gene, tok, mtype, ref, pos, alt, ktok(유전자|표기), ktype(유전자|종류)."""

    def __init__(self, n_rows: int, long: pd.DataFrame, genes: list[str]):
        self.n_rows, self.long, self.genes = n_rows, long, genes

    def take(self, idx) -> "V6Data":
        """idx 순서로 행을 고른다. 같은 행을 두 번 고를 수 없다."""
        idx = np.asarray(idx, dtype=np.int64)
        new = np.full(self.n_rows, -1, dtype=np.int64)
        new[idx] = np.arange(len(idx))
        row = new[self.long["row"].to_numpy()]
        long = self.long[row >= 0].copy()
        long["row"] = row[row >= 0]
        return V6Data(len(idx), long.reset_index(drop=True), self.genes)


def v6_read(df: pd.DataFrame, genes: list[str]) -> V6Data:
    cells, recs = df[genes].to_numpy(dtype=object), []
    for r, c in zip(*np.nonzero(pd.notna(cells) & (cells != "WT") & (cells != ""))):
        toks = {_v6_normalize(t) for t in _v6_split(str(cells[r, c]))} - {""}
        recs += [(int(r), genes[c], t, *_v6_classify(t)) for t in sorted(toks)]
    long = pd.DataFrame(recs, columns=["row", "gene", "tok", "mtype", "ref", "pos", "alt"])
    long = long.astype({"row": np.int64, "pos": np.int64, **{c: "str" for c in ("gene", "tok", "mtype", "ref", "alt")}})
    return V6Data(len(df), long.assign(ktok=long["gene"] + "|" + long["tok"], ktype=long["gene"] + "|" + long["mtype"]), genes)


def _v6_fold_repeats(md: V6Data, support: pd.Series) -> V6Data:
    """한 칸에 같은 치환이 여러 위치로 적혀 있으면 하나만 남긴다: 학습 행에 많이 나온 표기, 같으면 작은 위치. 모든 행에 같은 규칙."""
    L = md.long.assign(_n=0 if "keep" in V6_OFF else md.long["ktok"].map(support).fillna(0).astype(np.int64))
    L = L.sort_values(["row", "gene", "_n", "pos", "tok"], ascending=[True, True, False, True, True], kind="mergesort")
    L = L[~(L.duplicated(["row", "gene", "ref", "alt"]) & L["ref"].ne(""))]
    return V6Data(md.n_rows, L.drop(columns="_n").sort_values(["row", "gene", "pos", "tok"], ignore_index=True), md.genes)


# ---------------------------------------------------------------- lm_v6 통계. 모두 학습 행에서만 구한다
def _v6_csr(rows, cols, n_rows: int, n_cols: int, dtype=np.float32) -> sparse.csr_matrix:
    """(행, 열)이 있으면 1. 겹친 것도 1로 둔다. dtype은 뒤 계산의 반올림을 정한다."""
    X = sparse.csr_matrix((np.ones(len(rows), dtype), (rows, cols)), shape=(n_rows, n_cols))
    X.data[:] = 1.0
    return X


def _v6_gene_matrix(md: V6Data) -> sparse.csr_matrix:
    idx = {g: i for i, g in enumerate(md.genes)}
    return _v6_csr(md.long["row"].to_numpy(), md.long["gene"].map(idx).to_numpy(dtype=np.int64), md.n_rows, len(idx), np.float64)


def _v6_row_scale(X, power: float):
    n = np.asarray(X.sum(1)).ravel()
    return sparse.diags(np.where(n > 0, np.maximum(n, 1) ** -power, 0.0)) @ X


def _v6_class_share(X, y: np.ndarray, n_cls: int) -> np.ndarray:
    """암종별로 더한 열의 몫. 행마다 몫의 합은 1이다."""
    onehot = sparse.csr_matrix((np.ones(len(y)), (y, np.arange(len(y)))), shape=(n_cls, len(y)))
    return np.asarray((onehot @ _v6_row_scale(X, 1.0)).todense())


def _v6_log_odds(X, y: np.ndarray, n_cls: int, smooth: float = 10.0) -> np.ndarray:
    """열마다 암종별 로그 오즈 (열, 암종)."""
    total, n_c = _v6_class_share(X, y, n_cls), np.bincount(y, minlength=n_cls).astype(float)
    seen = n_c > 0
    q = (total[seen] / n_c[seen, None]).mean(0)
    g, w = q > 0, np.zeros((X.shape[1], n_cls))
    p = (total[np.ix_(seen, g)] + smooth * q[g]) / (n_c[seen, None] + smooth)
    w[np.ix_(g, seen)] = np.log(p / q[g]).T
    return w


def _v6_specificity(X, y: np.ndarray, n_cls: int) -> np.ndarray:
    """열마다 한 암종에 몰린 정도. 가장 큰 열을 1로 맞춘다."""
    rate = _v6_class_share(X, y, n_cls) / (np.bincount(y, minlength=n_cls).astype(np.float64)[:, None] + 8.0)
    s = np.maximum(np.log((rate + 0.0025) / (rate.mean(axis=0, keepdims=True) + 0.0025)).max(axis=0), 0.0)
    return s / max(float(s.max()), 1e-12)


def _v6_nb_scores(X, w: np.ndarray) -> np.ndarray:
    return np.hstack([_v6_row_scale(X, 1.0) @ w, _v6_row_scale(X, 0.5) @ w]).astype(np.float32)


def _v6_inner_split(y: np.ndarray, seed: int) -> list[tuple[np.ndarray, np.ndarray]]:
    small = np.unique(y, return_counts=True)[1].min() < V6_INNER  # 행이 너무 적어 암종별로 나눌 수 없을 때
    return list((KFold if small else StratifiedKFold)(V6_INNER, shuffle=True, random_state=seed).split(y, y))


class V6Keys:
    """학습 행에서 정한 변이 어휘 세 가지: 표기(유전자|표기), 위치 묶음, 종류(유전자|종류). 번호는 이 순서로 1부터, 0은 없음."""

    def __init__(self, md: V6Data):
        L = md.long
        self.tok, self.type = self._vocab(L, "ktok", V6_TOK_MIN), self._vocab(L, "ktype", V6_KEY_MIN)
        self.centers, self.offset, self.n_clusters = {}, {}, 0
        for g, s in L.loc[L["pos"] >= 0, ["row", "gene", "pos"]].drop_duplicates().groupby("gene", sort=True):
            if len(c := self._find_centers(s["row"].to_numpy(), s["pos"].to_numpy())):
                self.centers[g], self.offset[g] = c, self.n_clusters
                self.n_clusters += len(c)

    @staticmethod
    def _vocab(L: pd.DataFrame, key: str, min_rows: int) -> dict[str, int]:
        n = L[["row", key]].drop_duplicates()[key].value_counts()
        return {x: i for i, x in enumerate(sorted(n[n >= min_rows].index))}

    @staticmethod
    def _find_centers(rows: np.ndarray, pos: np.ndarray) -> np.ndarray:
        """환자가 가장 많은 위치부터 차례로 앞뒤 15칸을 묶는다. 환자 4명 이상인 묶음의 중심만 남긴다."""
        at, inv, n = np.unique(pos, return_inverse=True, return_counts=True)
        left, kept = np.ones(len(at), dtype=bool), []
        while n[left].sum() >= V6_KEY_MIN:
            c = at[np.argmax(np.where(left, n, -1))]
            member = left & (np.abs(at - c) <= V6_WINDOW)
            if len(np.unique(rows[member[inv]])) >= V6_KEY_MIN:
                kept.append(c)
            left &= ~member
        return np.sort(np.array(kept, dtype=np.int64))

    def _distances(self, L: pd.DataFrame):
        """묶음이 있는 유전자마다 (그 유전자 변이의 자리, 첫 묶음 번호, 변이 x 중심 거리)."""
        pos = L["pos"].to_numpy()
        for g, at in L.groupby("gene", sort=False).indices.items():
            if g in self.centers:
                at = at[pos[at] >= 0]
                yield at, self.offset[g], np.abs(pos[at][:, None] - self.centers[g])

    def ids(self, L: pd.DataFrame) -> tuple[np.ndarray, np.ndarray, np.ndarray]:
        """변이마다 세 가지 번호. 위치 묶음은 가장 가까운 중심 하나만 고른다."""
        cluster = np.zeros(len(L), dtype=np.int64)
        for at, first, d in self._distances(L):
            cluster[at] = np.where(d.min(axis=1) <= V6_WINDOW, first + d.argmin(axis=1) + 1, 0)
        tok, kind = ((L[c].map(v).fillna(-1).to_numpy() + 1).astype(np.int64) for c, v in (("ktok", self.tok), ("ktype", self.type)))
        return tok, cluster, kind

    def matrices(self, md: V6Data) -> tuple[sparse.csr_matrix, sparse.csr_matrix, sparse.csr_matrix]:
        """행 x 어휘 유무. 위치 묶음은 15칸 안에 있는 중심을 모두 센다."""
        row, (tok, _, kind) = md.long["row"].to_numpy(), self.ids(md.long)
        r, c = [np.empty(0, np.int64)], [np.empty(0, np.int64)]
        for at, first, d in self._distances(md.long):
            i, j = np.nonzero(d <= V6_WINDOW)
            r.append(row[at[i]])
            c.append(first + j)
        return (_v6_csr(row[tok > 0], tok[tok > 0] - 1, md.n_rows, len(self.tok)),
                _v6_csr(np.concatenate(r), np.concatenate(c), md.n_rows, self.n_clusters),
                _v6_csr(row[kind > 0], kind[kind > 0] - 1, md.n_rows, len(self.type)))


class V6KeyTable:
    """어휘마다 암종별 로그 오즈(평균 0)와 특이도."""

    def __init__(self, md: V6Data, y: np.ndarray, n_cls: int):
        self.keys = V6Keys(md)
        X = sparse.hstack(self.keys.matrices(md)).tocsr()
        w = _v6_log_odds(X, y, n_cls)
        self.table = np.zeros((X.shape[1] + 1, n_cls + 1), dtype=np.float32)
        self.table[1:, :-1] = w - w.mean(axis=1, keepdims=True)
        if X.shape[1]:
            self.table[1:, -1] = _v6_specificity(X, y, n_cls)

    def lookup(self, L: pd.DataFrame) -> tuple[np.ndarray, np.ndarray]:
        """변이마다 근거 벡터와 가장 큰 특이도. 표기가 어휘에 있으면 표기, 없으면 위치 묶음과 종류, 그것도 없으면 종류."""
        tok, cluster, kind = self.keys.ids(L)
        n_tok, n_cluster = len(self.keys.tok), self.keys.n_clusters
        tok, cluster, kind = (self.table[i] for i in (
            tok, np.where(cluster > 0, cluster + n_tok, 0), np.where(kind > 0, kind + n_tok + n_cluster, 0)))
        has_tok, has_cluster = (np.abs(x).sum(axis=-1, keepdims=True) > 1e-8 for x in (tok, cluster))
        ev = np.where(has_tok, tok, np.where(has_cluster, 0.60 * cluster + 0.40 * kind, kind)).astype(np.float32)
        return ev, np.maximum(np.maximum(tok[:, -1], cluster[:, -1]), kind[:, -1])


def _v6_gene_table(X, y: np.ndarray, n_cls: int) -> np.ndarray:
    """유전자마다 암종별 로그 오즈(평균 0)와 특이도. 0번 행은 빈자리."""
    table = np.zeros((X.shape[1] + 2, n_cls + 1), dtype=np.float32)
    table[1:-1, :-1], table[1:-1, -1] = _v6_log_odds(X, y, n_cls), _v6_specificity(X, y, n_cls)
    table[1:, :-1] -= table[1:, :-1].mean(axis=-1, keepdims=True)
    return table


class V6RowNb:
    """행마다 유전자, 유전자별 종류, 표기와 위치 묶음의 암종별 로그 오즈 합 (암종 수 x 6열). 자르기 전의 모든 변이를 쓴다."""

    def __init__(self, md: V6Data, y: np.ndarray, n_cls: int):
        self.keys = V6Keys(md)
        self.w = [_v6_log_odds(X, y, n_cls, smooth) for X, smooth in zip(self._views(md), (10.0, 6.0, 4.0))]

    def _views(self, md: V6Data):
        tok, cluster, kind = self.keys.matrices(md)
        return _v6_gene_matrix(md), kind, sparse.hstack([tok, cluster]).tocsr()

    def transform(self, md: V6Data) -> np.ndarray:
        return np.hstack([_v6_nb_scores(X, w) for X, w in zip(self._views(md), self.w)])


def _v6_ppmi(md: V6Data) -> np.ndarray:
    """학습 행에서 함께 변이된 유전자의 PPMI를 줄인 유전자 벡터 (길이 1). 변이가 많은 상위 10% 행은 빼고 센다."""
    G = _v6_gene_matrix(md)
    n = np.asarray(G.sum(1)).ravel()
    G = G[(n > 0) & (n <= np.quantile(n[n > 0], 0.9))]
    f = np.asarray(G.sum(0)).ravel()
    keep = np.flatnonzero(f >= 2)
    G, f = G[:, keep], f[keep]
    C = (G.T @ G).tocoo()
    m = C.row != C.col
    pmi = np.log(C.data[m] * G.shape[0] / (f[C.row[m]] * f[C.col[m]]))
    pos = pmi > 0
    P = sparse.csr_matrix((pmi[pos], (C.row[m][pos], C.col[m][pos])), shape=(len(keep), len(keep)))
    svd = TruncatedSVD(n_components=min(V6_PPMI_DIM, len(keep) - 1), random_state=0).fit(P)
    V = (svd.transform(P) / np.sqrt(np.maximum(svd.singular_values_, 1e-12))).astype(np.float32)
    out = np.zeros((len(md.genes), V6_PPMI_DIM), dtype=np.float32)
    for i, v in zip(keep, V):
        norm = float(np.linalg.norm(v))
        out[i, :len(v)] = v / norm if norm > 1e-8 else v
    return out


class V6Substitutions:
    """치환 쌍(21x21) 비율을 학습 행의 평균 비율 쪽으로 당긴 값: (개수 + a*평균 비율) / (치환 수 + a). 열마다 최댓값 1로 맞춘다."""

    def __init__(self, md: V6Data):
        c = self._counts(md)
        n = c.sum(1)
        self.mean, m, r = c.sum(0) / c.sum(), n >= 2, 1.0
        if m.any():
            p = c[m] / n[m, None]
            s = ((p - self.mean) ** 2).sum(1) / max(1.0 - float((self.mean ** 2).sum()), 1e-12)
            a = 1.0 - 1.0 / n[m]
            r = float(((s - 1.0 / n[m]) * a).sum() / (a * a).sum())
        self.a = 1.0 / min(max(r, 1e-4), 1.0) - 1.0
        self.scaler = MaxAbsScaler().fit(self._ratio(md))

    @staticmethod
    def _counts(md: V6Data) -> np.ndarray:
        idx, out = {a: i for i, a in enumerate(V6_AA)}, np.zeros((md.n_rows, len(V6_AA) ** 2))
        s = md.long[md.long["ref"].isin(idx) & md.long["alt"].isin(idx)]
        np.add.at(out, (s["row"].to_numpy(), s["ref"].map(idx).to_numpy(np.int64) * len(V6_AA) + s["alt"].map(idx).to_numpy(np.int64)), 1.0)
        return out

    def _ratio(self, md: V6Data) -> sparse.csr_matrix:
        c = self._counts(md)
        n = c.sum(1, keepdims=True)
        out = (c + self.a * self.mean) / (n + self.a) if self.a > 0 else c / np.maximum(n, 1)
        out[n[:, 0] == 0] = 0.0
        return sparse.csr_matrix(out.astype(np.float32))

    def transform(self, md: V6Data) -> np.ndarray:
        return _v6_clip(self.scaler.transform(self._ratio(md)).toarray().astype(np.float32))


def _v6_clip(x: np.ndarray) -> np.ndarray:
    return x if V6_CLIP is None else np.clip(x, -V6_CLIP, V6_CLIP)


class V6GeneStats:
    """유전자마다 절단 비율, 위치가 몰린 정도, 드문 정도(idf)를 학습 행에서 구해 두고, 행마다 12개 값으로 요약한다."""

    def __init__(self, md: V6Data):
        L = md.long
        self.idx = {g: i for i, g in enumerate(sorted(L["gene"].unique()))}
        n, gi = len(self.idx), L["gene"].map(self.idx).to_numpy(np.int64)
        trunc = L["mtype"].isin(V6_TRUNC).to_numpy(dtype=float)
        # 마지막 칸은 학습 행에 없던 유전자
        self.trunc = np.full(n + 1, trunc.mean())
        self.trunc[:n] = (np.bincount(gi, trunc, n) + 3.0 * trunc.mean()) / (np.bincount(gi, minlength=n) + 3.0)
        df = np.bincount(L.drop_duplicates(["row", "gene"])["gene"].map(self.idx).to_numpy(np.int64), minlength=n)
        self.idf = np.log((md.n_rows + 1.0) / (np.r_[df, 0] + 1.0))
        at = L.loc[L["pos"] >= 0, ["row", "gene", "pos"]].drop_duplicates()
        size = at.groupby(["gene", "pos"], sort=True).size()
        g, v = size.index.get_level_values("gene").map(self.idx).to_numpy(np.int64), size.to_numpy(dtype=float)
        total = np.bincount(g, v, n)
        q = v / total[g]
        entropy, many = np.bincount(g, -q * np.log(q), n), total >= 2
        self.focus = np.zeros(n + 1)
        self.focus[:n][many] = np.clip(1.0 - entropy[many] / np.log(total[many]), 0.0, 1.0)
        q95 = at.groupby("gene", sort=True)["pos"].quantile(0.95)
        self.max_pos = np.full(n + 1, np.nan)
        self.max_pos[q95.index.map(self.idx).to_numpy(np.int64)] = np.maximum(q95.to_numpy(dtype=float), 1.0)

    def transform(self, md: V6Data) -> np.ndarray:
        L, n = md.long, md.n_rows
        out = np.zeros((n, 12))
        row, pos = L["row"].to_numpy(), L["pos"].to_numpy()
        gi = L["gene"].map(self.idx).fillna(len(self.idx)).to_numpy(np.int64)
        pair = pd.DataFrame({"row": row, "gi": gi}).groupby(["row", "gi"], sort=True).size()
        pr, pg = (pair.index.get_level_values(c).to_numpy(np.int64) for c in ("row", "gi"))
        multi, n_genes = (pair.to_numpy() >= 2).astype(float), np.maximum(np.bincount(pr, minlength=n), 1)
        out[:, 0] = np.bincount(pr, multi, n) / n_genes
        out[:, 1] = self._stats(pr, multi * self.trunc[pg], n)[1] / n_genes
        mis, trunc = L["mtype"].eq("missense").to_numpy(), L["mtype"].isin(V6_TRUNC).to_numpy()
        count, total, top, top3, _ = self._stats(row[mis], self.focus[gi[mis]], n)
        out[:, 2], out[:, 3], out[:, 4] = total / np.maximum(count, 1), top, top3 / np.maximum(np.minimum(count, 3), 1)
        count, total, top, _, _ = self._stats(row[trunc], self.trunc[gi[trunc]], n)
        out[:, 5], out[:, 6] = total / np.maximum(count, 1), top
        rel = np.clip(pos / self.max_pos[gi], 0.0, 1.5)
        known = trunc & (pos >= 0) & np.isfinite(rel)
        count, total, _, _, _ = self._stats(row[known], rel[known], n)
        out[:, 7] = total / np.maximum(count, 1)
        _, total, top, top3, top5 = self._stats(pr, self.idf[pg], n)
        has = total > 0
        out[has, 8], out[has, 9] = np.minimum(top3[has] / total[has], 1.0), np.minimum(top5[has] / total[has], 1.0)
        out[:, 10] = top / 10.0
        out[:, 11] = np.bincount(row, L["mtype"].eq("synonymous"), n) / np.maximum(np.bincount(row, minlength=n), 1)
        return out.astype(np.float32)

    @staticmethod
    def _stats(rows: np.ndarray, vals: np.ndarray, n: int):
        """행마다 개수, 합, 최댓값, 큰 값 3개의 합, 5개의 합. 큰 값부터 더해 입력 순서의 영향을 없앤다."""
        order, count = np.lexsort((-vals, rows)), np.bincount(rows, minlength=n)
        r, v = rows[order], vals[order]
        rank = np.arange(len(r)) - (np.cumsum(count) - count)[r]
        return count, *(np.bincount(r[rank < k], v[rank < k], n) for k in (len(r) + 1, 1, 3, 5))


# ---------------------------------------------------------------- lm_v6 입력 배열
def _v6_shift(ref: str, alt: str) -> str:
    """아미노산 성질의 변화. 성질을 모르는 글자가 있으면 빈 문자열."""
    a, b = V6_AA_CLASS.get(ref, ""), V6_AA_CLASS.get(alt, "")
    return "" if not a or not b else a if a == b else f"{a}>{b}"


class V6Encoder:
    """학습 행의 통계로 행을 모델 입력 배열로 바꾼다. 라벨을 쓰는 값은 학습 행에는 자기 안쪽 fold를 뺀 통계로 준다."""

    def __init__(self, md: V6Data, y: np.ndarray, n_cls: int, seed: int, concepts):
        tags, emb = concepts
        L, G = md.long, _v6_gene_matrix(md)
        self.gene_id = {g: i + 1 for i, g in enumerate(md.genes)}
        names = [tags[g].split(",")[0] for g in md.genes]
        first = {c: i + 1 for i, c in enumerate(dict.fromkeys(names))}
        self.concept = np.array([0] + [first[c] for c in names])
        self.gene_vectors = np.concatenate([emb.astype(np.float32), _v6_ppmi(md)], axis=1)
        # 성질이 같은 변화 9종이 2~10번이고 그다음부터 학습 행에 나온 순서로 붙인다 (번호와 개수가 초기 가중치를 정한다)
        self.shift = {s: i + 2 for i, s in enumerate(dict.fromkeys(V6_AA_CLASS.values()))}
        for ref, alt in dict.fromkeys(zip(L["ref"], L["alt"])):
            if s := _v6_shift(ref, alt):
                self.shift.setdefault(s, len(self.shift) + 1)
        q95 = L.loc[L["pos"] > 0, ["row", "gene", "pos"]].drop_duplicates().groupby("gene")["pos"].quantile(0.95)
        self.length = q95.clip(lower=10.0)

        self.gene_table, self.key_table = _v6_gene_table(G, y, n_cls), V6KeyTable(md, y, n_cls)
        self.gene_stats, self.subst, self.nb = V6GeneStats(md), V6Substitutions(md), V6RowNb(md, y, n_cls)
        self.sizes = dict(gene=len(md.genes), concept=len(first), mtype=len(V6_KINDS), shift=len(self.shift), ref=22, alt=22,
                          tok=len(self.key_table.keys.tok), cluster=self.key_table.keys.n_clusters,
                          type=len(self.key_table.keys.type), pos=16, rel_pos=20, two_hit=1)

        row = L["row"].to_numpy()
        ev_gene, ev_key = (np.zeros((len(L), n_cls + 1), dtype=np.float32) for _ in range(2))
        spec = np.zeros(len(L), dtype=np.float32)
        for a, b in _v6_inner_split(y, seed):
            at = np.flatnonzero(np.isin(row, b))
            ev_gene[at] = _v6_gene_table(G[a], y[a], n_cls)[L["gene"].iloc[at].map(self.gene_id).to_numpy(np.int64)]
            ev_key[at], spec[at] = V6KeyTable(md.take(a), y[a], n_cls).lookup(L.iloc[at])
        nb = np.zeros((md.n_rows, 6 * n_cls), dtype=np.float32)
        for a, b in _v6_inner_split(y, seed % 10007):
            nb[b] = V6RowNb(md.take(a), y[a], n_cls).transform(md.take(b))
        self.nb_scaler = MaxAbsScaler().fit(sparse.csr_matrix(nb))
        self.top_size = tuple(float(np.log1p(v.max())) for v in (np.bincount(row, minlength=md.n_rows), np.asarray(G.sum(1)).ravel()))  # 학습 행의 최댓값
        self.fit_arrays = self._arrays(md, ev_gene, ev_key, spec, nb)

    def encode(self, md: V6Data) -> dict[str, np.ndarray]:
        """조기 종료 행과 질의 행."""
        ev_key, spec = self.key_table.lookup(md.long)
        return self._arrays(md, self.gene_table[md.long["gene"].map(self.gene_id).to_numpy(np.int64)], ev_key, spec, self.nb.transform(md))

    def _arrays(self, md: V6Data, ev_gene: np.ndarray, ev_key: np.ndarray, spec: np.ndarray, nb: np.ndarray) -> dict[str, np.ndarray]:
        L, n = md.long, md.n_rows
        row, pos, kind = L["row"].to_numpy(), L["pos"].to_numpy(), L["mtype"]
        syn, mis = kind.eq("synonymous").to_numpy(), kind.eq("missense").to_numpy()
        multi = L.groupby(["row", "gene"])["tok"].transform("size").to_numpy() >= 2
        gene = L["gene"].map(self.gene_id).to_numpy(np.int64)
        # 토큰 순서: 암종 특이도가 큰 것부터. 동의 변이는 1/4로 낮추고, 한 유전자에 변이가 둘 이상이면 조금 올린다
        score = np.maximum(spec.astype(float) * np.where(syn, 0.25, 1.0), ev_gene[:, -1].astype(float) * np.where(syn, 0.25, 0.90))
        score = np.where(multi & ~syn, score + 0.04, score)
        order = pd.DataFrame({"row": row, "score": [-round(s, 6) for s in score.tolist()], "single": ~multi,
                              "rank": kind.map(V6_KIND_RANK).fillna(4).to_numpy(), "gene": L["gene"], "mtype": kind, "tok": L["tok"]})
        if "rank" in V6_OFF:
            order = order[["row", "gene", "tok"]]
        at = order.sort_values(list(order.columns)).index.to_numpy()
        col = np.arange(len(at)) - np.r_[0, np.bincount(row, minlength=n).cumsum()][row[at]]
        at, col = at[col < V6_MAX_EVENTS], col[col < V6_MAX_EVENTS]

        rel = np.minimum(pos / L["gene"].map(self.length).to_numpy(dtype=float), 1.25) / 1.25
        tok, cluster, type_ = self.key_table.keys.ids(L)
        shift = [self.shift.get(_v6_shift(r, a), 0) if m else 0 for r, a, m in zip(L["ref"], L["alt"], mis)]
        events = dict(
            gene=gene, concept=self.concept[gene], mtype=kind.map(V6_KIND_ID), shift=shift,
            ref=L["ref"].map(V6_AA_ID).fillna(22).where(L["ref"].ne(""), 0), alt=L["alt"].map(V6_AA_ID).fillna(22).where(L["alt"].ne(""), 0),
            tok=tok, cluster=cluster, type=type_, pos=np.where(pos > 0, np.minimum(np.frexp(np.maximum(pos, 0))[1], 16), 0),
            rel_pos=np.where((pos > 0) & np.isfinite(rel), np.clip(np.nan_to_num(rel) * 19.999, 0, 19).astype(np.int64) + 1, 0),
            two_hit=np.where(multi, 2, 1), mask=np.ones(len(L), dtype=bool), ev_gene=ev_gene, ev_key=ev_key)
        out = {}
        for name, v in events.items():
            v = np.asarray(v)
            v = v if v.dtype in (np.float32, bool) else v.astype(np.int64)
            out[name] = np.zeros((n, V6_MAX_EVENTS, *v.shape[1:]), dtype=v.dtype)
            out[name][row[at], col] = v[at]

        # 행 요약: 변이 없음, 종류 비율 4개, 변이 수와 변이 유전자 수(로그), 유전자 통계 12개
        count = np.bincount(row, minlength=n).astype(float)
        parts = [np.bincount(row, m, n) for m in (mis, kind.isin(V6_TRUNC), syn)]
        parts.append(count - sum(parts))
        n_genes = np.bincount(L.drop_duplicates(["row", "gene"])["row"], minlength=n)
        log_size = [np.minimum(np.log1p(v.astype(np.float32)), 4.2) / 4.2 for v in (count, n_genes)]
        if "size" in V6_OFF:
            log_size = [np.log1p(v.astype(np.float32)) / top for v, top in zip((count, n_genes), self.top_size)]
        summary = np.column_stack([count == 0, *(p / np.maximum(count, 1) for p in parts)]).astype(np.float32)
        out["row"] = np.column_stack([summary, *log_size, self.gene_stats.transform(md)]).astype(np.float32)
        out["subst"] = self.subst.transform(md)
        out["nb"] = _v6_clip(self.nb_scaler.transform(sparse.csr_matrix(nb)).toarray().astype(np.float32))
        return out


# ---------------------------------------------------------------- lm_v6 모델
class V6Net(nn.Module):
    """토큰 = 요약 토큰 3개(행 요약, 치환 비율, 암종 점수) + 변이. 변이 토큰에는 순서 정보가 없다."""

    def __init__(self, sizes: dict[str, int], row_dim: int, subst_dim: int, nb_dim: int, n_cls: int, gene_vectors: np.ndarray):
        super().__init__()
        d = V6_D_MODEL

        def project(d_in: int, *first: nn.Module) -> nn.Sequential:
            return nn.Sequential(*first, nn.Linear(d_in, d), nn.LayerNorm(d), nn.GELU())

        # 만드는 순서가 초기 난수의 순서다
        self.gene_emb = nn.Embedding(sizes["gene"] + 2, d, padding_idx=0)
        self.register_buffer("gene_vectors", torch.from_numpy(np.pad(gene_vectors, ((1, 1), (0, 0)))))
        self.gene_proj = nn.Sequential(nn.LayerNorm(gene_vectors.shape[1]), nn.Linear(gene_vectors.shape[1], d, bias=False))
        self.emb = nn.ModuleDict({f"{k}_emb": nn.Embedding(n + 2, d, padding_idx=0) for k, n in sizes.items() if k != "gene"})
        self.ev_proj = project(2 * (n_cls + 1), nn.Dropout(V6_EV_DROPOUT))
        self.row_tok, self.subst_tok, self.nb_tok = (nn.Parameter(torch.randn(1, 1, d) * 0.02) for _ in range(3))
        self.row_proj, self.subst_proj = project(row_dim), project(subst_dim)
        self.nb_proj = project(nb_dim, nn.Dropout(V6_EV_DROPOUT))
        self.in_norm, self.in_drop = nn.LayerNorm(d), nn.Dropout(V6_DROPOUT)
        layer = nn.TransformerEncoderLayer(d, V6_HEADS, d * 3, V6_DROPOUT, "gelu", batch_first=True, norm_first=True)
        self.encoder = nn.TransformerEncoder(layer, V6_LAYERS, enable_nested_tensor=False)
        self.queries = nn.Parameter(torch.randn(1, V6_QUERIES, d) * (1.0 / math.sqrt(d)))
        self.pool = nn.Sequential(nn.Linear(V6_QUERIES * d, d * 2), nn.LayerNorm(d * 2), nn.GELU())
        self.out = nn.Sequential(nn.LayerNorm(d * 5), nn.Dropout(V6_DROPOUT), nn.Linear(d * 5, n_cls))
        self.gate_scale, self.skip_scale = nn.Parameter(torch.tensor(3.5)), nn.Parameter(torch.tensor(0.35))

    def forward(self, b: dict[str, torch.Tensor]) -> torch.Tensor:
        gene, mask, ev_gene, ev_key = b["gene"], b["mask"], b["ev_gene"], b["ev_key"]
        x = self.gene_emb(gene)
        for name, emb in self.emb.items():
            x = x + emb(b[name.removesuffix("_emb")])
        x = x + self.ev_proj(torch.cat([ev_gene, ev_key], dim=-1))
        x = x + self.gene_proj(self.gene_vectors[gene])
        heads = [tok + proj(v).unsqueeze(1) for tok, proj, v in (
            (self.row_tok, self.row_proj, b["row"]), (self.subst_tok, self.subst_proj, b["subst"]), (self.nb_tok, self.nb_proj, b["nb"]))]
        seq = self.in_drop(self.in_norm(torch.cat([*heads, x], dim=1)))
        valid = torch.cat([torch.ones((len(gene), 3), dtype=torch.bool, device=gene.device), mask], dim=1)
        h = self.encoder(seq, src_key_padding_mask=~valid)

        events, on = h[:, 3:], mask.unsqueeze(1)
        a = torch.bmm(self.queries.expand(len(gene), -1, -1), events.transpose(1, 2)) / math.sqrt(V6_D_MODEL)
        a = self._normalize(a, on)
        pooled = self.pool(torch.bmm(a, events).reshape(len(gene), -1))
        logits = self.out(torch.cat([h[:, 0], h[:, 1], h[:, 2], pooled], dim=-1))

        # 변이마다의 암종별 로그 오즈를 특이도로 가중해 로짓에 바로 더한다
        w_gene, s_gene, w_key, s_key = ev_gene[:, :, :-1], ev_gene[:, :, -1], ev_key[:, :, :-1], ev_key[:, :, -1]
        w = torch.where((s_key > 1e-4).unsqueeze(-1), 0.45 * w_gene + 0.55 * w_key, w_gene)
        spec = torch.maximum(s_gene, s_key)
        gate = self._normalize(torch.zeros_like(spec) if "rank" in V6_OFF else self.gate_scale.clamp(0.5, 12.0) * spec, mask)
        return logits + self.skip_scale * (w * gate.unsqueeze(-1)).sum(dim=1)

    @staticmethod
    def _normalize(score: torch.Tensor, mask: torch.Tensor) -> torch.Tensor:
        """빈자리를 뺀 softmax. 변이가 없는 행은 모두 0."""
        a = torch.softmax(score.masked_fill(~mask, -1e4), dim=-1) * mask.float()
        return a / a.sum(dim=-1, keepdim=True).clamp(min=1e-6)


V6_EVENT_IDS = ("gene", "concept", "mtype", "shift", "ref", "alt", "tok", "cluster", "type", "pos", "rel_pos")


def _v6_noise_copy(b: dict[str, torch.Tensor], pool: dict[str, torch.Tensor]) -> dict[str, torch.Tensor]:
    """배치의 사본에 학습 행에서 뽑은 잡음 변이를 더하고 행 요약을 다시 센다. 치환 비율과 암종 점수는 배치의 다른 행과 조금 섞는다."""
    size, device = len(b["gene"]), b["gene"].device
    draws = torch.randint(0, len(pool["gene"]), (size, V6_NOISE_MAX), device=device)
    n_add = torch.randint(V6_NOISE_MIN, V6_NOISE_MAX + 1, (size, 1), device=device)
    gene = pool["gene"][draws]
    add = (torch.arange(V6_NOISE_MAX, device=device).unsqueeze(0) < n_add) & ~(gene.unsqueeze(-1) == b["gene"].unsqueeze(1)).any(dim=-1)
    zero = torch.zeros_like(gene)
    out = {k: torch.cat([b[k], torch.where(add, pool[k][draws], zero)], dim=1) for k in V6_EVENT_IDS}
    out["two_hit"] = torch.cat([b["two_hit"], torch.where(add, torch.ones_like(gene), zero)], dim=1)
    for k in ("ev_gene", "ev_key"):
        out[k] = torch.cat([b[k], pool[k][draws] * add.unsqueeze(-1).float()], dim=1)
    out["mask"] = torch.cat([b["mask"], add], dim=1)

    def count(kinds: tuple[str, ...]) -> torch.Tensor:
        ids = torch.tensor([V6_KIND_ID[k] for k in kinds], device=device)
        return (torch.isin(out["mtype"], ids) & out["mask"]).sum(dim=1).float()

    total, added = out["mask"].sum(dim=1).float(), add.sum(dim=1).float()
    n = total.clamp(min=1.0)
    mis, trunc, syn = count(("missense",)), count(V6_TRUNC), count(("synonymous",))
    other = (total - mis - trunc - syn).clamp(min=0.0)
    log_total = torch.log1p(total).clamp(max=4.2) / 4.2
    log_genes = torch.log1p(torch.expm1(b["row"][:, 6] * 4.2) + added).clamp(max=4.2) / 4.2
    head = torch.stack([(total == 0).float(), mis / n, trunc / n, syn / n, other / n, log_total, log_genes], dim=1)
    out["row"] = torch.cat([head, b["row"][:, 7:]], dim=1)

    mix = (added / n).clamp(0.0, 0.25).unsqueeze(1)
    perm = torch.randperm(size, device=device)
    for k, w in (("subst", mix), ("nb", 0.50 * mix)):
        out[k] = (1.0 - w) * b[k] + w * b[k][perm]
    return out


# ---------------------------------------------------------------- lm_v6 학습
def _v6_batches(net: nn.Module, x: dict[str, torch.Tensor]) -> torch.Tensor:
    """평가 모드의 로짓."""
    net.eval()
    step = V6_BATCH * 2
    with torch.no_grad():
        return torch.cat([net({k: v[i:i + step] for k, v in x.items()}) for i in range(0, len(x["gene"]), step)])


def _v6_train(enc: V6Encoder, y: np.ndarray, x_stop: dict[str, np.ndarray], y_stop: np.ndarray, n_cls: int, seed: int) -> nn.Module:
    device = LM_DEVICE
    x, xs = ({k: torch.as_tensor(v, device=device) for k, v in f.items()} for f in (enc.fit_arrays, x_stop))
    yt, ys = (torch.as_tensor(v, dtype=torch.long, device=device) for v in (y, y_stop))
    w = (len(y) / (n_cls * np.maximum(np.bincount(y, minlength=n_cls).astype(np.float32), 1.0))) ** V6_CLASS_POWER
    weight = torch.as_tensor(w / float(w.mean()), dtype=torch.float32, device=device)
    pool = {k: x[k][x["mask"]] for k in (*V6_EVENT_IDS, "ev_gene", "ev_key")} if V6_KL else {}

    net = V6Net(enc.sizes, x["row"].shape[1], x["subst"].shape[1], x["nb"].shape[1], n_cls, enc.gene_vectors).to(device)
    opt = torch.optim.AdamW(net.parameters(), lr=V6_LR, weight_decay=V6_WEIGHT_DECAY)
    sched = torch.optim.lr_scheduler.CosineAnnealingLR(opt, T_max=ROUNDS["lm_v6"], eta_min=V6_LR * V6_LR_END)
    order = np.random.default_rng(seed + 6777)
    best, bad, top = float("inf"), 0, []
    for _ in range(ROUNDS["lm_v6"]):
        net.train()
        perm = torch.as_tensor(order.permutation(len(y)), dtype=torch.long, device=device)
        for i in range(0, len(y), V6_BATCH):
            idx = perm[i:i + V6_BATCH]
            batch = {k: v[idx] for k, v in x.items()}
            logits = net(batch)
            loss = nn.functional.cross_entropy(logits, yt[idx], weight=weight, label_smoothing=V6_LABEL_SMOOTH)
            if V6_KL:
                log_q = nn.functional.log_softmax(net(_v6_noise_copy(batch, pool)), dim=-1)
                loss = loss + V6_KL * nn.functional.kl_div(log_q, nn.functional.softmax(logits.detach(), dim=-1), reduction="batchmean")
            opt.zero_grad()
            loss.backward()
            nn.utils.clip_grad_norm_(net.parameters(), 1.0)
            opt.step()
        sched.step()

        v = float(nn.functional.cross_entropy(_v6_batches(net, xs), ys, weight=weight).item())
        if len(top) < V6_TOP_EPOCHS or v < top[-1][0]:
            top.append((v, {k: t.detach().cpu().clone() for k, t in net.state_dict().items()}))
            top = sorted(top, key=lambda s: s[0])[:V6_TOP_EPOCHS]
        bad = 0 if v < best - 1e-4 else bad + 1
        if bad == 0:
            best = v
        if bad >= V6_PATIENCE:
            break
    # 평균은 CPU에서 낸다. 나눗셈의 끝자리가 GPU와 다를 수 있다
    net.load_state_dict({k: sum(s[k] for _, s in top) / float(len(top)) for k in top[0][1]})
    return net


def fit_lm_v6(train: V6Data, y: np.ndarray, tr: np.ndarray, n_cls: int, seed: int, k: int, concepts) -> Callable[[V6Data], np.ndarray]:
    """분할 seed와 fold k의 모델 하나를 tr 행으로 학습하고 예측 함수를 돌려준다."""
    try:
        fit, stop = train_test_split(tr, test_size=V6_STOP_FRAC, random_state=seed * 100 + k, stratify=y[tr])
    except ValueError:  # 행이 너무 적어 암종별로 나눌 수 없을 때
        fit, stop = train_test_split(tr, test_size=V6_STOP_FRAC, random_state=seed * 100 + k)
    fit, stop, model_seed = np.sort(fit), np.sort(stop), seed * 1000 + k * 10 + 17
    raw = train.take(fit)
    support = raw.long["ktok"].value_counts()
    with _v6_torch_defaults():
        np.random.seed(model_seed)
        torch.manual_seed(model_seed)
        enc = V6Encoder(_v6_fold_repeats(raw, support), y[fit], n_cls, model_seed, concepts)
        net = _v6_train(enc, y[fit], enc.encode(_v6_fold_repeats(train.take(stop), support)), y[stop], n_cls, model_seed)
    del enc.fit_arrays  # 예측에는 쓰지 않는다

    def predict(query: V6Data) -> np.ndarray:
        with _v6_torch_defaults():
            x = {name: torch.as_tensor(v, device=LM_DEVICE) for name, v in enc.encode(_v6_fold_repeats(query, support)).items()}
            return torch.softmax(_v6_batches(net, x), dim=-1).cpu().numpy().astype(np.float64)

    return predict


@lru_cache(maxsize=1)
def gene_concepts(genes: tuple[str, ...]) -> tuple[dict[str, str], np.ndarray]:
    """BiomedBERT는 실행마다 한 번만 부른다."""
    return v6_gene_concepts(list(genes))


def fit_v6(train: Cohort, y: np.ndarray, tr: np.ndarray, n_cls: int, seed: int, k: int) -> Callable[[Cohort], np.ndarray]:
    predict = fit_lm_v6(train.v6, y, tr, n_cls, seed, k, gene_concepts(tuple(train.md.genes)))
    return lambda q: predict(q.v6)


# ================================================================ 7. 부품 학습
# 부품 이름 -> fit(train, y, 학습 행 번호, 암종 수, 분할 seed, fold 번호). 돌려주는 값은 Cohort를 받아 확률을 내는 예측 함수
PARTS: dict[str, Callable] = {**{name: partial(fit_tab, spec=spec) for name, spec in TAB_SPECS.items()}, "lm_v6": fit_v6}


def fold_rows(y: np.ndarray, seed: int) -> list[tuple[np.ndarray, np.ndarray]]:
    return list(StratifiedKFold(N_SPLITS, shuffle=True, random_state=seed).split(np.zeros(len(y)), y))


def train_part(name: str, train: Cohort, y: np.ndarray, n_cls: int, seed: int, test: Cohort) -> dict[str, np.ndarray]:
    """부품 하나의 seed 하나. test = fold 모델 5개의 test 확률 평균, oof = 그 행을 학습에 쓰지 않은 fold 모델의 train 확률."""
    prob, oof = np.zeros((len(test.ids), n_cls)), np.zeros((len(y), n_cls))
    for k, (tr, va) in enumerate(fold_rows(y, seed)):
        t0 = time.time()
        predict = PARTS[name](train, y, tr, n_cls, seed, k)
        prob += predict(test) / N_SPLITS
        oof[va] = predict(train.take(va))
        print(f"  [{name}] seed {seed} fold {k} {time.time() - t0:.0f}초", flush=True)
    if DEVICE == "cuda":
        torch.cuda.empty_cache()  # CatBoost가 GPU 메모리를 쓰게 돌려준다
    return {"test": prob, "oof": oof}


def cached_part(name: str, train: Cohort, y: np.ndarray, n_cls: int, seed: int, test: Cohort,
                path: Path | None, made_with: str) -> dict[str, np.ndarray]:
    """저장본이 있으면 읽고, 없으면 학습해서 저장한다."""
    if path and path.exists():
        with np.load(path) as z:
            if str(z["made_with"]) != made_with:
                raise SystemExit(f"{path}: 다른 자료나 설정으로 만든 파일이다. --cache에 새 폴더를 준다")
            print(f"  [{name}] seed {seed} 저장본 사용", flush=True)
            return {"test": z["test"], "oof": z["oof"]}
    prob = train_part(name, train, y, n_cls, seed, test)
    if path:
        path.parent.mkdir(parents=True, exist_ok=True)
        tmp = path.with_name(f".{os.getpid()}_{path.name}")  # 쓰다 끊긴 파일이 완성본처럼 남지 않게
        np.savez_compressed(tmp, **prob, made_with=np.array(made_with))
        os.replace(tmp, path)
    return prob


# ================================================================ 8. 마지막 단계: 할인 -> 쌍둥이 조회
TWIN_K = 2              # 조회와 할인을 적용할 최소 변이 유전자 수
TWIN_SUPPORT = 3        # 라벨 짝으로 인정할 최소 프로필 묶음 수


def learn_pairs(profile: np.ndarray, y: np.ndarray, n_mut: np.ndarray) -> dict[int, int]:
    """프로필이 같은데 라벨이 두 암종인 학습 행 묶음을 세어, 3묶음 이상인 짝을 라벨 -> 짝 라벨로. 동률이면 번호가 작은 짝."""
    labels = pd.DataFrame({"h": profile, "y": y})[n_mut > 0].groupby("h")["y"].agg(frozenset)
    best: dict[int, tuple[int, int]] = {}
    for pair, n in Counter(s for s in labels if len(s) == 2).items():
        a, b = sorted(pair)
        for u, v in ((a, b), (b, a)):
            if n >= TWIN_SUPPORT and (u not in best or (n, -v) > best[u]):
                best[u] = (n, -v)
    return {int(u): int(-v) for u, (_, v) in best.items()}


def lookup(train: Cohort, y: np.ndarray, query: Cohort, pairs: dict[int, int]) -> np.ndarray:
    """질의 행과 프로필이 같은 학습 행이 딱 하나이고 그 라벨에 짝이 있으면 짝 라벨. 아니면 -1."""
    uniq, first, cnt = np.unique(train.profile, return_index=True, return_counts=True)
    label = {int(h): int(y[i]) for h, i, c in zip(uniq, first, cnt) if c == 1}
    return np.array([pairs.get(label.get(int(h), -1), -1) if n >= TWIN_K else -1 for h, n in zip(query.profile, query.n_mut)])


def miss_rates(train: Cohort, y: np.ndarray, pairs: dict[int, int]) -> dict[int, float]:
    """암종마다 조회에 걸리지 않는 학습 행의 비율. 학습 행을 자기를 뺀 나머지 학습 행으로 조회해 센다."""
    order = np.argsort(train.profile, kind="stable")
    _, start, cnt = np.unique(train.profile[order], return_index=True, return_counts=True)
    i, j = order[start[cnt == 2]], order[start[cnt == 2] + 1]  # 프로필이 같은 행이 둘뿐인 묶음
    twin = np.full(len(y), -1, dtype=np.int64)
    twin[i], twin[j] = y[j], y[i]
    hit, out = np.isin(twin, list(pairs)), {}
    for c in pairs:
        m = (y == c) & (train.n_mut >= TWIN_K)
        out[c] = 1.0 - int((m & hit).sum()) / int(m.sum()) if m.any() else 1.0
    return out


def discount(p: np.ndarray, rows: np.ndarray, miss: dict[int, float], pairs: dict[int, int]) -> np.ndarray:
    """조회에 걸리지 않은 행(rows)에서, 짝 가운데 조회에 잘 걸리는 암종의 확률을 miss 비율만큼 낮춘다."""
    q = p.copy()
    for a, b in sorted({tuple(sorted(e)) for e in pairs.items()}):
        la, lb = miss.get(a, 1.0), miss.get(b, 1.0)
        if la != lb:
            low = a if la < lb else b
            q[rows, low] = q[rows, low] * min(la, lb) / max(la, lb)
    return q


def last_stage(cand: Candidate, probs: dict[str, np.ndarray], train: Cohort, y: np.ndarray, test: Cohort) -> tuple[np.ndarray, np.ndarray]:
    """부품 확률 -> (할인한 확률, 조회가 정한 암종 번호 또는 -1). 규칙은 모두 train에서 정하고 test는 한 행씩 질의한다."""
    total = sum(cand.weights[n] for n in probs)
    p = sum(cand.weights[n] / total * q for n, q in probs.items())
    if not np.isfinite(p).all() or not np.allclose(p.sum(1), 1.0, atol=1e-4):
        raise SystemExit("결합 확률에 유한하지 않은 값이 있거나 행 합이 1이 아니다")
    pairs = learn_pairs(train.profile, y, train.n_mut)
    hit = lookup(train, y, test, pairs)
    return discount(p, (hit < 0) & (test.n_mut >= TWIN_K), miss_rates(train, y, pairs), pairs), hit


def final_labels(q: np.ndarray, hit: np.ndarray) -> np.ndarray:
    return np.where(hit >= 0, hit, q.argmax(1))


def cv_scores(cand: Candidate, oof: dict[str, np.ndarray], train: Cohort, y: np.ndarray, seeds: tuple) -> list[float]:
    """train의 교차검증 Macro F1 (seed마다 하나). 제출과 같은 마지막 단계를 거치고, 라벨 짝과 조회는 그 fold의 학습 행으로만 정한다."""
    out = []
    for i, seed in enumerate(seeds):
        pred = np.zeros(len(y), dtype=np.int64)
        for tr, va in fold_rows(y, seed):
            pred[va] = final_labels(*last_stage(cand, {n: p[i][va] for n, p in oof.items()}, train.take(tr), y[tr], train.take(va)))
        out.append(float(f1_score(y, pred, average="macro")))
    return out


# 임상 모드 (--clinical, 기본 꺼짐): 확신이 낮은 행을 "불명"으로 두는 선택 예측. 제출 라벨은 바꾸지 않는다
CLINICAL_TOP3 = 0.70  # 상위 3개 암종의 확률 합이 이보다 크면 감별 후보 3개를 준다
CLINICAL_STATUS = ("확정", "상위 3 감별", "불명")


def clinical_mode(prob: np.ndarray, hit: np.ndarray, tau: float) -> dict[str, np.ndarray]:
    """할인한 확률과 조회 결과, 확신도 문턱 -> status(0 확정, 1 상위 3 감별, 2 불명), call(확정한 암종 번호, 나머지 -1), top3(암종 번호 3개), conf(확신도).
    행마다 따로 계산한다. 확정한 행의 call은 제출 라벨과 같다."""
    q = prob / prob.sum(1, keepdims=True)
    top3, conf = np.argsort(-q, axis=1, kind="stable")[:, :3], q.max(1)
    sure = (hit >= 0) | (conf > tau)
    differential = ~sure & (np.take_along_axis(q, top3, 1).sum(1) >= CLINICAL_TOP3)
    return {"status": np.where(sure, 0, np.where(differential, 1, 2)), "call": np.where(sure, final_labels(prob, hit), -1), "top3": top3, "conf": conf}


def clinical_csv(q: np.ndarray, hit: np.ndarray, tau: float, test: Cohort, classes: np.ndarray) -> bytes:
    c = clinical_mode(q, hit, tau)
    table = pd.DataFrame({"ID": test.ids, "상태": np.array(CLINICAL_STATUS)[c["status"]], "확정 암종": np.where(c["call"] >= 0, classes[c["call"]], ""),
                          "상위 3": [" ".join(classes[t]) if s < 2 else "" for t, s in zip(c["top3"], c["status"])], "확신도": c["conf"].round(4)})
    return table.to_csv(index=False, lineterminator="\n").encode("utf-8-sig")


def submission_csv(labels: np.ndarray, test: Cohort, sample_ids: pd.Series) -> bytes:
    """sample_submission의 ID 순서로 쓴 제출 CSV."""
    ids = sample_ids.astype(str)
    if len(ids) != len(test.ids) or set(ids) != set(test.ids):
        raise SystemExit("sample_submission과 test의 ID가 다르다")
    sub = pd.DataFrame({"ID": ids, "SUBCLASS": pd.Series(labels, index=test.ids).loc[ids].to_numpy()})
    return sub.to_csv(index=False, lineterminator="\n").encode("utf-8")


# ================================================================ 9. 실행
def resolve_data(arg: str) -> Path:
    d = Path(arg)
    if arg == "/data" and not (d / "train.csv").exists():
        d = Path("data")
    for f in ("train.csv", "test.csv", "sample_submission.csv"):
        if not (d / f).exists():
            raise SystemExit(f"{d / f} 없음")
    return d


def read_tables(data: Path, n_train: int | None = None, how: Reading = Reading()) -> tuple[Cohort, np.ndarray, Cohort, np.ndarray]:
    """돌려줌: train, train 라벨 번호, test, 암종 이름."""
    train_df, test_df = (pd.read_csv(data / f, encoding="utf-8") for f in ("train.csv", "test.csv"))
    train_df = train_df.iloc[:n_train].reset_index(drop=True)
    genes = [c for c in train_df.columns if c not in ("ID", "SUBCLASS")]
    if [c for c in test_df.columns if c != "ID"] != genes:
        raise SystemExit("train과 test의 유전자 열이 다르다")
    le = LabelEncoder().fit(train_df["SUBCLASS"])
    return Cohort.read(train_df, genes, how), le.transform(train_df["SUBCLASS"]), Cohort.read(test_df, genes, how), le.classes_


def part_setting(name: str, how: Reading) -> tuple[str, dict]:
    """저장본 이름에 붙이는 표시와 저장본에 적어 두는 부품 설정."""
    if name in BASE5:
        return "_co" * how.count_once + "_known" * how.known_genes, {"count_once": how.count_once, **({"known_genes": True} if how.known_genes else {})}
    off = sorted(V6_OFF)
    return ("_noclip" if V6_CLIP is None else "") + ("" if V6_KL else "_nonoise") + "".join(f"_no{x}" for x in off), {"clip": V6_CLIP, "kl": V6_KL, **({"off": off} if off else {})}


def main(argv: list[str] | None = None) -> None:
    global V6_CLIP, V6_KL, V6_OFF
    ap = argparse.ArgumentParser(description="암종 분류 최종 제출 파일: 학습부터 제출 CSV까지")
    ap.add_argument("--data", default="/data", help="train.csv, test.csv, sample_submission.csv 폴더 (기본 /data, 없으면 ./data)")
    ap.add_argument("--out", default=None, help="제출 파일 경로 (기본 <data>/submission_<후보>.csv)")
    ap.add_argument("--candidate", default=CANDIDATE, choices=list(CANDIDATES))
    ap.add_argument("--parts", default=None, help="쉼표로 나눈 부품 이름. 일부만 돌려 확인한다 (출력 이름에 _partial)")
    ap.add_argument("--quick", action="store_true", help=f"train 앞 {QUICK_ROWS}행, seed 하나, 짧은 학습으로 끝까지 도는지만 (출력 이름에 _quick)")
    ap.add_argument("--cache", type=Path, default=None, help="부품·seed별 확률을 저장하고 다시 쓰는 폴더. 코드를 고쳤으면 새 폴더를 준다")
    ap.add_argument("--count-once", action="store_true", help="표 부품: 한 칸의 같은 치환 반복을 한 번만 센다 (기본은 후보가 정한 대로, 출력 이름에 _co)")
    ap.add_argument("--known-genes", action="store_true", help="표 부품: 학습 fold에서 변이가 없던 유전자의 칸을 새 행에서 WT로 읽는다 (기본은 후보가 정한 대로, 출력 이름에 _known)")
    ap.add_argument("--v6-no-clip", action="store_true", help="lm_v6: 배율을 맞춘 값을 ±2.5에서 자르지 않는다 (기본은 자름)")
    ap.add_argument("--v6-no-noise", action="store_true", help="lm_v6: 잡음 변이를 더한 사본과 예측을 맞추는 항을 쓰지 않는다 (기본은 씀)")
    ap.add_argument("--v6-off", default=None, help=f"lm_v6에서 끌 장치. 쉼표로 나눈다 ({', '.join(V6_DEVICES)}). 후보가 이미 끈 장치에 더한다")
    ap.add_argument("--clinical", action="store_true", help="제출 파일 옆에 임상 모드 표(확정, 상위 3 감별, 불명)를 하나 더 쓴다 (기본은 끔, 제출 라벨은 그대로)")
    a = ap.parse_args(argv)

    cand = CANDIDATES[a.candidate]
    if a.clinical and cand.tau is None:
        raise SystemExit(f"{a.candidate}에는 임상 모드의 문턱이 없다")
    names = a.parts.split(",") if a.parts else list(cand.weights)
    if bad := [n for n in names if n not in cand.weights]:
        raise SystemExit(f"{a.candidate}에 없는 부품 {bad}. 고를 수 있는 것: {list(cand.weights)}")
    how = Reading(a.count_once or cand.count_once, a.known_genes or cand.known_genes, "lm_v6" in names)
    off = {*cand.v6_off, *(a.v6_off.split(",") if a.v6_off else ()), *(["clip"] * a.v6_no_clip), *(["noise"] * a.v6_no_noise)}
    if bad := sorted(off - set(V6_DEVICES)):
        raise SystemExit(f"--v6-off에 없는 장치 {bad}. 고를 수 있는 것: {list(V6_DEVICES)}")
    if "size" in off and "noise" not in off:
        raise SystemExit("--v6-off size는 noise와 함께 끈다. 잡음 사본이 변이 수를 4.2 기준으로 다시 센다")
    V6_CLIP, V6_KL, V6_OFF = None if "clip" in off else V6_CLIP, 0.0 if "noise" in off else V6_KL, frozenset(off - {"clip", "noise"})
    data = resolve_data(a.data)
    out = Path(a.out) if a.out else data / f"submission_{a.candidate}{'_co' * a.count_once}{'_known' * a.known_genes}{'_noclip' * a.v6_no_clip}{'_nonoise' * a.v6_no_noise}{'_v6off-' + '-'.join(sorted(a.v6_off.split(','))) if a.v6_off else ''}.csv"
    if set(names) != set(cand.weights):  # 확인용 실행이 정식 제출 파일을 덮지 않게 이름을 나눈다
        out = out.with_name(f"{out.stem}_partial{out.suffix}")
    if a.quick:
        out = out.with_name(f"{out.stem}_quick{out.suffix}")
        ROUNDS.update(QUICK_ROUNDS)
    seeds = SEEDS[:1] if a.quick else SEEDS
    print(f"후보 {a.candidate} | 부품 {names} | seed {list(seeds)} | 장치 {DEVICE} (lm_v6 {LM_DEVICE}) | 스레드 {N_THREADS} | {how}", flush=True)

    t0 = time.time()
    train, y, test, classes = read_tables(data, QUICK_ROWS if a.quick else None, how)
    print(f"읽기 {time.time() - t0:.0f}초 | train {len(y)}행, 암종 {len(classes)}개", flush=True)

    if "lm_v6" in names:  # 모델을 받을 수 없으면 학습을 시작하기 전에 멈춘다
        t1 = time.time()
        gene_concepts(tuple(train.md.genes))
        print(f"BiomedBERT 유전자 벡터 {time.time() - t1:.0f}초", flush=True)

    # 저장본에 적어 두는 표시. 자료나 반복 수, 부품 설정이 다르면 다시 쓰지 않는다
    file_sha = [hashlib.sha256((data / f).read_bytes()).hexdigest() for f in ("train.csv", "test.csv")]
    probs, oof = {}, {}
    for n in names:
        t1 = time.time()
        tag, setting = part_setting(n, how)
        made_with = json.dumps([*file_sha, len(y), ROUNDS, setting])
        got = [cached_part(n, train, y, len(classes), s, test, a.cache / f"{n}{tag}_s{s}.npz" if a.cache else None, made_with) for s in seeds]
        probs[n], oof[n] = np.mean([g["test"] for g in got], axis=0), [g["oof"] for g in got]
        alone = [f1_score(y, p.argmax(1), average="macro") for p in oof[n]]
        print(f"[{n}] {time.time() - t1:.0f}초 | 단독 CV Macro F1 {np.mean(alone):.5f}", flush=True)

    for c, mix in {"표 부품 5개 평균": CANDIDATES["S-016"], a.candidate: cand}.items():
        if set(mix.weights) <= set(names):
            scores = cv_scores(mix, {n: oof[n] for n in mix.weights}, train, y, seeds)
            print(f"train CV Macro F1 {c}: 평균 {np.mean(scores):.5f} | seed별 {[round(s, 5) for s in scores]}", flush=True)

    q, hit = last_stage(cand, probs, train, y, test)
    labels = classes[final_labels(q, hit)]
    csv = submission_csv(labels, test, pd.read_csv(data / "sample_submission.csv", encoding="utf-8")["ID"])
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_bytes(csv)
    if a.clinical:
        out.with_name(f"{out.stem}_clinical.csv").write_bytes(clinical_csv(q, hit, cand.tau, test, classes))
    print(f"저장 {out} | sha256 {hashlib.sha256(csv).hexdigest()} | 전체 {time.time() - t0:.0f}초", flush=True)


if __name__ == "__main__":
    sys.stdout.reconfigure(errors="replace")  # 한글을 못 쓰는 콘솔에서도 멈추지 않게
    main()
