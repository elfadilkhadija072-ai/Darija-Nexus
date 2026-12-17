# Data Sources

## DODa (Darija Open Dataset)
- **Source URL**: https://github.com/darija-open-dataset/dataset
- **License**: Creative Commons Attribution-NonCommercial 4.0 International License (CC BY-NC 4.0) — `Copyright (c) 2024 aissam & hamza` (from `data/raw/doda/LICENSE`)
- **Download Date**: 2026-12-16
- **What we use it for**:
  - Extracting Darija Latin (Arabizi) ↔ Darija Arabic vocabulary and spelling variants (`doda_lexicon.json`) for query/data augmentation.
  - Generating off-topic "distractor" documents to benchmark Qdrant scalability and search latency at larger collection sizes.
- **What we do NOT use it for**:
  - Commercial purposes (disallowed by CC BY-NC 4.0).
  - Replacing our tech-support knowledge base or evaluation queries (DODa contains general-domain Darija vocabulary and sentences, not IT/tech-support problems and solutions).
