# TJU · ACADEMIC B40（同济大学专属版）

同济大学（Tongji University / TJU）本科成绩 → **舞萌 DX 风格学业 B40（B30 往期 + B10 当期）成图生成器**。  
纯 HTTP 对接同济大学统一身份认证（`iam.tongji.edu.cn`）与本科教务系统（`1.tongji.edu.cn`），无需 Selenium / 浏览器驱动，也不依赖出勤与作业数据；依据**同济新课程代码规范**自动识别全校各专业的培养方案课程类别并计算定数。

> 非官方、非商业项目，与 SEGA / 舞萌 DX 无关，素材版权归原权利人所有。账号密码仅用于当次登录，不落盘、不上传第三方。

## 核心算法（全校通用）

### 1. 同济新课程代码自动分类

同济本科新课程代码遵循 `[3位开课学院代码][年级位][类别位][2位序号]`（例如 `LAW1301`、`ARC2401`、`CST2401`、`CMS1205`），系统自动解析培养方案课程类别并独立匹配曲绘图标：

| 课程代码特征 | 培养方案课程类别 | 难度色系与默认系数 `diffMul` |
| :--- | :--- | :--- |
| `x4xx` | **专业必修课** | **REMASTER 白紫**（`1.48`） |
| `x3xx` | **专业基础课** | 考试课 **REMASTER 白紫**（`1.45`）/ 考查课 **MASTER 紫**（`1.34`） |
| `x5xx` | **专业选修课** | 高年级考试课 **MASTER 紫**（`1.32`）/ 一般专选 **EXPERT 红**（`1.24`） |
| `x2xx` | **公共基础课** | 数理/编程/AI **EXPERT 红**（`1.15 ~ 1.18`）/ 外语/语写/计算机 **ADVANCED 黄**（`1.05`） |
| `x6xx` | **实践环节课程** | **ADVANCED 黄**（`1.02`，叠加 `LAB` 角标；`AFD1601 军训` 单独置底 **BASIC 绿** `0.72`） |
| `x1xx` | **通识必修课** | 思政/军事 **BASIC 绿**（`0.85`）/ 体育 **BASIC 绿**（`0.78`） |
| `0xxx` / 通识模块 | **通识选修课** | **BASIC 绿**（`0.82`） |

### 2. 定数 $D$ 与单科 Rating

- **温和学分曲线**（兼顾 2~3 学分文科/法学核心课与 3~5 学分理工/医科核心课，并封顶 `4.5` 学分防止毕业论文爆表）：

```math
\text{rawWeight} = \min(4.5,\ \max(0.25,\ \text{credit}))^{0.32} \times \text{diffMul} \times \text{examMul}
```

```math
\text{baseD} = 5.8 + \text{rawWeight} \times 4.2, \qquad D = \mathrm{round}_1\!\left(\min(15.0,\ \max(0,\ \text{rawD}))\right)
```

其中 `examMul` 考试课取 `1.05`、考查课取 `1.00`；`baseD < 11` 时向下拉伸 `11 - 2.2 × (11 - baseD)`。

- **同济五分制折算与 Rating**：`优(5.0)=95 (SSS+, K=22.4)`、`良(4.0)=85 (S+, K=20.3)`、`中(3.0)=75 (AAA, K=16.8)`、`及格(2.0)=65 (A, K=13.6)`、`不及格=45 (K=10.0)`；百分制成绩直接使用原始分数。

```math
\text{Rating}_{\text{single}} = \left\lfloor D \times \frac{\min(100,\ \max(0,\ S))}{100} \times K(S) \right\rfloor
```

## 快速启动与安卓安装包

- **直接下载安卓安装包**：前往 [GitHub Releases (`tju-v1.0.0`)](https://github.com/zhouxiayu07-collab/maimai-college-academic-B40/releases/tag/tju-v1.0.0) 下载 `TJU-ACADEMIC-B40.apk`（无需登录 GitHub）。
- **其他高校版本**：上海理工大学版请切换至 [`main` 分支](https://github.com/zhouxiayu07-collab/maimai-college-academic-B40/tree/main)。

本地运行 Web 端：

```powershell
npm install
npm run dev
# 访问 http://localhost:3200
```

本地打包安卓（Capacitor 6）：

```powershell
npm run build:mobile
npx cap sync android
```

## 致谢与参考

- **[FuckYouVeryMuch-oop/tongji-grade-monitor](https://github.com/FuckYouVeryMuch-oop/tongji-grade-monitor)**：同济大学 `1.tongji.edu.cn` 成绩接口参考；
- **[Lista233/EasyMai](https://github.com/Lista233/EasyMai)**：舞萌 DX B50 成图排版与前端交互 UI 参考。
