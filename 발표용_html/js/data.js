// 화면에 쓰는 숫자와 이름. 숫자는 원본/원고.md와 같아야 한다 (tests/data.test.mjs가 비교함)
globalThis.DATA = {
  // ▼ 이름은 여기에만 넣는다. 비워 두면 화면에서 그 항목이 빠진다
  owners: { 1: '김영화', 2: '박진섭', 3: '정재영', 4: '정재영' },  // 1~3관과 마무리의 발표자
  team: [{ role: '팀장', name: '정재영' }, { role: '팀원', name: '박진섭, 김영화' }],  // 표지, 크레딧의 만든 사람들

  // 머리글과 바닥글. topic과 team은 관 안, hackathon은 로비, host는 둘 다 (로고는 img/oz.webp)
  frame: {
    topic: '체세포 변이 기반 원발 암종 추정', team: 'Hamster Cinema',
    hackathon: '암종 분류 AI 모델 개발 해커톤', host: '오즈코딩스쿨',
  },

  // 엔딩크레딧의 글. 만든 사람들은 위의 이름으로 저절로 들어간다
  story: {
    episode: '에피소드 26', title: '사라진 원발 부위',
    story: [
      '암은 찾았지만 시작된 곳을 모르는 환자들. 남은 단서는 유전자 4,384개에 흩어진 변이 기록.',
      '흩어진 변이를 의미로 묶어 읽기 위해 모인 모델 6개, 그리고 암종 26개를 가려내려는 햄스터들의 긴 여정.',
      '이제 그 모델을 진단이 막힌 의사 곁으로 보내려는 새로운 제안.',
    ],
  },
  credits: [
    ['출연', ['팝콘 먹는 의사 햄스터', '화이트보드 앞 의사 햄스터', '화산 위의 햄스터']],
    ['모델', ['LR, LGBM, CatBoost', 'MLP, TabM', '변이 토큰 트랜스포머', 'BiomedBERT']],
    ['데이터', ['대회 제공 학습 데이터']],
    // 둘로 나눈 줄은 [굵은 줄, 작은 줄]
    ['참고 문헌: 의료와 유전체', [
      ['Moon 외, Nature Medicine 2023 (OncoNPC)', 'Machine learning for genetics-based classification and treatment response prediction in cancer of unknown primary. 29:2057–2067'],
      ['Boo 외, Cancer Epidemiology 2021', 'Descriptive epidemiology of cancer of unknown primary in South Korea, 1999–2017. 74:102000'],
      ['Piga 외, British Journal of Cancer 2004', 'Carboplatin, doxorubicin and etoposide in the treatment of tumours of unknown primary site. 90(10):1898–1904'],
      ['Liu 외, Lancet Oncology 2024', 'Site-specific therapy guided by a 90-gene expression assay versus empirical chemotherapy in patients with cancer of unknown primary (Fudan CUP-001). 25(8):1092–1102'],
      ['Sanchez-Vega 외, Cell 2018', 'Oncogenic Signaling Pathways in The Cancer Genome Atlas. 173(2):321–337'],
      ['Bruford 외, Nature Genetics 2020', 'Guidelines for human gene nomenclature. 52(8):754–758'],
      ['Chakravarty 외, JCO Precision Oncology 2017', 'OncoKB: A Precision Oncology Knowledge Base'],
      ['Suehnholz 외, Cancer Discovery 2024', 'Quantifying the Expanding Landscape of Clinical Actionability for Patients with Cancer. 14(1):49–65'],
    ]],
    ['참고 문헌: 모델', [
      ['Ke 외, NeurIPS 2017', 'LightGBM: A Highly Efficient Gradient Boosting Decision Tree'],
      ['Prokhorenkova 외, NeurIPS 2018', 'CatBoost: unbiased boosting with categorical features'],
      ['Gorishniy 외, ICLR 2025', 'TabM: Advancing Tabular Deep Learning with Parameter-Efficient Ensembling'],
      ['Vaswani 외, NeurIPS 2017', 'Attention Is All You Need'],
      ['Gu 외, ACM HEALTH 2021 (BiomedBERT)', 'Domain-Specific Language Model Pretraining for Biomedical Natural Language Processing. 3(1):1–23'],
    ]],
    // 설계와 점검 때 읽은 논문. 셋째 값 'more'는 긴 목록이라는 표시다. 두 단으로 작게 올리고 작은 줄(논문 제목)은 화면에 올리지 않는다.
    // 서지는 2026-12-24에 Crossref, PubMed, PMC, arXiv 기록에서 받았다. 식별자는 April/handoff/work_t1g의 출처 문서에 있다
    ['조사한 문헌: 암종 분류와 변이 자료 (44편)', [
      ['Anaya 외, Nature Biomedical Engineering 2024', 'Multiple-instance learning of somatic mutations for the classification of tumour type and the prediction of microsatellite status'],
      ['Bailey 외, Cell 2018', 'Comprehensive Characterization of Cancer Driver Genes and Mutations'],
      ['Bavafaye Haghighi 외, Cancer Informatics 2019', 'Hierarchical Classification of Cancers of Unknown Primary Using Multi-Omics Data'],
      ['Chakraborty 외, Nature Communications 2021', 'Mining mutation contexts across the cancer genome to map tumor site of origin'],
      ['Chakraborty 외, arXiv 2020', 'Using the "Hidden" Genome to Improve Classification of Cancer Types (arXiv:2005.10779)'],
      ['Chakroborty 외, iScience 2026', 'Database of recurrent mutations, an unbiased web resource to browse recurrent mutations in cancers'],
      ['Chang 외, Nature Biotechnology 2016', 'Identifying recurrent mutations in cancer reveals widespread lineage diversity and mutational specificity'],
      ['Chaubal 외, Breast Cancer Research and Treatment 2025', 'Genomic landscape of hormone therapy-resistant HR-positive, HER2-negative breast cancer'],
      ['Danyi 외, Life 2021', 'Cancer Type Classification in Liquid Biopsies Based on Sparse Mutational Profiles Enabled through Data Augmentation and Integration'],
      ['Darmofal 외, Cancer Discovery 2024', 'Deep-Learning Model for Tumor-Type Prediction Using Targeted Clinical Genomic Sequencing Data'],
      ['den Dunnen 외, Human Mutation 2016', 'HGVS Recommendations for the Description of Sequence Variants: 2016 Update'],
      ['Dietlein, Eschner, Human Molecular Genetics 2014', 'Inferring primary tumor sites from mutation spectra: a meta-analysis of histology-specific aberrations in cancer-derived cell lines'],
      ['Ellrott 외, Cell Systems 2018', 'Scalable Open Science Approach for Mutation Calling of Tumor Exomes Using Multiple Genomic Pipelines'],
      ['Gong, Blundell, PLoS ONE 2010', 'Structural and Functional Restraints on the Occurrence of Single Amino Acid Variations in Human Proteins'],
      ['Hiltemann 외, Genome Research 2015', 'Discriminating somatic and germline mutations in tumor DNA samples without matching normals'],
      ['Jensen 외, Frontiers in Oncology 2024', 'Genomic alterations in the stepwise progression from normal mucosa to metastasizing oral squamous cell carcinoma'],
      ['Jiao 외, Nature Communications 2020', 'A deep learning system accurately classifies primary and metastatic cancers using passenger mutation patterns'],
      ['Kalatskaya 외, Genome Medicine 2017', 'ISOWN: accurate somatic mutation identification in the absence of normal tissue controls'],
      ['Li, Luo, Quantitative Biology 2020', 'Performance-weighted-voting model: An ensemble machine learning method for cancer type classification using whole-exome sequencing mutation'],
      ['Makrooni 외, BMC Cancer 2022', 'Bias and inconsistency in the estimation of tumour mutation burden'],
      ['Marquard 외, BMC Medical Genomics 2015', 'TumorTracer: a method to identify the tissue of origin from the somatic mutations of a tumor specimen'],
      ['Merino 외, Journal for ImmunoTherapy of Cancer 2020', 'Establishing guidelines to harmonize tumor mutational burden (TMB): in silico assessment of variation in TMB quantification across diagnostic platforms: phase I of the Friends of Cancer Research TMB Harmonization Project'],
      ['Morales 외, Nature 2022', 'A joint NCBI and EMBL-EBI transcript set for clinical genomics and research'],
      ['Nassar 외, Cancer Cell 2022', 'Ancestry-driven recalibration of tumor mutational burden and disparate clinical outcomes in response to immune checkpoint inhibitors'],
      ['Özcan Şimşek 외, BMC Bioinformatics 2019', 'Statistical representation models for mutation information within genomic data'],
      ['Parikh 외, JAMA Network Open 2020', 'Tumor Mutational Burden From Tumor-Only Sequencing Compared With Germline Subtraction From Paired Tumor and Normal Specimens'],
      ['Penson 외, JAMA Oncology 2020', 'Development of Genome-Derived Tumor Type Prediction to Inform Clinical Cancer Care'],
      ['Rosenwald 외, Modern Pathology 2010', 'Validation of a microRNA-based qRT-PCR test for accurate identification of tumor tissue origin'],
      ['Salvadores 외, PLOS Computational Biology 2019', 'Passenger mutations accurately classify human tumors'],
      ['Sanjaya 외, Genome Medicine 2023', 'Mutation-Attention (MuAt): deep representation learning of somatic mutations for tumour typing and subtyping'],
      ['Sanjaya, Pitkänen, medRxiv 2026', 'Pan-cancer tumour classification and risk stratification from whole-genome somatic variants via dual-task representation learning'],
      ['Soh 외, Genome Medicine 2017', 'Predicting cancer type from tumour DNA signatures'],
      ['Sun 외, PLOS Computational Biology 2018', 'A computational approach to distinguish somatic vs. germline origin of genomic alterations from deep sequencing of cancer specimens without a matched normal'],
      ['Szpiech 외, PLOS ONE 2017', 'Prominent features of the amino acid mutation landscape in cancer'],
      ['Teer 외, Human Genomics 2017', 'Evaluating somatic tumor mutation detection without matched normal samples'],
      ['The Cancer Genome Atlas Network, Nature 2012', 'Comprehensive molecular characterization of human colon and rectal cancer'],
      ['The Cancer Genome Atlas Research Network, Nature 2012', 'Comprehensive genomic characterization of squamous cell lung cancers'],
      ['Tokheim 외, PNAS 2016', 'Evaluating the evaluation of cancer driver genes'],
      ['Tsai 외, The Oncologist 2021', 'MET D1228N and D1246N are the Same Resistance Mutation in MET Exon 14 Skipping'],
      ['Vogelstein 외, Science 2013', 'Cancer Genome Landscapes'],
      ['Wang 외, PLOS ONE 2018', 'Whole-exome sequencing capture kit biases yield false negative mutation calls in TCGA cohorts'],
      ['Yang 외, BMC Bioinformatics 2023', 'Hierarchical classification-based pan-cancer methylation analysis to classify primary cancer'],
      ['Zeng 외, BMC Bioinformatics 2021', 'Deep learning for cancer type classification and driver gene identification'],
      ['Zhou 외, Nature Methods 2015', 'TransVar: a multilevel variant annotator for precision genomics'],
    ], 'more'],
    ['조사한 문헌: 학습과 검증 방법 (14편)', [
      ['Alexandari 외, arXiv 2019', 'Maximum Likelihood with Bias-Corrected Calibration is Hard-To-Beat at Label Shift Adaptation (arXiv:1901.06852)'],
      ['Bahri 외, arXiv 2021', 'SCARF: Self-Supervised Contrastive Learning using Random Feature Corruption (arXiv:2106.15147)'],
      ['Bernau 외, Bioinformatics 2014', 'Cross-study validation for the assessment of prediction algorithms'],
      ['Danziger 외, arXiv 2025', 'BMFM-RNA: whole-cell expression decoding improves transcriptomic foundation models (arXiv:2506.14861)'],
      ['Holzmüller 외, arXiv 2024', 'Better by Default: Strong Pre-Tuned MLPs and Boosted Trees on Tabular Data (arXiv:2407.04491)'],
      ['Howard 외, Nature Communications 2021', 'The impact of site-specific digital histology signatures on deep learning model accuracy and bias'],
      ['Ilse 외, arXiv 2018', 'Attention-based Deep Multiple Instance Learning (arXiv:1802.04712)'],
      ['Leinonen 외, arXiv 2024', 'Empirical investigation of multi-source cross-validation in clinical ECG classification (arXiv:2403.15012)'],
      ['Lipton 외, arXiv 2018', 'Detecting and Correcting for Label Shift with Black Box Predictors (arXiv:1802.03916)'],
      ['Menon 외, arXiv 2020', 'Long-tail learning via logit adjustment (arXiv:2007.07314)'],
      ['Saerens 외, Neural Computation 2002', 'Adjusting the Outputs of a Classifier to New a Priori Probabilities: A Simple Procedure'],
      ['Valmadre, arXiv 2022', 'Hierarchical classification at multiple operating points (arXiv:2210.10929)'],
      ['Xie 외, arXiv 2019', 'Unsupervised Data Augmentation for Consistency Training (arXiv:1904.12848)'],
      ['Zheng 외, arXiv 2016', 'Improving the Robustness of Deep Neural Networks via Stability Training (arXiv:1604.04326)'],
    ], 'more'],
    ['지침과 기관 자료', [
      ['FDA P260005 심사 요약 (SSED)', 'GRAIL Galleri, PATHFINDER 2 연구'],
      ['FDA 발표문', 'Galleri 승인, 2026-12-15'],
      ['FDA 510(k) K080896', 'Pathwork Tissue of Origin, 2008-07-30'],
      ['FDA AI 의료기기 목록', '2026-09-30까지'],
      ['NCI PDQ', 'Cancer of Unknown Primary Treatment, 2025-05-07'],
      ['MSD 매뉴얼 (전문가용)', 'Understanding Medical Tests and Test Results, 2026-04'],
      ['NICE CG104', 'Metastatic malignant disease of unknown primary origin in adults, 2023-04-26'],
      ['OncoKB 유전자 목록', '2026-12-22 조회'],
      ['HGNC 유전자 기호', '2026-12-21'],
    ]],
    ['기사', ['뉴스1, 한국경제 2026-12-16']],
    ['음악과 효과음', [['홀스트 「행성」 중 「화성」', 'Skidmore College Orchestra, Musopen'], ['캐롤 「징글벨」', 'Kevin MacLeod (incompetech.com), CC BY 3.0'], ['영사기 소리', 'freesound_community, Pixabay']]],
    ['그림과 영상', ['햄스터 그림 AI 생성', '시작 영상과 1관, 2관, 3관 입장 영상 팀 제작']],
  ],

  // 엔딩크레딧의 음악. music 폴더에 파일을 넣고 'music/이름'으로 적는다. 비우면 음악이 없다. 곡 이름은 위의 credits에도 적는다
  music: 'music/mars.webm',
  // 커튼이 열릴 때부터 표지가 켜질 때까지 작게 깔리는 영사기 소리
  projector: 'music/projector.mp3',
  // 닫힌 커튼에서 되풀이해 나오는 캐롤. 다음을 누르면 꺼진다. 비우면 캐롤이 없다. 곡을 바꾸면 위의 credits도 고친다
  carol: 'music/jingle_bells.mp3',
  // 소리 크기. 0은 안 들림, 1은 파일 그대로. 크레딧 음악은 배경으로 살짝 들리는 크기
  volume: { carol: .2, projector: .06, opening: 1, hall1: 1, hall2: .4, hall3: .2, music: .08 },

  // 각 부분이 끝나는 목표 시간(초). 어림값이라 리허설 뒤 고친다
  goals: { 1: 5 * 60 + 55, 2: 10 * 60 + 35, 3: 17 * 60 + 20, 4: 18 * 60 + 20 },

  // 16, 17쪽
  threshold: 0.188,
  patients: {
    A: { genes: 10, top: 0.190, record: { label: 'BRCA', name: '유방암' }, candidates: [
      { label: 'OV', name: '난소암', score: 0.190 },
      { label: 'BRCA', name: '유방암', score: 0.157 },
      { label: 'HNSC', name: '두경부암', score: 0.079 }] },
    B: { top: 0.264, record: { label: 'COAD', name: '대장암' }, candidates: [
      { label: 'OV', name: '난소암', score: 0.264 },
      { label: 'PAAD', name: '췌장암', score: 0.140 },
      { label: 'BRCA', name: '유방암', score: 0.129 }] },
    C: { top: 0.150, record: { label: 'SARC', name: '육종' }, candidates: null },  // 보류. 후보를 보이지 않는다
  },

  // 부록 4. cells는 100칸으로 나눈 것
  holds: [
    { target: 0, threshold: null, held: 0, hit: 4083, miss: 1260, heldHit: 0, heldMiss: 0, accuracy: 76.4, cells: { hit: 76, miss: 24, held: 0 } },
    { target: 10, threshold: 0.156, held: 534, hit: 3836, miss: 973, heldHit: 247, heldMiss: 287, accuracy: 79.8, cells: { hit: 72, miss: 18, held: 10 } },
    { target: 20, threshold: 0.188, held: 1069, hit: 3557, miss: 717, heldHit: 526, heldMiss: 543, accuracy: 83.2, cells: { hit: 67, miss: 13, held: 20 } },
    { target: 30, threshold: 0.220, held: 1603, hit: 3237, miss: 503, heldHit: 846, heldMiss: 757, accuracy: 86.6, cells: { hit: 61, miss: 9, held: 30 } },
    { target: 40, threshold: 0.259, held: 2137, hit: 2863, miss: 343, heldHit: 1220, heldMiss: 917, accuracy: 89.3, cells: { hit: 54, miss: 6, held: 40 } },
  ],

  // 7쪽. 1위 예측 기준 특이도(%)
  specificity: { BRCA: 96.4, OV: 95.0, PRAD: 94.6, TGCT: 98.9, HNSC: 98.0 },
  // 부록 12. 후보 3개 민감도(%)
  sensitivity: [
    ['ACC', 72, 94.4], ['BLCA', 104, 74.0], ['BRCA', 786, 71.0], ['CESC', 155, 72.3], ['COAD', 223, 88.3],
    ['DLBC', 38, 65.8], ['GBMLGG', 288, 77.1], ['HNSC', 223, 69.5], ['KIPAN', 259, 80.7], ['KIRC', 78, 75.6],
    ['LAML', 158, 78.5], ['LGG', 56, 76.8], ['LIHC', 158, 67.1], ['LUAD', 184, 69.6], ['LUSC', 178, 86.5],
    ['OV', 253, 73.5], ['PAAD', 120, 72.5], ['PCPG', 147, 82.3], ['PRAD', 266, 78.9], ['SARC', 198, 59.6],
    ['SKCM', 276, 88.0], ['STES', 379, 78.4], ['TGCT', 124, 90.3], ['THCA', 324, 77.2], ['THYM', 98, 60.2],
    ['UCEC', 198, 82.3],
  ].map(([label, cases, sensitivity]) => ({ label, cases, sensitivity })),
};
