# AIoT Operations Platform 系统架构说明

## 浏览器中的运行流程

1. `assets/js/shared-data.js` 用固定种子生成工业、楼宇和家庭设备。按 ID 建立索引，为不同场景提供一致的设备视图。工业场景中在线包含正常与预警，初始为 (930 + 45) / 1000。驾驶舱、地图、拓扑和分析页共用这些状态。
2. `pages/alerts.js` 按场景、区域和设备定位事件。`assets/js/ai-operations.js` 结合遥测、同网关设备和历史案例给出排查建议。确认事件、记录原因及新建工单分别操作。
3. `assets/js/knowledge-loop.js` 提供 IoTOps。工单按设备和事件版本复用，推进时核对原状态，待验证可退回。只有事件版本仍匹配，复核通过才模拟恢复。每个已关闭工单最多写入一次知识记录。
4. 设备和 operations 写入同一个 localStorage 快照。页面通过 iot-model-change 更新，其他同源标签页通过 storage 事件刷新。写入前核对修订号。这是单浏览器演示，多用户并发需要服务端事务、鉴权和审计。
5. 用 HTTP 服务打开 demo.html。若要重复一次初始案例，可使用新建的浏览器隐私窗口。运行测试的方法见 README。

## 1. 项目定位

AIoT Operations Platform 是一个面向工业物联网场景的智能运维平台 Demo。

项目围绕：

设备接入（Device）
→ 状态监控（Status）
→ 异常检测（Incident）
→ AI诊断（Diagnosis）
→ 运维闭环（Action）
→ 知识沉淀（Learning）

构建设备智能运营体系。

---

# 2. 整体架构
┌────────────────────────────┐
│ User Interface │
│ Web Dashboard / Console │
└──────────────┬─────────────┘
│
▼
┌────────────────────────────┐
│ IoT Operation Layer │
│ │
│ Device Monitor │
│ Alarm Center │
│ Analytics Center │
│ Maintenance Workflow │
└──────────────┬─────────────┘
│
▼
┌────────────────────────────┐
│ AI Intelligence │
│ │
│ Fault Diagnosis │
│ Root Cause Analysis │
│ Maintenance Recommendation │
│ Knowledge Loop │
└──────────────┬─────────────┘
│
▼
┌────────────────────────────┐
│ Device Layer │
│ │
│ Sensors │
│ Gateway │
│ Industrial Equipment │
└────────────────────────────┘

---

# 3. 核心模块

## 3.1 总览驾驶舱

`assets/js/dashboard-enhance.js` 中的 `DashboardStats.triage(rows, ack)` 接收当前场景的全部设备和事件确认记录，返回区域汇总与告警队列。

- 「区域排查」按设备的 `zone` 分组，工业场景对应园区分区，楼宇对应楼层，家庭对应房间。离线数量多的区域排在前面，数量相同时比较在线预警数。
- 点选区域后，告警队列和设备列表使用同一范围。例如 `index.html?scene=field&zone=E%20区配电房`。选回全部可查看整个场景。全国地图单独提供行政区划视图。
- 告警队列按待确认优先、P1 至 P3、最后上报时间从早到晚排序。P1 为离线超过 60 分钟，P2 为其余离线，P3 为在线预警。确认只改变处理状态，设备仍然离线或预警时，区域统计保持不变。


---

## 3.2 告警中心

功能：

- 异常事件发现
- 告警等级管理
- 事件确认
- 处理闭环


告警流程：
Detection
↓
Alarm
↓
Diagnosis
↓
Action
↓
Verification

---

## 3.3 AI 运维助手

AI能力：

- 异常原因分析
- 历史案例匹配
- 运维建议生成
- 维修知识推荐


---

## 3.4 Knowledge Loop

知识闭环：
设备异常
↓
人工处理
↓
形成案例
↓
AI学习
↓
下一次快速诊断

---

# 4. 数据流设计
Sensor Data
  ↓
Device Gateway
  ↓
IoT Platform
 ↓

Monitoring Service

  ↓

AI Analysis

  ↓

Operation Decision

---

# 5. 技术实现

当前 Demo：

Frontend:

- HTML
- CSS
- JavaScript
- ECharts


Future Extension:

Backend:

- Node.js / Python
- MQTT
- REST API

Data:

- Time Series Database
- Device Metadata

AI:

- LLM Diagnosis
- RAG Knowledge Base

---

# 6. 项目目标

打造一个具备：

- IoT设备管理能力
- 实时数据可视化能力
- AI辅助运维能力
- 工业场景产品设计能力

的完整 AIoT 产品 Demo。
