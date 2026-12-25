import { calcConstant, getTierByMultiplier, detectCourseMeta, getCourseScoreValue, hasValidScore } from './rating.js';

export const DAY_META = [
    { id: 'mon', weekday: 1, day: '周一', short: '一' },
    { id: 'tue', weekday: 2, day: '周二', short: '二' },
    { id: 'wed', weekday: 3, day: '周三', short: '三' },
    { id: 'thu', weekday: 4, day: '周四', short: '四' },
    { id: 'fri', weekday: 5, day: '周五', short: '五' },
    { id: 'sat', weekday: 6, day: '周六', short: '六' },
    { id: 'sun', weekday: 7, day: '周日', short: '日' },
];

export const TIER_COLORS = {
    REMASTER: '#9333ea',
    MASTER: '#7c3aed',
    EXPERT: '#e11d48',
    ADVANCED: '#d97706',
    BASIC: '#16a34a',
};

// 上理工官方最新作息表（40分钟一小节，两小课间 5 分钟，大课间 20 分钟；上午 1~5 节 08:00 起、下午 6~10 节 13:00 起、晚上 11~13 节 18:00 起）
export const SECTION_START = {
    1: '08:00', 2: '08:45', 3: '09:45', 4: '10:30', 5: '11:15',
    6: '13:00', 7: '13:45', 8: '14:45', 9: '15:30', 10: '16:15',
    11: '18:00', 12: '18:45', 13: '19:30',
};
export const SECTION_END = {
    1: '08:40', 2: '09:25', 3: '10:25', 4: '11:10', 5: '11:55',
    6: '13:40', 7: '14:25', 8: '15:25', 9: '16:10', 10: '16:55',
    11: '18:40', 12: '19:25', 13: '20:10',
};
export const USST_SECTIONS = Array.from({ length: 13 }, (_, i) => {
    const num = i + 1;
    return {
        num,
        start: SECTION_START[num],
        end: SECTION_END[num],
        period: num <= 5 ? 'morning' : num <= 10 ? 'afternoon' : 'evening',
    };
});

export function slotsToTimeRange(slotsStr, sectionTimes = null) {
    const getStart = (n) => (sectionTimes && sectionTimes[n]?.start) || SECTION_START[n] || '08:00';
    const getEnd = (n) => (sectionTimes && sectionTimes[n]?.end) || SECTION_END[n] || '09:25';
    const m = String(slotsStr || '').match(/(\d+)\s*[-~至]\s*(\d+)/);
    if (m) {
        const s = Number(m[1]);
        const e = Number(m[2]);
        return `${getStart(s)}-${getEnd(e)}`;
    }
    const single = String(slotsStr || '').match(/(\d+)/);
    if (single) {
        const n = Number(single[1]);
        return `${getStart(n)}-${getEnd(n)}`;
    }
    return '08:00-09:25';
}

export function matchesWeek(weeksStr, weekNum) {
    if (!weekNum || weekNum <= 0) return true;
    const raw = String(weeksStr || '').trim();
    if (!raw) return true;
    const segments = raw.split(/[,，、;；]/);
    for (const seg of segments) {
        const oddOnly = seg.includes('单');
        const evenOnly = seg.includes('双');
        if (oddOnly && weekNum % 2 === 0) continue;
        if (evenOnly && weekNum % 2 !== 0) continue;
        const range = seg.match(/(\d+)\s*[-~至]\s*(\d+)/);
        if (range) {
            const a = Number(range[1]);
            const b = Number(range[2]);
            if (weekNum >= a && weekNum <= b) return true;
        } else {
            const one = seg.match(/(\d+)/);
            if (one && Number(one[1]) === weekNum) return true;
        }
    }
    return false;
}

export const STORY_POOLS = {
    rest: {
        tierLabel: 'REST · 自由圣域',
        badgeColor: '#6366f1',
        entries: [
            { name: '星光机厅区域', story: '告别闹钟与讲义的自由圣域，去机厅出勤或把心仪曲目推上鸟加。' },
            { name: '时砂回响区域', story: '沙漏悄然翻转，在晚风中清点最后一项待交清单，静待明日启程。' },
            { name: '云端漫游区域', story: '今日零排课！把大脑切到待机模式，去食堂吃顿好的再回寝补觉。' },
            { name: '霓虹休整区域', story: '没有早八也没有点名，整片银河都在为你提供合法摸鱼结界。' },
        ],
    },
    chill: {
        tierLabel: 'CRUISE · 轻松顺风',
        badgeColor: '#10b981',
        entries: [
            { name: '林荫微风区域', story: '树影婆娑的小径藏着难得的喘息，午后阳光正好用来补齐灵光。' },
            { name: '晴空漂浮区域', story: '寥寥几节课像轻柔的 8 级绿谱，闭眼也能顺风巡航到放学。' },
            { name: '落日加速区域', story: '最后一声下课钟即将敲响，全速冲向通往自由时光的彩虹传送门！' },
            { name: '香草咖啡区域', story: '节奏舒缓的一天，顺手签完到就能提前解锁半日自由探索权。' },
        ],
    },
    dawn: {
        tierLabel: 'DAWN · 早八远征',
        badgeColor: '#f59e0b',
        entries: [
            { name: '拂晓觉醒区域', story: '第一声早八铃声撕裂睡梦迷雾，穿越军工路晨光，启程今日远征。' },
            { name: '晨雾急行区域', story: '离上课还剩六分钟！踩着共享单车在晨雾中划出残影冲进一教。' },
            { name: '朝露破晓区域', story: '手握冰美式迎战八点整的公式洪流，只要撑过前两节就是胜利。' },
            { name: '日出长廊区域', story: '晨光洒满教学楼走廊，早起的人类将率先收获全勤祝福。' },
        ],
    },
    tech: {
        tierLabel: 'OVERCLOCK · 高难共振',
        badgeColor: '#0ea5e9',
        entries: [
            { name: '脉冲共振区域', story: '实验台示波器跳出绿色波形，在公式与代码的共振间校准节奏。' },
            { name: '矩阵深潜区域', story: '高定数专业课接连登场，大脑超频运转，每一行笔记都是连击。' },
            { name: '电路星海区域', story: '逻辑门与微积分交织成发光星轨，稳住心态就能打出高达成率。' },
            { name: '量子校验区域', story: '硬核实验与理论双线并行，在报错与推导之间寻觅通关正解。' },
        ],
    },
    boss: {
        tierLabel: 'EXTREME · 满课决战',
        badgeColor: '#e11d48',
        entries: [
            { name: '苍穹分水区域', story: '一周海拔最高的满课山脊——跨过测验与作业双子关，前方即是顺风。' },
            { name: '月面课题特区', story: '红色警报拉响！高强度排课叠加 DDL 课题曲，全神贯注冲破封锁。' },
            { name: '雷霆回廊区域', story: '从早八一路鏖战至暮色，每一节都是 14+ 白谱般的体力与脑力大考。' },
            { name: '星陨终焉区域', story: '测验、作业与满课三重叠浪，但只要完走 GOAL 就能捧走今日大奖！' },
        ],
    },
    exam: {
        tierLabel: 'FINAL · 期末决战',
        badgeColor: '#dc2626',
        entries: [
            { name: '终焉考场特区', story: '决战铃声即将敲响！核对证件与文具，带着整个学期的积累正面迎击期末魔王。' },
            { name: '红月试炼圣殿', story: '静谧考场暗流涌动，每一道大题都是高难魔王段——稳住心态，守住 LIFE 直达完走！' },
            { name: '星穹终章回廊', story: '笔尖划过答题卡的沙沙声化作最终节拍，全力以赴把这门课漂亮收官。' },
            { name: '破界考务要塞', story: '没有退路的期末正面战场！把背熟的公式与思路全部倾泻在试卷之上。' },
            { name: '极光封卷区域', story: '交卷铃响之前绝不松懈——稳扎稳打拿满每一分，走出考场就是自由晴空！' },
        ],
    },
};

// 16 大课程类型专属称号/奖励池（覆盖 rating.js 全部学科图标，绝不串台）
export const SUBJECT_REWARD_POOLS = {
    math: [
        { kind: '数学称号', name: '高数听懂了但没完全懂', color: '#3b82f6' },
        { kind: '数学道具', name: '洛必达法则万能通行证', color: '#6366f1' },
        { kind: '数学徽章', name: '泰勒展开前五项记忆体', color: '#2563eb' },
        { kind: '数学称号', name: '特征值手算不出错星人', color: '#7c3aed' },
    ],
    optic: [
        { kind: '光电称号', name: '光路调直一次成型大师', color: '#38bdf8' },
        { kind: '光电道具', name: '迈克尔逊干涉条纹计数器', color: '#6366f1' },
        { kind: '光电徽章', name: '激光安全护目镜（虹光）', color: '#ec4899' },
        { kind: '光电称号', name: '军工路光电之光', color: '#0ea5e9' },
    ],
    physics: [
        { kind: '物理称号', name: '薛定谔的签到成功', color: '#8b5cf6' },
        { kind: '物理道具', name: '麦克斯韦方程组护身符', color: '#7c3aed' },
        { kind: '物理徽章', name: '理想气体无摩擦结界', color: '#6366f1' },
        { kind: '物理称号', name: '大物公式推导幸存者', color: '#a855f7' },
    ],
    ee: [
        { kind: '电工称号', name: '基尔霍夫定律虔诚信徒', color: '#06b6d4' },
        { kind: '电工伙伴', name: '冒烟的三极管（Lv.9）', color: '#0ea5e9' },
        { kind: '电工徽章', name: '电阻色环盲猜一次中', color: '#14b8a6' },
        { kind: '电工称号', name: '示波器稳锁波形专家', color: '#0284c7' },
    ],
    cs: [
        { kind: '代码称号', name: '代码能跑千万别动', color: '#f43f5e' },
        { kind: '代码徽章', name: 'Ctrl+S 肌肉记忆大师', color: '#e11d48' },
        { kind: '代码道具', name: '0 Warning 0 Error 圣杯', color: '#fb7185' },
        { kind: '代码称号', name: '指针绝不越界守护者', color: '#be123c' },
    ],
    mech: [
        { kind: '机械称号', name: '三视图在脑内疯狂旋转', color: '#f59e0b' },
        { kind: '机械道具', name: 'A3 工程图不蹭黑护手', color: '#d97706' },
        { kind: '机械徽章', name: '公差配合零返工认证', color: '#ea580c' },
        { kind: '机械称号', name: 'CAD 图层强迫症宗师', color: '#b45309' },
    ],
    chem: [
        { kind: '化工称号', name: '滴定终点半滴精准控', color: '#14b8a6' },
        { kind: '化工道具', name: '元素周期表瞬时检索卡', color: '#0d9488' },
        { kind: '化工徽章', name: '有机合成路线图破译者', color: '#0f766e' },
        { kind: '化工称号', name: '反应方程式秒配平达人', color: '#06b6d4' },
    ],
    bio: [
        { kind: '生医称号', name: '显微镜调焦一秒清晰', color: '#16a34a' },
        { kind: '生医道具', name: '细胞切片高清透视镜', color: '#22c55e' },
        { kind: '生医徽章', name: '移液枪手稳如机器人', color: '#15803d' },
        { kind: '生医称号', name: '分子代谢通路全图鉴', color: '#10b981' },
    ],
    econ: [
        { kind: '经管称号', name: '借贷必相等平衡大师', color: '#d97706' },
        { kind: '经管道具', name: '供需曲线一眼看穿镜', color: '#b45309' },
        { kind: '经管徽章', name: '资产负债表一秒配平', color: '#f59e0b' },
        { kind: '经管称号', name: '宏观微观双修观察员', color: '#ca8a04' },
    ],
    eng: [
        { kind: '外语称号', name: '听力走神也能蒙对选项', color: '#db2777' },
        { kind: '外语道具', name: '万能高级作文模板卷轴', color: '#ec4899' },
        { kind: '外语徽章', name: '长难句一眼断句达人', color: '#f472b6' },
        { kind: '外语称号', name: '早读单词记忆不衰减态', color: '#be185d' },
    ],
    intro: [
        { kind: '导论称号', name: '工程思维觉醒初学者', color: '#0284c7' },
        { kind: '导论道具', name: '小组展示 PPT 救场神器', color: '#0ea5e9' },
        { kind: '导论徽章', name: '跨学科灵感连接者', color: '#10b981' },
        { kind: '导论称号', name: '从入门到热爱领航员', color: '#0369a1' },
    ],
    politics: [
        { kind: '思政称号', name: '辩证看待早八与睡眠', color: '#be123c' },
        { kind: '思政道具', name: '读后感三千字文思泉涌笔', color: '#e11d48' },
        { kind: '思政徽章', name: '课堂讨论金句输出机', color: '#f43f5e' },
        { kind: '思政称号', name: '知行合一新青年认证', color: '#9f1239' },
    ],
    art: [
        { kind: '美育称号', name: '审美雷达全功率开启', color: '#c026d3' },
        { kind: '美育道具', name: '灵感迸发调色盘（霓虹）', color: '#d946ef' },
        { kind: '美育徽章', name: '大礼堂前排赏析 VIP', color: '#a21caf' },
        { kind: '美育称号', name: '氛围感构图野生艺术家', color: '#9333ea' },
    ],
    pe: [
        { kind: '体育称号', name: '体测千米配速稳如钟', color: '#06b6d4' },
        { kind: '体育道具', name: '次日肌肉不酸痛护腿', color: '#0891b2' },
        { kind: '体育徽章', name: '体育馆抢场全胜战神', color: '#0ea5e9' },
        { kind: '体育称号', name: '阳光长跑免补跑王者', color: '#10b981' },
    ],
    lab: [
        { kind: '实验称号', name: '实验数据凑平大师', color: '#14b8a6' },
        { kind: '实验道具', name: '误差分析万能解释模板', color: '#0d9488' },
        { kind: '实验徽章', name: '预习报告字迹工整标兵', color: '#10b981' },
        { kind: '实验称号', name: '仪器一次开机零故障', color: '#059669' },
    ],
    general: [
        { kind: '通识称号', name: 'PPT 拍照收藏家', color: '#6366f1' },
        { kind: '通识道具', name: '课堂笔记全页高光笔', color: '#4f46e5' },
        { kind: '通识徽章', name: '博雅通识跨界探索者', color: '#8b5cf6' },
        { kind: '通识称号', name: '顺风听课灵光频现态', color: '#7c3aed' },
    ],
};

// 全学科通用校园日常池（作为每周混池补充，不含特定学科梗）
export const ABSTRACT_REWARD_POOL = [
    { kind: '神秘道具', name: 'ddl前3分钟提交护符', color: '#f59e0b' },
    { kind: '神秘Buff', name: '食堂二楼不排队幻觉', color: '#22c55e' },
    { kind: '神秘道具', name: '一网畅学转圈护身符', color: '#60a5fa' },
    { kind: '抽象伙伴', name: '一网畅学加载圈（Lv.99）', color: '#f43f5e' },
    { kind: '抽象徽章', name: '作业已交 · 假装无事发生', color: '#fb7185' },
    { kind: '神秘Buff', name: '晚上九点刚好赶上外卖', color: '#d946ef' },
    { kind: '神秘道具', name: '选择题蒙对概率+0.1%', color: '#60a5fa' },
    { kind: '抽象称号', name: '交卷那一刻突然会做了', color: '#a855f7' },
    { kind: '神秘Buff', name: '周五下午瞬间瞬移回寝', color: '#22c55e' },
    { kind: '抽象称号', name: '笔记抄满但只看第一页', color: '#0ea5e9' },
    { kind: '抽象伙伴', name: '共享单车早八冲刺兽', color: '#10b981' },
    { kind: '神秘Buff', name: '一教电梯秒到免等待', color: '#ec4899' },
];

const PHASE_REWARD_POOLS = {
    // 1~4 周：开学试跑期
    early: [
        { kind: '周限定称号', name: '开学立誓绝不翘课人', color: '#10b981' },
        { kind: '周限定道具', name: '崭新教材开封结界', color: '#0ea5e9' },
        { kind: '周限定称号', name: '选课捡漏天选之子', color: '#6366f1' },
        { kind: '周限定徽章', name: '军工路早八破冰先锋', color: '#f59e0b' },
        { kind: '周限定伙伴', name: '满电状态的开学精魂', color: '#ec4899' },
        { kind: '周限定Buff', name: '第一排黄金视野加持', color: '#8b5cf6' },
    ],
    // 5~11 周：期中激战期
    mid: [
        { kind: '周限定称号', name: '期中周灵魂出窍大师', color: '#ec4899' },
        { kind: '周限定道具', name: 'DDL 前 59 秒压哨券', color: '#f43f5e' },
        { kind: '周限定伙伴', name: '冰美式超频小精灵', color: '#0ea5e9' },
        { kind: '周限定徽章', name: '期中小测稳过护心镜', color: '#f59e0b' },
        { kind: '周限定称号', name: '半程存活 · 理智尚存', color: '#8b5cf6' },
        { kind: '周限定Buff', name: '随堂点名完美隐身衣', color: '#14b8a6' },
    ],
    // 12~15 周：冲刺攻坚期
    late: [
        { kind: '周限定称号', name: '结课论文连夜爆肝王', color: '#e11d48' },
        { kind: '周限定道具', name: '大作业答辩不卡壳麦', color: '#6366f1' },
        { kind: '周限定徽章', name: '实验报告连夜凑平宗师', color: '#14b8a6' },
        { kind: '周限定称号', name: 'Git Force Push 勇者', color: '#f59e0b' },
        { kind: '周限定伙伴', name: '满绩祈愿晴天娃娃', color: '#ec4899' },
        { kind: '周限定Buff', name: '小组作业全员不摸鱼光环', color: '#10b981' },
    ],
    // 16~20 周：期末决战周
    final: [
        { kind: '期末限定称号', name: '图书馆通宵守望者', color: '#9333ea' },
        { kind: '期末限定道具', name: '画重点全中预言水晶', color: '#ec4899' },
        { kind: '期末限定称号', name: '考场灵光一现 SSS+', color: '#f59e0b' },
        { kind: '期末限定徽章', name: '高数公式瞬时记忆芯片', color: '#0ea5e9' },
        { kind: '期末限定伙伴', name: '不挂科锦鲤（Lv.MAX）', color: '#e11d48' },
        { kind: '期末限定Buff', name: '考完最后一门瞬间起飞', color: '#10b981' },
    ],
};

const AREA_GOAL_REWARD_POOL = [
    { kind: '抽象名牌', name: '早八没睡着奇迹', color: '#6366f1' },
    { kind: '抽象称号', name: '电阻色环盲猜王', color: '#10b981' },
    { kind: '抽象名牌', name: '满课居然还活着', color: '#ec4899' },
    { kind: '抽象称号', name: '疯狂星期四出勤人', color: '#818cf8' },
    { kind: '抽象名牌', name: '合法躺平许可证', color: '#ec4899' },
    { kind: '抽象称号', name: '周末加练卷王认证', color: '#0ea5e9' },
    { kind: '抽象称号', name: '晚自习孤勇者', color: '#a855f7' },
    { kind: '抽象名牌', name: '军工路全勤霓虹牌', color: '#f59e0b' },
    { kind: '抽象称号', name: '今日份大脑未宕机', color: '#14b8a6' },
    { kind: '抽象名牌', name: '高定数轨道制霸', color: '#9333ea' },
    { kind: '抽象称号', name: '一教到计算中心飞毛腿', color: '#0ea5e9' },
    { kind: '抽象名牌', name: '顺风巡航零迟到', color: '#22c55e' },
    { kind: '抽象称号', name: '课题曲连斩清道夫', color: '#e11d48' },
    { kind: '抽象名牌', name: '本区域已完走 · 撒花', color: '#d946ef' },
    { kind: '抽象称号', name: '食堂干饭速度全校前 1%', color: '#f59e0b' },
    { kind: '抽象名牌', name: '无痛通关打卡达人', color: '#6366f1' },
    { kind: '抽象称号', name: '熬过今天就是胜利', color: '#f43f5e' },
    { kind: '抽象名牌', name: '星光跑图全清印章', color: '#8b5cf6' },
];

export function getWeekPhaseInfo(weekNum) {
    const w = Number(weekNum) || 0;
    if (w <= 0) return { key: 'mid', label: '全学期混池' };
    if (w <= 4) return { key: 'early', label: '开学试跑池' };
    if (w <= 11) return { key: 'mid', label: '期中激战池' };
    if (w <= 15) return { key: 'late', label: '冲刺攻坚池' };
    return { key: 'final', label: '期末决战池' };
}

function hashStr(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
}

/**
 * 每周根据「课程学科专属池 + 学期阶段池 + 通用校园池」抽取不串台、按周轮换的称号/奖励
 */
export function pickRewardForCourse(courseName, id, weekNum = 0, usedNames = null, subjectKey = 'general') {
    const phase = getWeekPhaseInfo(weekNum);
    const subjPool = SUBJECT_REWARD_POOLS[subjectKey] || SUBJECT_REWARD_POOLS.general;
    const phasePool = PHASE_REWARD_POOLS[phase.key] || [];
    // 优先保证高比例命中本学科专属称号，同时随周次轮换混入阶段限定池与通用校园池
    const combined = [...subjPool, ...subjPool, ...phasePool, ...ABSTRACT_REWARD_POOL];
    const startIdx = hashStr(`W${weekNum}|${subjectKey}|${courseName || ''}|${id || ''}`) % combined.length;
    for (let step = 0; step < combined.length; step++) {
        const cand = combined[(startIdx + step) % combined.length];
        if (!usedNames || !usedNames.has(cand.name)) {
            if (usedNames) usedNames.add(cand.name);
            return cand;
        }
    }
    return subjPool[0];
}

/**
 * 每周根据「周次 + 星期 + 难度档位」从区域 GOAL 池抽取不同的周度完走名牌/称号
 */
export function pickAreaGoalReward(weekNum, weekday, archetype) {
    const phase = getWeekPhaseInfo(weekNum);
    const phasePool = PHASE_REWARD_POOLS[phase.key] || [];
    const pool = [...AREA_GOAL_REWARD_POOL, ...phasePool];
    const idx = hashStr(`GOAL|W${weekNum}|D${weekday}|${archetype || ''}`) % pool.length;
    return pool[idx];
}

export function evaluateDayProfile(courses) {
    const list = courses || [];
    const count = list.length;
    if (count === 0) return { archetype: 'rest', intensity: 0, avgLv: 0, hardCnt: 0, chCnt: 0, hasEarly8: false, examCnt: 0 };

    const avgLv = list.reduce((s, c) => s + (Number(c.level) || 10), 0) / count;
    const hardCnt = list.filter(c => Number(c.level) >= 13.5).length;
    const chCnt = list.filter(c => c.challengeType === 'quiz' || c.challengeType === 'hw').length;
    const examCnt = list.filter(c => Boolean(c.isBoss || c.isExam)).length;
    const hasEarly8 = list.some(c => /^08:/.test(c.time || ''));

    const intensity = Math.round((count * 1.4 + hardCnt * 2.1 + chCnt * 2.4 + examCnt * 5.0 + (hasEarly8 ? 1.1 : 0)) * 10) / 10;

    let archetype = 'chill';
    if (examCnt > 0) {
        // 只要当天有真实期末考试，绝不判为轻松顺风，直接进入期末决战区域
        archetype = 'exam';
    } else if (count >= 4 && (chCnt >= 2 || hardCnt >= 2 || intensity >= 12.5)) {
        archetype = 'boss';
    } else if (hardCnt >= 2 || (avgLv >= 13.0 && count >= 3) || (hardCnt >= 1 && avgLv >= 13.2)) {
        archetype = 'tech';
    } else if (hasEarly8 && (count >= 3 || chCnt >= 1)) {
        archetype = 'dawn';
    } else {
        archetype = 'chill';
    }

    return { archetype, intensity, avgLv: Math.round(avgLv * 10) / 10, hardCnt, chCnt, hasEarly8, examCnt };
}

export function parseMin(hhmm) {
    const [h, m] = String(hhmm || '00:00').split(':').map(Number);
    return (h || 0) * 60 + (m || 0);
}

export function getLiveTimeInfo() {
    const now = new Date();
    const jsDay = now.getDay();
    return { dayIdx: jsDay === 0 ? 6 : jsDay - 1, nowMin: now.getHours() * 60 + now.getMinutes() };
}

function toMonday(date) {
    const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
    const day = d.getDay();
    const diff = day === 0 ? -6 : 1 - day;
    d.setDate(d.getDate() + diff);
    return d;
}

function formatYmd(date) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, '0');
    const d = String(date.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
}

function formatMd(date) {
    return `${date.getMonth() + 1}/${date.getDate()}`;
}

/**
 * 推算上理工当前学期的默认第 1 周周一日期：
 * - 秋季学期（xqm='3'，或 8~1 月）：9 月第 1 个周一（20 周内结束）
 * - 春季学期（xqm='12'，或 2~6 月）：2 月 24 日所在周一（20 周内结束）
 * - 夏季短学期（xqm='16'，或 7 月）：7 月第 1 个周一（短学期 4~6 周）
 */
export function getDefaultTermStartDate(xqm = '') {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1;
    const semCode = String(xqm || '').trim();

    if (semCode === '16' || (!semCode && m === 7)) {
        const jul1 = new Date(y, 6, 1);
        const offset = (8 - jul1.getDay()) % 7;
        return formatYmd(new Date(y, 6, 1 + offset));
    }
    if (semCode === '3' || (!semCode && (m >= 8 || m === 1))) {
        const termYear = m >= 8 ? y : y - 1;
        const sep1 = new Date(termYear, 8, 1);
        // 9 月第 1 个周一：若 9/1 是周一则为 9/1，周二则顺延至 9/7，周日则为 9/2
        const offset = (8 - sep1.getDay()) % 7;
        return formatYmd(new Date(termYear, 8, 1 + offset));
    }
    const base = new Date(y, 1, 24); // 春季学期：2 月 24 日所在周一
    return formatYmd(toMonday(base));
}

export function getEffectiveTermStart(termStartDate, xqm = '') {
    if (termStartDate && /^\d{4}-\d{2}-\d{2}$/.test(termStartDate)) {
        const [y, m, d] = termStartDate.split('-').map(Number);
        return toMonday(new Date(y, m - 1, d));
    }
    const def = getDefaultTermStartDate(xqm);
    const [y, m, d] = def.split('-').map(Number);
    return new Date(y, m - 1, d);
}

/**
 * 获取当前学期的总教学周上限（正常春/秋学期固定 20 周，夏季短学期为 6 周）
 */
export function getMaxWeeksForTerm(report) {
    const xqm = String(report?.timetable?.xqm || report?.exams?.xqm || '').trim();
    if (xqm === '16') return 6;
    return 20;
}

/**
 * 根据开学第 1 周周一计算今天处于第几教学周（常规 1..20，夏季短学期 1..6）
 */
export function getCurrentTeachingWeek(termStartDate, xqm = '') {
    const maxW = String(xqm || '').trim() === '16' ? 6 : 20;
    const start = getEffectiveTermStart(termStartDate, xqm);
    const todayMon = toMonday(new Date());
    const diffDays = Math.round((todayMon.getTime() - start.getTime()) / 86400000);
    const w = Math.floor(diffDays / 7) + 1;
    return Math.max(1, Math.min(maxW, w));
}

/**
 * 反推：若将 weekNum 设为「本周」，则第 1 周周一应是哪一天
 */
export function calcTermStartForWeek(weekNum, maxWeeks = 20) {
    const cap = Math.max(1, Number(maxWeeks) || 20);
    const w = Math.max(1, Math.min(cap, Number(weekNum) || 1));
    const todayMon = toMonday(new Date());
    todayMon.setDate(todayMon.getDate() - (w - 1) * 7);
    return formatYmd(todayMon);
}

/**
 * 期末魔王曲基础血量上限（按课程定数分级）
 */
export function getBossLifeByLevel(level) {
    const lv = Number(level) || 10;
    if (lv >= 14.0) return 50;
    if (lv >= 13.0) return 80;
    if (lv >= 11.5) return 100;
    return 150;
}

/**
 * 综合计算期末魔王曲真实 LIFE：
 * 1) 考前：基础上限 - 一网畅学缺交作业/迟交/缺考测验/缺勤扣血（保底 LIFE 1 极限一血入场）
 * 2) 考后：匹配教务本学期真实成绩自动结算扣血（及格保底 1 血自动 CLEAR，不及格 LIFE 归零 FAILED）
 */
export function computeBossLifeProfile(level, tron, gradeRec) {
    const maxLife = getBossLifeByLevel(level);
    const logs = [];
    let prePenalty = 0;

    if (tron) {
        const hwMissed = Number(tron.homework?.missed || 0);
        const hwLate = Number(tron.homework?.late || 0);
        const hwTotal = Number(tron.homework?.total || 0);
        const exPending = tron.exams ? Math.max(0, Number(tron.exams.total || 0) - Number(tron.exams.submitted || 0)) : 0;
        const attMissed = tron.attendance
            ? Math.max(0, Number(tron.attendance.missed ?? ((tron.attendance.total || 0) - (tron.attendance.attended || 0))))
            : Math.max(0, Number(tron.absent || 0));

        if (hwMissed > 0) {
            const dmg = hwMissed * 15;
            prePenalty += dmg;
            logs.push({ tone: 'bad', text: `📝 漏交 ${hwMissed} 份作业 -${dmg}` });
        }
        if (hwLate > 0) {
            const dmg = hwLate * 5;
            prePenalty += dmg;
            logs.push({ tone: 'warn', text: `⏰ 迟交 ${hwLate} 份作业 -${dmg}` });
        }
        if (exPending > 0) {
            const dmg = exPending * 20;
            prePenalty += dmg;
            logs.push({ tone: 'bad', text: `🧪 缺考 ${exPending} 场测验 -${dmg}` });
        }
        if (attMissed > 0) {
            const dmg = attMissed * 15;
            prePenalty += dmg;
            logs.push({ tone: 'bad', text: `🚫 缺勤 ${attMissed} 次 -${dmg}` });
        }
        if (prePenalty === 0) {
            if (hwTotal > 0 && tron.homework?.allSubmitted) {
                logs.push({ tone: 'good', text: `✨ 平时作业全交 (${tron.homework.hwSyncBadge || 'SYNC'}) · 满血入场` });
            } else if (tron.fullAttendance) {
                logs.push({ tone: 'good', text: '✨ 平时全勤 · 满血入场' });
            } else {
                logs.push({ tone: 'good', text: '🛡 平时无扣血记录 · 满血入场' });
            }
        }
    } else {
        logs.push({ tone: 'neutral', text: '🛡 暂无平时扣分记录 · 满血入场' });
    }

    const entryLife = Math.max(1, maxLife - prePenalty);
    let initialLife = entryLife;
    let settled = false;
    let bossResult = 'pending'; // 'pending' | 'clear' | 'failed'
    let gradeText = '';

    if (gradeRec && hasValidScore(gradeRec)) {
        const scoreVal = getCourseScoreValue(gradeRec);
        const gpa = Number(gradeRec.gpa || 0);
        gradeText = String(gradeRec.score || gradeRec.percentScore || '').trim();
        if (scoreVal > 0 || gpa > 0 || gradeText === '0' || gradeText === '不及格') {
            settled = true;
            const passed = gpa > 0 || scoreVal >= 60;
            if (!passed) {
                initialLife = 0;
                bossResult = 'failed';
                logs.push({ tone: 'bad', text: `💥 教务已出分 ${gradeText || scoreVal}（未及格）· LIFE 归零` });
            } else {
                const effScore = Math.max(0, Math.min(100, scoreVal || 80));
                const examDmg = Math.max(0, Math.round(100 - effScore));
                initialLife = Math.max(1, entryLife - examDmg);
                bossResult = 'clear';
                logs.push({ tone: 'good', text: `🎯 教务已出分 ${gradeText || effScore}（-${examDmg}）→ 剩 ${initialLife}/${maxLife}` });
            }
        }
    }

    return {
        bossMaxLife: maxLife,
        bossEntryLife: entryLife,
        bossInitialLife: initialLife,
        bossSettled: settled,
        bossResult,
        bossGradeText: gradeText,
        bossLifeLogs: logs,
    };
}

/**
 * 将 ISO/YYYY-MM-DD 日期字符串换算为教学周次（常规 1..20，短学期 1..6）、星期（1..7）与 MM/DD 标签
 */
export function dateToTeachingWeek(isoStr, termStartDate, xqm = '') {
    if (!isoStr) return null;
    let d;
    if (/^\d{4}-\d{2}-\d{2}$/.test(String(isoStr).trim())) {
        const [y, m, day] = String(isoStr).trim().split('-').map(Number);
        d = new Date(y, m - 1, day);
    } else {
        const ms = Date.parse(isoStr);
        if (!Number.isFinite(ms)) return null;
        d = new Date(ms);
    }
    const start = getEffectiveTermStart(termStartDate, xqm);
    const localDay = new Date(d.getFullYear(), d.getMonth(), d.getDate());
    const diffDays = Math.floor((localDay.getTime() - start.getTime()) / 86400000);
    const week = Math.floor(diffDays / 7) + 1;
    const jsDay = localDay.getDay();
    const weekday = jsDay === 0 ? 7 : jsDay; // 1=周一 .. 7=周日
    return {
        week,
        weekday,
        md: formatMd(localDay),
    };
}

/**
 * 获取指定教学周的 7 天日期标签（MM/DD）及起止区间（常规 20 周 / 短学期 6 周内结束）
 */
export function getWeekDateInfo(termStartDate, weekNum, xqm = '') {
    const maxW = String(xqm || '').trim() === '16' ? 6 : 20;
    const w = Math.max(1, Math.min(maxW, Number(weekNum) || 1));
    const start = getEffectiveTermStart(termStartDate, xqm);
    const mon = new Date(start.getFullYear(), start.getMonth(), start.getDate() + (w - 1) * 7);
    const dayLabels = [];
    for (let i = 0; i < 7; i++) {
        const cur = new Date(mon.getFullYear(), mon.getMonth(), mon.getDate() + i);
        dayLabels.push(formatMd(cur));
    }
    return {
        dayLabels,
        rangeText: `${dayLabels[0]}~${dayLabels[6]}`,
    };
}

function formatMinLabel(min) {
    const h = Math.floor(min / 60);
    const m = min % 60;
    return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

const TRACK_SEG_PALETTES = {
    boss: ['#e11d48', '#7e22ce'],
    quiz: ['#e11d48', '#be123c'],
    hw: ['#db2777', '#c026d3'],
    clear: ['#047857', '#0284c7', '#0f766e'],
    normal: ['#4f46e5', '#0ea5e9', '#8b5cf6', '#0d9488'],
};

/**
 * 将当天课程/考试按真实时钟映射到 START -> GOAL 轨道
 * 返回轨道时间范围（首尾自动留白避免贴边）、刻度、各节点防撞色时段与防重叠位置、以及当前时间进度百分比
 */
export function computeDayTrackLayout(courses, dayIndex, weekRelation = 'current') {
    const list = Array.isArray(courses) ? courses : [];
    const { dayIdx, nowMin } = getLiveTimeInfo();

    const parsed = list.map((c) => {
        const [sStr, eStr] = String(c.time || '08:00-09:35').split('-');
        const s = parseMin(sStr);
        const e = Math.max(s + 30, parseMin(eStr || sStr));
        return { s, e, mid: (s + e) / 2, course: c };
    });

    const minS = parsed.length ? Math.min(...parsed.map(p => p.s)) : 8 * 60;
    const maxE = parsed.length ? Math.max(...parsed.map(p => p.e)) : 17 * 60;

    // 首尾留白：默认 07:00 起（早八 08:00 不会贴死左端），末尾至少留出 45~60 分钟余量，确保任何时段都不贴 0% 或 100%
    const startMin = minS < 8 * 60
        ? Math.max(5 * 60, Math.floor((minS - 45) / 60) * 60)
        : 7 * 60;
    const hasEvening = maxE > 17 * 60 + 30;
    const endMin = hasEvening
        ? Math.max(22 * 60, Math.min(24 * 60, Math.ceil((maxE + 45) / 60) * 60))
        : Math.max(19 * 60, Math.min(24 * 60, Math.ceil((maxE + 45) / 60) * 60));
    const span = Math.max(60, endMin - startMin);
    const toPct = (m) => Math.max(0, Math.min(100, ((m - startMin) / span) * 100));

    // 生成居中对齐的整点时间刻度（落在轨道内侧，避免首尾拥挤）
    const stepHours = (endMin - startMin) > 12 * 60 ? 3 : 2;
    const firstTick = startMin + 60;
    const lastTick = endMin - 60;
    const ticks = [];
    for (let m = firstTick; m <= lastTick; m += stepHours * 60) {
        ticks.push({
            min: m,
            label: formatMinLabel(m),
            pct: toPct(m),
        });
    }

    // 计算每个节点的真实时间位置，并按时间序做防重叠（保证未排序输入与 390px 手机端 36px 方块均不互相遮挡）
    const n = parsed.length;
    const minEdge = 7;
    const maxEdge = 93;
    const minGap = n > 1 ? Math.min(13, (maxEdge - minEdge) / (n - 1)) : 0;

    const order = parsed.map((_, idx) => idx).sort((a, b) => (parsed[a].mid - parsed[b].mid) || (parsed[a].s - parsed[b].s) || (a - b));
    const sortedAdj = order.map(idx => Math.max(minEdge, Math.min(maxEdge, toPct(parsed[idx].mid))));
    for (let i = 1; i < n; i++) {
        if (sortedAdj[i] - sortedAdj[i - 1] < minGap) {
            sortedAdj[i] = sortedAdj[i - 1] + minGap;
        }
    }
    if (n > 0 && sortedAdj[n - 1] > maxEdge) {
        const overflow = sortedAdj[n - 1] - maxEdge;
        for (let i = 0; i < n; i++) sortedAdj[i] -= overflow;
        for (let i = n - 2; i >= 0; i--) {
            if (sortedAdj[i + 1] - sortedAdj[i] < minGap) {
                sortedAdj[i] = sortedAdj[i + 1] - minGap;
            }
        }
        if (sortedAdj[0] < minEdge) {
            for (let i = 0; i < n; i++) {
                sortedAdj[i] = n > 1
                    ? minEdge + ((maxEdge - minEdge) * i) / (n - 1)
                    : 50;
            }
        }
    }
    const adjusted = new Array(n);
    for (let i = 0; i < n; i++) {
        adjusted[order[i]] = sortedAdj[i];
    }

    // 为每门课分配高审美设计纯色，确保相邻时段自动切换颜色不粘连，同时标记重叠通道
    let prevColor = '';
    let prevEndMin = -1;
    let prevLane = 0;
    const paletteCounters = { boss: 0, quiz: 0, hw: 0, clear: 0, normal: 0 };
    const nodes = parsed.map((p, i) => {
        const c = p.course;
        const kind = c.isBoss
            ? 'boss'
            : c.status === 'clear'
                ? 'clear'
                : c.challengeType === 'quiz'
                    ? 'quiz'
                    : c.challengeType === 'hw'
                        ? 'hw'
                        : 'normal';
        const pal = TRACK_SEG_PALETTES[kind];
        let segColor = pal[paletteCounters[kind] % pal.length];
        paletteCounters[kind] += 1;
        if (segColor === prevColor && pal.length > 1) {
            segColor = pal[paletteCounters[kind] % pal.length];
            paletteCounters[kind] += 1;
        }
        prevColor = segColor;

        const overlapsPrev = i > 0 && p.s < prevEndMin;
        const lane = overlapsPrev ? (prevLane === 0 ? 1 : 0) : 0;
        prevEndMin = Math.max(prevEndMin, p.e);
        prevLane = lane;

        const startPct = Math.max(2, Math.min(95.5, toPct(p.s)));
        const endPct = Math.min(98, Math.max(startPct + 1.8, toPct(p.e)));

        return {
            startMin: p.s,
            endMin: p.e,
            startLabel: formatMinLabel(p.s),
            endLabel: formatMinLabel(p.e),
            startPct,
            endPct,
            timePct: toPct(p.mid),
            nodePct: Math.max(minEdge, Math.min(maxEdge, adjusted[i])),
            segColor,
            overlapsPrev,
            lane,
        };
    });

    let progressPct = 0;
    if (n === 0) {
        progressPct = 0;
    } else if (weekRelation === 'past' || (weekRelation === 'current' && dayIndex < dayIdx)) {
        progressPct = 100;
    } else if (weekRelation === 'future' || (weekRelation === 'current' && dayIndex > dayIdx)) {
        progressPct = 0;
    } else {
        progressPct = toPct(nowMin);
    }

    return {
        startMin,
        endMin,
        startLabel: formatMinLabel(startMin),
        endLabel: formatMinLabel(endMin),
        ticks,
        nodes,
        progressPct,
    };
}

export function computeTrackProgressPct(courses, dayIndex, weekRelation = 'current') {
    return computeDayTrackLayout(courses, dayIndex, weekRelation).progressPct;
}

function normalizeName(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/（/g, '(')
        .replace(/）/g, ')')
        .replace(/【/g, '[')
        .replace(/】/g, ']')
        .replace(/Ⅰ/g, '1')
        .replace(/Ⅱ/g, '2')
        .replace(/Ⅲ/g, '3')
        .replace(/Ⅳ/g, '4')
        .replace(/\[[^\]]*\]/g, '')
        .replace(/\s+/g, '')
        .replace(/\((?:\d+组|双语|全英文|重修|实验班|卓越班|荣誉班|单班|合班)\)/g, '')
        .replace(/[_\-—·]/g, '')
        .trim();
}

function stripParens(name) {
    return normalizeName(name).replace(/\([^)]*\)/g, '').trim();
}

function isLabLike(name) {
    return /(实验|实训|实习|课程设计|综合设计|上机)/.test(String(name || ''));
}

function scoreTermHintMatch(termHint, targetXnm, targetXqm) {
    const hint = String(termHint || '').replace(/\s+/g, '');
    if (!hint) return 0;
    const xnm = String(targetXnm || '').trim();
    const xqm = String(targetXqm || '').trim();
    if (!xnm) return 0;

    let score = 0;
    const rangeMatch = hint.match(/(\d{4})[-~至/](\d{4})/);
    if (rangeMatch) {
        if (rangeMatch[1] === xnm) {
            score += 6;
        } else {
            return -8; // 明确属于不同学年（避免 2024-2025 误命中 xnm=2025）
        }
    } else if (/\d{4}/.test(hint)) {
        const years = hint.match(/\d{4}/g) || [];
        if (years.includes(xnm)) score += 4;
        else return -8;
    }

    const expectedSemNum = xqm === '3' ? '1' : xqm === '12' ? '2' : xqm === '16' ? '3' : '';
    if (expectedSemNum) {
        const semMatch = hint.match(/第([123])学期/) || hint.match(/\d{4}[-~]\d{4}[-_]?([123])/);
        if (semMatch) {
            score += semMatch[1] === expectedSemNum ? 5 : -8;
        } else if ((expectedSemNum === '1' && /秋/.test(hint)) || (expectedSemNum === '2' && /春/.test(hint)) || (expectedSemNum === '3' && /夏|短/.test(hint))) {
            score += 3;
        }
    }
    return score;
}

// 若用户缓存的是旧版成绩（尚未含 timetable 字段），提供含单双周/半学期差异的示例课表
export const SAMPLE_TIMETABLE_ITEMS = [
    { id: 'smp_m1', weekday: 1, slots: '1-2', weeks: '1-16周', courseName: '高等数学A(2)', room: '一教 304', credit: 5, examMethod: '考试', sampleChallenge: 'quiz', sampleText: '🧪 随堂小测（示例课题曲）' },
    { id: 'smp_m2', weekday: 1, slots: '3-4', weeks: '1-16周', courseName: '大学英语(4)', room: '综合楼 C201', credit: 3, examMethod: '考试' },
    { id: 'smp_m3', weekday: 1, slots: '5-6', weeks: '1-10周', courseName: '大学物理实验', room: '物理楼 412', credit: 1.5, examMethod: '考查' },
    { id: 'smp_m4', weekday: 1, slots: '7-8', weeks: '1-16周', courseName: '体育(羽毛球)', room: '体育馆 2F', credit: 1, examMethod: '考查' },
    { id: 'smp_t1', weekday: 2, slots: '3-4', weeks: '1-16周', courseName: '大学物理(2)', room: '一教 202', credit: 4, examMethod: '考试' },
    { id: 'smp_t2', weekday: 2, slots: '5-6', weeks: '1-16周', courseName: '模拟电子技术', room: '光电楼 305', credit: 4, examMethod: '考试', sampleChallenge: 'hw', sampleText: '📝 放大电路作业（示例课题曲）' },
    { id: 'smp_t3', weekday: 2, slots: '7-8', weeks: '1-16周(双)', courseName: 'C++ 程序设计上机', room: '计算中心 301', credit: 3, examMethod: '考试' },
    { id: 'smp_w1', weekday: 3, slots: '1-2', weeks: '1-16周', courseName: '电路原理', room: '光电楼 208', credit: 4, examMethod: '考试', sampleChallenge: 'hw', sampleText: '📝 相量法习题（示例课题曲）' },
    { id: 'smp_w2', weekday: 3, slots: '3-4', weeks: '1-16周', courseName: '线性代数', room: '一教 105', credit: 3, examMethod: '考试' },
    { id: 'smp_w3', weekday: 3, slots: '5-6', weeks: '1-16周', courseName: '数据结构与算法', room: '计算中心 502', credit: 4, examMethod: '考试', sampleChallenge: 'quiz', sampleText: '🧪 二叉树上机测验（示例课题曲）' },
    { id: 'smp_w4', weekday: 3, slots: '7-8', weeks: '1-16周(单)', courseName: '马克思主义基本原理', room: '一教 402', credit: 3, examMethod: '考查', sampleChallenge: 'hw', sampleText: '📝 读后感作业（示例课题曲）' },
    { id: 'smp_w5', weekday: 3, slots: '9-10', weeks: '9-16周', courseName: '创新工程实践', room: '工程中心 202', credit: 2, examMethod: '考查' },
    { id: 'smp_th1', weekday: 4, slots: '3-4', weeks: '1-16周', courseName: '概率论与数理统计', room: '一教 410', credit: 3, examMethod: '考试' },
    { id: 'smp_th2', weekday: 4, slots: '5-6', weeks: '1-14周', courseName: '工程图学', room: '机械楼 204', credit: 3, examMethod: '考试', sampleChallenge: 'hw', sampleText: '📝 A3 零件图作业（示例课题曲）' },
    { id: 'smp_f1', weekday: 5, slots: '1-2', weeks: '1-16周(单)', courseName: '工程制图 CAD', room: '机械楼 301', credit: 2.5, examMethod: '考试' },
    { id: 'smp_f2', weekday: 5, slots: '3-4', weeks: '1-16周', courseName: '高等数学A(2)', room: '一教 304', credit: 5, examMethod: '考试', sampleChallenge: 'quiz', sampleText: '🧪 积分章随堂测验（示例课题曲）' },
    { id: 'smp_f3', weekday: 5, slots: '5-6', weeks: '1-8周', courseName: '形势与政策', room: '综合楼 A102', credit: 0.5, examMethod: '考查' },
    { id: 'smp_s1', weekday: 6, slots: '3-4', weeks: '17-18周', courseName: '期末复习与答疑冲刺', room: '一教 101', credit: 0, examMethod: '考查', sampleChallenge: 'quiz', sampleText: '🧪 期末终极 BOSS 战' },
];

/**
 * 统计本学期每周的课程总数与教务处真实考试场次（正常学期固定 1~20 周，夏季短学期 1~6 周）
 */
export function getWeekSummaryList(report, timetableState) {
    const rawKb = report?.timetable?.items;
    const baseItems = Array.isArray(rawKb) && rawKb.length > 0 ? rawKb : SAMPLE_TIMETABLE_ITEMS;
    const examItems = Array.isArray(report?.exams?.items) ? report.exams.items : [];
    const deletedSet = new Set(timetableState?.deletedIds || []);
    const customCourses = Array.isArray(timetableState?.customCourses) ? timetableState.customCourses : [];
    const semXqm = String(report?.timetable?.xqm || report?.exams?.xqm || '').trim();
    const maxWeeks = getMaxWeeksForTerm(report);
    const currentWeek = Math.min(maxWeeks, getCurrentTeachingWeek(timetableState?.termStartDate, semXqm));

    const examCountByWeek = {};
    for (const ex of examItems) {
        if (deletedSet.has(ex.id)) continue;
        const info = dateToTeachingWeek(ex.dateStr, timetableState?.termStartDate, semXqm);
        if (info && info.week >= 1 && info.week <= maxWeeks) {
            examCountByWeek[info.week] = (examCountByWeek[info.week] || 0) + 1;
        }
    }

    return Array.from({ length: maxWeeks }, (_, i) => {
        const week = i + 1;
        const matchedBase = baseItems.filter(it => !deletedSet.has(it.id) && matchesWeek(it.weeks, week));
        const matchedCustom = customCourses.filter(c => !deletedSet.has(c.id) && matchesWeek(c.weeks, week));
        const examCount = examCountByWeek[week] || 0;
        return {
            week,
            count: matchedBase.length + matchedCustom.length + examCount,
            examCount,
            isCurrent: week === currentWeek,
            parity: week % 2 === 1 ? '单' : '双',
            isShortTerm: semXqm === '16',
        };
    });
}

/**
 * 将教务真实课表 + 一网畅学作业/测验 + 用户自由增删课程 + 真实时钟 合并为 7 日区域轨道数据
 */
export function buildWeeklyAreas(report, timetableState, storySeed = 0) {
    const rawKb = report?.timetable?.items;
    const isRealTimetable = Array.isArray(rawKb) && rawKb.length > 0;
    const baseItems = isRealTimetable ? rawKb : SAMPLE_TIMETABLE_ITEMS;

    const semXnm = String(report?.timetable?.xnm || report?.exams?.xnm || '').trim();
    const semXqm = String(report?.timetable?.xqm || report?.exams?.xqm || '').trim();
    const maxWeeks = getMaxWeeksForTerm(report);
    const currentWeek = Math.min(maxWeeks, getCurrentTeachingWeek(timetableState?.termStartDate, semXqm));
    const rawSel = timetableState?.selectedWeek;
    const effectiveWeek = (rawSel == null || Number(rawSel) < 0)
        ? currentWeek
        : Math.min(maxWeeks, Number(rawSel));
    const weekRelation = effectiveWeek === 0
        ? 'current'
        : effectiveWeek < currentWeek
            ? 'past'
            : effectiveWeek > currentWeek
                ? 'future'
                : 'current';
    const weekDateInfo = effectiveWeek > 0 ? getWeekDateInfo(timetableState?.termStartDate, effectiveWeek, semXqm) : null;
    const rawExams = Array.isArray(report?.exams?.items) ? report.exams.items : [];

    const deletedSet = new Set(timetableState?.deletedIds || []);
    const manualClearedSet = new Set(timetableState?.manualClearedIds || []);
    const customCourses = Array.isArray(timetableState?.customCourses) ? timetableState.customCourses : [];
    const tronCourses = Array.isArray(report?.attendance?.tronCourses) ? report.attendance.tronCourses : [];

    const matchTron = (courseName, targetXnm = semXnm, targetXqm = semXqm) => {
        const norm = normalizeName(courseName);
        if (!norm || !tronCourses.length) return null;
        const bare = stripParens(courseName);
        const labFlag = isLabLike(courseName);

        const rankCandidate = (t) => {
            const tNorm = normalizeName(t.courseName || t.normName);
            const tBare = stripParens(t.courseName || t.normName);
            const tLab = isLabLike(t.courseName || t.normName);
            let nameScore = 0;
            if (tNorm === norm) {
                nameScore = 100;
            } else if (bare.length >= 2 && tBare === bare && tLab === labFlag) {
                nameScore = 80;
            } else if (norm.length >= 2 && tNorm.length >= 2 && tLab === labFlag && (tNorm.includes(norm) || norm.includes(tNorm))) {
                const lenRatio = Math.min(norm.length, tNorm.length) / Math.max(norm.length, tNorm.length);
                nameScore = 40 + Math.round(lenRatio * 20);
            } else {
                return null;
            }
            const termScore = scoreTermHintMatch(t.termHint, targetXnm, targetXqm);
            const hasActivity = ((t.homework?.total || 0) > 0 || (t.exams?.total || 0) > 0 || (t.attendance?.total || 0) > 0) ? 2 : 0;
            return {
                course: t,
                score: nameScore + termScore * 5 + hasActivity,
                termScore,
                id: Number(t.courseId || 0),
            };
        };

        const ranked = tronCourses.map(rankCandidate).filter(Boolean);
        if (!ranked.length) return null;
        ranked.sort((a, b) => (b.score - a.score) || (b.termScore - a.termScore) || (b.id - a.id));
        return ranked[0].course;
    };

    // 仅在教务考试所属学期（避免误匹配往年同名课程）中查找已出分成绩，用于考后自动结算血量
    const examXnm = String(report?.exams?.xnm || '');
    const examXqm = String(report?.exams?.xqm || '');
    const examTermGrades = [];
    if (Array.isArray(report?.semesters)) {
        for (const sem of report.semesters) {
            for (const c of (sem.courses || [])) {
                if (!examXnm || (String(c.yearCode || '') === examXnm && (!examXqm || String(c.semesterCode || '') === examXqm))) {
                    examTermGrades.push(c);
                }
            }
        }
    }
    const matchExamGrade = (ex) => {
        if (!examTermGrades.length) return null;
        if (ex.courseId) {
            const byId = examTermGrades.find(g => String(g.courseId || '').trim() === String(ex.courseId).trim());
            if (byId) return byId;
        }
        const norm = normalizeName(ex.courseName);
        if (!norm) return null;
        return examTermGrades.find(g => normalizeName(g.courseName) === norm) || null;
    };

    const { dayIdx, nowMin } = getLiveTimeInfo();
    const usedByArch = {};
    const sceneCountByArch = {};

    const areas = DAY_META.map((dm, idx) => {
        const usedRewardNames = new Set();
        // 1) 来自教务/示例的课程
        const dayBase = baseItems
            .filter(it => Number(it.weekday) === dm.weekday && !deletedSet.has(it.id) && matchesWeek(it.weeks, effectiveWeek))
            .map(it => {
                const cObj = {
                    courseName: it.courseName,
                    credit: it.credit || 3,
                    examMethod: it.examMethod || '考试',
                };
                const { constant, diffMul, meta } = calcConstant(cObj);
                const tier = getTierByMultiplier(diffMul);
                const color = TIER_COLORS[tier] || '#7c3aed';
                const time = slotsToTimeRange(it.slots, report?.timetable?.sectionTimes || null);

                // 一网畅学作业/测验课题曲判定（支持按布置/截止日期精准映射到对应教学周）
                const tron = matchTron(it.courseName, semXnm, semXqm);
                let challengeType = 'none';
                let challengeText = '☕ 本周无作业无测验 · 顺风巡航';
                if (tron) {
                    const pendingExams = tron.exams ? Math.max(0, (tron.exams.total || 0) - (tron.exams.submitted || 0)) : 0;
                    const hwItems = Array.isArray(tron.homework?.items) ? tron.homework.items : [];
                    const quizItems = Array.isArray(tron.exams?.items) ? tron.exams.items : [];
                    let weekMatchedHw = [];
                    let weekMatchedQuiz = [];
                    if (hwItems.length > 0 && effectiveWeek > 0) {
                        weekMatchedHw = hwItems.map(h => {
                            const sInfo = dateToTeachingWeek(h.startAt, timetableState?.termStartDate, semXqm);
                            const eInfo = dateToTeachingWeek(h.endAt, timetableState?.termStartDate, semXqm);
                            const startW = sInfo?.week ?? eInfo?.week ?? null;
                            const endW = eInfo?.week ?? sInfo?.week ?? null;
                            return { ...h, sInfo, eInfo, startW, endW };
                        }).filter(h => {
                            if (h.startW == null && h.endW == null) return false;
                            const lo = Math.min(h.startW ?? h.endW, h.endW ?? h.startW);
                            const hi = Math.max(h.startW ?? h.endW, h.endW ?? h.startW);
                            return effectiveWeek >= lo && effectiveWeek <= hi;
                        });
                    }
                    if (quizItems.length > 0 && effectiveWeek > 0) {
                        weekMatchedQuiz = quizItems.map(q => {
                            const sInfo = dateToTeachingWeek(q.startAt, timetableState?.termStartDate, semXqm);
                            const eInfo = dateToTeachingWeek(q.endAt, timetableState?.termStartDate, semXqm);
                            const startW = sInfo?.week ?? eInfo?.week ?? null;
                            const endW = eInfo?.week ?? sInfo?.week ?? null;
                            return { ...q, sInfo, eInfo, startW, endW };
                        }).filter(q => {
                            if (q.startW == null && q.endW == null) return false;
                            const lo = Math.min(q.startW ?? q.endW, q.endW ?? q.startW);
                            const hi = Math.max(q.startW ?? q.endW, q.endW ?? q.startW);
                            return effectiveWeek >= lo && effectiveWeek <= hi;
                        });
                    }

                    if (weekMatchedQuiz.length > 0) {
                        const pendingQ = weekMatchedQuiz.filter(q => !q.submitted);
                        const pick = pendingQ[0] || weekMatchedQuiz[0];
                        const dueMd = pick.eInfo?.md ? `(${pick.eInfo.md})` : '';
                        challengeType = 'quiz';
                        challengeText = pendingQ.length > 0
                            ? `🧪 第${pick.endW ?? pick.startW}周${dueMd} · ${pick.title}${pendingQ.length > 1 ? ` 等${pendingQ.length}场待完成` : '（待完成）'}`
                            : `🧪 第${pick.endW ?? pick.startW}周${dueMd} · ${pick.title}（已完成）`;
                    } else if (weekMatchedHw.length > 0) {
                        const pendingList = weekMatchedHw.filter(h => !h.submitted);
                        const pick = pendingList[0] || weekMatchedHw[0];
                        const rangeTag = (pick.startW != null && pick.endW != null && pick.startW !== pick.endW)
                            ? `第${pick.startW}周布置→第${pick.endW}周截止`
                            : `第${pick.endW ?? pick.startW}周`;
                        const dueMd = pick.eInfo?.md ? `(${pick.eInfo.md})` : '';
                        challengeType = 'hw';
                        if (pendingList.length > 0) {
                            challengeText = `📝 ${rangeTag}${dueMd} · ${pick.title}${pendingList.length > 1 ? ` 等${pendingList.length}份待交` : '（待提交）'}`;
                        } else {
                            challengeText = `📝 ${rangeTag}${dueMd} · ${pick.title}（已交 SYNC）`;
                        }
                    } else if (quizItems.length === 0 && pendingExams > 0) {
                        challengeType = 'quiz';
                        challengeText = `🧪 一网畅学测验课题曲：${pendingExams} 场待完成`;
                    } else if (hwItems.length === 0) {
                        // 兼容旧缓存（尚无单条 items 日期时回退到课程总览）
                        const missedHw = tron.homework ? (tron.homework.missed || 0) : 0;
                        if (missedHw > 0) {
                            challengeType = 'hw';
                            challengeText = `📝 一网畅学作业课题曲：${missedHw} 份待提交`;
                        } else if (tron.homework?.allSubmitted && tron.homework.total > 0) {
                            challengeType = 'hw';
                            challengeText = `📝 一网畅学作业已全交（${tron.homework.hwSyncBadge || 'SYNC'}）`;
                        } else if (tron.exams?.total > 0) {
                            challengeType = 'quiz';
                            challengeText = `🧪 一网畅学测验已完成（${tron.exams.submitted}/${tron.exams.total}）`;
                        }
                    } else if (quizItems.length === 0 && tron.exams?.total > 0) {
                        challengeType = 'quiz';
                        challengeText = `🧪 一网畅学测验已完成（${tron.exams.submitted}/${tron.exams.total}）`;
                    }
                } else if (it.sampleChallenge) {
                    challengeType = it.sampleChallenge;
                    challengeText = it.sampleText || (challengeType === 'quiz' ? '🧪 随堂测验课题曲' : '📝 作业课题曲');
                }

                const reward = pickRewardForCourse(
                    it.courseName,
                    it.id,
                    effectiveWeek,
                    usedRewardNames,
                    meta?.isLab ? 'lab' : (meta?.icon || 'general')
                );

                return {
                    id: it.id,
                    slot: it.slots || '1-2',
                    time,
                    name: it.courseName,
                    room: it.room || '待定教室',
                    teacher: it.teacher || '',
                    weeks: it.weeks || '',
                    tier,
                    color,
                    level: constant.toFixed(1),
                    meta,
                    courseForJacket: { courseName: it.courseName, meta },
                    challengeType,
                    challengeText,
                    isBoss: false,
                    bossMaxLife: 0,
                    reward,
                    isCustom: false,
                };
            });

        // 2) 来自教务处「考试信息查询」的真实期末考试安排（仅精准落到考试当天作为 PERFECT CHALLENGE 魔王曲！）
        const dayExams = rawExams
            .filter(ex => {
                if (deletedSet.has(ex.id)) return false;
                const info = dateToTeachingWeek(ex.dateStr, timetableState?.termStartDate, semXqm);
                if (!info || info.weekday !== dm.weekday) return false;
                return effectiveWeek === 0 || info.week === effectiveWeek;
            })
            .map(ex => {
                const cObj = {
                    courseName: ex.courseName,
                    credit: ex.credit || 3.5,
                    examMethod: '考试',
                    isExam: true,
                };
                const { constant, diffMul, meta } = calcConstant(cObj);
                const tier = getTierByMultiplier(diffMul);
                const color = TIER_COLORS[tier] || '#9333ea';
                const tron = matchTron(ex.courseName, examXnm || semXnm, examXqm || semXqm);
                const gradeRec = matchExamGrade(ex);
                const lifeProfile = computeBossLifeProfile(constant, tron, gradeRec);
                const roomText = ex.seat ? `${ex.room} · 座位 ${ex.seat}` : ex.room;
                const shortExamName = ex.courseName
                    .replace(/[（(][^）)]*[）)]?$/g, '')
                    .trim()
                    .slice(0, 6) || ex.courseName.slice(0, 6);
                const reward = {
                    kind: lifeProfile.bossEntryLife === 1 ? '极限一血魔王称号' : '期末魔王称号',
                    name: lifeProfile.bossEntryLife === 1
                        ? `一血生还 · ${shortExamName}魔王讨伐`
                        : `残血完走 · ${shortExamName}制霸`,
                    color: lifeProfile.bossEntryLife === 1 ? '#e11d48' : '#f59e0b',
                };
                return {
                    id: ex.id,
                    slot: '期末',
                    time: ex.timeRange || '08:30-10:30',
                    name: ex.courseName,
                    room: roomText,
                    teacher: ex.examName || '期末考试',
                    weeks: ex.dateStr,
                    tier,
                    color,
                    level: constant.toFixed(1),
                    meta,
                    courseForJacket: { courseName: ex.courseName, meta },
                    challengeType: 'quiz',
                    challengeText: `🔥 ${ex.examName || '期末考试'} · ${ex.dateStr} ${ex.timeRange}`,
                    isBoss: true,
                    ...lifeProfile,
                    reward,
                    isCustom: false,
                    isExam: true,
                };
            });

        // 3) 用户自由添加的课程（支持手动添加魔王考试）
        const dayCustom = customCourses
            .filter(c => c.dayId === dm.id && !deletedSet.has(c.id) && matchesWeek(c.weeks, effectiveWeek))
            .map(c => {
                const meta = c.iconKey
                    ? { icon: c.iconKey, key: c.iconKey, label: c.iconKey }
                    : detectCourseMeta({ courseName: c.name });
                const isCustomBoss = c.challengeType === 'boss';
                const bossMaxLife = isCustomBoss ? getBossLifeByLevel(c.level) : 0;
                const customBossProfile = isCustomBoss ? {
                    bossMaxLife,
                    bossEntryLife: bossMaxLife,
                    bossInitialLife: bossMaxLife,
                    bossSettled: false,
                    bossResult: 'pending',
                    bossGradeText: '',
                    bossLifeLogs: [{ tone: 'neutral', text: '🔥 自定义期末魔王曲 · 满血入场' }],
                } : { bossMaxLife: 0 };
                return {
                    ...c,
                    meta,
                    courseForJacket: { courseName: c.name, meta },
                    isBoss: isCustomBoss,
                    ...customBossProfile,
                    reward: pickRewardForCourse(
                        c.name,
                        c.id,
                        effectiveWeek,
                        usedRewardNames,
                        meta?.isLab ? 'lab' : (meta?.icon || 'general')
                    ),
                    isCustom: true,
                };
            });

        // 合并并按时间排序
        const courses = [...dayBase, ...dayExams, ...dayCustom].sort(
            (a, b) => parseMin(String(a.time || '').split('-')[0]) - parseMin(String(b.time || '').split('-')[0])
        );

        // 实时时钟 + 周次前后关系同步课程状态（严格检测是否已过该节/该场考试最后结束时间点）
        const isToday = weekRelation === 'current' && idx === dayIdx;
        const nowTs = Date.now();
        courses.forEach(c => {
            const [sStr, eStr] = String(c.time || '08:00-09:35').split('-');
            const sMin = parseMin(sStr);
            const eMin = parseMin(eStr || sStr);

            let hasEnded = false;
            if (c.isExam && /^\d{4}-\d{2}-\d{2}$/.test(String(c.weeks || ''))) {
                const [ey, em, ed] = String(c.weeks).split('-').map(Number);
                const endDt = new Date(ey, em - 1, ed, Math.floor(eMin / 60), eMin % 60, 0, 0);
                hasEnded = nowTs >= endDt.getTime();
            } else if (weekRelation === 'past') {
                hasEnded = true;
            } else if (weekRelation === 'future') {
                hasEnded = false;
            } else if (idx < dayIdx) {
                hasEnded = true;
            } else if (idx > dayIdx) {
                hasEnded = false;
            } else {
                hasEnded = nowMin >= eMin;
            }
            c.hasEnded = hasEnded;

            if (c.isBoss && c.bossSettled) {
                c.status = c.bossResult === 'clear' ? 'clear' : 'locked';
                return;
            }
            const scopedClearKey = `${effectiveWeek}:${c.id}`;
            if (hasEnded && (manualClearedSet.has(scopedClearKey) || manualClearedSet.has(c.id))) {
                c.status = 'clear';
                c.manualCleared = true;
                return;
            }
            if (hasEnded) {
                // 期末魔王曲考后需手动确认完走（或待教务出分自动结算）；普通课程过了结束时间自动完走
                c.status = c.isBoss ? 'locked' : 'clear';
                return;
            }
            if (isToday && nowMin >= sMin && nowMin < eMin) {
                c.status = 'now';
            } else {
                c.status = 'locked';
            }
        });
        if (isToday && !courses.some(c => c.status === 'now')) {
            const next = courses.find(c => c.status === 'locked');
            if (next) next.status = 'now';
        }

        // 每日难度 × 数量算法定档 + 从故事池确定性抽选（点击 🎲 时随 storySeed 切换）
        const profile = evaluateDayProfile(courses);
        const pool = STORY_POOLS[profile.archetype];
        if (!usedByArch[profile.archetype]) usedByArch[profile.archetype] = new Set();
        const used = usedByArch[profile.archetype];
        let pickedIdx = (idx + storySeed + effectiveWeek) % pool.entries.length;
        for (let step = 0; step < pool.entries.length; step++) {
            const candIdx = (pickedIdx + step) % pool.entries.length;
            if (!used.has(pool.entries[candIdx].name)) {
                pickedIdx = candIdx;
                break;
            }
        }
        const picked = pool.entries[pickedIdx];
        used.add(picked.name);
        // 同周内若出现多个相同档位（例如多天都有早八），按顺序分配不同 SVG 变体，避免头图撞图
        const prevCount = sceneCountByArch[profile.archetype] || 0;
        const sceneVariant = (prevCount + storySeed + effectiveWeek) % 3;
        sceneCountByArch[profile.archetype] = prevCount + 1;

        return {
            ...dm,
            areaReward: pickAreaGoalReward(effectiveWeek, dm.weekday, profile.archetype),
            dateLabel: weekDateInfo?.dayLabels?.[idx] || '',
            isToday,
            courses,
            totalKm: `${(courses.length * 2).toFixed(1)} km`,
            profile,
            sceneVariant,
            areaName: picked.name,
            story: picked.story,
            tierLabel: pool.tierLabel,
            badgeColor: pool.badgeColor,
        };
    });

    const weekPhase = getWeekPhaseInfo(effectiveWeek);
    const isBossWeek = areas.some(d => d.courses.some(c => c.isBoss));
    const examSummary = computeExamWeekSummary(areas, rawExams.filter(ex => !deletedSet.has(ex.id)), timetableState?.termStartDate, semXqm, maxWeeks);
    const weeklyStats = computeWeeklyStats(areas);

    return {
        areas,
        isRealTimetable,
        currentWeek,
        effectiveWeek,
        maxWeeks,
        weekRelation,
        isBossWeek,
        examTotalCount: rawExams.length,
        examSummary,
        weeklyStats,
        weekRangeText: weekDateInfo?.rangeText || '全学期汇总',
        weekPhaseLabel: weekPhase.label,
    };
}

/**
 * 格式化距离目标时刻的倒计时标签（用于期末周紧急倒计时）
 */
function formatCountdownText(minutesUntil) {
    if (minutesUntil <= 0) return '进行中';
    if (minutesUntil < 60) return `${Math.ceil(minutesUntil)}分钟后`;
    const hours = Math.floor(minutesUntil / 60);
    const mins = Math.round(minutesUntil % 60);
    if (hours < 24) return mins > 0 ? `${hours}小时${mins}分后` : `${hours}小时后`;
    const days = Math.floor(hours / 24);
    const remHours = hours % 24;
    return remHours > 0 ? `${days}天${remHours}小时后` : `${days}天后`;
}

/**
 * 汇总当前周与全学期的期末考试核心指标（场次、均定数、已完走、下一场紧急倒计时、考试周列表）
 */
export function computeExamWeekSummary(areas, allExams = [], termStartDate = '', xqm = '', maxWeeks = 20) {
    const nowTs = Date.now();
    const weekExams = [];
    (areas || []).forEach((day, dayIdx) => {
        (day.courses || []).forEach((c, courseIdx) => {
            if (c.isBoss || c.isExam) {
                weekExams.push({ ...c, dayIdx, weekday: day.weekday, courseIdx });
            }
        });
    });

    const weekExamCount = weekExams.length;
    const clearedExamCount = weekExams.filter(e => e.status === 'clear').length;
    const avgExamLevel = weekExamCount
        ? Math.round((weekExams.reduce((s, e) => s + (Number(e.level) || 12), 0) / weekExamCount) * 10) / 10
        : 0;

    // 收集全学期所有包含考试的教学周
    const bossWeekSet = new Set();
    for (const ex of (allExams || [])) {
        const info = dateToTeachingWeek(ex.dateStr, termStartDate, xqm);
        if (info && info.week >= 1 && info.week <= maxWeeks) {
            bossWeekSet.add(info.week);
        }
    }
    const bossWeeks = [...bossWeekSet].sort((a, b) => a - b);

    // 找出本周期内（或全学期内）最近的一场进行中/未开始考试
    let nextExam = null;
    for (const ex of weekExams) {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(String(ex.weeks || ''))) continue;
        const [ey, em, ed] = String(ex.weeks).split('-').map(Number);
        const [sStr, eStr] = String(ex.time || '08:30-10:30').split('-');
        const sMin = parseMin(sStr);
        const eMin = parseMin(eStr || sStr);
        const startTs = new Date(ey, em - 1, ed, Math.floor(sMin / 60), sMin % 60, 0, 0).getTime();
        const endTs = new Date(ey, em - 1, ed, Math.floor(eMin / 60), eMin % 60, 0, 0).getTime();
        if (nowTs >= endTs) continue;
        const status = nowTs >= startTs ? 'ongoing' : 'upcoming';
        const minutesUntil = status === 'ongoing' ? 0 : Math.max(1, (startTs - nowTs) / 60000);
        if (!nextExam || minutesUntil < nextExam.minutesUntil) {
            nextExam = {
                id: ex.id,
                name: ex.name,
                dayIdx: ex.dayIdx,
                weekday: ex.weekday,
                courseIdx: ex.courseIdx,
                dateStr: ex.weeks,
                time: ex.time,
                room: ex.room,
                level: ex.level,
                status,
                minutesUntil: Math.round(minutesUntil),
                countdownText: formatCountdownText(minutesUntil),
            };
        }
    }

    return {
        weekExamCount,
        totalExamCount: Array.isArray(allExams) ? allExams.length : weekExamCount,
        clearedExamCount,
        avgExamLevel,
        nextExam,
        bossWeeks,
    };
}

/**
 * 汇总本周跑图统计（用于周表/总览顶部信息栏）
 */
export function computeWeeklyStats(areas) {
    const days = Array.isArray(areas) ? areas : [];
    let totalCourses = 0;
    let clearedCourses = 0;
    let activeDays = 0;
    let early8Days = 0;
    let challengeCount = 0;
    let examCount = 0;
    let levelSum = 0;
    let maxLevelCourse = null;

    for (const d of days) {
        const list = d.courses || [];
        if (list.length > 0) activeDays++;
        if (d.profile?.hasEarly8) early8Days++;
        for (const c of list) {
            totalCourses++;
            if (c.status === 'clear') clearedCourses++;
            if (c.challengeType === 'quiz' || c.challengeType === 'hw') challengeCount++;
            if (c.isBoss || c.isExam) examCount++;
            const lv = Number(c.level) || 10;
            levelSum += lv;
            if (!maxLevelCourse || lv > (Number(maxLevelCourse.level) || 0)) {
                maxLevelCourse = { id: c.id, name: c.name, level: c.level, day: d.day, tier: c.tier };
            }
        }
    }

    return {
        totalCourses,
        clearedCourses,
        activeDays,
        restDays: Math.max(0, 7 - activeDays),
        avgLevel: totalCourses ? Math.round((levelSum / totalCourses) * 10) / 10 : 0,
        maxLevelCourse,
        early8Days,
        challengeCount,
        examCount,
        completionPct: totalCourses ? Math.round((clearedCourses / totalCourses) * 100) : 0,
    };
}

/**
 * 智能「回本周」定位：找到今天正在进行中或即将开始的第一节课/考试
 */
export function findActiveOrNextTarget(areas, nowMinOverride = null, todayIdxOverride = null) {
    const live = getLiveTimeInfo();
    const todayIdx = todayIdxOverride != null ? todayIdxOverride : live.dayIdx;
    const nowMin = nowMinOverride != null ? nowMinOverride : live.nowMin;
    const day = Array.isArray(areas) ? areas[todayIdx] : null;
    const list = day?.courses || [];

    if (!list.length) {
        return { dayIdx: todayIdx, courseIdx: 0, courseId: null, course: null, reason: 'empty' };
    }

    // 1) 正在进行中的课程
    for (let i = 0; i < list.length; i++) {
        const [sStr, eStr] = String(list[i].time || '08:00-09:25').split('-');
        const s = parseMin(sStr);
        const e = parseMin(eStr || sStr);
        if (nowMin >= s && nowMin < e) {
            return { dayIdx: todayIdx, courseIdx: i, courseId: list[i].id, course: list[i], reason: 'ongoing' };
        }
    }

    // 2) 今天接下来最近一节课
    for (let i = 0; i < list.length; i++) {
        const [sStr] = String(list[i].time || '08:00-09:25').split('-');
        if (parseMin(sStr) > nowMin) {
            return { dayIdx: todayIdx, courseIdx: i, courseId: list[i].id, course: list[i], reason: 'upcoming' };
        }
    }

    // 3) 今天已全部下课，聚焦最后一节
    const lastIdx = list.length - 1;
    return { dayIdx: todayIdx, courseIdx: lastIdx, courseId: list[lastIdx].id, course: list[lastIdx], reason: 'finished' };
}

/**
 * 将课程/考试的时间或节次字符串映射到上理 1~13 节区间
 */
function resolveSectionRange(course, sectionTimes = null) {
    const slotStr = String(course?.slot || '').trim();
    const rangeMatch = slotStr.match(/(\d+)\s*[-~至]\s*(\d+)/);
    if (rangeMatch) {
        const s = Math.max(1, Math.min(13, Number(rangeMatch[1])));
        const e = Math.max(s, Math.min(13, Number(rangeMatch[2])));
        return { startSection: s, endSection: e };
    }
    const singleMatch = slotStr.match(/^(\d+)$/);
    if (singleMatch) {
        const n = Math.max(1, Math.min(13, Number(singleMatch[1])));
        return { startSection: n, endSection: n };
    }
    // 考试或自定义时钟课程：按真实时间映射到最近的上理节次范围
    const [sStr, eStr] = String(course?.time || '08:00-09:25').split('-');
    const sMin = parseMin(sStr);
    const eMin = Math.max(sMin + 30, parseMin(eStr || sStr));
    let startSection = 1;
    let endSection = 2;
    let bestStartDiff = Infinity;
    let bestEndDiff = Infinity;
    for (let n = 1; n <= 13; n++) {
        const secS = parseMin((sectionTimes && sectionTimes[n]?.start) || SECTION_START[n]);
        const secE = parseMin((sectionTimes && sectionTimes[n]?.end) || SECTION_END[n]);
        const dS = Math.abs(secS - sMin);
        const dE = Math.abs(secE - eMin);
        if (dS < bestStartDiff) { bestStartDiff = dS; startSection = n; }
        if (dE < bestEndDiff) { bestEndDiff = dE; endSection = n; }
    }
    if (endSection < startSection) endSection = startSection;
    return { startSection, endSection };
}

/**
 * 构建「周表」7 日 × 10/13 节网格数据结构（供 @ux-owner 渲染周课表网格，支持点击任意格子跳转跑图）
 */
export function buildWeeklyGridData(areas, sectionTimes = null) {
    const sections = USST_SECTIONS.map(sec => ({
        ...sec,
        start: (sectionTimes && sectionTimes[sec.num]?.start) || sec.start,
        end: (sectionTimes && sectionTimes[sec.num]?.end) || sec.end,
    }));

    let hasEvening = false;
    const days = (areas || []).map((day, dayIdx) => {
        const rawCells = (day.courses || []).map((course, courseIdx) => {
            const { startSection, endSection } = resolveSectionRange(course, sectionTimes);
            if (endSection >= 11) hasEvening = true;
            return {
                id: course.id,
                course,
                courseIdx,
                dayIdx,
                startSection,
                endSection,
                rowSpan: Math.max(1, endSection - startSection + 1),
                isBoss: Boolean(course.isBoss),
                isExam: Boolean(course.isExam),
                tier: course.tier,
                color: course.color,
                level: course.level,
                status: course.status,
                challengeType: course.challengeType,
                lane: 0,
                laneCount: 1,
            };
        });

        // 为同一天内时间段重叠的课程自动分配并列通道（lane / laneCount）
        const clusters = [];
        for (const cell of rawCells) {
            let placed = false;
            for (const cluster of clusters) {
                if (cluster.some(other => !(cell.endSection < other.startSection || cell.startSection > other.endSection))) {
                    cluster.push(cell);
                    placed = true;
                    break;
                }
            }
            if (!placed) clusters.push([cell]);
        }
        for (const cluster of clusters) {
            if (cluster.length <= 1) continue;
            cluster.sort((a, b) => (a.startSection - b.startSection) || (b.rowSpan - a.rowSpan));
            const laneEnds = [];
            for (const cell of cluster) {
                let assigned = laneEnds.findIndex(endSec => endSec < cell.startSection);
                if (assigned === -1) {
                    assigned = laneEnds.length;
                    laneEnds.push(cell.endSection);
                } else {
                    laneEnds[assigned] = cell.endSection;
                }
                cell.lane = assigned;
            }
            const totalLanes = Math.max(1, laneEnds.length);
            for (const cell of cluster) cell.laneCount = totalLanes;
        }

        return {
            dayIdx,
            id: day.id,
            weekday: day.weekday,
            day: day.day,
            short: day.short,
            dateLabel: day.dateLabel,
            isToday: Boolean(day.isToday),
            courseCount: rawCells.length,
            examCount: rawCells.filter(c => c.isBoss || c.isExam).length,
            cells: rawCells,
        };
    });

    const visibleSections = hasEvening ? sections : sections.slice(0, 10);
    return {
        sections: visibleSections,
        allSections: sections,
        hasEvening,
        days,
    };
}

/**
 * 5 大档位 × 3 套不同构图/配色 = 15 款自制专属矢量 SVG 区域头图
 * 同周内即便多天同属早八 / 高难 / 满课，也会自动分配不同变体，不再撞图
 */
export function renderAreaSceneSvg(archetype, uid, variant = 0) {
    const v = ((Number(variant) || 0) % 3 + 3) % 3;

    if (archetype === 'boss' || archetype === 'exam') {
        if (v === 1) {
            // 雷霆回廊：紫电雷云 + 高能闪电折线 + 都市高塔剪影
            return `
              <defs>
                <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#0f0728"/><stop offset="50%" stop-color="#3b0764"/><stop offset="100%" stop-color="#be123c"/>
                </linearGradient>
              </defs>
              <rect width="420" height="110" fill="url(#bg_${uid})"/>
              <path d="M295 4 L274 42 L292 42 L268 88 L314 38 L294 38 L312 4 Z" fill="#fde047" opacity="0.92"/>
              <path d="M358 10 L345 36 L357 36 L342 66" fill="none" stroke="#f472b6" stroke-width="2.5" opacity="0.85"/>
              <circle cx="348" cy="40" r="32" fill="#f43f5e" opacity="0.18"/>
              <path d="M0 96 L180 96 L180 68 L215 68 L215 96 L252 96 L252 54 L274 54 L274 96 L325 96 L325 46 L342 36 L359 46 L359 96 L420 96 L420 110 L0 110 Z" fill="#090514" opacity="0.9"/>
            `;
        }
        if (v === 2) {
            // 星陨终焉：猩红星环 + 斜向流星雨 + 峻岭剪影
            return `
              <defs>
                <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#17061c"/><stop offset="52%" stop-color="#7f1d1d"/><stop offset="100%" stop-color="#ea580c"/>
                </linearGradient>
              </defs>
              <rect width="420" height="110" fill="url(#bg_${uid})"/>
              <ellipse cx="336" cy="46" rx="52" ry="14" transform="rotate(-18 336 46)" fill="none" stroke="#fde68a" stroke-width="2.4" opacity="0.75"/>
              <circle cx="336" cy="46" r="20" fill="#fb7185" opacity="0.9"/>
              <g stroke="#fef08a" stroke-width="2" stroke-linecap="round" opacity="0.82">
                <line x1="218" y1="14" x2="254" y2="34"/><line x1="258" y1="6" x2="288" y2="24"/><line x1="368" y1="10" x2="404" y2="30"/>
              </g>
              <path d="M0 94 L72 70 L146 86 L224 58 L296 78 L368 52 L420 72 L420 110 L0 110 Z" fill="#14050e" opacity="0.88"/>
            `;
        }
        // v === 0：月面课题特区
        return `
          <defs>
            <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#090d1f"/><stop offset="55%" stop-color="#1e1b4b"/><stop offset="100%" stop-color="#4c0519"/>
            </linearGradient>
            <radialGradient id="moon_${uid}" cx="78%" cy="30%" r="36%">
              <stop offset="0%" stop-color="#fda4af" stop-opacity="0.95"/><stop offset="60%" stop-color="#f43f5e" stop-opacity="0.35"/><stop offset="100%" stop-color="#f43f5e" stop-opacity="0"/>
            </radialGradient>
          </defs>
          <rect width="420" height="110" fill="url(#bg_${uid})"/>
          <circle cx="332" cy="34" r="46" fill="url(#moon_${uid})"/>
          <circle cx="332" cy="34" r="22" fill="#ffe4e6" opacity="0.92"/>
          <circle cx="325" cy="28" r="5" fill="#fda4af" opacity="0.65"/>
          <circle cx="340" cy="40" r="3.5" fill="#fda4af" opacity="0.55"/>
          <rect x="248" y="22" width="38" height="8" rx="1.5" fill="#ef4444"/>
          <rect x="248" y="34" width="38" height="8" rx="1.5" fill="#ef4444" opacity="0.88"/>
          <rect x="248" y="46" width="38" height="8" rx="1.5" fill="#ef4444" opacity="0.72"/>
          <line x1="210" y1="8" x2="245" y2="26" stroke="#fde047" stroke-width="1.5" opacity="0.7"/>
          <line x1="365" y1="12" x2="398" y2="28" stroke="#38bdf8" stroke-width="1.5" opacity="0.7"/>
          <path d="M0 92 L58 72 L120 84 L190 62 L262 78 L335 58 L390 74 L420 66 L420 110 L0 110 Z" fill="#09090f" opacity="0.85"/>
          <path d="M0 98 L85 84 L165 94 L250 80 L345 92 L420 82 L420 110 L0 110 Z" fill="#181825"/>
        `;
    }

    if (archetype === 'tech') {
        if (v === 1) {
            // 矩阵深潜：深紫青霓虹透视网格 + 发光立方体矩阵
            return `
              <defs>
                <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#0b1026"/><stop offset="50%" stop-color="#312e81"/><stop offset="100%" stop-color="#0284c7"/>
                </linearGradient>
              </defs>
              <rect width="420" height="110" fill="url(#bg_${uid})"/>
              <g stroke="#818cf8" stroke-opacity="0.28" stroke-width="1.2">
                <line x1="180" y1="110" x2="285" y2="48"/><line x1="240" y1="110" x2="310" y2="48"/>
                <line x1="300" y1="110" x2="335" y2="48"/><line x1="360" y1="110" x2="360" y2="48"/>
                <line x1="420" y1="110" x2="385" y2="48"/>
                <line x1="180" y1="68" x2="420" y2="68"/><line x1="180" y1="86" x2="420" y2="86"/>
              </g>
              <rect x="310" y="20" width="32" height="32" rx="4" transform="rotate(14 326 36)" fill="none" stroke="#38bdf8" stroke-width="2.5"/>
              <rect x="348" y="34" width="22" height="22" rx="3" transform="rotate(-12 359 45)" fill="none" stroke="#f472b6" stroke-width="2"/>
              <circle cx="272" cy="34" r="4" fill="#fde047"/>
              <circle cx="384" cy="24" r="3" fill="#67e8f9"/>
            `;
        }
        if (v === 2) {
            // 量子校验：翠青深蓝 + 原子轨道环 + 发光粒子
            return `
              <defs>
                <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#042f2e"/><stop offset="52%" stop-color="#0f766e"/><stop offset="100%" stop-color="#2563eb"/>
                </linearGradient>
              </defs>
              <rect width="420" height="110" fill="url(#bg_${uid})"/>
              <g transform="translate(338 54)" fill="none" stroke-width="2">
                <ellipse rx="42" ry="14" stroke="#5eead4" opacity="0.85"/>
                <ellipse rx="42" ry="14" transform="rotate(60)" stroke="#38bdf8" opacity="0.8"/>
                <ellipse rx="42" ry="14" transform="rotate(120)" stroke="#fde047" opacity="0.78"/>
                <circle r="7" fill="#fef08a" stroke="none"/>
              </g>
              <circle cx="258" cy="28" r="3" fill="#99f6e4"/><circle cx="282" cy="76" r="2.5" fill="#bae6fd"/>
              <path d="M0 94 L240 94 L272 78 L420 78 L420 110 L0 110 Z" fill="#041b1a" opacity="0.65"/>
            `;
        }
        // v === 0：脉冲共振示波器
        return `
          <defs>
            <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#07192f"/><stop offset="55%" stop-color="#0e3a5c"/><stop offset="100%" stop-color="#0891b2"/>
            </linearGradient>
          </defs>
          <rect width="420" height="110" fill="url(#bg_${uid})"/>
          <g stroke="#38bdf8" stroke-opacity="0.16" stroke-width="1">
            <line x1="0" y1="28" x2="420" y2="28"/><line x1="0" y1="56" x2="420" y2="56"/><line x1="0" y1="84" x2="420" y2="84"/>
            <line x1="240" y1="0" x2="240" y2="110"/><line x1="280" y1="0" x2="280" y2="110"/><line x1="320" y1="0" x2="320" y2="110"/><line x1="360" y1="0" x2="360" y2="110"/><line x1="400" y1="0" x2="400" y2="110"/>
          </g>
          <path d="M180 56 Q205 14 230 56 T280 56 T330 56 T380 56 T420 56" fill="none" stroke="#67e8f9" stroke-width="3" opacity="0.9"/>
          <path d="M180 56 Q205 90 230 56 T280 56 T330 56 T380 56 T420 56" fill="none" stroke="#facc15" stroke-width="1.8" opacity="0.65"/>
          <polygon points="348,22 368,34 368,58 348,70 328,58 328,34" fill="none" stroke="#a5f3fc" stroke-width="2" opacity="0.8"/>
          <circle cx="348" cy="46" r="6" fill="#fde047"/>
          <circle cx="280" cy="56" r="4" fill="#38bdf8"/>
          <circle cx="380" cy="56" r="4" fill="#38bdf8"/>
          <path d="M0 88 L220 88 L244 72 L420 72 L420 110 L0 110 Z" fill="#061224" opacity="0.72"/>
        `;
    }

    if (archetype === 'dawn') {
        if (v === 1) {
            // 晨雾江畔：青蓝→桃粉→暖金晨雾 + 拱桥倒影 + 疾行光轨
            return `
              <defs>
                <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#0f2942"/><stop offset="48%" stop-color="#0284c7"/><stop offset="100%" stop-color="#fb923c"/>
                </linearGradient>
              </defs>
              <rect width="420" height="110" fill="url(#bg_${uid})"/>
              <circle cx="352" cy="58" r="28" fill="#fed7aa" opacity="0.35"/>
              <circle cx="352" cy="58" r="16" fill="#fef08a" opacity="0.95"/>
              <!-- 晨雾带 -->
              <ellipse cx="290" cy="42" rx="54" ry="8" fill="#ffffff" opacity="0.35"/>
              <ellipse cx="372" cy="28" rx="38" ry="7" fill="#fde68a" opacity="0.45"/>
              <!-- 拱桥剪影 + 水面高光 -->
              <path d="M210 86 Q250 56 290 86 Q330 56 370 86 Q395 66 420 86 L420 110 L210 110 Z" fill="#0c2036" opacity="0.85"/>
              <line x1="255" y1="94" x2="395" y2="94" stroke="#fde68a" stroke-width="2" stroke-dasharray="14 8" opacity="0.7"/>
              <line x1="285" y1="102" x2="375" y2="102" stroke="#bae6fd" stroke-width="1.5" stroke-dasharray="10 6" opacity="0.6"/>
            `;
        }
        if (v === 2) {
            // 朝露玻璃廊桥：紫罗兰→樱粉→晨曦金 + 现代阶梯教学楼 + 飞鸟剪影
            return `
              <defs>
                <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#311042"/><stop offset="45%" stop-color="#be185d"/><stop offset="100%" stop-color="#fbbf24"/>
                </linearGradient>
              </defs>
              <rect width="420" height="110" fill="url(#bg_${uid})"/>
              <circle cx="315" cy="40" r="36" fill="#fde68a" opacity="0.24"/>
              <circle cx="315" cy="40" r="18" fill="#fef9c3" opacity="0.92"/>
              <!-- 晨飞小鸟 -->
              <path d="M248 26 Q253 20 258 26 Q263 20 268 26" fill="none" stroke="#fce7f3" stroke-width="1.8" opacity="0.85"/>
              <path d="M362 22 Q366 17 370 22 Q374 17 378 22" fill="none" stroke="#fef08a" stroke-width="1.6" opacity="0.8"/>
              <!-- 阶梯教学楼与玻璃窗格 -->
              <path d="M0 96 L220 96 L220 74 L268 74 L268 58 L338 58 L338 72 L396 72 L396 96 L420 96 L420 110 L0 110 Z" fill="#1e1033" opacity="0.88"/>
              <g fill="#fde68a" opacity="0.72">
                <rect x="278" y="66" width="12" height="7" rx="1"/><rect x="296" y="66" width="12" height="7" rx="1"/><rect x="314" y="66" width="12" height="7" rx="1"/>
                <rect x="278" y="78" width="12" height="7" rx="1"/><rect x="296" y="78" width="12" height="7" rx="1"/><rect x="348" y="80" width="16" height="6" rx="1"/>
              </g>
            `;
        }
        // v === 0：拂晓钟楼
        return `
          <defs>
            <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#1e1b4b"/><stop offset="48%" stop-color="#9d174d"/><stop offset="100%" stop-color="#f59e0b"/>
            </linearGradient>
          </defs>
          <rect width="420" height="110" fill="url(#bg_${uid})"/>
          <circle cx="335" cy="76" r="44" fill="#fef08a" opacity="0.28"/>
          <circle cx="335" cy="76" r="24" fill="#fde047" opacity="0.92"/>
          <g stroke="#fef9c3" stroke-opacity="0.32" stroke-width="2">
            <line x1="335" y1="76" x2="275" y2="12"/><line x1="335" y1="76" x2="318" y2="4"/><line x1="335" y1="76" x2="362" y2="6"/><line x1="335" y1="76" x2="408" y2="26"/>
          </g>
          <ellipse cx="265" cy="30" rx="34" ry="9" fill="#fbcfe8" opacity="0.45"/>
          <ellipse cx="385" cy="38" rx="28" ry="8" fill="#fde68a" opacity="0.5"/>
          <path d="M0 94 L210 94 L210 66 L248 66 L248 94 L276 94 L276 50 L286 34 L296 50 L296 94 L356 94 L356 72 L404 72 L404 94 L420 94 L420 110 L0 110 Z" fill="#1e1b4b" opacity="0.88"/>
          <circle cx="286" cy="54" r="4.5" fill="#fef08a"/>
        `;
    }

    if (archetype === 'chill') {
        if (v === 1) {
            // 落日彩虹传送门：天蓝→浅樱粉→柔金 + 彩虹双弧 + 云海
            return `
              <defs>
                <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#1d4ed8"/><stop offset="52%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#f472b6"/>
                </linearGradient>
              </defs>
              <rect width="420" height="110" fill="url(#bg_${uid})"/>
              <path d="M235 102 A96 96 0 0 1 415 102" fill="none" stroke="#fde047" stroke-width="5" opacity="0.72"/>
              <path d="M248 102 A82 82 0 0 1 402 102" fill="none" stroke="#fbcfe8" stroke-width="4" opacity="0.75"/>
              <g fill="#ffffff" opacity="0.82">
                <circle cx="255" cy="96" r="18"/><circle cx="285" cy="92" r="22"/><circle cx="385" cy="94" r="20"/><circle cx="412" cy="96" r="16"/>
              </g>
            `;
        }
        if (v === 2) {
            // 樱风林荫：柔青→薄荷→樱粉花瓣 + 远山湖畔
            return `
              <defs>
                <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#065f46"/><stop offset="50%" stop-color="#14b8a6"/><stop offset="100%" stop-color="#a7f3d0"/>
                </linearGradient>
              </defs>
              <rect width="420" height="110" fill="url(#bg_${uid})"/>
              <g fill="#fbcfe8" opacity="0.9">
                <ellipse cx="268" cy="26" rx="5" ry="2.5" transform="rotate(-25 268 26)"/>
                <ellipse cx="312" cy="40" rx="6" ry="2.8" transform="rotate(20 312 40)"/>
                <ellipse cx="364" cy="22" rx="5" ry="2.5" transform="rotate(-15 364 22)"/>
                <ellipse cx="392" cy="52" rx="5.5" ry="2.6" transform="rotate(32 392 52)"/>
              </g>
              <path d="M0 94 Q130 68 260 88 T420 76 L420 110 L0 110 Z" fill="#064e3b" opacity="0.82"/>
              <circle cx="352" cy="74" r="18" fill="#f9a8d4" opacity="0.85"/>
              <circle cx="378" cy="80" r="14" fill="#fbcfe8" opacity="0.85"/>
            `;
        }
        // v === 0：林荫微风
        return `
          <defs>
            <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#0f4c5c"/><stop offset="50%" stop-color="#0ea5e9"/><stop offset="100%" stop-color="#34d399"/>
            </linearGradient>
          </defs>
          <rect width="420" height="110" fill="url(#bg_${uid})"/>
          <g fill="#ffffff" opacity="0.72">
            <circle cx="270" cy="32" r="14"/><circle cx="288" cy="28" r="18"/><circle cx="308" cy="34" r="13"/>
            <circle cx="368" cy="24" r="11"/><circle cx="384" cy="22" r="14"/>
          </g>
          <path d="M220 56 Q275 44 335 58 T415 50" fill="none" stroke="#fef9c3" stroke-width="2" opacity="0.65"/>
          <path d="M0 96 Q90 76 185 90 T360 80 L420 86 L420 110 L0 110 Z" fill="#065f46" opacity="0.82"/>
          <circle cx="348" cy="76" r="22" fill="#10b981" opacity="0.9"/>
          <circle cx="378" cy="82" r="18" fill="#34d399" opacity="0.9"/>
          <circle cx="322" cy="86" r="15" fill="#059669" opacity="0.9"/>
        `;
    }

    // rest 自由圣域（3 变体）
    if (v === 1) {
        // 时砂回响：靛蓝星空 + 发光沙漏 + 星尘
        return `
          <defs>
            <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#0f172a"/><stop offset="52%" stop-color="#312e81"/><stop offset="100%" stop-color="#7c3aed"/>
            </linearGradient>
          </defs>
          <rect width="420" height="110" fill="url(#bg_${uid})"/>
          <path d="M322 20 L366 20 L344 54 L366 88 L322 88 L344 54 Z" fill="none" stroke="#fde68a" stroke-width="2.5" opacity="0.9"/>
          <polygon points="334,82 354,82 344,64" fill="#f472b6" opacity="0.85"/>
          <circle cx="272" cy="30" r="2.5" fill="#fef08a"/><circle cx="294" cy="64" r="2" fill="#38bdf8"/><circle cx="390" cy="36" r="2.8" fill="#f9a8d4"/>
        `;
    }
    if (v === 2) {
        // 云端漫游：梦幻紫粉暮云 + 新月
        return `
          <defs>
            <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
              <stop offset="0%" stop-color="#1e1b4b"/><stop offset="50%" stop-color="#6d28d9"/><stop offset="100%" stop-color="#ec4899"/>
            </linearGradient>
          </defs>
          <rect width="420" height="110" fill="url(#bg_${uid})"/>
          <path d="M352 24 A22 22 0 1 0 374 58 A17 17 0 1 1 352 24 Z" fill="#fef08a" opacity="0.95"/>
          <g fill="#f5d0fe" opacity="0.45">
            <circle cx="265" cy="86" r="18"/><circle cx="295" cy="82" r="22"/><circle cx="332" cy="88" r="18"/><circle cx="378" cy="84" r="20"/>
          </g>
        `;
    }
    // v === 0：星光机厅圆环
    return `
      <defs>
        <linearGradient id="bg_${uid}" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stop-color="#1e1b4b"/><stop offset="52%" stop-color="#4338ca"/><stop offset="100%" stop-color="#db2777"/>
        </linearGradient>
      </defs>
      <rect width="420" height="110" fill="url(#bg_${uid})"/>
      <circle cx="342" cy="54" r="34" fill="none" stroke="#38bdf8" stroke-width="3" opacity="0.85"/>
      <circle cx="342" cy="54" r="25" fill="none" stroke="#f472b6" stroke-width="2" stroke-dasharray="8 6" opacity="0.9"/>
      <circle cx="342" cy="54" r="6" fill="#fde047"/>
      <g fill="#fef08a">
        <circle cx="342" cy="20" r="3"/><circle cx="376" cy="54" r="3"/><circle cx="342" cy="88" r="3"/><circle cx="308" cy="54" r="3"/>
        <circle cx="255" cy="24" r="2.2" opacity="0.85"/><circle cx="285" cy="40" r="1.8" opacity="0.7"/><circle cx="395" cy="26" r="2.4" opacity="0.9"/>
      </g>
      <path d="M0 92 Q120 78 240 94 T420 84 L420 110 L0 110 Z" fill="#0f172a" opacity="0.72"/>
    `;
}
