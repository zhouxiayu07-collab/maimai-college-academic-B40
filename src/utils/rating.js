import { evaluateDans, evaluatePlates, evaluateTitles } from './achievements.js';

/**
 * USST 难度 × 学分加权定数与 Rating 计算系统（整数大 Rating 版）
 * 目标：B35 填满（35 门课）且均分在 ~88 左右时，B35 总分约 10000（单科平均 ≈ 286）。
 */

export const DIFFICULTY_RULES = [
    // 1) 体育 / 军训
    { key: 'pe', label: '军训', icon: 'pe', match: /军训|军事技能/i, mul: 0.72 },
    { key: 'pe', label: '体育', icon: 'pe', match: /体育|乒乓|羽毛|篮球|足球|排球|游泳|网球|太极|瑜伽|田径|健美|武术|跆拳道|击剑|健美操|散打|攀岩/i, mul: 0.78 },
    // 2) 思政 / 军事通识（放在法学前，避免「思想道德与法治」误判为法学）
    { key: 'politics', label: '思政/党史/国安', icon: 'politics', match: /思想道德|近现代史|马克思主义|毛泽东|习近平新时代|形势与政策|党史|共和国史|四史|国家安全|哲学/i, mul: 0.85 },
    { key: 'military_gen', label: '军事/战争通识', icon: 'politics', match: /军事理论|世界大战|局部战争|孙子兵法/i, mul: 0.82 },
    // 3) 大学语文/人文/美育（放在外语前，避免「大学语文与写作」「社会科学方法与写作」误判为英语写作）
    { key: 'art', label: '人文/美育/艺术', icon: 'art', match: /大学语文|美育|美术|音乐|赏析|文化交流|文化|历史|心理学|社会学|新闻|传播|艺术|设计|美学|书法|文学/i, mul: 0.88 },
    // 4) 法学 / 政治与国际关系
    { key: 'law', label: '法学/政治', icon: 'law', match: /法理学|民法|物权法|债法|合同法|侵权法|刑法|宪法|行政法|诉讼法|知识产权|国际法|国际私法|国际经济法|证据法|商法|经济法|婚姻家庭法|劳动与社会保障|环境资源法|房地产法|金融法|竞争法|建筑法|商标法|专利法|著作权法|法律|法治|罗马法|法系|司法制|国际争端|国际政治|国际战略|政治学|比较政治|社会科学方法|法学/i, mul: 1.32 },
    // 5) 数理 / 光电 / 电子 / 计算机 / 机械建筑 / 化工材料 / 医学生物 / 经管
    { key: 'math', label: '数学/统计', icon: 'math', match: /高等数学|数学分析|微积分|线性代数|概率论|数理统计|统计学|离散数学|复变函数|泛函分析|偏微分|数值分析|运筹学|矩阵/i, mul: 1.25 },
    { key: 'optic', label: '光电/光学/测控', icon: 'optic', match: /光学|激光|光电子|光纤|光电|测控|传感|仪器|精密测量|误差理论/i, mul: 1.30 },
    { key: 'physics', label: '物理/力学', icon: 'physics', match: /大学物理|量子|电磁学|电磁场|固体物理|近代物理|热学|统计力学|电动力学|理论力学|材料力学|流体力学|工程力学|结构力学|弹性力学/i, mul: 1.30 },
    { key: 'ee', label: '电子/电路/信号', icon: 'ee', match: /电路|电工|电子|模电|数电|信号|通信|自动控制|控制工程|微机原理|嵌入式|单片机|PLC|FPGA|DSP|电力/i, mul: 1.30 },
    { key: 'cs', label: '计算机/AI/编程', icon: 'cs', match: /程序|C语言|C#|Python|Java|VB\.NET|Matlab|SQL|数据结构|算法|操作系统|编译原理|数据库|计算机|软件|网络|人工智能|机器学习|深度学习|大数据/i, mul: 1.22 },
    { key: 'mech', label: '机械/建筑/土木/交通', icon: 'mech', match: /建筑|城乡规划|风景园林|土木|桥梁|隧道|交通|车辆|汽车|工程制图|画法几何|工程图学|机械|测绘|AutoCAD|CAD|制造|热力学|传热学|工程材料/i, mul: 1.25 },
    { key: 'chem', label: '化学/化工/材料/环境', icon: 'chem', match: /化学|化工|高分子|材料|环境|生态|海洋|地质/i, mul: 1.22 },
    { key: 'bio', label: '医学/生物/生命科学', icon: 'bio', match: /医学|解剖|生理|病理|药理|生物|基因|细胞|临床|口腔|康复/i, mul: 1.28 },
    { key: 'econ', label: '经管/金融/会计', icon: 'econ', match: /经济|金融|会计|财务|审计|税收|投资|证券|计量|国贸|管理学|市场营销|工商/i, mul: 1.18 },
    // 6) 外语 / 英语
    { key: 'eng', label: '外语/英语', icon: 'eng', match: /英语|日语|德语|法语|俄语|韩语|西班牙语|学术读写|学术听说|学术写作|跨文化|英美社会|翻译|口语|演讲|听力|雅思|托福|四级|六级/i, mul: 1.05 },
    // 7) 社科/工程导论
    { key: 'intro', label: '导论/概论', icon: 'intro', match: /社会科学导论|导论|概论|文献检索|论文写作/i, mul: 1.00 },
    // 8) 通用实践
    { key: 'lab', label: '实验/实践', icon: 'lab', match: /专业实践|法律文书|模拟审判|法律诊所|纠纷解决|毕业论文|毕业实习|专业实习|创新实践|创新创业|实验|实习|实训|课程设计|社会实践/i, mul: 1.02 },
];

const DEPT_ICON_MAP = {
    LAW: 'law', CPR: 'law',
    CMS: 'math',
    PHY: 'physics',
    CHM: 'chem', CHE: 'chem', ENV: 'chem', MAT: 'chem',
    CST: 'cs', SSE: 'cs',
    EIE: 'ee', SEE: 'ee', AUT: 'ee',
    MEC: 'mech', VEH: 'mech', TRA: 'mech', CIV: 'mech', ARC: 'mech',
    MED: 'bio', BIO: 'bio', STO: 'bio',
    SEM: 'econ', ECO: 'econ',
    SFS: 'eng',
    COH: 'art', CAM: 'art', DCI: 'art',
    CMA: 'politics', AFD: 'politics',
    DPE: 'pe',
    CIE: 'lab',
};

function inferTongjiPlanInfo(course) {
    const code = String(course.courseId || '').trim().toUpperCase();
    const m = code.match(/^([A-Z]{3})(\d)(\d)(\d{2})$/);
    const deptCode = course.deptCode || (m ? m[1] : '');
    const gradeDigit = m ? Number(m[2]) : 0;
    const catDigit = m ? Number(m[3]) : -1;
    const rawCat = String(course.planCategory || course.courseCategory || '');

    let planCategory = course.planCategory || '';
    if (!planCategory) {
        if (/通识选修|社会发展|人文经典|科学探索|工程能力|审美素养|国际视野/.test(rawCat)) planCategory = '通识选修课';
        else if (m) {
            if (gradeDigit === 0) planCategory = '通识选修课';
            else if (catDigit === 1) planCategory = '通识必修课';
            else if (catDigit === 2) planCategory = '公共基础课';
            else if (catDigit === 3) planCategory = '专业基础课';
            else if (catDigit === 4) planCategory = '专业必修课';
            else if (catDigit === 5) planCategory = '专业选修课';
            else if (catDigit === 6) planCategory = '实践环节课程';
        } else if (/专业必修/.test(rawCat)) planCategory = '专业必修课';
        else if (/专业基础/.test(rawCat)) planCategory = '专业基础课';
        else if (/专业选修/.test(rawCat)) planCategory = '专业选修课';
        else if (/公共基础/.test(rawCat)) planCategory = '公共基础课';
        else if (/实践/.test(rawCat)) planCategory = '实践环节课程';
        else if (/通识必修/.test(rawCat)) planCategory = '通识必修课';
    }
    return { deptCode, gradeDigit, catDigit, planCategory };
}

export function detectCourseMeta(course) {
    const name = course.courseName || '';
    const isExam = course.examMethod === '考试';
    const { deptCode, gradeDigit, planCategory } = inferTongjiPlanInfo(course);

    // 1) 独立判定真实学科曲绘 icon（先按课名匹配，再按同济 3 位学院代码兜底，绝不因难度档位错画曲绘）
    let matchedRule = null;
    for (const rule of DIFFICULTY_RULES) {
        if (rule.match.test(name)) {
            matchedRule = rule;
            break;
        }
    }
    const isMil = /军训|军事技能/.test(name) || String(course.courseId || '').toUpperCase() === 'AFD1601';
    const isLab = !isMil && (planCategory === '实践环节课程' || /专业实践|实验|实习|实训|课程设计|模拟审判|法律诊所|创新实践/.test(name));

    let icon = matchedRule?.icon || DEPT_ICON_MAP[deptCode] || 'general';
    if (isMil) icon = 'pe';
    else if (deptCode === 'SFS' || /英语|日语|德语|法语|俄语|韩语|西班牙语/.test(name)) icon = 'eng';
    else if (icon === 'lab' && DEPT_ICON_MAP[deptCode] && DEPT_ICON_MAP[deptCode] !== 'lab') {
        icon = DEPT_ICON_MAP[deptCode];
    }

    // 2) 按同济培养方案课程类别（planCategory）全校通用定权：
    //    专业必修(x4xx) > 专业基础(x3xx) > 专业选修(x5xx) > 公共基础(x2xx) > 实践环节(x6xx) > 通识(x1xx/0xxx)
    let mul = matchedRule?.mul ?? 1.00;
    let label = planCategory || matchedRule?.label || '理论课';

    if (isMil) {
        mul = 0.72;
        label = '军训';
    } else if (icon === 'pe') {
        mul = 0.78;
        label = '体育';
    } else if (planCategory === '专业必修课') {
        mul = 1.48;
    } else if (planCategory === '专业基础课') {
        // 专业基础课：核心考试课（如宪法、民法、刑法、高数A、三大力学等）给白紫 1.45，其余给紫 1.34
        mul = isExam ? 1.45 : 1.34;
    } else if (planCategory === '专业选修课') {
        mul = (gradeDigit >= 3 && isExam) ? 1.32 : 1.24;
    } else if (planCategory === '公共基础课') {
        if (/高等数学\(D\)|高数\(D\)/i.test(name)) mul = 1.15;
        else if (/大学计算机/.test(name)) mul = 1.05;
        else if (['math', 'physics', 'cs', 'ee', 'chem'].includes(icon)) mul = 1.18;
        else mul = 1.05;
    } else if (planCategory === '实践环节课程') {
        mul = 1.02;
    } else if (planCategory === '通识必修课') {
        mul = 0.85;
    } else if (planCategory === '通识选修课') {
        mul = 0.82;
    }

    return {
        key: matchedRule?.key || icon,
        label,
        icon,
        mul,
        isLab,
        planCategory,
    };
}

/**
 * 计算单科定数 D（文科/法学培养方案重构版，落在 0 ~ 15.0）
 * - 针对法学专业核心课普遍为 2~3 学分的特点，采用温和学分曲线 credit^0.32（并封顶 4.5 学分防止毕业论文 12 学分爆表）
 * - 专业核心部门法（2学分 ≈ 13.9~14.2，3学分 ≈ 14.8~15.0）稳居第一梯队，不被公共高数/军训/思政压过
 * - 低段（<11.0）向下拉伸，让军训/体育/通识/美育自然落到 5~9 定数段
 */
export function calcConstant(course, overrideMul = null) {
    const rawCredit = Number(course.credit);
    const credit = Math.min(4.5, Math.max(0.25, Number.isFinite(rawCredit) && rawCredit > 0 ? rawCredit : 0.25));
    const meta = detectCourseMeta(course);
    const diffMul = overrideMul != null && Number.isFinite(Number(overrideMul))
        ? Number(overrideMul)
        : meta.mul;
    const examMul = course.examMethod === '考试' ? 1.05 : 1.0;
    const rawWeight = Math.pow(credit, 0.32) * diffMul * examMul;
    const baseD = 5.8 + rawWeight * 4.2;
    const rawD = baseD >= 11 ? baseD : 11 - (11 - baseD) * 2.2;
    const clamped = Math.min(15.0, Math.max(0, rawD));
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
 * 同济大学五级制（优 / 良 / 中 / 及格(合格) / 不及格）数字区间映射与舞萌评级系统：
 *   同济教务系统对学生端仅下发五级制档位，按同济官方五级制↔百分制换算区间还原数字达成率与星级层次：
 *   - 优（5.0）      -> 90.0000% ~ 100.0000%（SSS / SSS+，3✦~5✦）
 *   - 良（4.0）      -> 80.0000% ~  89.9999%（SS  / SS+， 2✦~3✦）
 *   - 中（3.0）      -> 70.0000% ~  79.9999%（S   / S+，  1✦~2✦）
 *   - 及格/合格（2.0）-> 60.0000% ~  69.9999%（AA  / AAA， 1✦）
 *   - 不及格（0.0）   -> 45.0000% ~  59.9999%（B，         0✦）
 * 区间内落点由课程真实元数据（学期均绩、考试/考查、培养方案类别、学分、登分时间）+ 确定性哈希共同决定，
 * 既保持每门课分数稳定不跳变，又还原舞萌 4 位小数与不同星级的街机刺激感。
 */
const TONGJI_LEVEL_BANDS = {
    '优':   { min: 90, max: 100,   gpa: 5.0 },
    '优秀': { min: 90, max: 100,   gpa: 5.0 },
    '良':   { min: 80, max: 89.99, gpa: 4.0 },
    '良好': { min: 80, max: 89.99, gpa: 4.0 },
    '中':   { min: 70, max: 79.99, gpa: 3.0 },
    '中等': { min: 70, max: 79.99, gpa: 3.0 },
    '及格': { min: 60, max: 69.99, gpa: 2.0 },
    '合格': { min: 60, max: 69.99, gpa: 2.0 },
    '通过': { min: 60, max: 69.99, gpa: 2.0 },
    '不及格': { min: 45, max: 59.99, gpa: 0.0 },
    '不通过': { min: 45, max: 59.99, gpa: 0.0 },
};

const TONGJI_LEVEL_MID = {
    '优': 95, '优秀': 95,
    '良': 85, '良好': 85,
    '中': 75, '中等': 75,
    '及格': 65, '合格': 65, '通过': 65,
    '不及格': 52, '不通过': 52,
};

export function resolveTongjiGrade(course, key = '', semAvgGpa = 0) {
    const raw = String(course?.score ?? '').trim();
    const band = TONGJI_LEVEL_BANDS[raw];
    const hasPct = course?.percentScore !== '' && course?.percentScore != null && Number.isFinite(Number(course.percentScore));

    if (band && !hasPct) {
        // 1) 结合真实课程上下文（学期均绩、考试/考查、核心类别、登分批次）计算区间偏移
        const effSemGpa = Number(course?.semAvgGpa) || Number(semAvgGpa) || 0;
        const gpaBias = effSemGpa > 0
            ? Math.max(-0.18, Math.min(0.22, (effSemGpa - 4.0) * 0.20))
            : 0;
        const examBias = course?.examMethod === '考试' ? 0.06 : -0.02;
        const cat = String(course?.planCategory || course?.courseCategory || '');
        const coreBias = /专业必修|专业基础/.test(cat) ? 0.05 : 0;

        // 2) 确定性课程指纹（同一门课刷新永不跳变）
        const seed = hashString(`${key}|${course?.courseName || ''}|${course?.updateTime || ''}|${raw}`);
        const randUnit = (seed % 10000) / 10000; // 0.0000 ~ 0.9999

        // 3) 融合生成区间内连续位置 u ∈ [0.02, 0.995]
        const u = Math.max(0.02, Math.min(0.995, randUnit * 0.78 + 0.11 + gpaBias + examBias + coreBias));
        const rawScore = band.min + (band.max - band.min) * u;

        // 整数分 + 4 位小数（落在卡档整数 94 / 89 / 84 / 79 / 74 时给舞萌「寸数」尾数 9999 / 998x）
        let intPart = Math.floor(rawScore);
        let fracTail = Math.round((rawScore - intPart) * 10000);
        let isChoke = false;
        if (intPart >= 100) {
            intPart = 100;
            fracTail = 0;
        } else if (CHOKE_SCORES.has(intPart) && fracTail >= 7500) {
            fracTail = (intPart === 94 || intPart === 89 || intPart === 84)
                ? 9999
                : (9985 + (seed % 15));
            isChoke = true;
        } else {
            fracTail = Math.min(9949, Math.max(12, fracTail));
        }

        const scoreVal = Number((intPart + fracTail / 10000).toFixed(4));
        const text = `${intPart}.${String(fracTail).padStart(4, '0')}%`;
        return {
            scoreVal,
            rate: Math.max(0, Math.min(100, scoreVal)) / 100,
            coeff: getScoreCoefficient(scoreVal),
            rank: getRankLabel(scoreVal),
            stars: getTongjiStars(scoreVal),
            isFiveLevel: true,
            isChoke,
            display: text,
        };
    }

    const scoreVal = getCourseScoreValue(course);
    const fmt = formatDisplayScore(course, scoreVal, key);
    return {
        scoreVal,
        rate: Math.max(0, Math.min(100, scoreVal)) / 100,
        coeff: getScoreCoefficient(scoreVal),
        rank: getRankLabel(scoreVal),
        stars: getTongjiStars(scoreVal),
        isFiveLevel: false,
        isChoke: fmt.isChoke,
        display: fmt.text,
    };
}

/**
 * 同济版星级分层（1~5✦）：
 *   优（90~100）跨 3✦ / 4✦ / 5✦，良（80~89.99）跨 2✦ / 3✦，中（70~79.99）跨 1✦ / 2✦
 */
export function getTongjiStars(scoreVal) {
    const s = Number(scoreVal) || 0;
    if (s >= 98) return 5;
    if (s >= 94) return 4;
    if (s >= 87) return 3;
    if (s >= 75) return 2;
    if (s >= 60) return 1;
    return 0;
}

export function getScoreCoefficient(score) {
    const s = Math.max(0, Math.min(100, Number(score) || 0));
    if (s >= 95) return 22.4;   // SSS+ (优高段)
    if (s >= 90) return 21.6;   // SSS  (优基础段)
    if (s >= 85) return 21.1;   // SS+  (良高段)
    if (s >= 80) return 20.8;   // SS   (良基础段)
    if (s >= 75) return 20.3;   // S+   (中高段)
    if (s >= 70) return 20.0;   // S    (中基础段)
    if (s >= 65) return 16.8;   // AAA  (及格高段)
    if (s >= 60) return 15.2;   // AA   (及格基础段)
    return 10.0;                // B    (不及格)
}

/**
 * 分数 -> 舞萌评级徽章（同济五级制严格对齐：优=SSS/SSS+、良=SS/SS+、中=S/S+、及格=AA/AAA）
 */
export function getRankLabel(score) {
    const s = Number(score) || 0;
    if (s >= 95) return 'SSS+';
    if (s >= 90) return 'SSS';
    if (s >= 85) return 'SS+';
    if (s >= 80) return 'SS';
    if (s >= 75) return 'S+';
    if (s >= 70) return 'S';
    if (s >= 65) return 'AAA';
    if (s >= 60) return 'AA';
    if (s >= 50) return 'B';
    if (s >= 40) return 'C';
    return 'D';
}

export function getCourseScoreValue(course) {
    const p = course.percentScore !== '' && course.percentScore != null ? Number(course.percentScore) : NaN;
    if (Number.isFinite(p)) return p;
    const s = Number(course.score);
    if (Number.isFinite(s)) return s;
    const mid = TONGJI_LEVEL_MID[String(course.score || '').trim()];
    return mid ?? 0;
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
    // 同济五级制（优/良/中/及格/合格/不及格）均计入有效成绩
    return /^(优秀?|良好?|中等?|及格|合格|通过|不及格|不通过)$/.test(raw);
}

export function buildB50Data(report, options = {}) {
    const {
        apGpaThreshold = 5.0,       // 同济五分制满绩线：5.0（优）
        multiplierMap = {},         // { [courseKey]: number }，手动覆盖学科难度系数
        currentTermTitle = null,    // 默认取最新学期作为当期（B10）
    } = options;

    // 先剔除无有效成绩的课程；再丢弃因此变空的学期
    const semesters = (report?.semesters || [])
        .map(s => ({ ...s, courses: (s.courses || []).filter(hasValidScore) }))
        .filter(s => s.courses.length > 0);
    // 默认当期 = 最新一个「已出分」的学期（新学期尚未出分时不会让 B10 整页空着）
    const activeTerm = currentTermTitle || (semesters[0]?.title ?? '');

    const enrich = (course, semTitle, isCurrent, semAvgGpa = 0) => {
        const key = `${course.yearCode || ''}-${course.semesterCode || ''}-${course.courseId || course.courseName}`;
        const gradeInfo = resolveTongjiGrade(course, key, semAvgGpa);
        const scoreVal = gradeInfo.scoreVal;
        const { constant, rawWeight, diffMul, examMul, meta } = calcConstant(course, multiplierMap[key]);
        const coeff = gradeInfo.coeff;
        const rating = Math.floor(constant * gradeInfo.rate * coeff);
        const rank = gradeInfo.rank;
        const tier = getTierByMultiplier(diffMul);
        // 同济版仅基于成绩，不启用出勤与作业徽章
        const hasAttendanceData = false;
        const isFullAttendance = false;
        const isFullGpa = (Number(course.gpa) || 0) >= apGpaThreshold;
        const hwAllSubmitted = false;
        const hwSyncBadge = null;
        const badge = null;
        const tronDetail = null;

        // 简短学期标记如 "25-2"
        const yMatch = String(course.year || '').match(/(\d{2})(\d{2})-/);
        const termTag = yMatch ? `${yMatch[1]}-${course.semester || ''}` : (course.semester || '');
        const termShort = String(course.year || '').slice(2, 4) && course.semester
            ? `${String(course.year).slice(2, 4)}-${course.semester}`
            : termTag;

        const displayScore = { text: gradeInfo.display, isChoke: Boolean(gradeInfo.isChoke) };
        const examStarInfo = { examScoreVal: scoreVal, dxStars: gradeInfo.stars, hasExamScore: false };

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

    // 同济版取消 B30/B10 分区：全学期去重后统一取前 40 门进入 BEST 40
    for (let i = 0; i < semesters.length; i++) {
        const sem = semesters[i];
        for (const c of sem.courses || []) {
            const item = enrich(c, sem.title, false, sem.avgGpa || 0);
            const dedupeKey = String(c.courseId || '').trim() || `name:${String(c.courseName || '').trim()}`;
            const prev = bestByCourse.get(dedupeKey);
            if (!prev || isBetter(item, prev)) {
                bestByCourse.set(dedupeKey, item);
            }
        }
    }

    const allCourses = [...bestByCourse.values()].sort(byRating);
    const b35 = allCourses.slice(0, 40);
    const b15 = [];

    const totalRating = b35.reduce((s, c) => s + c.rating, 0);
    const b35Rating = totalRating;
    const b15Rating = 0;

    const allShown = b35;
    const totalCredit = allShown.reduce((s, c) => s + (Number(c.credit) || 0), 0);
    const avgScore = totalCredit
        ? allShown.reduce((s, c) => s + c.scoreVal * (Number(c.credit) || 0), 0) / totalCredit
        : 0;
    const danResult = evaluateDans(allCourses);
    const plateResult = evaluatePlates(allCourses, report);
    const titleResult = evaluateTitles(allCourses, {
        totalRating,
        gpa: report?.summary?.gpa ?? 0,
        totalCredit: report?.summary?.totalCredit ?? Math.round(totalCredit * 10) / 10,
    });
    const dan = danResult.highestDan;

    return {
        isUnifiedB40: true,
        activeTerm,
        allTerms: semesters.map(s => s.title),
        b35,
        b15,
        b35Rating,
        b15Rating,
        totalRating,
        avgScore: Math.round(avgScore * 100) / 100,
        gpa: report?.summary?.gpa ?? 0,
        totalCredit: report?.summary?.totalCredit ?? Math.round(totalCredit * 10) / 10,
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
