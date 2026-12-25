'use client';

import CourseJacketArt from './CourseJacketArt';

// 跨端（含安卓/鸿蒙 WebView）零发黑的 8 向外描边，彻底规避 WebkitTextStroke 吞噬字形填充的兼容问题
const makeOutlineShadow = (strokeColor = '#0f172a', dropColor = '#0f172a', r = 1.6) =>
    `${-r}px ${-r}px 0 ${strokeColor}, ${r}px ${-r}px 0 ${strokeColor}, ${-r}px ${r}px 0 ${strokeColor}, ${r}px ${r}px 0 ${strokeColor}, 0 ${-r}px 0 ${strokeColor}, 0 ${r}px 0 ${strokeColor}, ${-r}px 0 0 ${strokeColor}, ${r}px 0 0 ${strokeColor}, 2px 2.5px 0 ${dropColor}`;

// 几何平面纯色版：舞萌 DX 选曲卡片 5 档难度配色（同色系柔浅内底 + 同色系深描边，与纯白 USST DX 凸耳及 LV 角标形成明暗层级）
const MAIMAI_TIER_THEME = {
    REMASTER: {
        label: 'Re:MASTER',
        frameBg: '#e9d5ff',
        frameBorder: '#a855f7',
        stripeA: '#c084fc',
        stripeB: '#7dd3fc',
        badgeBg: '#9333ea',
        innerBg: '#f8f0ff',
        innerBorder: 'rgba(147,51,234,0.26)',
        innerDivider: 'rgba(147,51,234,0.18)',
        footerLabelStyle: {
            color: '#ffffff',
            textShadow: makeOutlineShadow('#6b21a8', '#7e22ce', 1.6),
        },
        cornerBg: '#f8f0ff',
        lvAccent: '#7e22ce',
    },
    MASTER: {
        label: 'MASTER',
        frameBg: '#9333ea',
        frameBorder: '#7e22ce',
        stripeA: '#c084fc',
        stripeB: '#f0abfc',
        badgeBg: '#7e22ce',
        innerBg: '#e4d0ff',
        innerBorder: 'rgba(107,33,168,0.28)',
        innerDivider: 'rgba(107,33,168,0.18)',
        footerLabelStyle: {
            color: '#ffffff',
            textShadow: makeOutlineShadow('#4c1d95', '#581c87', 1.6),
        },
        cornerBg: '#e4d0ff',
        lvAccent: '#6b21a8',
    },
    EXPERT: {
        label: 'EXPERT',
        frameBg: '#f43f5e',
        frameBorder: '#e11d48',
        stripeA: '#fda4af',
        stripeB: '#fde047',
        badgeBg: '#e11d48',
        innerBg: '#ffd6df',
        innerBorder: 'rgba(190,18,60,0.26)',
        innerDivider: 'rgba(190,18,60,0.18)',
        footerLabelStyle: {
            color: '#ffffff',
            textShadow: makeOutlineShadow('#881337', '#9f1239', 1.6),
        },
        cornerBg: '#ffd6df',
        lvAccent: '#9f1239',
    },
    ADVANCED: {
        label: 'ADVANCED',
        frameBg: '#fbbf24',
        frameBorder: '#d97706',
        stripeA: '#fde68a',
        stripeB: '#f59e0b',
        badgeBg: '#d97706',
        innerBg: '#fef0b3',
        innerBorder: 'rgba(180,83,9,0.26)',
        innerDivider: 'rgba(180,83,9,0.18)',
        footerLabelStyle: {
            color: '#ffffff',
            textShadow: makeOutlineShadow('#78350f', '#92400e', 1.6),
        },
        cornerBg: '#fef0b3',
        lvAccent: '#92400e',
    },
    BASIC: {
        label: 'BASIC',
        frameBg: '#22c55e',
        frameBorder: '#16a34a',
        stripeA: '#86efac',
        stripeB: '#4ade80',
        badgeBg: '#16a34a',
        innerBg: '#ccf7dc',
        innerBorder: 'rgba(21,128,61,0.26)',
        innerDivider: 'rgba(21,128,61,0.18)',
        footerLabelStyle: {
            color: '#ffffff',
            textShadow: makeOutlineShadow('#14532d', '#166534', 1.6),
        },
        cornerBg: '#ccf7dc',
        lvAccent: '#166534',
    },
};

/**
 * 几何平面纯色版：舞萌 DX 文件夹造型下方详情页签（统一支持普通课 / 课题曲 / 期末魔王曲）
 */
export default function CourseDetailTabCard({
    course,
    jacketUrl,
    remLife = 0,
    maxLife = 1,
    onDelete,
    onComplete,
}) {
    const isBoss = Boolean(course?.isBoss);
    const levelNum = Number(course?.level) || 12.0;
    const levelText = levelNum.toFixed(1);
    const tierKey = String(course?.tier || 'MASTER').toUpperCase();
    const theme = MAIMAI_TIER_THEME[tierKey] || MAIMAI_TIER_THEME.MASTER;

    const isRemaster = tierKey === 'REMASTER';
    const isHighBoss = isBoss && (isRemaster || levelNum >= 13.0);

    const lifePct = isBoss ? Math.max(0, Math.min(100, (remLife / Math.max(1, maxLife)) * 100)) : 0;
    const bossDead = isBoss && remLife <= 0 && course.status !== 'clear';
    const isChallenge = course.challengeType === 'quiz' || course.challengeType === 'hw';
    const [intPart, decPart = '0'] = levelText.split('.');

    return (
        <div className="mt-1.5 lg:mt-3 relative">
            {/* 顶部行：全页独一份的舞萌文件夹凸耳 + 右上状态标 */}
            <div className="flex items-end justify-between pr-0.5">
                <div
                    className="relative z-10 inline-flex items-center px-2.5 pt-1.5 pb-1 rounded-t-xl border-t-2 border-x-2 translate-y-[2px]"
                    style={{ background: theme.frameBg, borderColor: theme.frameBorder }}
                >
                    <span className="px-2 py-0.5 rounded-full bg-white shadow-sm inline-flex items-center gap-0.5 text-[10.5px] font-black tracking-wide leading-none">
                        <span className="text-[#ef4444]">U</span>
                        <span className="text-[#f59e0b]">S</span>
                        <span className="text-[#eab308]">S</span>
                        <span className="text-[#16a34a]">T</span>
                        <span className="text-[#0284c7] ml-0.5">D</span>
                        <span className="text-[#7c3aed]">X</span>
                    </span>
                </div>

                {isBoss ? (
                    <div className="mb-1 flex items-center gap-1.5">
                        {isHighBoss && (
                            <span className="px-2 py-0.5 rounded-sm bg-rose-600 text-white text-[9.5px] font-black">
                                {isRemaster ? '白谱魔王' : '高难魔王'}
                            </span>
                        )}
                        <span className="px-2 py-0.5 rounded-sm bg-slate-900 text-[#fde047] font-mono text-[10px] font-black">
                            ♥ LIFE {remLife}/{maxLife}
                        </span>
                    </div>
                ) : (
                    <div className="mb-1 flex items-center gap-1">
                        <span className="px-2 py-0.5 rounded-sm bg-slate-900/10 text-slate-700 font-mono text-[9.5px] font-black tracking-wider">
                            {course.slot}节 · {course.time}
                        </span>
                    </div>
                )}
            </div>

            {/* 主体卡片：干净纯色舞萌文件夹外框（零圆环，B40 同源斜切纯色几何色带点缀） */}
            <div
                className="relative rounded-xl rounded-tl-none overflow-hidden border-2 shadow-sm"
                style={{ background: theme.frameBg, borderColor: theme.frameBorder }}
            >
                <div
                    className="pointer-events-none absolute top-0 right-10 bottom-0 w-7 -skew-x-12 opacity-30"
                    style={{ background: theme.stripeA }}
                />
                <div
                    className="pointer-events-none absolute top-0 right-4 bottom-0 w-2.5 -skew-x-12 opacity-30"
                    style={{ background: theme.stripeB }}
                />

                {/* 内嵌信息面板：同色系柔浅底 + 切课 150ms 零过冲淡入微滑 */}
                <div className="relative z-10 p-2 pb-1.5">
                    <div
                        key={course.id}
                        className="detail-tab-enter rounded-lg p-2.5 border text-slate-900 space-y-2 shadow-[0_1px_2px_rgba(15,23,42,0.06)]"
                        style={{ background: theme.innerBg, borderColor: theme.innerBorder }}
                    >
                        {/* 矢量程序化曲绘 + 课程名 + 时间地点 */}
                        <div className="flex items-center gap-2.5">
                            <div
                                className="w-12 h-12 shrink-0 rounded-md overflow-hidden shadow-sm border"
                                style={{ borderColor: isBoss ? '#e11d48' : theme.innerBorder }}
                            >
                                <CourseJacketArt course={course} size="md" className="w-full h-full" />
                            </div>
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span
                                        className="px-1.5 py-0.5 rounded-sm text-[9.5px] font-black text-white"
                                        style={{ background: isBoss ? '#e11d48' : theme.badgeBg }}
                                    >
                                        {isBoss ? '期末' : `${course.slot}节`}
                                    </span>
                                    <span className="text-[11px] font-mono font-bold truncate text-slate-500">
                                        {course.time}
                                    </span>
                                    {course.isCustom && (
                                        <button
                                            type="button"
                                            onClick={onDelete}
                                            title="移除此自定义课程"
                                            className="ml-auto px-1.5 py-0.5 rounded-sm bg-slate-100 hover:bg-rose-600 text-slate-700 hover:text-white text-[10px] font-black cursor-pointer arcade-press"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>
                                <div className="text-[14.5px] font-black truncate mt-0.5 leading-snug text-slate-900">
                                    {course.name}
                                </div>
                                <div className="text-[11px] font-semibold truncate mt-0.5 text-slate-500">
                                    📍 {course.room}{!isBoss && course.teacher ? ` · ${course.teacher}` : ''}
                                </div>
                            </div>
                        </div>

                        {/* 期末魔王曲：同色系深槽直角血量条 + 饱和来源芯片（零纯白块） */}
                        {isBoss && (
                            <div
                                className="rounded-md border p-2 space-y-1.5 bg-slate-900/[0.06]"
                                style={{ borderColor: theme.innerBorder }}
                            >
                                <div className="flex items-center justify-between gap-2 text-[10px] font-black">
                                    <span className={
                                        course.bossSettled && course.bossResult === 'clear'
                                            ? 'text-emerald-700'
                                            : bossDead
                                                ? 'text-rose-700'
                                                : course.bossEntryLife === 1
                                                    ? 'text-rose-700'
                                                    : 'text-slate-900'
                                    }>
                                        {course.bossSettled
                                            ? (course.bossResult === 'clear'
                                                ? `🏆 教务已出分 (${course.bossGradeText}) · PERFECT CHALLENGE CLEAR!`
                                                : `💥 教务已出分 (${course.bossGradeText}) · TRACK FAILED`)
                                            : course.bossEntryLife === 1
                                                ? '💀 平时扣血触发极限一血入场（LIFE 1）'
                                                : remLife < maxLife
                                                    ? `⚠ 入场残血 ${remLife}/${maxLife}`
                                                    : `🛡 满血待战 ${remLife}/${maxLife}`}
                                    </span>
                                    <span className="shrink-0 font-mono text-slate-700">
                                        {Math.round(lifePct)}%
                                    </span>
                                </div>
                                <div className="h-2.5 w-full rounded-sm border border-slate-900/20 overflow-hidden bg-slate-900/15">
                                    <div
                                        className={`h-full transition-all duration-300 ${
                                            bossDead
                                                ? 'bg-slate-600'
                                                : lifePct <= 30
                                                    ? 'bg-rose-600'
                                                    : lifePct <= 70
                                                        ? 'bg-amber-500'
                                                        : 'bg-emerald-600'
                                        }`}
                                        style={{ width: `${lifePct}%` }}
                                    />
                                </div>
                                {Array.isArray(course.bossLifeLogs) && course.bossLifeLogs.length > 0 && (
                                    <div className="flex flex-wrap gap-1 pt-0.5">
                                        {course.bossLifeLogs.map((lg, li) => (
                                            <span
                                                key={li}
                                                className={`px-1.5 py-0.5 rounded-sm text-[9.5px] font-bold border ${
                                                    lg.tone === 'bad'
                                                        ? 'bg-rose-200/80 border-rose-400/80 text-rose-900'
                                                        : lg.tone === 'warn'
                                                            ? 'bg-amber-200/80 border-amber-500/70 text-amber-950'
                                                            : lg.tone === 'good'
                                                                ? 'bg-emerald-200/80 border-emerald-500/70 text-emerald-900'
                                                                : 'bg-slate-900/10 border-slate-900/20 text-slate-800'
                                                }`}
                                            >
                                                {lg.text}
                                            </span>
                                        ))}
                                    </div>
                                )}
                            </div>
                        )}

                        {/* 课题曲说明 + 奖励 + 严格时间闸门按钮 */}
                        <div
                            className="pt-1.5 border-t flex items-center justify-between gap-2.5 text-[11px]"
                            style={{ borderColor: theme.innerDivider }}
                        >
                            <div className="min-w-0 space-y-0.5">
                                <div className={`font-bold truncate leading-snug ${
                                    isBoss
                                        ? 'text-rose-600'
                                        : isChallenge
                                            ? 'text-[#db2777]'
                                            : 'text-slate-600'
                                }`}>
                                    {course.challengeText}
                                </div>
                                <div className="font-bold truncate leading-snug text-amber-700">
                                    {isBoss ? '🏆' : '🎁'} {course.reward.kind}：{course.reward.name}
                                </div>
                            </div>
                            <button
                                type="button"
                                disabled={bossDead || (course.status !== 'clear' && !course.hasEnded)}
                                title={course.status !== 'clear' && !course.hasEnded
                                    ? `需过${isBoss ? '考试' : '本节'}结束时间 (${String(course.time || '').split('-')[1] || ''}) 后才可完走`
                                    : undefined}
                                onClick={onComplete}
                                className={`shrink-0 px-3 py-1.5 rounded-md font-black text-[11px] cursor-pointer transition disabled:opacity-50 disabled:cursor-not-allowed ${
                                    course.status === 'clear'
                                        ? 'bg-emerald-500 text-white border border-emerald-600 shadow-sm'
                                        : !course.hasEnded
                                            ? 'bg-white/70 text-slate-700 border border-slate-900/15'
                                            : 'flat-btn bg-rose-500 hover:bg-rose-600 text-white'
                                }`}
                            >
                                {course.status === 'clear'
                                    ? (isBoss ? '魔王已破 ✓' : '已领奖 ✓')
                                    : bossDead
                                        ? '未及格'
                                        : !course.hasEnded
                                            ? (isBoss ? '考后解锁' : '课后解锁')
                                            : isBoss
                                                ? '标记考完'
                                                : course.challengeType === 'quiz'
                                                    ? '完成测验'
                                                    : course.challengeType === 'hw'
                                                        ? '提交作业'
                                                        : '打卡完走'}
                            </button>
                        </div>
                    </div>
                </div>

                {/* 底部：左下大号硬描边难度名 + 右下内凹圆弧纯白角标 LV XX.X */}
                <div className="relative z-10 flex items-end justify-between pl-3.5 pt-0.5">
                    <div
                        className="pb-1.5 text-[22px] sm:text-[24px] font-black tracking-wide leading-none select-none"
                        style={theme.footerLabelStyle}
                    >
                        {theme.label}
                    </div>

                    <div
                        className="relative pl-4 pr-3 pt-1.5 pb-1 rounded-tl-[20px] border-t border-l flex items-baseline gap-0.5 min-w-[104px] justify-end"
                        style={{ background: theme.cornerBg, borderColor: theme.innerBorder }}
                    >
                        <span
                            className="text-[11px] font-black tracking-wider leading-none mr-1"
                            style={{ color: theme.lvAccent }}
                        >
                            LV
                        </span>
                        <span
                            className="font-black italic leading-[0.88] tracking-tighter text-slate-900"
                            style={{
                                fontFamily: '"Barlow", system-ui, -apple-system, sans-serif',
                                textShadow: '1.5px 1.5px 0 rgba(255,255,255,0.9)',
                            }}
                        >
                            <span className="text-[31px] sm:text-[34px]">{intPart}</span>
                            <span className="text-[19px] sm:text-[21px]">.{decPart}</span>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
