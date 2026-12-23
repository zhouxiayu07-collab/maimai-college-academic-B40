# USST · ACADEMIC B40

上海理工大学成绩 → **舞萌 DX 风格学业 Rating 成图**。登录教务系统（统一身份认证）抓取全部学期成绩，并可选同步「一网畅学」的出勤与作业情况，生成 B30（往期）+ B10（当期）共 40 门课程的成绩图。

> 非官方、非商业项目，与 SEGA / 舞萌 DX 无关，素材版权归原权利人所有。仅用于查询**本人**成绩，请勿高频请求，请勿把账号密码提交到仓库。账号密码仅用于登录，不落盘、不上传第三方。

## 规则速览

- **定数**：`学分^0.6` × 课程难度系数，范围 `0 ~ 15.0`（高定数段不变，低学分 / 低难度课程会拿到更低的定数）。
- **FC / AP**：只有存在真实签到数据（一网畅学同步或手动标记）的课程才会给；没有签到数据的课程不给 FC / AP。
- **Rating**：`floor(定数 × 分数/100 × K)`，K 为舞萌官方分段系数（SSS+ 22.4 … A 13.6）。
- **徽章**：`FC / FC+ / AP`（出勤 / 满绩），`SYNC / FS / FDX+`（作业全交 / 提前 1 天 / 提前 2 天）。
- **边缘情况**：缓考、缺考、免修、未出分的课程不计入；当期默认取最新**已出分**的学期；课程不足 40 门时空位以 EMPTY 占位；支持五级制 / 通过制成绩。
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

项目内置 Capacitor 6 安卓工程与 GitHub Actions 自动构建（`.github/workflows/android-apk.yml`），推送到 `main` 后可在仓库 Actions 页面下载 `USST-ACADEMIC-B40-debug-apk`。

本地打包命令：

```powershell
npm run build:mobile
npx cap sync android
```

## 致谢与参考

本项目在开发过程中参考了以下开源项目，特此致谢：

- **[BigSilverFish/usst-jwgl-client](https://github.com/BigSilverFish/usst-jwgl-client)**：参考了上海理工大学教务系统成绩接口、GPA 计算逻辑，以及「一网畅学（TronClass）」OAuth 静默授权、签到 / 作业 / 测验数据抓取方案。
- **[Lista233/EasyMai](https://github.com/Lista233/EasyMai)**：参考了舞萌 DX B50 成图排版、制图方式与前端深色主题交互 UI 设计。
- **[vvbbnn00/USST-Lecture-Table-Calendar](https://github.com/vvbbnn00/USST-Lecture-Table-Calendar)**：教务系统统一身份认证（IDS）登录流程与项目基础框架来源。

