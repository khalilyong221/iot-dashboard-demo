# IoT CONTROL · Intelligent Operations Console

<p align="center">

AI-powered IoT Operations Platform<br>
Digital Twin · Incident Intelligence · Knowledge Loop<br>
🚀 Portfolio Project · 2026

</p>

<p align="center">

[简体中文](README.md) | **English**

</p>

<p align="center">

**🌐 [Live Demo](https://khalilzheng.cn/iot-dashboard-demo/) ·
[3-Minute Walkthrough](https://khalilzheng.cn/iot-dashboard-demo/demo.html)**

</p>

<p align="center">

<img src="assets/img/banner.png" width="100%">

</p>

---

## Table of Contents

- [Quick Start](#quick-start)
- [Live Demo and Entry Pages](#live-demo-and-entry-pages)
- [Demo Walkthrough](#demo-walkthrough)
- [Overview](#overview)
- [Core Capabilities](#core-capabilities)
- [System Architecture](#system-architecture)
- [About the Demo Data](#about-the-demo-data)
- [Demo Screenshots](#demo-screenshots)
- [Tech Stack](#tech-stack)
- [Project Structure](#project-structure)
- [Roadmap](#roadmap)
- [Author](#author)

---

## Quick Start

No framework, no build step — clone it and serve it:

```bash
python -m http.server 8000
# open http://127.0.0.1:8000/
```

You can also open `index.html` directly. Be aware that work orders and the knowledge base
live in `localStorage`: when the site is opened over `file://`, some browsers restrict local
storage and the pages can no longer share data. **Use a local server if you want to walk the
full closed loop.**

If it is your first visit, start from
[`demo.html`](https://khalilzheng.cn/iot-dashboard-demo/demo.html) —
8 steps that take you from one faulty device to a captured piece of knowledge.

---

## Live Demo and Entry Pages

**🌐 https://khalilzheng.cn/iot-dashboard-demo/**

| Entry | Page | Purpose |
|---|---|---|
| `index.html` | Operations Console | Switch scenes, compare offline devices and online warnings by area, and check alerts, work orders and asset records |
| `demo.html` | From anomaly to knowledge: a complete IoT loop | 3-minute route: anomaly → diagnosis → work order → knowledge capture |
| `iot-monitor-center.html` | YunShu IoT · Monitoring Center | Single-page monitoring center, handy for sharing as one link |
| `pages/china-map.html` | Nationwide Device Map | China map with **province / city / county** drill-down, 1,000 devices placed by administrative region and coloured by status; click a device to jump to its record |
| `pages/device-detail.html` | Device Detail | Single asset record: live parameters, 8-hour trend, peer groups by site and by gateway, health score, AI diagnosis, one-click work order |
| `pages/user.html` | HomeFlow · Smart Home (user side) | Home view: 92 devices / 10 rooms / 10 one-tap scenes |
| `pages/portfolio.html` | Portfolio | Ties the pages above into one shareable portfolio |

**Deep links**: every device-related page accepts `?device=<device-id>`, so you can send a single
device to someone else. For example `index.html?device=IOT-0445#ai-section` opens that device's
record and expands the AI root-cause panel; `pages/alerts.html?device=…`,
`pages/topology.html?device=…` and `pages/maintenance.html?device=…` land on incident context,
blast radius and work orders respectively (`device-detail.html` uses `?id=` as its main parameter
and also accepts `?device=`).

**Demo device selection**. The tour starts with the industrial device that has been offline the longest. If all devices are online, it prefers a device with a warning. The walkthrough keeps the selected ID so you can check the same device after recovery.

---

## Demo Walkthrough

Try a shift check in the [operations console](https://khalilzheng.cn/iot-dashboard-demo/?scene=field).

1. Areas with the most offline devices appear first. Devices reporting a warning still count as online.
2. Select an area to filter both the alert queue and the device list. Affected devices appear first in the selected area. Choose 全部区域 (All areas) to return to the full scene.
3. The queue puts unacknowledged alerts first, then sorts by priority and oldest last report. P1 means offline for more than 60 minutes. P2 covers other offline devices. P3 means online with a warning.
4. Open an alert to act on it or follow the queue link to see all alerts for that area. Use the nationwide map for province, city and county views.

The 8 steps in `demo.html`, each mapped to a real page and a deep link:

| # | Step | Lands on |
|---|---|---|
| 01 | Select an area and check its alerts and devices | `index.html?scene=field` |
| 02 | Locate it on the nationwide map | `pages/china-map.html?scene=field` |
| 03 | Open the device record | `pages/device-detail.html?device=…` |
| 04 | Confirm the incident context | `pages/alerts.html?device=…` |
| 05 | Review the evidence for a diagnosis | `index.html?scene=field&device=…#ai-section` |
| 06 | Check the blast radius | `pages/topology.html?device=…` |
| 07 | Check the work order | `pages/maintenance.html?device=…` |
| 08 | Capture the knowledge afterwards | `pages/maintenance.html?device=…` |

---

## Overview

An **IoT + AI operations platform prototype** for industrial equipment maintenance, plus a
smart-home user console as a second branch.

The point is not "one more dashboard". It is to push conventional monitoring three steps further:
**anomalies can be explained, actions reach closure, and experience is retained**. Beyond device
status there is a complete chain — offline device → AI hypotheses and evidence → prioritized work order →
result written into the knowledge base → the next diagnosis prefers solutions already proven.

面向工业设备运维场景的 IoT + AI 智能运营平台原型：把传统设备监控从"看得见"推进到
"解释得清、处置得掉、沉淀得下"，以纯静态站点实现，无后端。

---

## Core Capabilities

| Module | Capability | Entry |
|---|---|---|
| Device monitoring | Group all devices in the selected industrial, building, home or combined scene by area, floor or room | `index.html` |
| Asset topology | Inspect the number of devices per gateway, offline counts and other affected devices on the same gateway | `pages/topology.html` |
| Alerts and incidents | Filter by area, priority and acknowledgement state. Open a specific device with `?device=` | `pages/alerts.html` |
| Diagnosis | Rule-based priorities using readings, last report and gateway peers | `index.html#ai-section` |
| Work orders | Pending → Assigned → In progress → Verification → Done. Verification can send work back. | `pages/maintenance.html` |
| Knowledge Loop | Results (root cause / fix / priority / hours) are written to the knowledge base; diagnosis recalls historical cases from the same zone and the same root cause | `pages/maintenance.html` |
| Operations Analytics | Health trend, energy consumption, risk ranking | `pages/analytics.html` |
| Nationwide Device Map | Province / city / county drill-down, devices coloured by status, click through to the record | `pages/china-map.html` |
| Device Record | Live parameters, 8-hour trend, peer groups by site and by gateway, health score, AI diagnosis, one-click work order | `pages/device-detail.html` |
| Smart Home Console | Home view: 92 devices / 10 rooms / 10 one-tap scenes, plus a summary of devices needing attention | `pages/user.html` |

---

## System Architecture

<p align="center">

<img src="assets/img/architecture.png" width="100%">

</p>

Three layers: views (one set of pages shared by three front ends) → shared data model → operations loop.

```text
Device Layer
 ↓
IoT Gateway
 ↓
Telemetry Pipeline
 ↓
Operations Center
 ↓
AI Diagnosis Engine
 ↓
Knowledge Loop
```

---

## About the Demo Data

This is a **backend-free** prototype: devices, telemetry and incidents are all generated in the
browser by `assets/js/shared-data.js`. It is worth spelling out, because these are exactly the
parts that look like "made-up dummy data":

- **Deterministic pseudo-randomness**: `mulberry32` plus slot shuffling (`slotPool`). The same seed
  always yields the same result, so screenshots, demos and regression runs all see the same devices —
  nothing "changes completely on refresh".
- **Connectivity and health**. Initially 930 healthy and 45 reporting warnings are online (97.5% connected, 93.0% healthy). The remaining 25 are offline.
- **Model, zone and status are independent**: originally all three were derived from the same
  `index % 5` step, so "every device in one zone shared one model and was offline". Model and status
  now each use their own shuffled slot table, while the overall ratio is preserved (so the headline
  numbers on the console do not drift).
- **Diagnosis**. Rules prioritize checks by telemetry and gateway evidence. There is no external model or real equipment.
- **Persistence**. Devices, acknowledgements, orders and knowledge share one localStorage snapshot under `iot-dashboard-shared-model-v6`. The first write imports linked legacy orders and knowledge. State is local to this browser and origin.

### Regression checks

Use Node.js 22+, Playwright and local Chrome. Set `CHROME_PATH` to use a different Chromium executable.

```sh
npm install --no-save --package-lock=false playwright
node --test --test-concurrency=1 tests/*.test.cjs
```

The first screenshot shows the updated dashboard. The remaining screenshots show an earlier build. See the [live demo](https://khalilzheng.cn/iot-dashboard-demo/demo.html) for current interactions.

---

## Demo Screenshots

The product UI and all screenshots below are in Chinese; each caption explains what the view shows.

### IoT Operations Dashboard

The industrial scene starts with 1,000 devices and 97.5% connectivity. Select an area in 区域排查 (area comparison), then open an incident in 告警队列 (alert queue).

<p align="center">

<img src="screenshots/dashboard.png" width="850">

</p>

### Digital Twin Topology

Four-level asset tree (park → zone → gateway → device) linked to a force-directed graph; the node
inspector on the right shows health, online count and last signal, with blast radius at the bottom.

<p align="center">

<img src="screenshots/topology.png" width="850">

</p>

### AI Diagnosis Assistant

Rule scores rank checks. The panel shows gateway peers and related cases for comparison.

<p align="center">

<img src="screenshots/ai-diagnosis.png" width="850">

</p>

### Smart Home User Console

The home user's overview: 92 devices, 10 room zones, with energy and air quality at a glance.

<p align="center">

<img src="screenshots/user-hero.png" width="850">

</p>

### One-tap Scenes and Cross-device Automation

10 one-tap scenes (Coming home / Leaving / Good night / Movie / Wake up / Guests / Gaming /
Eco / Cooking / Bedtime reading). Each scene drives multiple devices and rolls up the device
anomalies that need attention.

<p align="center">

<img src="screenshots/user-scenes.png" width="850">

</p>

### Nationwide Device Map · Province / City / County Drill-down

1,000 devices spread across the China map: the national view is shaded by province density with a
TOP ranking, click a province for cities and a city for counties, devices are plotted as
online / warning / offline dots.

<p align="center">

<img src="screenshots/china-map-nation.png" width="850">

</p>

Province view (Guangdong): device dots across 21 cities, city ranking and device list.

<p align="center">

<img src="screenshots/china-map-province.png" width="850">

</p>

City → county drill-down (Guangzhou): 11 districts and where each device belongs.

<p align="center">

<img src="screenshots/china-map-city.png" width="850">

</p>

### Device Detail · From Map Pin to Asset

Any device on the map jumps straight to its record: site semantics (park / factory / home), live
parameters, 8-hour trend, peer groups by site and by gateway, health score and AI advice.

Diagnosis is differentiated by device state: offline devices get a fault reason plus three
remediation steps; devices in a warning state are told "still reporting, but link quality has
degraded"; healthy devices are given no fault reason at all. Any device can **generate a work
order**. The profile and maintenance center share its history and reopen the existing order for the same active incident.

<p align="center">

<img src="screenshots/china-map-device-card.png" width="850">

</p>

<p align="center">

<img src="screenshots/device-detail.png" width="850">

</p>

---

## Tech Stack

- **Front end**: HTML5 / CSS3 / vanilla JavaScript — no framework, no build step, clone and run
- **Charts**: ECharts (nationwide map, operations analytics)
- **Map data**: public administrative boundary data, simplified and packed into 35 `.js` files
  (build script in `tools/build-geo.py`)
- **Storage**: `localStorage` (device model / work orders / knowledge base)
- **Deployment**: GitHub Pages

Use `Enter` or `Space` on a device row to open the record.
The illustrations (banner, architecture diagram) are generated from HTML sources under
`tools/` with headless Chrome, so they are easy to regenerate and edit.

---

## Project Structure

```text
iot-dashboard-demo
│
├── README.md                   Chinese version (default)
├── README.en.md                English version
│
├── index.html                  Main entry · operations console
├── demo.html                   3-minute walkthrough
├── iot-monitor-center.html     Single-page monitoring center
│
├── pages/                      Feature pages (each with its own .css / .js)
│   ├── alerts.html             Alert center
│   ├── analytics.html          Operations analytics
│   ├── topology.html           Digital twin topology
│   ├── maintenance.html        Work orders and field service
│   ├── user.html               Smart home console (92 devices / 10 scenes)
│   ├── china-map.html          Nationwide device map (province / city / county)
│   ├── device-detail.html      Device detail (site / home / factory + AI + work orders)
│   └── portfolio.html          Portfolio page
│
├── assets/
│   ├── css/                    Shared styles
│   │   ├── base.css            Base layer (@import-ed by dashboard-v2.css)
│   │   ├── dashboard-v2.css    Console theme
│   │   ├── ai-operations.css   AI assistant panel
│   │   └── knowledge-loop.css  Knowledge loop
│   ├── js/                     Shared scripts
│   │   ├── shared-data.js      Device data model (used by every page)
│   │   ├── dashboard-app.js    Console logic
│   │   ├── dashboard-enhance.js
│   │   ├── ai-operations.js    AI operations analysis
│   │   ├── knowledge-loop.js   Knowledge loop
│   │   └── iot-center.js       Monitoring center logic
│   ├── data/geo/               Administrative boundary data (35 .js files, see build-geo.py)
│   ├── vendor/echarts.min.js   Charting library
│   └── img/                    README illustrations
│
├── tools/
│   ├── build-geo.py            Boundary data build script (fetch → simplify → pack)
│   ├── banner.html             Source of the README banner (headless Chrome → banner.png)
│   └── architecture.html       Source of the architecture diagram (same method)
│
├── docs/                       Design documents
│   ├── architecture.md
│   ├── ai-agent-comparison.md
│   └── development-log.md
│
└── screenshots/                README screenshots
```

---

## Roadmap

- Real MQTT ingestion and a time-series database, replacing the local deterministic data
- From "has happened" to "is about to happen": a predictive maintenance model
- 3D digital twin visualisation
- Multi-tenancy, roles and an operation audit trail
- From rule-based inference to explainable model-assisted diagnosis

---

## Author

**Khalil Zheng** · IoT Project Manager

Working in HVAC/building intelligence and IoT system integration, from a project management background.
This is a personal portfolio prototype; all data is for demonstration only.
