import { evaluateDans, evaluatePlates, evaluateTitles } from './achievements.js';

/**
 * USST 难度 × 学分加权定数与 Rating 计算系统（整数大 Rating 版）
 * 目标：B35 填满（35 门课）且均分在 ~88 左右时，B35 总分约 10000（单科平均 ≈ 286）。
 */

export const DIFFICULTY_RULES = [
    // 课程设计/综合实践：高于普通实验，低于硬核理论压轴课（保留真实学科图标，叠加 LAB 角标）
    { key: 'course_design', label: '课程设计/实践', icon: 'lab', match: /课程设计|综合设计|毕业设计|毕业论文|创新实践|工程设计/i, mul: 1.15 },
    // 实验/实习/实训：与理论课区分权重（放在压轴核心课之前，避免如「模拟电子技术实验」被抬升至 1.45）
    { key: 'lab', label: '实验/实践', icon: 'lab', match: /实验|实习|实训|金工|工程训练|工程认识|上机/i, mul: 1.02 },
    // REMASTER 白紫 (1.45)：全专业公认压轴硬核大课 / 考研核心课
    {
        key: 'remaster_core', label: '压轴核心硬课', icon: 'math',
        match: /高等数学A|微积分A|数学分析|复变函数|泛函分析|偏微分|数学物理方法|大学物理A|量子力学|理论力学|材料力学|流体力学|工程热力学|统计力学|工程光学|物理光学|应用光学|激光原理|电磁场与电磁波|自动控制原理|现代控制|数字信号处理|信号与系统|通信原理|编译原理|操作系统|计算机组成原理|机器学习|深度学习|人工智能原理|数据结构与算法|微机原理|模拟电子技术|数字电子技术|高频电子|物理化学|化工原理|计量经济学|中级财务会计|高级财务|高级微观|高级宏观|金融工程|衍生金融|公司金融|审计学|时间序列|精算|民法总论|物权法|债法|刑法总论|刑法分论|宪法学|行政法|民事诉讼法|刑事诉讼法|知识产权法|国际私法|国际经济法|传播理论|新闻评论|高级英语|高级日语|高级德语|高级法语|同声传译|交替传译|英语笔译|英语口译|翻译理论|视觉传达设计|工业设计|产品设计|交互设计|UI设计|环境设计|包装设计|空间设计|三维建模|动画原理|生物医学信号|医学影像|医用电子|生物力学|分子生物学|细胞生物学|药理学|解剖学|生理学|病理学|生物化学/i,
        mul: 1.45,
    },
    // MASTER 紫 (1.30–1.39)：基础数理、光电仪器、电子与核心编程
    { key: 'math', label: '数学/统计', icon: 'math', match: /高等数学|微积分|线性代数|概率论|数理统计|统计学|离散数学|数值分析|运筹学|复变函数|积分变换|数学物理方法|随机过程|最优化|数学建模|计算方法|矩阵|(?<!画法)几何/i, mul: 1.35 },
    { key: 'optic', label: '光电/光学/仪器', icon: 'optic', match: /光学|激光|光电子|光纤|光电|测控|传感|仪器|误差理论|互换性|检测技术|测量技术|仪表|计量|成像|光谱|光子|照明|红外|光信息/i, mul: 1.35 },
    { key: 'bio', label: '生物/医学/食品', icon: 'bio', match: /生物力学|生物|基因|细胞|医学|解剖|病理|药理|生理|微生物|食品|发酵|健康工程/i, mul: 1.15 },
    { key: 'physics', label: '物理/力学', icon: 'physics', match: /大学物理|声学|电磁学|电磁场|电磁波|固体物理|近代物理|热学|量子|统计力学|电动力学|分析力学|天文学|天体力学|半导体/i, mul: 1.35 },
    { key: 'ee', label: '电子/电路/信号', icon: 'ee', match: /电路|电工|电子|模电|数电|高频|微波|天线|信号|通信|信息论|控制|电机|电力|开关电源|继电保护|机电传动|嵌入式|单片机|微机原理|接口技术|PLC|FPGA|Verilog|VHDL|DSP|STM32|ARM|MCU|EDA|PCB|数字逻辑/i, mul: 1.30 },
    { key: 'cs', label: '计算机/编程/AI', icon: 'cs', match: /程序|C语言|C#|Python|Java|JavaScript|TypeScript|Go语言|Rust|C\+\+|Matlab|SQL|汇编|面向对象|操作系统|编译原理|计算机组成|体系结构|图形学|图像处理|机器视觉|模式识别|神经网络|机器学习|深度学习|数据挖掘|云计算|区块链|信息安全|密码学|前端|后端|数据结构|算法|数据库|计算机|软件|网络|Web|Linux|人工智能|大数据|ROS/i, mul: 1.25 },
    // EXPERT 红 (1.15–1.29)：工科基础/机械力学/化学/经管专业课
    { key: 'mech', label: '机械/力学/制图', icon: 'mech', match: /工程制图|工程图学|画法几何|机械|AutoCAD|CAD|测绘|制造|模具|金工|工程训练|数控|机加|液压|气压|材料|机器人|SolidWorks|CAE|理论力学|材料力学|流体力学|工程力学|结构力学|弹性力学|塑性力学|断裂力学|土力学|岩石力学|振动力学|工程热力学|传热学|热工|制冷|燃烧|土木|建筑|交通工程/i, mul: 1.15 },
    { key: 'chem', label: '化学/化工/环境', icon: 'chem', match: /普通化学|有机化学|无机化学|分析化学|化学|化工|高分子|冶金|环境|生态/i, mul: 1.15 },
    { key: 'econ', label: '经管/金融/会计', icon: 'econ', match: /经济|金融|会计|财务|审计|税收|投资|证券|计量|国贸|管理学|市场营销|物流|供应链|工商/i, mul: 1.10 },
    // ADVANCED 黄 (1.00–1.14)：外语/导论/通识理论
    { key: 'eng', label: '外语/英语', icon: 'eng', match: /英语|日语|德语|法语|俄语|韩语|西班牙语|学术读写|学术听说|学术写作|交互实用|交互综合|英美文学|翻译|写作|口语|演讲|听力|雅思|托福|四级|六级/i, mul: 1.05 },
    { key: 'intro', label: '导论/工程基础', icon: 'intro', match: /导论|概论|智造|工程学|创新|创业|项目管理/i, mul: 1.00 },
    // BASIC 绿 (< 1.00)：思政/历史/艺术/体育/劳动
    { key: 'politics', label: '思政/历史/法治/军事', icon: 'politics', match: /思想道德|近现代史|马克思主义|毛泽东|习近平|形势与政策|军事|党史|共和国史|法学|法治|法律|民法|刑法|宪法|行政法|商法|法理学|知识产权|诉讼法|国际法|哲学/i, mul: 0.90 },
    { key: 'art', label: '艺术/人文/传媒/设计', icon: 'art', match: /美术|音乐|赏析|文化|历史|心理学|社会学|新闻|传播|广告|素描|色彩|视觉传达|构成|设计|摄影|影视|传媒|美学|书法|美育/i, mul: 0.90 },
    { key: 'pe', label: '体育/军训', icon: 'pe', match: /体育|乒乓|羽毛|篮球|足球|排球|游泳|网球|太极|瑜伽|田径|健美|武术|跆拳道|击剑|健美操|散打|攀岩|军训/i, mul: 0.85 },
];

export function detectCourseMeta(course) {
    const name = course?.courseName || '';
    const category = course?.courseCategory || '';
    for (const rule of DIFFICULTY_RULES) {
        if (rule.match.test(name)) {
            // 课程设计 / 实验 / 实习 / 实训：保留实践倍率，同时匹配真实学科图标并叠加 LAB 角标
            if (rule.key === 'lab' || rule.key === 'course_design') {
                const sub = DIFFICULTY_RULES.find(
                    r => r.key !== 'remaster_core' && r.key !== 'lab' && r.key !== 'course_design' && r.match.test(name)
                );
                return {
                    key: rule.key,
                    label: rule.label,
                    icon: sub?.icon || 'lab',
                    mul: rule.mul,
                    isLab: true,
                    isCourseDesign: rule.key === 'course_design',
                };
            }
            // 压轴核心课若属于光学/物理/电子/编程/化学/经管，保留其专属封面图标，仅提升难度倍率到 1.45 (白紫 REMASTER)
            if (rule.key === 'remaster_core') {
                const sub = DIFFICULTY_RULES.find(
                    r => r.key !== 'remaster_core' && r.key !== 'lab' && r.key !== 'course_design' && r.match.test(name)
                );
                return { key: sub?.key || 'math', label: rule.label, icon: sub?.icon || 'math', mul: rule.mul };
            }
            return { key: rule.key, label: rule.label, icon: rule.icon, mul: rule.mul };
        }
    }
    // 第 2 层兜底：按教务系统返回的课程类别 courseCategory 自动归类
    if (/体育/.test(category)) return { key: 'pe', label: '体育', icon: 'pe', mul: 0.85 };
    if (/美育|艺术/.test(category)) return { key: 'art', label: '艺术', icon: 'art', mul: 0.90 };
    if (/课程设计|毕业设计|综合设计/.test(category)) return { key: 'course_design', label: '课程设计/实践', icon: 'lab', mul: 1.15, isLab: true, isCourseDesign: true };
    if (/实践|实验|实习/.test(category)) return { key: 'lab', label: '实验/实践', icon: 'lab', mul: 1.02, isLab: true };
    if (/通识/.test(category)) return { key: 'general', label: '通识课', icon: 'general', mul: 0.95 };
    // 第 3 层兜底：未知专业课统一按理论课归类（精装书本封面 + 确定性配色）
    return { key: 'general', label: '理论课', icon: 'general', mul: 1.00 };
}

/**
 * 计算单科定数 D（maimai 风格，落在 5.0 ~ 15.0）
 * 高段（≥11）保持原曲线不变；低段向下拉伸，让低学分/低难度课程拿到区分度合理的低定数
 */
export function calcConstant(course, overrideMul = null) {
    const safeCourse = course || {};
    const credit = Math.max(0.25, Number(safeCourse.credit) || 1);
    const meta = detectCourseMeta(safeCourse);
    const diffMul = overrideMul != null && Number.isFinite(Number(overrideMul))
        ? Number(overrideMul)
        : meta.mul;
    const examMul = (safeCourse.isExam || /考试/.test(String(safeCourse.examMethod || ''))) ? 1.05 : 1.0;
    // 非线性学分曲线 credit^0.6：避免 6 学分高数一家独大，让 2~3 学分硬核专业课也能站上 13.0~14.0
    const rawWeight = Math.pow(credit, 0.6) * diffMul * examMul;
    const baseD = 9.0 + rawWeight * 1.45;
    const rawD = baseD >= 11 ? baseD : 11 - (11 - baseD) * 3;
    const clamped = Math.min(15.0, Math.max(5.0, rawD));
    return {
        constant: Math.round(clamped * 10) / 10,
        rawWeight: Math.round(rawWeight * 100) / 100,
        diffMul,
        examMul,
        meta,
    };
}

/**
 * 根据学科难度系数 diffMul 映射舞萌 DX 难度色系（不随学分漂移）
 */
export function getTierByMultiplier(diffMul) {
    const m = Number(diffMul) || 1.0;
    if (m >= 1.40) return 'REMASTER';
    if (m >= 1.30) return 'MASTER';
    if (m >= 1.15) return 'EXPERT';
    if (m >= 1.00) return 'ADVANCED';
    return 'BASIC';
}

/**
 * 舞萌 DX 官方同款分段阶梯系数 K(score)：
 *   单科 Rating = floor(定数 D × (成绩 / 100) × 档位系数 K)
 * 在 95(SSS+) / 90(SSS) / 87(SS+) / 85(S+) / 80(S) / 75(AAA) / 70(AA) / 60(A) 处存在真实的阶梯跳变
 * 填满 B30+B10（40 门，均分~92 / 均定数~12.5）约 ~10000；全满绩高定数可达 12500+（虹框）
 */
export function getScoreCoefficient(score) {
    const s = Math.max(0, Math.min(100, Number(score) || 0));
    if (s >= 95) return 22.4;   // SSS+ (满绩 4.5)
    if (s >= 90) return 21.6;   // SSS  (4.0)
    if (s >= 87) return 21.1;   // SS+  (3.5 高段)
    if (s >= 85) return 20.3;   // S+   (3.5 门槛)
    if (s >= 80) return 19.2;   // S    (3.0)
    if (s >= 75) return 16.8;   // AAA  (2.5 跌破 80 断崖)
    if (s >= 70) return 15.2;   // AA   (2.0)
    if (s >= 60) return 13.6;   // A    (及格)
    return 10.0;                // 不及格
}

/**
 * 分数 -> 舞萌评级徽章
 */
export function getRankLabel(score) {
    const s = Number(score) || 0;
    if (s >= 95) return 'SSS+';
    if (s >= 90) return 'SSS';
    if (s >= 87) return 'SS+';
    if (s >= 85) return 'S+';
    if (s >= 80) return 'S';
    if (s >= 75) return 'AAA';
    if (s >= 70) return 'AA';
    if (s >= 60) return 'A';
    if (s >= 50) return 'B';
    if (s >= 40) return 'C';
    return 'D';
}

export function getCourseScoreValue(course) {
    const p = course.percentScore !== '' && course.percentScore != null ? Number(course.percentScore) : NaN;
    if (Number.isFinite(p)) return p;
    const s = Number(course.score);
    if (Number.isFinite(s)) return s;
    const map = { '优': 95, '优秀': 95, '良': 85, '良好': 85, '中': 75, '中等': 75, '及格': 65, '通过': 80, '合格': 80, '不及格': 45, '不通过': 45 };
    return map[String(course.score || '').trim()] ?? 0;
}

/**
 * 根据总 Rating / 均分评定段位徽章
 */
export function getDanBadge(totalRating, b35Count, avgScore) {
    if (b35Count === 0) return { label: '初学者', color: '#6b7280' };
    if (avgScore >= 94 && totalRating >= 12000) return { label: '里皆传', color: '#d946ef' };
    if (avgScore >= 91) return { label: '皆传', color: '#f59e0b' };
    if (avgScore >= 88) return { label: '十段', color: '#ef4444' };
    if (avgScore >= 85) return { label: '八段', color: '#ec4899' };
    if (avgScore >= 82) return { label: '六段', color: '#3b82f6' };
    if (avgScore >= 78) return { label: '四段', color: '#06b6d4' };
    if (avgScore >= 72) return { label: '二段', color: '#10b981' };
    return { label: '初段', color: '#84cc16' };
}

function hashString(str) {
    let h = 2166136261;
    const s = String(str || '');
    for (let i = 0; i < s.length; i++) {
        h ^= s.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return h >>> 0;
}

// 上理工绩点分档前的「卡绩点」整数（差 1 分升档，如 94/89/84/81/77/74/71/67/63/59）
const CHOKE_SCORES = new Set([59, 63, 67, 71, 74, 77, 81, 84, 89, 94]);

/**
 * 结合平时分、考试分与确定性随机数生成带 4 位小数的展示成绩
 * 卡绩点课程使用 9999 / 999x 这种舞萌「寸数」尾数
 */
function formatDisplayScore(course, scoreVal, key) {
    const base = Math.floor(Math.max(0, Math.min(100, Number(scoreVal) || 0)));
    if (base >= 100) return { text: '100.0000%', isChoke: false };

    const seed = hashString(`${key}|${base}`);
    const fracRand = ((seed % 9800) + 100) / 10000; // 0.0100 ~ 0.9899

    // 若抓到了平时分 / 考试分（兼容多种字段名），将其比例纳入小数尾数计算
    const usual = Number(course.usualScore ?? course.pscj ?? NaN);
    const exam = Number(course.examScore ?? course.qmcj ?? NaN);
    const hasSplit = Number.isFinite(usual) && Number.isFinite(exam);

    if (CHOKE_SCORES.has(base)) {
        // 典型卡绩点（寸）：94 / 89 / 84 / 59 等直接 9999，其余在 9985~9999 之间
        const sunTail = (base === 94 || base === 89 || base === 84 || base === 59)
            ? 9999
            : (9985 + (seed % 15));
        return { text: `${base}.${String(sunTail).padStart(4, '0')}%`, isChoke: true };
    }

    let frac = fracRand;
    if (hasSplit) {
        const blended = (usual * 0.4 + exam * 0.6);
        const splitFrac = Math.abs(blended - Math.floor(blended));
        frac = (splitFrac * 0.72 + fracRand * 0.28);
    }

    const tail = Math.min(9949, Math.max(12, Math.round(frac * 10000)));
    return { text: `${base}.${String(tail).padStart(4, '0')}%`, isChoke: false };
}

/**
 * 依据卷面分（qmcj / examScore）判定舞萌 DX 星级（1~5✦）
 * 若教务未返回卷面分字段，则平滑回退到课程总评分数
 */
export function getExamStars(course, fallbackScore = 0) {
    const rawExam = course.examScore ?? course.qmcj ?? course.paperScore ?? course.finalExamScore;
    const parsed = rawExam !== '' && rawExam != null ? Number(rawExam) : NaN;
    const hasExamScore = Number.isFinite(parsed);
    const val = hasExamScore ? parsed : fallbackScore;

    let stars = 0;
    if (val >= 95) stars = 5;
    else if (val >= 90) stars = 4;
    else if (val >= 85) stars = 3;
    else if (val >= 75) stars = 2;
    else if (val >= 60) stars = 1;

    return { examScoreVal: val, dxStars: stars, hasExamScore };
}

/**
 * 构建 B30（往期）+ B10（当期）完整数据结构
 */
/**
 * 是否为「有效成绩」：排除未出分、缓考/缺考/免修/取消等不可计入 Rating 的记录
 */
export function hasValidScore(course) {
    const raw = String(course?.score ?? '').trim();
    const pct = course?.percentScore;
    const hasPct = pct !== '' && pct != null && Number.isFinite(Number(pct));
    if (/缓考|缺考|免修|免考|取消|未录入|待录|无成绩|旷考|违纪|作弊/.test(raw)) return false;
    if (hasPct) return true;
    if (raw === '') return false;
    if (Number.isFinite(Number(raw))) return true;
    // 仅保留五级制（有明确档位）；纯二元「通过/合格/不通过/不合格」不计入 B40，避免凭空折算为 80 分 / S 评级
    return /^(优秀?|良好?|中等?|及格|不及格)$/.test(raw);
}

export function buildB50Data(report, options = {}) {
    const {
        apGpaThreshold = 4.5,       // 满绩线：4.5 (95+) 或 4.0 (90+)
        attendanceMap = {},         // { [courseKey]: boolean }，未设置 = 无签到数据（不给 FC / AP）
        multiplierMap = {},         // { [courseKey]: number }，手动覆盖学科难度系数
        currentTermTitle = null,    // 默认取最新学期作为当期（B15）
    } = options;

    // 先剔除无有效成绩的课程；再丢弃因此变空的学期
    const semesters = (report?.semesters || [])
        .map(s => ({ ...s, courses: (s.courses || []).filter(hasValidScore) }))
        .filter(s => s.courses.length > 0);
    // 默认当期 = 最新一个「已出分」的学期（新学期尚未出分时不会让 B10 整页空着）
    const activeTerm = currentTermTitle || (semesters[0]?.title ?? '');

    const enrich = (course, semTitle, isCurrent) => {
        const key = `${course.yearCode || ''}-${course.semesterCode || ''}-${course.courseId || course.courseName}`;
        const scoreVal = getCourseScoreValue(course);
        const { constant, rawWeight, diffMul, examMul, meta } = calcConstant(course, multiplierMap[key]);
        const coeff = getScoreCoefficient(scoreVal);
        // 舞萌 DX 官方同款公式：floor(定数 × 达成率 × 档位系数)
        const clampedScore = Math.max(0, Math.min(100, Number(scoreVal) || 0));
        const rating = Math.floor(constant * (clampedScore / 100) * coeff);
        const rank = getRankLabel(scoreVal);
        const tier = getTierByMultiplier(diffMul);
        const tronDetail = report?.attendance?.detailsByCourseKey?.[key] || null;
        // 只有存在真实签到数据（一网畅学同步 / 手动标记）的课程才有 FC / AP；无数据一律不给
        const manualAtt = attendanceMap[key];
        const tronHasRoll = Boolean(tronDetail && Number(tronDetail.total) > 0);
        const hasAttendanceData = typeof manualAtt === 'boolean' || tronHasRoll;
        const isFullAttendance = hasAttendanceData
            ? (typeof manualAtt === 'boolean' ? manualAtt : Number(tronDetail.absent) === 0)
            : false;
        const isFullGpa = (Number(course.gpa) || 0) >= apGpaThreshold;
        const hwAllSubmitted = Boolean(tronDetail?.hwAllSubmitted ?? course.hwAllSubmitted ?? tronDetail?.homework?.allSubmitted);
        // 作业同步徽章（共用一格）：FDX+（提前>2天） > FS（提前≥1天） > SYNC（全交）
        const hwSyncBadge = tronDetail?.hwSyncBadge ?? course.hwSyncBadge ?? tronDetail?.homework?.hwSyncBadge ?? (hwAllSubmitted ? 'SYNC' : null);
        // FC / FC+ / AP 共用同一绿色/金色槽位：没有 FC（旷课）就必定没有 FC+（全勤+作业全交）
        const badge = isFullAttendance && isFullGpa
            ? 'AP'
            : (isFullAttendance && hwAllSubmitted ? 'FC+' : (isFullAttendance ? 'FC' : null));

        // 简短学期标记如 "25-2"
        const yMatch = String(course.year || '').match(/(\d{2})(\d{2})-/);
        const termTag = yMatch ? `${yMatch[1]}-${course.semester || ''}` : (course.semester || '');
        const termShort = String(course.year || '').slice(2, 4) && course.semester
            ? `${String(course.year).slice(2, 4)}-${course.semester}`
            : termTag;

        const displayScore = formatDisplayScore(course, scoreVal, key);
        const examStarInfo = getExamStars(course, scoreVal);

        return {
            ...course,
            key,
            semTitle,
            termShort,
            isCurrent,
            scoreVal,
            scoreFormatted: displayScore.text,
            isChoke: displayScore.isChoke,
            examScoreVal: examStarInfo.examScoreVal,
            dxStars: examStarInfo.dxStars,
            hasExamScore: examStarInfo.hasExamScore,
            constant,
            rawWeight,
            diffMul,
            examMul,
            coeff: Math.round(coeff * 100) / 100,
            rating,
            rank,
            tier,
            meta,
            isFullAttendance,
        hasAttendanceData,
            isFullGpa,
            badge, // 'AP' | 'FC+' | 'FC' | null
            hwAllSubmitted,
            hwSyncBadge, // 'FDX+' | 'FS' | 'SYNC' | null
            tronDetail,
        };
    };

    const byRating = (a, b) => (b.rating - a.rating) || (b.scoreVal - a.scoreVal) || (b.constant - a.constant);
    // 按 courseId（无课程号时回退课程名）对重修/补考去重，保留最优一条（已通过 > Rating > 分数 > 重修优先），避免同一门课重复进 B30/B10
    const bestByCourse = new Map();
    const isBetter = (cand, prev) => {
        const cPass = cand.scoreVal >= 60 ? 1 : 0;
        const pPass = prev.scoreVal >= 60 ? 1 : 0;
        if (cPass !== pPass) return cPass > pPass;
        if (cand.rating !== prev.rating) return cand.rating > prev.rating;
        if (cand.scoreVal !== prev.scoreVal) return cand.scoreVal > prev.scoreVal;
        const cRetake = /重修/.test(cand.examNature || '') ? 1 : 0;
        const pRetake = /重修/.test(prev.examNature || '') ? 1 : 0;
        return cRetake > pRetake;
    };

    const activeIdx = Math.max(0, semesters.findIndex(s => s.title === activeTerm));
    for (let i = 0; i < semesters.length; i++) {
        const sem = semesters[i];
        const isCurrent = i === activeIdx;
        // 往期 B30 仅包含早于当期学期的课程，避免切换至旧学期时把更新学期的课算进“往期”
        if (i < activeIdx) continue;
        for (const c of sem.courses || []) {
            const item = enrich(c, sem.title, isCurrent);
            const dedupeKey = String(c.courseId || '').trim() || `name:${String(c.courseName || '').trim()}`;
            const prev = bestByCourse.get(dedupeKey);
            if (!prev || isBetter(item, prev)) {
                bestByCourse.set(dedupeKey, item);
            }
        }
    }

    const past = [];
    const current = [];
    for (const item of bestByCourse.values()) {
        if (item.isCurrent) current.push(item);
        else past.push(item);
    }

    past.sort(byRating);
    current.sort(byRating);

    const b35 = past.slice(0, 30);
    const b15 = current.slice(0, 10);

    const b35Rating = b35.reduce((s, c) => s + c.rating, 0);
    const b15Rating = b15.reduce((s, c) => s + c.rating, 0);
    const totalRating = b35Rating + b15Rating;

    const allShown = [...b35, ...b15];
    const totalCredit = allShown.reduce((s, c) => s + (Number(c.credit) || 0), 0);
    const avgScore = totalCredit
        ? allShown.reduce((s, c) => s + c.scoreVal * (Number(c.credit) || 0), 0) / totalCredit
        : 0;
    const allCourses = [...past, ...current];
    const gpaCreditSum = allCourses.reduce((s, c) => s + ((Number(c.credit) || 0) > 0 ? Number(c.credit) : 0), 0);
    const computedGpa = gpaCreditSum
        ? Math.round((allCourses.reduce((s, c) => s + (Number(c.gpa) || 0) * ((Number(c.credit) || 0) > 0 ? Number(c.credit) : 0), 0) / gpaCreditSum) * 100) / 100
        : 0;
    const summaryGpa = Number(report?.summary?.gpa ?? report?.overallGpa);
    const effectiveGpa = Number.isFinite(summaryGpa) && summaryGpa > 0 ? summaryGpa : computedGpa;
    const computedTotalCredit = Math.round(allCourses.reduce((s, c) => s + (c.scoreVal >= 60 ? (Number(c.credit) || 0) : 0), 0) * 100) / 100;
    const summaryCredit = Number(report?.summary?.totalCredit);
    const effectiveTotalCredit = Number.isFinite(summaryCredit) && summaryCredit > 0 ? summaryCredit : computedTotalCredit;

    const danResult = evaluateDans(allCourses);
    const plateResult = evaluatePlates(allCourses, report);
    const titleResult = evaluateTitles(allCourses, {
        totalRating,
        gpa: effectiveGpa,
        totalCredit: effectiveTotalCredit,
    });
    const dan = danResult.highestDan;

    return {
        activeTerm,
        allTerms: semesters.map(s => s.title),
        b35,
        b15,
        b35Rating,
        b15Rating,
        totalRating,
        avgScore: Math.round(avgScore * 100) / 100,
        gpa: effectiveGpa,
        totalCredit: effectiveTotalCredit,
        dan,
        danTiers: danResult.tiers,
        normalDanTiers: danResult.normalTiers,
        shinDanTiers: danResult.shinTiers,
        highestShinDan: danResult.highestShin,
        unlockedShinPlateKeys: danResult.unlockedShinPlateKeys,
        plates: plateResult.plates,
        unlockedPlates: plateResult.unlocked,
        defaultPlate: plateResult.defaultPlate,
        majorTrack: plateResult.majorTrack,
        majorTrackLabel: plateResult.majorTrackLabel,
        titles: titleResult.titles,
        unlockedTitles: titleResult.unlocked,
        defaultTitle: titleResult.defaultTitle,
    };
}
