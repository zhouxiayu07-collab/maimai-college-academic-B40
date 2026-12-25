'use client';

// 几何平面纯色版：舞萌 DX 选曲卡片 5 档难度配色（零渐变、高对比纯色块 + 墨黑硬边）
const MAIMAI_TIER_THEME = {
    REMASTER: {
        label: 'Re:MASTER',
        frameBg: '#f3e8ff',
        ringColor: '#d8b4fe',
        innerPanelBg: 'bg-white text-slate-900',
        subText: 'text-slate-600',
        footerLabelStyle: {
            color: '#ffffff',
            WebkitTextStroke: '1.8px #0f172a',
            paintOrder: 'stroke fill',
            textShadow: '2px 2px 0 #7e22ce',
        },
        cornerBg: '#ffffff',
        lvStroke: '#0f172a',
        lvFill: '#ffffff',
        isLightPanel: true,
    },
    MASTER: {
        label: 'MASTER',
        frameBg: '#8b5cf6',
        ringColor: '#a78bfa',
        innerPanelBg: 'bg-[#111827] text-white',
        subText: 'text-slate-300',
        footerLabelStyle: {
            color: '#ffffff',
            WebkitTextStroke: '1.6px #0f172a',
            paintOrder: 'stroke fill',
            textShadow: '2px 2px 0 #0f172a',
        },
        cornerBg: '#ede9fe',
        lvStroke: '#0f172a',
        lvFill: '#ffffff',
        isLightPanel: false,
    },
    EXPERT: {
        label: 'EXPERT',
        frameBg: '#f43f5e',
        ringColor: '#fb7185',
        innerPanelBg: 'bg-[#18181b] text-white',
        subText: 'text-rose-200',
        footerLabelStyle: {
            color: '#ffffff',
            WebkitTextStroke: '1.6px #0f172a',
            paintOrder: 'stroke fill',
            textShadow: '2px 2px 0 #0f172a',
        },
        cornerBg: '#ffe4e6',
        lvStroke: '#0f172a',
        lvFill: '#ffffff',
        isLightPanel: false,
    },
    ADVANCED: {
        label: 'ADVANCED',
        frameBg: '#facc15',
        ringColor: '#fde047',
        innerPanelBg: 'bg-white text-slate-900',
        subText: 'text-slate-600',
        footerLabelStyle: {
            color: '#ffffff',
            WebkitTextStroke: '1.8px #0f172a',
            paintOrder: 'stroke fill',
            textShadow: '2px 2px 0 #0f172a',
        },
        cornerBg: '#fef9c3',
        lvStroke: '#0f172a',
        lvFill: '#ffffff',
        isLightPanel: true,
    },
    BASIC: {
        label: 'BASIC',
        frameBg: '#22c55e',
        ringColor: '#4ade80',
        innerPanelBg: 'bg-white text-slate-900',
        subText: 'text-slate-600',
        footerLabelStyle: {
            color: '#ffffff',
            WebkitTextStroke: '1.8px #0f172a',
            paintOrder: 'stroke fill',
            textShadow: '2px 2px 0 #0f172a',
        },
        cornerBg: '#dcfce7',
        lvStroke: '#0f172a',
        lvFill: '#ffffff',
        isLightPanel: true,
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
                    style={{ background: theme.frameBg, borderColor: 'rgba(15,23,42,0.22)' }}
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
                        <span className="px-2 py-0.5 rounded-sm bg-slate-900/10 text-slate-600 font-mono text-[9.5px] font-black tracking-wider">
                            {course.slot}节 · {course.time}
                        </span>
                    </div>
                )}
            </div>

            {/* 主体卡片：干净纯色舞萌文件夹外框 */}
            <div
                className="relative rounded-xl rounded-tl-none overflow-hidden border-2 shadow-sm"
                style={{ background: theme.frameBg, borderColor: 'rgba(15,23,42,0.22)' }}
            >
                {/* 极简几何圆环底纹 */}
                <div
                    className="pointer-events-none absolute -top-10 -right-8 w-52 h-52 rounded-full border-[14px] opacity-55"
                    style={{ borderColor: theme.ringColor }}
                />

                {/* 内嵌信息面板 */}
                <div className="relative z-10 p-2 pb-1.5">
                    <div className={`rounded-lg p-2.5 border border-black/15 space-y-2 ${theme.innerPanelBg}`}>
                        {/* 曲绘 + 课程名 + 时间地点 */}
                        <div className="flex items-center gap-2.5">
                            {jacketUrl && (
                                <img
                                    src={jacketUrl}
                                    alt={course.name}
                                    className="w-12 h-12 shrink-0 rounded-md border border-black/15 object-cover shadow-sm"
                                />
                            )}
                            <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-1.5">
                                    <span className={`px-1.5 py-0.5 rounded-sm text-[9.5px] font-black ${
                                        isBoss ? 'bg-rose-600 text-white' : 'bg-slate-800 text-white'
                                    }`}>
                                        {isBoss ? '期末' : `${course.slot}节`}
                                    </span>
                                    <span className={`text-[11px] font-mono font-bold truncate ${theme.subText}`}>
                                        {course.time}
                                    </span>
                                    {course.isCustom && (
                                        <button
                                            type="button"
                                            onClick={onDelete}
                                            title="移除此自定义课程"
                                            className="ml-auto px-1.5 py-0.5 bg-slate-200 hover:bg-rose-600 text-slate-800 hover:text-white text-[10px] font-black cursor-pointer"
                                        >
                                            ✕
                                        </button>
                                    )}
                                </div>
                                <div className="text-[14.5px] font-black truncate mt-0.5 leading-snug">
                                    {course.name}
                                </div>
                                <div className={`text-[11px] font-semibold truncate mt-0.5 ${theme.subText}`}>
                                    📍 {course.room}{!isBoss && course.teacher ? ` · ${course.teacher}` : ''}
                                </div>
                            </div>
                        </div>

                        {/* 期末魔王曲：直角几何血量条 + 来源芯片 */}
                        {isBoss && (
                            <div className={`border-2 p-2 space-y-1.5 ${
                                theme.isLightPanel ? 'bg-slate-50 border-slate-900' : 'bg-slate-950 border-slate-700'
                            }`}>
                                <div className="flex items-center justify-between gap-2 text-[10px] font-black">
                                    <span className={
                                        course.bossSettled && course.bossResult === 'clear'
                                            ? 'text-emerald-500'
                                            : bossDead
                                                ? 'text-rose-500'
                                                : theme.isLightPanel
                                                    ? 'text-slate-800'
                                                    : (course.bossEntryLife === 1 ? 'text-rose-400' : 'text-amber-300')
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
                                    <span className={`shrink-0 font-mono ${theme.isLightPanel ? 'text-slate-600' : 'text-rose-300'}`}>
                                        {Math.round(lifePct)}%
                                    </span>
                                </div>
                                <div className={`h-2.5 w-full border border-slate-900 overflow-hidden ${theme.isLightPanel ? 'bg-slate-200' : 'bg-slate-800'}`}>
                                    <div
                                        className={`h-full transition-all duration-300 ${
                                            bossDead
                                                ? 'bg-slate-500'
                                                : lifePct <= 30
                                                    ? 'bg-rose-600'
                                                    : lifePct <= 70
                                                        ? 'bg-amber-400'
                                                        : 'bg-emerald-500'
                                        }`}
                                        style={{ width: `${lifePct}%` }}
                                    />
                                </div>
                                {Array.isArray(course.bossLifeLogs) && course.bossLifeLogs.length > 0 && (
                                    <div className="flex flex-wrap gap-1 pt-0.5">
                                        {course.bossLifeLogs.map((lg, li) => (
                                            <span
                                                key={li}
                                                className={`px-1.5 py-0.5 text-[9.5px] font-bold border ${
                                                    lg.tone === 'bad'
                                                        ? (theme.isLightPanel ? 'bg-rose-100 border-rose-400 text-rose-800' : 'bg-rose-950 border-rose-500 text-rose-200')
                                                        : lg.tone === 'warn'
                                                            ? (theme.isLightPanel ? 'bg-amber-100 border-amber-400 text-amber-800' : 'bg-amber-950 border-amber-500 text-amber-200')
                                                            : lg.tone === 'good'
                                                                ? (theme.isLightPanel ? 'bg-emerald-100 border-emerald-400 text-emerald-800' : 'bg-emerald-950 border-emerald-500 text-emerald-200')
                                                                : (theme.isLightPanel ? 'bg-slate-200 border-slate-400 text-slate-700' : 'bg-slate-800 border-slate-600 text-slate-300')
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
                        <div className="pt-1 border-t border-black/5 flex items-center justify-between gap-2.5 text-[11px]">
                            <div className="min-w-0 space-y-0.5">
                                <div className={`font-bold truncate leading-snug ${
                                    isBoss
                                        ? (theme.isLightPanel ? 'text-rose-700' : 'text-rose-300')
                                        : isChallenge
                                            ? (theme.isLightPanel ? 'text-[#db2777]' : 'text-pink-300')
                                            : theme.subText
                                }`}>
                                    {course.challengeText}
                                </div>
                                <div className={`font-bold truncate leading-snug ${theme.isLightPanel ? 'text-amber-700' : 'text-amber-300'}`}>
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
                                className={`shrink-0 px-3 py-1.5 rounded-md font-black text-[11px] cursor-pointer transition disabled:opacity-55 disabled:cursor-not-allowed ${
                                    course.status === 'clear'
                                        ? 'bg-emerald-500 text-white border border-emerald-600 shadow-sm'
                                        : !course.hasEnded
                                            ? (theme.isLightPanel
                                                ? 'bg-slate-100 text-slate-500 border border-slate-300'
                                                : 'bg-slate-800 text-slate-400 border border-slate-600')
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

                {/* 底部：左下大号硬描边难度名 + 右下内凹圆弧纯色角标 LV XX.X */}
                <div className="relative z-10 flex items-end justify-between pl-3.5 pt-0.5">
                    <div
                        className="pb-1.5 text-[22px] sm:text-[24px] font-black tracking-wide leading-none select-none"
                        style={theme.footerLabelStyle}
                    >
                        {theme.label}
                    </div>

                    <div
                        className="relative pl-4 pr-3 pt-1.5 pb-1 rounded-tl-[20px] border-t border-l border-slate-900/25 flex items-baseline gap-0.5 min-w-[104px] justify-end"
                        style={{ background: theme.cornerBg }}
                    >
                        <span
                            className="text-[11px] font-black tracking-wider leading-none mr-1"
                            style={{
                                color: theme.lvFill,
                                WebkitTextStroke: `2.4px ${theme.lvStroke}`,
                                paintOrder: 'stroke fill',
                            }}
                        >
                            LV
                        </span>
                        <span
                            className="font-black italic leading-[0.86] tracking-tighter"
                            style={{
                                fontFamily: '"Barlow", system-ui, -apple-system, sans-serif',
                                color: theme.lvFill,
                                WebkitTextStroke: `3.6px ${theme.lvStroke}`,
                                paintOrder: 'stroke fill',
                            }}
                        >
                            <span className="text-[31px] sm:text-[34px]">{intPart}</span>
                            <span className="text-[18px] sm:text-[20px]">.{decPart}</span>
                        </span>
                    </div>
                </div>
            </div>
        </div>
    );
}
