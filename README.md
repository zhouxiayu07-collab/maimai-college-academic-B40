# maimai-college-academic-B40

高校教务成绩 → **舞萌 DX 风格学业 B40（B30 往期 + B10 当期）成图生成器**（支持 Web 端与 Capacitor 安卓客户端）。

### 支持高校与版本导航

| 高校 | 分支 | 特色功能 | 安卓 APK 下载 |
| :--- | :--- | :--- | :--- |
| **上海理工大学（USST）** | [`main`](https://github.com/zhouxiayu07-collab/maimai-college-academic-B40/tree/main)（当前分支） | 统一身份认证抓成绩 + 一网畅学（TronClass）出勤 / 作业徽章同步 + 段位与牌子系统 | [USST-ACADEMIC-B40.apk (`v1.0.0`)](https://github.com/zhouxiayu07-collab/maimai-college-academic-B40/releases/tag/v1.0.0) |
| **同济大学（TJU）** | [`tju`](https://github.com/zhouxiayu07-collab/maimai-college-academic-B40/tree/tju) | 纯 HTTP 统一身份认证（无需 Selenium）+ 同济新课程代码全校通用自动定数 + 五分制适配 | [TJU-ACADEMIC-B40.apk (`tju-v1.0.0`)](https://github.com/zhouxiayu07-collab/maimai-college-academic-B40/releases/tag/tju-v1.0.0) |

> 非官方、非商业项目，与 SEGA / 舞萌 DX 无关，素材版权归原权利人所有。仅用于查询**本人**成绩，请勿高频请求，请勿把账号密码提交到仓库。账号密码仅用于登录，不落盘、不上传第三方。

---

## USST · ACADEMIC B40（上海理工大学版）

登录上理工教务系统（统一身份认证）抓取全部学期成绩，并可选同步「一网畅学」的出勤与作业情况，生成 B30（往期）+ B10（当期）共 40 门课程的成绩图。

## 算法与计算方式

### 1. 有效课程筛选与 B30 / B10 分区

- **有效成绩过滤**：仅保留数值成绩或五级制成绩（`优秀=95`、`良好=85`、`中等=75`、`及格=65`、`不及格=45`）；排除未出分、缓考、缺考、免修、取消，以及无百分制的纯二元「通过 / 合格 / 不通过 / 不合格」课程。
- **重修 / 补考去重**：同一门课按课程号（`courseId`，缺省时按课程名）合并，保留最优一条，优先级为：`已通过 (≥60) > 单科 Rating > 分数 > 重修优先`。
- **B30 + B10 划分**：
  - **当期（B10）**：默认取最新一个**已出分**的学期，按单科 Rating 降序取前 **10** 门；
  - **往期（B30）**：取早于当期学期的全部课程，按单科 Rating 降序取前 **30** 门；
  - 同分按 `分数降序 → 定数降序` 排序；不足 40 门时以 `EMPTY` 占位。

---

### 2. 单科定数 $D$ 与难度色系

1. **原始权重**：

   ```math
   \text{rawWeight} = \max(\text{credit},\ 0.25)^{0.6} \times \text{diffMul} \times \text{examMul}
   ```
   - `credit^0.6`：非线性学分曲线，避免高学分大课一家独大，让 2~3 学分核心专业课同样能达到 13.0~14.0 定数；
   - `examMul`：考试课 `1.05`，考查及其他 `1.00`；
   - `diffMul`：按课程名称正则匹配（支持在界面中手动微调），未命中时按教务课程类别兜底：

| 难度色系 | `diffMul` 区间 | 对应课程类别（典型系数） |
| :--- | :--- | :--- |
| **REMASTER（白紫）** | `≥ 1.40` | 压轴核心硬课（如高数 A、数理方程、三大力学、模电/数电、OS/编译、工程光学、计量经济学、法学核心等，`1.45`） |
| **MASTER（紫）** | `1.30 ~ 1.39` | 数学/统计（`1.35`）、光电/光学/仪器（`1.35`）、物理/力学（`1.35`）、电子/电路/信号（`1.30`） |
| **EXPERT（红）** | `1.15 ~ 1.29` | 计算机/编程/AI（`1.25`）、机械/制图/热工（`1.15`）、化学/化工/环境（`1.15`）、生物/医学/食品（`1.15`） |
| **ADVANCED（黄）** | `1.00 ~ 1.14` | 经管/金融/会计（`1.10`）、外语/英语（`1.05`）、实验/实习/实训（`1.00`，优先匹配真实学科图标并叠加 `LAB` 标）、导论/工程基础（`1.00`）、兜底理论课（`1.00`） |
| **BASIC（绿）** | `< 1.00` | 兜底通识课（`0.95`）、思政/历史/法治/军事（`0.90`）、艺术/人文/传媒/设计（`0.90`）、体育/军训（`0.85`） |

2. **分段映射到 `0.0 ~ 15.0`**（保留 1 位小数）：

   ```math
   \text{baseD} = 9.0 + \text{rawWeight} \times 1.45
   ```

   ```math
   \text{rawD} = \begin{cases} \text{baseD}, & \text{baseD} \ge 11 \\ 11 - 3 \times (11 - \text{baseD}), & \text{baseD} < 11 \end{cases}, \qquad D = \mathrm{round}_1\!\left(\min(15.0,\ \max(0,\ \text{rawD}))\right)
   ```

   高定数段（`≥ 11`）保持平滑曲线；低定数段向下拉伸 3 倍，使低学分 / 低难度课程自然落到 `10.0` 以下。

---

### 3. 单科 Rating、评级与总 Rating 框色

1. **舞萌分段系数 $K(S)$ 与评级**：

| 百分制成绩 $S$ | 舞萌评级 | 阶梯系数 $K$ | 对应上理工绩点参考 |
| :--- | :--- | :--- | :--- |
| `≥ 95` | **SSS+** | `22.4` | 4.5（满绩） |
| `90 ~ 94` | **SSS** | `21.6` | 4.0 |
| `87 ~ 89` | **SS+** | `21.1` | 3.5 高段 |
| `85 ~ 86` | **S+** | `20.3` | 3.5 门槛 |
| `80 ~ 84` | **S** | `19.2` | 3.0 |
| `75 ~ 79` | **AAA** | `16.8` | 2.5 |
| `70 ~ 74` | **AA** | `15.2` | 2.0 |
| `60 ~ 69` | **A** | `13.6` | 1.0 ~ 1.5（及格） |
| `< 60` | **B / C / D** | `10.0` | 0（不及格） |

2. **单科与总 Rating 公式**：

   ```math
   \text{Rating}_{\text{single}} = \left\lfloor D \times \frac{\min(100,\ \max(0,\ S))}{100} \times K(S) \right\rfloor
   ```

   ```math
   \text{Total Rating} = \sum_{i \in \text{B30}} \text{Rating}_i + \sum_{j \in \text{B10}} \text{Rating}_j
   ```

3. **Rating 框 10 档变色阈值**：

| 框色 | 总 Rating 门槛 | 框色 | 总 Rating 门槛 |
| :--- | :--- | :--- | :--- |
| **虹框（Rainbow）** | `≥ 9000` | **红框（Red）** | `5500 ~ 6499` |
| **金框（Gold）** | `8400 ~ 8999` | **黄框（Yellow）** | `4400 ~ 5499` |
| **银框（Silver）** | `7800 ~ 8399` | **绿框（Green）** | `3000 ~ 4399` |
| **铜框（Bronze）** | `7200 ~ 7799` | **蓝框（Blue）** | `1500 ~ 2999` |
| **紫框（Purple）** | `6500 ~ 7199` | **白框（White）** | `< 1500` |

---

### 4. 徽章、星级与展示尾数

- **出勤 / 满绩徽章（单槽互斥）**：
  - 仅在存在**真实签到数据**（一网畅学同步且有考勤记录，或用户手动标记）时判定，**无签到数据一律不给 FC / FC+ / AP**；
  - `AP`：全勤（缺勤数为 0）且 GPA 达到满绩线（默认 `4.5`，可切换 `4.0`）；
  - `FC+`：全勤且该课一网畅学作业全部提交；
  - `FC`：全勤（若旷课则既无 `FC` 也无 `FC+`）。
- **作业同步徽章（单槽互斥，由一网畅学作业截止时间与提交时间计算）**：
  - `FDX+`（橙红）：全部作业均提交，且均在截止时间 **2 天以上**提交；
  - `FS`（绿）：全部作业均提交，且均在截止时间 **1 天前**提交；
  - `SYNC`（蓝）：全部作业均已提交。
- **DX 星级（1~5✦）**：优先取教务期末卷面分 `qmcj`（缺失时回退总评）：`≥95` 为 5✦，`≥90` 为 4✦，`≥85` 为 3✦，`≥75` 为 2✦，`≥60` 为 1✦。
- **4 位小数展示尾数**：卡绩点整数分（`94 / 89 / 84 / 59` 等差 1 分升档）显示舞萌「寸数」尾数（如 `94.9999%`）；其余课程结合平时分/期末分比例与确定性哈希生成固定 4 位小数。

---

### 5. 段位认定与牌子（将 / 极 / 神）

- **普通段位（不限课程类别）**：初段（≥2 门 ≥60）→ 二段（≥6 门 ≥70）→ 四段（≥8 门中 ≥6 门 ≥75）→ 六段（≥10 门中 ≥8 门 ≥80）→ 八段（≥12 门中 ≥8 门 ≥85）→ 十段（≥16 门中 ≥8 门 ≥90）→ 皆传（≥20 门中 ≥8 门 ≥95）。
- **真段位（仅计专业核心课，不含通识 / 体育 / 思政 / 外语 / 实验，且要求全勤）**：真初段～真十段要求对应数量专业课 `≥85 且全勤`；真皆传要求 `≥10 门专业课全部 ≥90 且全勤`；里皆传要求 `≥12 门专业课全部 ≥95 且全勤`。解锁真段位后可佩戴对应真段位姓名框。
- **系列牌子**：含全校通用系列（高数 / 大物 / 英语 / 思政 / 体育）与按专业大类自动匹配的 9 组专业系列（机械、光电、计算机、电子、化工、医工、经管、艺传、外语/法学）。修满系列要求门数且全部达标时解锁：**将**（全 SSS `≥90`）、**极**（全 FC 全勤）、**神**（全 AP 满绩且全勤）。

---

### 6. 累计 GPA 与加权均分

按课程号合并同一课程的补考、重修记录，优先从已通过记录中按 `重修 > 绩点 > 分数` 取最优一条，再按学分加权：

```math
\text{GPA} = \frac{\sum (\text{gpa}_i \times \text{credit}_i)}{\sum \text{credit}_i}, \qquad \text{加权均分} = \frac{\sum (\text{score}_i \times \text{credit}_i)}{\sum \text{credit}_i}
```

> 仅供参考，最终学业数据以学校教务系统官方为准。

## 使用

```powershell
npm install
$env:LOGIN_METHOD='ids'          # ids（推荐）或 jwgl
$env:IDS_USERNAME='学号'
$env:IDS_PASSWORD='密码'
$env:SECRET_KEY='自定义密钥'
npm run dev                      # 或 npm run build && npm start
```

接口：

```
GET /api/grades?secret_key=<SECRET_KEY>
    [&xnm=2025]       学年，留空为全部
    [&xqm=3|12|16]    学期：3=第一学期，12=第二学期，16=短学期，留空为全部
    [&format=csv]     导出 CSV（UTF-8 BOM，Excel 可直接打开）
```

返回 `summary`（累计学分、加权均分、GPA）与按学期（新到旧）分组的 `semesters`。

## 说明

- IDS 登录走教务系统 SSO 入口 `jwgl.usst.edu.cn/sso/jziotlogin`，需要验证码时调用 `src/config/api.config.js` 中的识别服务。
- 累计 GPA：同一课程有补考、重修时按课程号合并，取已通过记录中（重修 > 绩点 > 分数）最优的一条；仅供参考，以学校官方为准。
- 未设置 `REDIS_URL` 时不使用缓存与限流存储。

## 安卓客户端（Capacitor）

项目内置 Capacitor 6 安卓工程与 GitHub Actions 自动构建（`.github/workflows/android-apk.yml`）：

- **直接下载安装包**：前往 [GitHub Releases](https://github.com/zhouxiayu07-collab/maimai-college-academic-B40/releases) 下载 `USST-ACADEMIC-B40.apk`（上理工版）或 `TJU-ACADEMIC-B40.apk`（同济版），无需登录 GitHub；
- **最新构建产物**：每次推送到 `main` 也会在仓库 **Actions** 页面生成 `USST-ACADEMIC-B40-debug-apk`。

本地打包命令：

```powershell
npm run build:mobile
npx cap sync android
```

## 致谢与参考

本项目在开发过程中参考了以下开源项目，特此致谢：

- **[BigSilverFish/usst-jwgl-client](https://github.com/BigSilverFish/usst-jwgl-client)**：参考了上海理工大学教务系统成绩接口、GPA 计算逻辑，以及「一网畅学（TronClass）」OAuth 静默授权、签到 / 作业 / 测验数据抓取方案。
- **[FuckYouVeryMuch-oop/tongji-grade-monitor](https://github.com/FuckYouVeryMuch-oop/tongji-grade-monitor)**：同济大学（`tju` 分支）`1.tongji.edu.cn` 成绩接口参考。
- **[Lista233/EasyMai](https://github.com/Lista233/EasyMai)**：参考了舞萌 DX B50 成图排版、制图方式与前端深色主题交互 UI 设计。
- **[vvbbnn00/USST-Lecture-Table-Calendar](https://github.com/vvbbnn00/USST-Lecture-Table-Calendar)**：教务系统统一身份认证（IDS）登录流程与项目基础框架来源。

