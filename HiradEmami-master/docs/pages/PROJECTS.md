<p align="center">
  <img src="../assets/svg/pages/projects_system_header.svg" width="100%" alt="Projects system header" />
</p>

<p align="center">
  <a href="../../README.md">
    <img src="../assets/svg/navigation/home.svg" width="220px" alt="Home navigation" />
  </a>
  <a href="./PROJECTS.md">
    <img src="../assets/svg/navigation/projects.svg" width="220px" alt="Projects navigation" />
  </a>
  <a href="./AI_DOMAIN.md">
    <img src="../assets/svg/navigation/ai_domain.svg" width="220px" alt="AI domains navigation" />
  </a>
</p>

<p align="center">
  <a href="./LABS.md">
    <img src="../assets/svg/navigation/labs.svg" width="220px" alt="Algorithm Lab navigation" />
  </a>
  <a href="https://github.com/siddharthsingh18?tab=repositories">
    <img src="../assets/svg/navigation/github.svg" width="220px" alt="GitHub repositories navigation" />
  </a>
  <a href="./COLLAB.md">
    <img src="../assets/svg/navigation/collaboration.svg" width="220px" alt="Collaboration navigation" />
  </a>
</p>

---

<p align="center">
  <b>Selected engineering work across LLM gateways, semantic caching, real-time computer vision, AI security evaluation, and open-source contributions.</b>
</p>

<p align="center">
  Each project focuses on measurable engineering outcomes: latency budgets, cost reduction, automated test coverage, and statistical evaluation.
</p>

<h2 align="center">🧪 Project &amp; Open-Source Highlights</h2>

<!-- Row 1 -->
<p align="center">
  <a href="https://github.com/siddharthsingh18/Semantic-Cache-Multi-Model-LLM-Routers">
    <img src="../assets/svg/projects/llm_gateway.svg" width="45%" alt="LLM Gateway semantic caching and cost-aware routing project card" />
  </a>
  <a href="https://github.com/siddharthsingh18/realtime-accident-detection-tracking">
    <img src="../assets/svg/projects/accident_detection.svg" width="45%" alt="Real-Time Accident Detection and Vehicle Tracking project card" />
  </a>
</p>

<!-- Row 2 -->
<p align="center">
  <a href="https://github.com/siddharthsingh18/IFSI-for-phishing-email-detection">
    <img src="../assets/svg/projects/ifsi_phishing.svg" width="45%" alt="IFSI prompt-injection-robust phishing email detection project card" />
  </a>
  <a href="./LABS.md">
    <img src="../assets/svg/projects/algorithm_dsa.svg" width="45%" alt="Algorithm Lab and competitive programming card" />
  </a>
</p>

<!-- Row 3 -->
<p align="center">
  <a href="https://github.com/exercism/exercism/pull/6803">
    <img src="../assets/svg/projects/oss_exercism.svg" width="45%" alt="Exercism CI/CD hardening pull request card" />
  </a>
  <a href="https://github.com/akshitagupta15june/Face-X/pull/1910">
    <img src="../assets/svg/projects/oss_facex.svg" width="45%" alt="Face-X mask-detection audio alert pull request card" />
  </a>
</p>

## Project Index

| Project | Focus | Key Metrics &amp; Stack | Repository |
| --- | --- | --- | --- |
| **LLM Gateway** | Semantic caching &amp; cost-aware model routing | 90% cost cut at 95.1% accuracy (3,000-req sim); Redis HNSW, FastAPI, OTel, 72 tests | [Semantic-Cache-Multi-Model-LLM-Routers](https://github.com/siddharthsingh18/Semantic-Cache-Multi-Model-LLM-Routers) |
| **Accident Detection** | Real-time CCTV vision &amp; vehicle tracking | Dual YOLO + BoT-SORT, 26 FPS (MPS), UI 76.5→2.5/s re-renders, 215→29 MB heap, 140 tests | [realtime-accident-detection-tracking](https://github.com/siddharthsingh18/realtime-accident-detection-tracking) |
| **IFSI Phishing Guard** | Prompt-injection-robust email classification | Two-stage RAG raised recall 21%→96% vs. single-call RAG; FAISS, Ollama, McNemar tests, 49 tests | [IFSI-for-phishing-email-detection](https://github.com/siddharthsingh18/IFSI-for-phishing-email-detection) |
| **Exercism PR #6803** | Open-source CI/CD workflow hardening | Upgraded GitHub Actions workflows to `github-script` v7 with explicit permissions | [exercism/exercism#6803](https://github.com/exercism/exercism/pull/6803) |
| **Face-X PR #1910** | Open-source computer vision feature | Added mask-detection audio alert support | [akshitagupta15june/Face-X#1910](https://github.com/akshitagupta15june/Face-X/pull/1910) |
| **Algorithm Lab** | Competitive programming &amp; DSA | 700+ LeetCode (100-day streak), 160+ CodeChef (1316 DSA rating) | [Algorithm Lab](./LABS.md) |

## Engineering Breakdown

### 01. LLM Gateway — Semantic Caching &amp; Cost-Aware Model Routing (2026)
- OpenAI-compatible FastAPI gateway with a multi-tenant semantic cache (in-memory/Redis), cost-aware routing, circuit breakers, rate limits, and Prometheus/OpenTelemetry observability (**72 tests**).
- In a 3,000-request simulation (10 seeds), caching, routing, and a rule-based guard **cut cost 90% vs. an always-large baseline at 95.1% accuracy** (baseline 95.3%) with zero wrong cache hits.
- Includes Redis HNSW search, TF-IDF/MiniLM embedders, singleflight coalescing, SSE streaming, retries with backoff, and PII redaction.

### 02. Real-Time Accident Detection &amp; Vehicle Tracking (2026)
- CCTV incident pipeline with dual YOLO models, BoT-SORT tracking, multi-frame confirmation, and optional time-to-collision gating, served via FastAPI/WebSockets to a React + TypeScript console.
- Cut UI re-renders from **76.5 to 2.5 per second** and JS heap from **215 MB to 29 MB** on a 4-feed view; measured **26 FPS** pipeline throughput on Apple GPU (MPS).
- Features homography-based speed/TTC estimation, ONNX runtime, SSRF-hardened RTSP ingestion, and SQLite audit logs (**140 backend tests**).

### 03. IFSI — Prompt-Injection-Robust Phishing Email Detection (2026)
- Benchmarked 4 detectors (TF-IDF + Logistic Regression, zero-shot LLM, RAG, two-stage RAG) with Ollama (Qwen2.5 0.5B) and FAISS, using paired McNemar tests.
- Two-stage inference raised phishing recall under blended injection from **21% to 96%** vs. single-call RAG, though false positives stayed high (72%). The TF-IDF baseline performed best overall (91% recall, 0.25% FPR).
- Uses MiniLM top-3 retrieval, stratified 80/10/10 splits, bootstrap 95% CIs, and Holm–Bonferroni correction (**49 unit tests**).

## Current Direction

<p align="center">
  <img src="../assets/svg/projects/current_direction.svg" alt="Current project direction visual panel" />
</p>

## What To Look At First

<p align="center">
  <img src="../assets/svg/projects/first_look.svg" alt="Project first look guide visual panel" />
</p>

---

<h2 align="center">📊 Activity</h2>

<p align="center">
  <img src="https://github-readme-streak-stats.herokuapp.com/?user=siddharthsingh18&theme=tokyonight" alt="GitHub contribution streak" />
</p>

<p align="center">
  <img src="https://github-profile-summary-cards.vercel.app/api/cards/stats?username=siddharthsingh18&theme=tokyonight" width="48%" alt="GitHub summary statistics" />
  <img src="https://github-profile-summary-cards.vercel.app/api/cards/productive-time?username=siddharthsingh18&theme=tokyonight&utcOffset=5.5" width="48%" alt="GitHub productive time summary" />
</p>
