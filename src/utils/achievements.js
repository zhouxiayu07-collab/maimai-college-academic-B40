/**
 * 舞萌DX 风格「段位认定」与「牌子（将/极/神）」挑战系统
 * - 段位（Dan）：分为【普通段位】与【真段位】
 *     - 普通段位（初段～皆传）：满足指定核心课题分数门槛即可挂段
 *     - 真段位（真初段～真皆传、裏皆伝）：同样核心课题下要求更高分数 + 全勤（FC/AP）
 *       **唯有解锁对应真段位，才能获得/佩戴对应的真段位姓名框（UI_Plate_250051~250060 / 150051 / 450051）**
 * - 牌子（Plate）：严格计入待修课程门数
 */

const isMath = (c) => /高等数学[ABC]?|数学分析/.test(c.courseName || '');
const isMathA = (c) => /高等数学A/.test(c.courseName || '');
const isLinAlg = (c) => /线性代数|概率论/.test(c.courseName || '');
const isPhysics = (c) => /大学物理/.test(c.courseName || '');
const isCode = (c) => /程序|Python|Java|C语言|C#|C\+\+|Matlab|MATLAB|汇编|面向对象|数据结构|算法/.test(c.courseName || '');
const isEng = (c) => /英语/.test(c.courseName || '');
const isMech = (c) => /工程制图|画法几何|工程图学|机械测绘|AutoCAD|CAD/i.test(c.courseName || '');
const isMechanics = (c) => /理论力学|材料力学|流体力学|工程力学/.test(c.courseName || '');
const isThermo = (c) => /工程热力学|传热学|热工/.test(c.courseName || '');
const isDsOs = (c) => /数据结构|算法|操作系统|编译原理/.test(c.courseName || '');
const isDbNet = (c) => /数据库|计算机网络|网络安全/.test(c.courseName || '');
const isCircuit = (c) => /电路|模拟电子|数字电子|模电|数电/.test(c.courseName || '');
const isControl = (c) => /自动控制|控制工程|现代控制/.test(c.courseName || '');
const isSignal = (c) => /信号与系统|数字信号处理/.test(c.courseName || '');
const isPolitics = (c) => /思想道德|近现代史|马克思主义|毛泽东|习近平|形势与政策|军事理论|党史|共和国史/.test(c.courseName || '');
const isChem = (c) => /普通化学|无机化学|有机化学|物理化学|分析化学|化学/.test(c.courseName || '') && !/实验/.test(c.courseName || '');
const isEcon = (c) => /微观经济|宏观经济|经济学|计量经济/.test(c.courseName || '');
const isAccounting = (c) => /会计|财务管理|金融|管理学/.test(c.courseName || '');
const isPe = (c) => /体育|乒乓|羽毛|篮球|足球|排球|游泳|网球|太极|瑜伽|田径|健美|武术|跆拳道|击剑|健美操|散打|攀岩/.test(c.courseName || '');

/** 实验课、实习、实训、军训、课程设计等不计入任何牌子判定（但保留机械测绘/CAD、体育等被教务归为「实践类课程」的正规系列课） */
const isExcludedFromPlate = (c) => {
    const name = c.courseName || '';
    if (/实验|实习|实训|军训|军事技能|课程设计|毕业设计|综合设计|金工|社会实践|劳动教育/.test(name)) return true;
    if (/实验|实践/.test(c.courseCategory || '')) {
        if (isMech(c) || isPe(c) || isCode(c)) return false;
        return true;
    }
    return false;
};

/**
 * 预置专业大类（全校通用公共必修 + 各专业大类固定牌子集合，不动态生成）
 */
export const MAJOR_TRACKS = [
    { id: 'common', label: '通用 / 公共基础' },
    { id: 'mech', label: '机械 / 能源 / 动力' },
    { id: 'optic', label: '光电 / 仪器 / 光信息' },
    { id: 'cs', label: '计算机 / 软件 / AI' },
    { id: 'ee', label: '电子 / 电气 / 自动化' },
    { id: 'chem', label: '化学 / 材料 / 环境' },
    { id: 'med', label: '医疗器械 / 生物医学' },
    { id: 'econ', label: '经管 / 金融 / 会计' },
    { id: 'art', label: '出版 / 传播 / 艺术设计' },
    { id: 'law', label: '法学 / 政治与国际关系' },
    { id: 'lang', label: '外语 / 文史' },
];

const isOptics = (c) => /工程光学|物理光学|应用光学|几何光学|光学设计/.test(c.courseName || '');
const isLaser = (c) => /激光原理|光电子|光纤通信|光电检测|光电技术/.test(c.courseName || '');
const isMeasure = (c) => /传感器|精密测量|误差理论|测试技术|光电仪器/.test(c.courseName || '');
const isBioMed = (c) => /生物医学|生理学|解剖学|生物力学|医学信号/.test(c.courseName || '');
const isMedDev = (c) => /医疗器械|医学影像|医用电子|体外诊断|康复工程/.test(c.courseName || '');
const isPharma = (c) => /药理学|分子生物|细胞生物|生物化学|微生物/.test(c.courseName || '');
const isDesign = (c) => /平面设计|视觉传达|工业设计|产品设计|交互设计|UI设计|包装设计|环境设计/.test(c.courseName || '');
const isMedia = (c) => /新闻学|传播学|编辑出版|出版学|广告学|网络与新媒体|数字出版/.test(c.courseName || '');
const isFineArt = (c) => /素描|色彩|三大构成|平面构成|立体构成|色彩构成|字体设计|版式设计/.test(c.courseName || '');
const isForeignMajor = (c) => /综合英语|高级英语|英语笔译|英语口译|日语|德语|法语|翻译理论|跨文化/.test(c.courseName || '') && !/大学英语|交互/.test(c.courseName || '');
const isLawMajor = (c) => /^LAW/i.test(c.courseId || '') || /法学|宪法|民法|刑法|行政法|商法|经济法|诉讼法|国际法|知识产权|婚姻家庭法|劳动与社会保障|环境资源法|证据法|法律|法治|罗马法/.test(c.courseName || '');
const isCivilLaw = (c) => /民法|物权法|合同法|侵权法|婚姻家庭法|商法|经济法|知识产权|商标法|专利法|著作权法|金融法|竞争法/.test(c.courseName || '');
const isIntlLawPol = (c) => /^CPR/i.test(c.courseId || '') || /国际法|国际私法|国际经济法|国际投资法|国际商事|国际争端|国际政治|国际战略|政治学|比较政治/.test(c.courseName || '');
const isLitMajor = (c) => /现代文学|古代文学|外国文学|语言学|新闻写作|创意写作|文学概论/.test(c.courseName || '');

const COMMON_PLATE_DEFS = [
    ['高数', '高等数学系列', isMath, 2],
    ['大物', '大学物理系列', isPhysics, 2],
    ['英语', '英语系列', isEng, 4],
    ['思政', '思政/军事系列', isPolitics, 5],
    ['体育', '体育系列', isPe, 4],
];

const MAJOR_PLATE_DEFS = {
    common: [],
    mech: [
        ['制图', '工程制图/CAD系列', isMech, 3],
        ['力学', '三大力学系列', isMechanics, 3],
        ['热工', '工程热力学/传热系列', isThermo, 2],
    ],
    optic: [
        ['光学', '工程/物理光学系列', isOptics, 2],
        ['激光', '激光/光电子系列', isLaser, 2],
        ['测控', '传感/精密测量系列', isMeasure, 2],
    ],
    cs: [
        ['编程', '程序设计系列', isCode, 3],
        ['数结', '数据结构/算法/OS系列', isDsOs, 3],
        ['网库', '数据库/计算机网络系列', isDbNet, 2],
    ],
    ee: [
        ['电路', '电路/模电/数电系列', isCircuit, 3],
        ['控制', '自动控制原理系列', isControl, 2],
        ['信号', '信号与系统/DSP系列', isSignal, 2],
    ],
    chem: [
        ['化学', '化学基础系列', isChem, 3],
    ],
    med: [
        ['生医', '生物医学/生理系列', isBioMed, 2],
        ['医械', '医疗器械/影像系列', isMedDev, 2],
        ['药生', '药理/分子生物系列', isPharma, 2],
    ],
    econ: [
        ['经管', '微宏经/计量系列', isEcon, 3],
        ['财会', '会计/财务管理系列', isAccounting, 2],
    ],
    art: [
        ['设计', '视觉/工业/交互设计系列', isDesign, 3],
        ['传播', '新闻/出版/传播系列', isMedia, 2],
        ['造型', '素描/色彩/构成系列', isFineArt, 2],
    ],
    law: [
        ['法学', '法学核心系列', isLawMajor, 3],
        ['民商', '民商法与知识产权系列', isCivilLaw, 3],
        ['国政', '国际法与政治学系列', isIntlLawPol, 3],
    ],
    lang: [
        ['外语', '专业外语/翻译系列', isForeignMajor, 3],
        ['文学', '文学/语言学系列', isLitMajor, 2],
    ],
};

const bestScore = (list) => list.reduce((m, c) => Math.max(m, c.scoreVal || 0), 0);
const countBy = (list, fn) => list.filter(fn).length;

/**
 * 段位认定课题（严格区分：普通段位不设课程类别限制，真段位仅计专业课程且要求全勤）
 * 绩点档位：60=1.0 | 70=2.0 | 75=2.5 | 80=3.0 | 85=3.5 | 90=4.0 | 95=4.5（满绩）
 */
/**
 * 严格正向白名单：仅认定真正的专业基础/专业核心课（排除公共基础、通识、美育、实验实习、英语、体育、思政、军训）
 */
const isMajorCourse = (c) => {
    const planCat = c.meta?.planCategory || c.planCategory || '';
    if (planCat === '专业必修课' || planCat === '专业基础课' || planCat === '专业选修课') return true;
    if (planCat === '通识必修课' || planCat === '通识选修课' || planCat === '公共基础课' || planCat === '实践环节课程') return false;
    const cat = c.courseCategory || '';
    const name = c.courseName || '';
    const code = c.courseId || '';
    if (/通识|公选|任意选修|素质|体育|美育/.test(cat)) return false;
    if (/实验|实习|实训|专业实践|毕业论文|法律诊所|模拟审判|导论|赏析|艺术|美术|音乐|影视|文化|智造|体育|军训|军事理论|思想道德|近现代史|马克思主义|毛泽东|习近平新时代|形势与政策|党史|共和国史|四史|国家安全|英语|外语|高等数学|微积分|大学物理|普通化学/.test(name) && !/法学导论|政治学导论|国际战略导论/.test(name)) {
        return false;
    }
    if (/^(LAW|CPR)/i.test(code)) return true;
    return /工程制图|画法几何|工程图学|机械|测绘|AutoCAD|CAD|理论力学|材料力学|流体力学|工程力学|工程热力学|传热学|热工|机电|互换性|公差|工程材料|液压|气压|数控|模具|制造工艺|电工电子|热物理|过程装备|车辆|制冷|工程光学|物理光学|应用光学|几何光学|激光原理|光电子|光纤通信|光电检测|传感器|精密测量|误差理论|测试技术|电路|模拟电子|数字电子|模电|数电|自动控制|控制工程|信号与系统|数字信号|微机原理|嵌入式|单片机|电力系统|数据结构|操作系统|编译原理|计算机网络|数据库|软件工程|人工智能|机器学习|计算机组成|算法设计|无机化学|有机化学|物理化学|分析化学|化工原理|材料科学|生物化学|生物医学|生理学|解剖学|医疗器械|医学影像|医用电子|药理学|分子生物|细胞生物|微观经济|宏观经济|计量经济|会计学|财务管理|金融学|审计学|统计学|平面设计|视觉传达|工业设计|产品设计|交互设计|UI设计|包装设计|新闻学|传播学|编辑出版|出版学|广告学|素描|色彩|三大构成|平面构成|立体构成|版式设计|民法|刑法|宪法|行政法|商法|经济法|法理学|知识产权|诉讼法|国际法|婚姻家庭法|合同法|物权法|侵权法|证据法|法律史|法治思想|政治学|国际战略|英语笔译|英语口译|翻译理论|现代文学|古代文学|外国文学|语言学/.test(name);
};

export function evaluateDans(courses = []) {
    const majorCourses = courses.filter(isMajorCourse);

    // 1) 普通段位（不设课程类别限制，全校课程均可计入，严格按 60/70/75/80/85/90/95 客观档位）
    const cntAt = (list, minScore) => countBy(list, c => c.scoreVal >= minScore);
    const normalTiers = [
        {
            id: 'dan-1', label: '初段', color: '#84cc16', kind: 'normal',
            desc: '任意课程 ≥2 门且 ≥60（GPA 1.0）',
            unlocked: courses.length >= 2 && cntAt(courses, 60) >= 2,
            progress: `${Math.min(cntAt(courses, 60), 2)}/2 门≥60`,
        },
        {
            id: 'dan-2', label: '二段', color: '#10b981', kind: 'normal',
            desc: '任意课程 ≥6 门且 ≥70（GPA 2.0）',
            unlocked: courses.length >= 6 && cntAt(courses, 70) >= 6,
            progress: `${Math.min(cntAt(courses, 70), 6)}/6 门≥70`,
        },
        {
            id: 'dan-4', label: '四段', color: '#06b6d4', kind: 'normal',
            desc: '任意课程 ≥8 门，其中 ≥6 门 ≥75（GPA 2.5）',
            unlocked: courses.length >= 8 && cntAt(courses, 75) >= 6,
            progress: `${Math.min(cntAt(courses, 75), 6)}/6 门≥75`,
        },
        {
            id: 'dan-6', label: '六段', color: '#3b82f6', kind: 'normal',
            desc: '任意课程 ≥10 门，其中 ≥8 门 ≥80（GPA 3.0）',
            unlocked: courses.length >= 10 && cntAt(courses, 80) >= 8,
            progress: `${Math.min(cntAt(courses, 80), 8)}/8 门≥80`,
        },
        {
            id: 'dan-8', label: '八段', color: '#ec4899', kind: 'normal',
            desc: '任意课程 ≥12 门，其中 ≥8 门 ≥85（GPA 3.5）',
            unlocked: courses.length >= 12 && cntAt(courses, 85) >= 8,
            progress: `${Math.min(cntAt(courses, 85), 8)}/8 门≥85`,
        },
        {
            id: 'dan-10', label: '十段', color: '#ef4444', kind: 'normal',
            desc: '任意课程 ≥16 门，其中 ≥8 门 ≥90（GPA 4.0）',
            unlocked: courses.length >= 16 && cntAt(courses, 90) >= 8,
            progress: `${Math.min(cntAt(courses, 90), 8)}/8 门≥90`,
        },
        {
            id: 'dan-kaiden', label: '皆传', color: '#f59e0b', kind: 'normal',
            desc: '任意课程 ≥20 门，其中 ≥8 门 ≥95（GPA 4.5 满绩）',
            unlocked: courses.length >= 20 && cntAt(courses, 95) >= 8,
            progress: `${Math.min(cntAt(courses, 95), 8)}/8 门≥95`,
        },
    ];

    // 2) 真段位（同济纯成绩版：仅计专业核心课，按 85/90/95 档位判定）
    const isShinPass = (c) => c.scoreVal >= 85;
    const isShin90 = (c) => c.scoreVal >= 90;
    const isShin95 = (c) => c.scoreVal >= 95;
    const mPass = countBy(majorCourses, isShinPass);
    const m90 = countBy(majorCourses, isShin90);
    const m95 = countBy(majorCourses, isShin95);

    const shinTiers = [
        {
            id: 'shin-1', plateKey: 'dan-1', label: '真初段', color: '#7c3aed', kind: 'shin',
            desc: '专业课程 ≥1 门 ≥85（良及以上）',
            unlocked: mPass >= 1,
            progress: `${Math.min(mPass, 1)}/1 专业课`,
        },
        {
            id: 'shin-2', plateKey: 'dan-2', label: '真二段', color: '#6d28d9', kind: 'shin',
            desc: '专业课程 ≥2 门 ≥85（良及以上）',
            unlocked: mPass >= 2,
            progress: `${Math.min(mPass, 2)}/2 专业课`,
        },
        {
            id: 'shin-4', plateKey: 'dan-4', label: '真四段', color: '#4f46e5', kind: 'shin',
            desc: '专业课程 ≥3 门 ≥85（良及以上）',
            unlocked: mPass >= 3,
            progress: `${Math.min(mPass, 3)}/3 专业课`,
        },
        {
            id: 'shin-6', plateKey: 'dan-6', label: '真六段', color: '#2563eb', kind: 'shin',
            desc: '专业课程 ≥5 门 ≥85（良及以上）',
            unlocked: mPass >= 5,
            progress: `${Math.min(mPass, 5)}/5 专业课`,
        },
        {
            id: 'shin-8', plateKey: 'dan-8', label: '真八段', color: '#0891b2', kind: 'shin',
            desc: '专业课程 ≥8 门 ≥85（良及以上）',
            unlocked: mPass >= 8,
            progress: `${Math.min(mPass, 8)}/8 专业课`,
        },
        {
            id: 'shin-10', plateKey: 'dan-10', label: '真十段', color: '#db2777', kind: 'shin',
            desc: '专业课程 ≥10 门 ≥85（良及以上）',
            unlocked: mPass >= 10,
            progress: `${Math.min(mPass, 10)}/10 专业课`,
        },
        {
            id: 'shin-kaiden', plateKey: 'dan-kaiden', label: '真皆传', color: '#f59e0b', kind: 'shin',
            desc: '专业课程 ≥10 门，全部 ≥90（优）',
            unlocked: majorCourses.length >= 10 && m90 === majorCourses.length,
            progress: `${m90}/${Math.max(10, majorCourses.length)} 专业课≥90`,
        },
        {
            id: 'dan-urakaiden', plateKey: 'dan-urakaiden', label: '里皆传', color: '#d946ef', kind: 'shin',
            desc: '专业课程 ≥12 门，全部 ≥95（满绩 5.0）',
            unlocked: majorCourses.length >= 12 && m95 === majorCourses.length,
            progress: `${m95}/${Math.max(12, majorCourses.length)} 专业课≥95`,
        },
    ];

    const unlockedNormal = normalTiers.filter(t => t.unlocked);
    const unlockedShin = shinTiers.filter(t => t.unlocked);

    const highestNormal = unlockedNormal.length
        ? unlockedNormal[unlockedNormal.length - 1]
        : { id: 'dan-0', label: '无段位', color: '#64748b', desc: '完成课题挑战即可挂段', unlocked: false, progress: '0/2', kind: 'normal' };

    const highestShin = unlockedShin.length
        ? unlockedShin[unlockedShin.length - 1]
        : null;

    // 合并展示：保留普通 + 真段位，默认展示最高普通段位；如已达成高阶真段位可解锁对应姓名框
    const tiers = [...normalTiers, ...shinTiers];
    const highestDan = highestNormal;

    return {
        tiers,
        normalTiers,
        shinTiers,
        highestDan,
        highestShin,
        unlockedShinPlateKeys: unlockedShin.map(t => t.plateKey).filter(Boolean),
    };
}

const PLATE_KIND_STYLES = {
    '将': { bg: ['#fbbf24', '#ef4444'], border: '#fef08a', text: '#ffffff', tag: '全SSS' },
    '极': { bg: ['#34d399', '#059669'], border: '#bbf7d0', text: '#ffffff', tag: '全FC' },
    '神': { bg: ['#f472b6', '#a855f7', '#38bdf8'], border: '#ffffff', text: '#ffffff', tag: '全AP' },
};

function makeSeriesPlates(prefix, name, list, group, requiredCount = 2) {
    const completed = list.length;
    const target = Math.max(completed, requiredCount);
    const pending = Math.max(0, requiredCount - completed);
    const goodCnt = countBy(list, c => (Number(c.gpa) || 0) >= 4.0 || c.scoreVal >= 80);
    const fullCnt = countBy(list, c => (Number(c.gpa) || 0) >= 5.0 || c.scoreVal >= 90);
    const enough = completed >= requiredCount;

    const suffix = pending > 0 ? `（待修 ${pending} 门）` : '';

    return [
        {
            id: `${group}-${prefix}-jiang`,
            label: `${prefix}将`,
            kind: '将',
            group,
            completed,
            required: requiredCount,
            pending,
            desc: `${name}需修满 ${requiredCount} 门且全部 良及以上 (≥4.0 / SS+)${suffix}`,
            unlocked: enough && goodCnt === completed,
            progress: `${goodCnt}/${target}`,
            style: PLATE_KIND_STYLES['将'],
        },
        {
            id: `${group}-${prefix}-shen`,
            label: `${prefix}神`,
            kind: '神',
            group,
            completed,
            required: requiredCount,
            pending,
            desc: `${name}需修满 ${requiredCount} 门且全部 优 (5.0 / SSS+)${suffix}`,
            unlocked: enough && fullCnt === completed,
            progress: `${fullCnt}/${target}`,
            style: PLATE_KIND_STYLES['神'],
        },
    ];
}

function matchMajorText(text) {
    if (!text) return null;
    // 优先判断「机械/能源/动力」（避免「机械设计制造及其自动化」「机械电子工程」被「自动化/电子」误截胡！）
    if (/机械|车辆|机电|模具|过程装备|能源|动力|制冷|工程热物理|内燃机|轮机/.test(text)) return 'mech';
    if (/医疗器械|生物医学|康复工程|医学影像|医用|护理|药学|健康科学/.test(text)) return 'med';
    if (/计算机|软件|人工智能|AI|数据科学|网络空间|信息安全|物联网|智能科学与技术/.test(text)) return 'cs';
    if (/光电|光学|光信息|测控|精密仪器|仪器科学/.test(text)) return 'optic';
    if (/电子|电气|自动化|通信|集成电路|微电子|信息工程/.test(text)) return 'ee';
    if (/化学|化工|材料|环境|生物工程|食品/.test(text)) return 'chem';
    if (/出版|传播|新闻|广告|新媒体|艺术|视觉传达|工业设计|产品设计|环境设计|动画|印刷/.test(text)) return 'art';
    if (/法学院|法学|知识产权|政治与国际关系|政治学/.test(text)) return 'law';
    if (/英语|日语|德语|法语|翻译|外语|中文|汉语言|历史|哲学/.test(text)) return 'lang';
    if (/经济|金融|会计|财务|工商|管理|国贸|市场营销|统计|公共事业/.test(text)) return 'econ';
    return null;
}

/**
 * 根据用户专业名称（严格优先，避免「光电信息与计算机工程学院」的学院名误判计算机/电子/自动化专业！）
 * 或学院名、已修专业课程特征自动判定所属专业大类
 */
export function detectMajorTrack(courses = [], report = null) {
    const byMajor = matchMajorText(String(report?.major || report?.studentInfo?.major || '').trim());
    if (byMajor) return byMajor;

    const byCollege = matchMajorText(String(report?.college || report?.studentInfo?.college || report?.studentInfo?.facultyName || '').trim());
    if (byCollege) return byCollege;

    const scores = { mech: 0, optic: 0, med: 0, cs: 0, ee: 0, chem: 0, art: 0, law: 0, lang: 0, econ: 0 };
    for (const c of courses) {
        const name = c.courseName || '';
        const cat = c.courseCategory || '';
        const isGen = /通识|公选|任意选修|素质/.test(cat);

        // 机械 / 能源 / 动力核心课程
        const isMechHit = /工程制图|画法几何|工程图学|机械|测绘|AutoCAD|CAD|理论力学|材料力学|流体力学|工程热力学|传热学|热工|车辆|制冷|制造|机电|互换性|公差|工程材料|金工|液压|气压|数控|模具/.test(name);
        if (isMechHit) {
            scores.mech += isGen ? 1 : 3;
        }
        if (/工程光学|物理光学|应用光学|几何光学|激光原理|光电子|光纤通信|光电检测|精密测量|误差理论/.test(name)) {
            scores.optic += isGen ? 1 : 3;
        }
        if (/生物医学|生理学|解剖学|医疗器械|医学影像|医用电子|药理学|分子生物|细胞生物|康复工程/.test(name)) {
            scores.med += isGen ? 1 : 3;
        }
        if (/数据结构|操作系统|编译原理|计算机网络|数据库|软件工程|人工智能|机器学习|计算机组成|算法设计|离散数学|数字逻辑/.test(name)) {
            scores.cs += isGen ? 1 : 3;
        } else if (!isGen && /程序设计|C语言|C#|Python|Java|C\+\+/.test(name)) {
            scores.cs += 1;
        }
        // 避免「机械工程控制」「电工电子技术」误加给 ee
        if (!isMechHit && !/电工电子/.test(name)
            && /电路|模拟电子|数字电子|模电|数电|自动控制原理|现代控制|信号与系统|数字信号处理|微机原理|嵌入式|单片机|电力系统/.test(name)) {
            scores.ee += isGen ? 1 : 2;
        }
        if (/无机化学|有机化学|物理化学|分析化学|化工原理|材料科学|生物化学/.test(name)) {
            scores.chem += isGen ? 1 : 2;
        } else if (!isGen && /普通化学/.test(name)) {
            scores.chem += 1;
        }
        if (/平面设计|视觉传达|工业设计|产品设计|交互设计|UI设计|包装设计|新闻学|传播学|编辑出版|出版学|广告学|素描|色彩|三大构成|版式设计/.test(name)) {
            scores.art += isGen ? 1 : 3;
        }
        if (/^(LAW|CPR)/i.test(c.courseId || '') || /民法|刑法|宪法|行政法|商法|经济法|法理学|知识产权|诉讼法|国际法|婚姻家庭法|法律史|法治思想|政治学|国际战略/.test(name)) {
            scores.law += isGen ? 1 : 3;
        }
        if (/英语笔译|英语口译|翻译理论|现代文学|古代文学|外国文学|语言学/.test(name)) {
            scores.lang += isGen ? 1 : 3;
        }
        if (/微观经济|宏观经济|计量经济|会计学|财务管理|金融学|审计学/.test(name)) {
            scores.econ += isGen ? 1 : 2;
        }
    }

    let best = 'common';
    let bestScore = 1; // 至少达到 2 分才认定为具体专业大类
    for (const [k, v] of Object.entries(scores)) {
        if (v > bestScore) {
            best = k;
            bestScore = v;
        }
    }
    return best;
}

/**
 * 牌子系统（预置固定集合：全校通用公共必修 + 自动识别的专业大类固定牌子，不动态生成）
 *  - 全校通用：高数(2) / 大物(2) / 英语(4) / 思政(5) / 体育(4)
 *  - 专业大类：根据用户专业自动选择对应预置系列（如 机械->制图/力学/热工，计算机->编程/数结/网库）
 *  - 学期版本牌子：单学期至少修满 6 门课（进行中/未出分学期不发牌）
 *  - 终极总集篇：理将 / 理极 / 理神（至少修满 30 门构成完整 B30）
 */
export function evaluatePlates(courses = [], report = null) {
    const eligible = courses.filter(c => !isExcludedFromPlate(c));
    const plates = [];

    for (const [prefix, name, fn, reqCount] of COMMON_PLATE_DEFS) {
        plates.push(...makeSeriesPlates(prefix, name, eligible.filter(fn), 'common', reqCount));
    }

    const resolvedTrack = detectMajorTrack(courses, report);
    for (const [prefix, name, fn, reqCount] of MAJOR_PLATE_DEFS[resolvedTrack]) {
        plates.push(...makeSeriesPlates(prefix, name, eligible.filter(fn), 'major', reqCount));
    }

    const byTerm = new Map();
    for (const c of eligible) {
        const tag = c.termShort || c.semTitle || '';
        if (!tag) continue;
        if (!byTerm.has(tag)) byTerm.set(tag, []);
        byTerm.get(tag).push(c);
    }
    for (const [tag, list] of byTerm.entries()) {
        plates.push(...makeSeriesPlates(tag, `${tag} 学期全部课程`, list, 'term', 6));
    }

    plates.push(...makeSeriesPlates('济', '全部已修课程（≥30 门）', eligible, 'master', 30));

    const unlocked = plates.filter(p => p.unlocked);
    const rankWeight = (p) => (p.kind === '神' ? 30 : p.kind === '将' ? 20 : 10)
        + (p.group === 'master' ? 5 : p.group === 'major' ? 4 : p.group === 'common' ? 3 : 1);
    const defaultPlate = unlocked.length
        ? [...unlocked].sort((a, b) => rankWeight(b) - rankWeight(a))[0]
        : null;

    const trackMeta = MAJOR_TRACKS.find(t => t.id === resolvedTrack) || MAJOR_TRACKS[0];
    return { plates, unlocked, defaultPlate, majorTrack: resolvedTrack, majorTrackLabel: trackMeta.label };
}

/**
 * 舞萌风格趣味称号系统（参照官方 銅/銀/金/虹 称号稀有度）
 * 结合成绩、卡绩点（寸）、课程类型与学业里程碑自动解锁
 */
export function evaluateTitles(courses = [], stats = {}) {
    const totalRating = stats.totalRating || 0;
    const gpa = Number(stats.gpa || 0);
    const totalCredit = Number(stats.totalCredit || 0);
    const chokeCnt = countBy(courses, c => c.isChoke);
    const choke94Cnt = countBy(courses, c => Math.round(c.scoreVal) === 94 || Math.round(c.scoreVal) === 89);
    const sssCnt = countBy(courses, c => c.scoreVal >= 90);
    const ssspCnt = countBy(courses, c => c.scoreVal >= 95);
    const apCnt = countBy(courses, c => c.badge === 'AP');
    const mathList = courses.filter(isMath);
    const linList = courses.filter(isLinAlg);
    const physList = courses.filter(isPhysics);
    const peList = courses.filter(isPe);
    const codeList = courses.filter(isCode);
    const mechList = courses.filter(isMech);
    const chemList = courses.filter(isChem);
    const eeList = courses.filter(isCircuit);
    const engList = courses.filter(isEng);
    const polList = courses.filter(isPolitics);
    const histList = courses.filter(c => /史|纲要/.test(c.courseName || ''));
    const labList = courses.filter(c => /实验|实习|实训/.test(c.courseName || '') || /实验|实践/.test(c.courseCategory || ''));
    const artList = courses.filter(c => /艺术|美术|音乐|影视|设计|美学/.test(c.courseName || ''));
    const genList = courses.filter(c => /通识|公选/.test(c.courseCategory || ''));
    const hasMilitary = courses.some(c => /军训/.test(c.courseName || '') && c.scoreVal >= 60);
    const allFC = courses.length > 0 && courses.every(c => c.isFullAttendance);
    const noFail = courses.length > 0 && courses.every(c => c.scoreVal >= 60);
    const hasRetakePass = courses.some(c => /重修|补考/.test(c.examNature || '') && c.scoreVal >= 60);
    const hasRetakeHigh = courses.some(c => /重修/.test(c.examNature || '') && c.scoreVal >= 85);
    const hasFull100 = courses.some(c => c.scoreVal >= 100);
    const hasExact60 = courses.some(c => Math.round(c.scoreVal) === 60);
    const hardCore = courses.filter(c => (c.meta?.mul ?? 1) >= 1.4);

    const defs = [
        // 入门与萌新
        { id: 't-newbie', label: '同济萌新', rarity: 'normal', desc: '踏出教务查分第一步（≥1 门课）', unlocked: courses.length >= 1 },
        { id: 't-hujiang', label: '四平初见', rarity: 'normal', desc: '修满 ≥5 门课程', unlocked: courses.length >= 5 },
        { id: 't-sail', label: '绩点启航', rarity: 'normal', desc: '修满 ≥10 门课程', unlocked: courses.length >= 10 },
        { id: 't-picker', label: '选课老手', rarity: 'bronze', desc: '修满 ≥20 门课程', unlocked: courses.length >= 20 },

        // 校园生活与活动
        { id: 't-mil', label: '军训幸存者', rarity: 'bronze', desc: '通过军训考核（≥60）', unlocked: hasMilitary },
        { id: 't-pe', label: '体育健将', rarity: 'bronze', desc: '修读体育课且均分 ≥85', unlocked: peList.length >= 1 && (peList.reduce((s, c) => s + c.scoreVal, 0) / peList.length) >= 85 },
        { id: 't-sport2', label: '运动达人', rarity: 'silver', desc: '体育课 ≥2 门且全部 ≥85', unlocked: peList.length >= 2 && peList.every(c => c.scoreVal >= 85) },
        { id: 't-art', label: '艺术鉴赏家', rarity: 'bronze', desc: '修读美育/艺术/影视课 ≥1 门', unlocked: artList.length >= 1 },
        { id: 't-gen', label: '通识漫游者', rarity: 'normal', desc: '修读 ≥2 门通识/公选课', unlocked: genList.length >= 2 },
        { id: 't-gen5', label: '通识大满贯', rarity: 'silver', desc: '修读 ≥5 门通识/公选课', unlocked: genList.length >= 5 },
        { id: 't-fc', label: '全勤模范', rarity: 'bronze', desc: '当前全部课程保持全勤（FC）', unlocked: allFC },
        { id: 't-lab', label: '实验狂魔', rarity: 'silver', desc: '完成 ≥2 门实验/实践课程', unlocked: labList.length >= 2 },

        // 学科特色与梗
        { id: 't-math-pass', label: '高数不挂人', rarity: 'silver', desc: '高等数学 ≥2 门且全部及格', unlocked: mathList.length >= 2 && mathList.every(c => c.scoreVal >= 60) },
        { id: 't-math-90', label: '高数征服者', rarity: 'gold', desc: '高等数学 ≥2 门且全部 ≥90', unlocked: mathList.length >= 2 && mathList.every(c => c.scoreVal >= 90) },
        { id: 't-calculus', label: '微积分炼金师', rarity: 'gold', desc: '高数 ≥2 门且全部 ≥95（满绩）', unlocked: mathList.length >= 2 && mathList.every(c => c.scoreVal >= 95) },
        { id: 't-matrix', label: '矩阵操盘手', rarity: 'silver', desc: '线代/概率 ≥1 门且 ≥85', unlocked: linList.some(c => c.scoreVal >= 85) },
        { id: 't-phys', label: '物理探求者', rarity: 'silver', desc: '大学物理 ≥1 门且 ≥85', unlocked: physList.some(c => c.scoreVal >= 85) },
        { id: 't-code-hi', label: 'Hello World 传说', rarity: 'bronze', desc: '任意编程课 ≥1 门及格', unlocked: codeList.some(c => c.scoreVal >= 60) },
        { id: 't-code', label: '代码吟游诗人', rarity: 'silver', desc: '任意编程课 ≥90（SSS）', unlocked: codeList.some(c => c.scoreVal >= 90) },
        { id: 't-mech', label: '制图工匠', rarity: 'silver', desc: '任意工程制图/CAD ≥88', unlocked: mechList.some(c => c.scoreVal >= 88) },
        { id: 't-ee', label: '电路魔法师', rarity: 'silver', desc: '任意电路/模电/数电 ≥85', unlocked: eeList.some(c => c.scoreVal >= 85) },
        { id: 't-chem', label: '化合大师', rarity: 'silver', desc: '任意化学课程 ≥85', unlocked: chemList.some(c => c.scoreVal >= 85) },
        { id: 't-eng', label: '英语角常客', rarity: 'bronze', desc: '英语课程 ≥2 门且全部 ≥80', unlocked: engList.length >= 2 && engList.every(c => c.scoreVal >= 80) },
        { id: 't-pol', label: '思政先锋', rarity: 'silver', desc: '思政/军事课程 ≥4 门且均分 ≥88', unlocked: polList.length >= 4 && (polList.reduce((s, c) => s + c.scoreVal, 0) / polList.length) >= 88 },
        { id: 't-hist', label: '历史见证者', rarity: 'bronze', desc: '修读历史/纲要课程 ≥1 门且 ≥85', unlocked: histList.some(c => c.scoreVal >= 85) },

        // 卡绩点与逆袭梗
        { id: 't-60', label: '六十万岁', rarity: 'bronze', desc: '出现恰好 60 分压线通过的课', unlocked: hasExact60 },
        { id: 't-choke1', label: '极限压线', rarity: 'bronze', desc: '出现至少 1 门卡绩点「寸」课', unlocked: chokeCnt >= 1 },
        { id: 't-choke3', label: '寸止大师', rarity: 'gold', desc: '卡绩点「寸」课达到 ≥3 门（心碎）', unlocked: chokeCnt >= 3 },
        { id: 't-choke99', label: '差零点一满档', rarity: 'gold', desc: '出现 89 或 94 分卡大档课程', unlocked: choke94Cnt >= 1 },
        { id: 't-retake', label: '逆袭之星', rarity: 'gold', desc: '重修/补考后成功通过', unlocked: hasRetakePass },
        { id: 't-retake-god', label: '重修战神', rarity: 'rainbow', desc: '重修课程考到 ≥85 分', unlocked: hasRetakeHigh },

        // 高难里程碑与传说
        { id: 't-credit', label: '学分达人', rarity: 'silver', desc: '累计已修学分 ≥40', unlocked: totalCredit >= 40 },
        { id: 't-credit80', label: '学分富翁', rarity: 'gold', desc: '累计已修学分 ≥80', unlocked: totalCredit >= 80 },
        { id: 't-steady', label: '稳如泰山', rarity: 'silver', desc: '≥15 门课程零挂科', unlocked: courses.length >= 15 && noFail },
        { id: 't-iron', label: '铁壁防守', rarity: 'gold', desc: '≥25 门课程零挂科且均分 ≥85', unlocked: courses.length >= 25 && noFail && (courses.reduce((s, c) => s + c.scoreVal, 0) / courses.length) >= 85 },
        { id: 't-hard', label: '硬核攻坚者', rarity: 'gold', desc: '白谱核心课（难度≥1.4）≥2 门 ≥85', unlocked: countBy(hardCore, c => c.scoreVal >= 85) >= 2 },
        { id: 't-sss5', label: 'SSS 猎人', rarity: 'gold', desc: '拥有 ≥5 门 SSS（≥90）课程', unlocked: sssCnt >= 5 },
        { id: 't-sssp3', label: 'SSS+ 收集狂', rarity: 'gold', desc: '拥有 ≥3 门 SSS+（≥95）课程', unlocked: ssspCnt >= 3 },
        { id: 't-100', label: '理论值达成', rarity: 'rainbow', desc: '任意课程拿到 100 分满分', unlocked: hasFull100 },
        { id: 't-r4400', label: 'Rating 突破 4400', rarity: 'bronze', desc: 'B40 总 Rating ≥4400（黄框里程碑）', unlocked: totalRating >= 4400 },
        { id: 't-r7200', label: 'Rating 突破 7200', rarity: 'bronze', desc: 'B40 总 Rating ≥7200（铜框里程碑）', unlocked: totalRating >= 7200 },
        { id: 't-r7800', label: 'Rating 突破 7800', rarity: 'silver', desc: 'B40 总 Rating ≥7800（银框里程碑）', unlocked: totalRating >= 7800 },
        { id: 't-r8400', label: 'Rating 突破 8400', rarity: 'gold', desc: 'B40 总 Rating ≥8400（金框传说）', unlocked: totalRating >= 8400 },
        { id: 't-r9000', label: 'Rating 突破 9000', rarity: 'rainbow', desc: 'B40 总 Rating ≥9000（虹框神话）', unlocked: totalRating >= 9000 },
        { id: 't-ap3', label: '满绩收割机', rarity: 'rainbow', desc: '拥有 ≥3 门 AP（满绩 4.5 且全勤）', unlocked: apCnt >= 3 },
        { id: 't-legend', label: '学业神话', rarity: 'rainbow', desc: '≥15 门课且总 GPA ≥4.0', unlocked: courses.length >= 15 && gpa >= 4.0 },
    ];

    const unlocked = defs.filter(t => t.unlocked);
    const rWeight = { rainbow: 5, gold: 4, silver: 3, bronze: 2, normal: 1 };
    const defaultTitle = unlocked.length
        ? [...unlocked].sort((a, b) => (rWeight[b.rarity] || 0) - (rWeight[a.rarity] || 0))[0]
        : defs[0];

    return { titles: defs, unlocked, defaultTitle };
}
