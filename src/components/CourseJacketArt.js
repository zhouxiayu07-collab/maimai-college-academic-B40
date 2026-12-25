'use client';

import { useMemo } from 'react';

const SUBJECT_PALETTE = {
    math:     { bg: '#1e3a8a', panel: '#2563eb', acc1: '#7dd3fc', acc2: '#facc15', code: 'MATH' },
    optic:    { bg: '#0f172a', panel: '#312e81', acc1: '#38bdf8', acc2: '#f472b6', code: 'OPTC' },
    physics:  { bg: '#2e1065', panel: '#6d28d9', acc1: '#c4b5fd', acc2: '#38bdf8', code: 'PHYS' },
    ee:       { bg: '#083344', panel: '#0e7490', acc1: '#67e8f9', acc2: '#fde047', code: 'ELEC' },
    cs:       { bg: '#4c0519', panel: '#be123c', acc1: '#fda4af', acc2: '#fde047', code: 'CODE' },
    mech:     { bg: '#451a03', panel: '#b45309', acc1: '#fde68a', acc2: '#fb923c', code: 'MECH' },
    chem:     { bg: '#042f2e', panel: '#0f766e', acc1: '#5eead4', acc2: '#bae6fd', code: 'CHEM' },
    bio:      { bg: '#14532d', panel: '#15803d', acc1: '#bbf7d0', acc2: '#fde047', code: 'BIOS' },
    econ:     { bg: '#422006', panel: '#a16207', acc1: '#fde68a', acc2: '#7dd3fc', code: 'ECON' },
    eng:      { bg: '#500724', panel: '#be185d', acc1: '#fbcfe8', acc2: '#fde047', code: 'LANG' },
    intro:    { bg: '#0c4a6e', panel: '#0284c7', acc1: '#7dd3fc', acc2: '#86efac', code: 'ENGR' },
    politics: { bg: '#450a0a', panel: '#b91c1c', acc1: '#fca5a5', acc2: '#fde047', code: 'CIVI' },
    art:      { bg: '#3b0764', panel: '#a21caf', acc1: '#f0abfc', acc2: '#5eead4', code: 'ARTS' },
    pe:       { bg: '#082f49', panel: '#0891b2', acc1: '#a5f3fc', acc2: '#bef264', code: 'SPRT' },
    lab:      { bg: '#064e3b', panel: '#0d9488', acc1: '#99f6e4', acc2: '#fde047', code: 'LABS' },
    general:  { bg: '#1e293b', panel: '#4f46e5', acc1: '#a5b4fc', acc2: '#38bdf8', code: 'CORE' },
};

const TIER_SPEC = {
    REMASTER: { short: 'Re:M', accent: '#9333ea', accent2: '#38bdf8', frame: '#e9d5ff', badgeBg: '#ffffff', badgeInk: '#6b21a8', isLight: true },
    MASTER:   { short: 'MAS',  accent: '#8b5cf6', accent2: '#38bdf8', frame: '#7c3aed', badgeBg: '#7c3aed', badgeInk: '#ffffff', isLight: false },
    EXPERT:   { short: 'EXP',  accent: '#f43f5e', accent2: '#facc15', frame: '#e11d48', badgeBg: '#e11d48', badgeInk: '#ffffff', isLight: false },
    ADVANCED: { short: 'ADV',  accent: '#f59e0b', accent2: '#fde047', frame: '#d97706', badgeBg: '#f59e0b', badgeInk: '#0f172a', isLight: false },
    BASIC:    { short: 'BAS',  accent: '#22c55e', accent2: '#86efac', frame: '#16a34a', badgeBg: '#16a34a', badgeInk: '#ffffff', isLight: false },
};

function hashSeed(str) {
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) {
        h ^= str.charCodeAt(i);
        h = Math.imul(h, 16777619);
    }
    return Math.abs(h);
}

function SubjectGlyph({ iconKey, color, accent }) {
    switch (iconKey) {
        case 'math':
            return (
                <g stroke={color} strokeWidth="6" strokeLinecap="square" strokeLinejoin="miter" fill="none">
                    <polyline points="72,30 30,30 56,50 30,70 72,70" />
                    <rect x="64" y="45" width="8" height="8" fill={accent} stroke="none" />
                </g>
            );
        case 'cs':
            return (
                <g stroke={color} strokeWidth="5.5" strokeLinecap="square" strokeLinejoin="miter" fill="none">
                    <polyline points="38,34 22,50 38,66" />
                    <polyline points="62,34 78,50 62,66" />
                    <line x1="55" y1="30" x2="45" y2="70" stroke={accent} />
                </g>
            );
        case 'ee':
            return (
                <g fill="none">
                    <polygon points="56,22 30,54 48,54 42,78 72,44 53,44" fill={accent} />
                    <polyline points="20,50 28,50" stroke={color} strokeWidth="4" />
                    <polyline points="72,50 80,50" stroke={color} strokeWidth="4" />
                </g>
            );
        case 'optic':
            return (
                <g fill="none">
                    <polygon points="50,24 76,72 24,72" stroke={color} strokeWidth="5" strokeLinejoin="miter" />
                    <line x1="16" y1="48" x2="41" y2="48" stroke={accent} strokeWidth="4.5" />
                    <line x1="60" y1="44" x2="84" y2="34" stroke="#38bdf8" strokeWidth="3.5" />
                    <line x1="62" y1="52" x2="84" y2="52" stroke="#facc15" strokeWidth="3.5" />
                    <line x1="60" y1="60" x2="84" y2="70" stroke="#f472b6" strokeWidth="3.5" />
                </g>
            );
        case 'physics':
            return (
                <g fill="none" stroke={color} strokeWidth="4">
                    <polygon points="50,22 76,50 50,78 24,50" />
                    <polygon points="30,30 70,30 70,70 30,70" stroke={accent} strokeWidth="3" />
                    <rect x="44" y="44" width="12" height="12" fill={accent} stroke="none" />
                </g>
            );
        case 'mech':
            return (
                <g fill="none">
                    <polygon points="50,22 74,36 74,64 50,78 26,64 26,36" stroke={color} strokeWidth="5.5" />
                    <polygon points="50,36 62,43 62,57 50,64 38,57 38,43" fill={accent} />
                </g>
            );
        case 'chem':
            return (
                <g fill="none">
                    <polygon points="50,24 72,37 72,63 50,76 28,63 28,37" stroke={color} strokeWidth="5" />
                    <line x1="50" y1="34" x2="64" y2="42" stroke={accent} strokeWidth="4" />
                    <line x1="64" y1="58" x2="50" y2="66" stroke={accent} strokeWidth="4" />
                    <line x1="36" y1="42" x2="36" y2="58" stroke={accent} strokeWidth="4" />
                </g>
            );
        case 'bio':
            return (
                <g fill="none" strokeWidth="5" strokeLinecap="square">
                    <polyline points="32,24 68,50 32,76" stroke={color} />
                    <polyline points="68,24 32,50 68,76" stroke={accent} />
                    <line x1="38" y1="36" x2="62" y2="36" stroke={color} strokeWidth="3" />
                    <line x1="38" y1="64" x2="62" y2="64" stroke={color} strokeWidth="3" />
                </g>
            );
        case 'econ':
            return (
                <g fill="none">
                    <rect x="26" y="54" width="11" height="22" fill={color} />
                    <rect x="44" y="42" width="11" height="34" fill={accent} />
                    <rect x="62" y="28" width="11" height="48" fill={color} />
                    <polyline points="24,42 48,30 74,20" stroke={accent} strokeWidth="4" />
                </g>
            );
        case 'eng':
            return (
                <g fill="none" stroke={color} strokeWidth="5.5" strokeLinecap="square" strokeLinejoin="miter">
                    <polyline points="28,72 50,26 72,72" />
                    <line x1="36" y1="56" x2="64" y2="56" stroke={accent} />
                </g>
            );
        case 'politics':
            return (
                <g fill="none">
                    <polygon points="50,22 58,42 80,42 62,55 69,76 50,63 31,76 38,55 20,42 42,42" fill={accent} />
                    <polygon points="50,36 55,48 45,48" fill={color} />
                </g>
            );
        case 'art':
            return (
                <g fill="none">
                    <polygon points="50,20 60,40 80,50 60,60 50,80 40,60 20,50 40,40" fill={color} />
                    <polygon points="50,36 56,44 64,50 56,56 50,64 44,56 36,50 44,44" fill={accent} />
                </g>
            );
        case 'pe':
            return (
                <g fill="none" strokeWidth="5.5" strokeLinecap="square">
                    <polyline points="24,62 44,42 56,54 76,30" stroke={accent} />
                    <polyline points="62,30 76,30 76,44" stroke={accent} />
                    <line x1="24" y1="74" x2="76" y2="74" stroke={color} strokeWidth="4" />
                </g>
            );
        case 'lab':
            return (
                <g fill="none">
                    <polygon points="40,24 60,24 60,40 76,72 24,72 40,40" stroke={color} strokeWidth="5" strokeLinejoin="miter" />
                    <polygon points="33,58 67,58 72,68 28,68" fill={accent} />
                </g>
            );
        case 'intro':
            return (
                <g fill="none">
                    <polygon points="50,22 78,50 50,78 22,50" stroke={color} strokeWidth="5" />
                    <polygon points="50,36 64,50 50,64 36,50" fill={accent} />
                </g>
            );
        default:
            return (
                <g fill="none">
                    <polygon points="50,22 76,50 50,78 24,50" fill={color} />
                    <polygon points="50,34 64,50 50,66 36,50" fill={accent} />
                </g>
            );
    }
}

/**
 * 几何平面街机风程序化曲绘（纯 SVG 矢量，36px 移动端 ~ 62px+ 桌面端全尺寸零模糊）
 * - 针对 13+ / 14+ MASTER / Re:MASTER / 期末魔王曲强化棱镜斜切与高阶徽章视觉层级
 * - showBadges=false 适用于轨道节点（节点自身已有右上 ✓ 与底部节次条，隐藏四角文字角标并上移主图形避免遮挡）
 */
export default function CourseJacketArt({ course, size = 'md', showBadges = true, className = '' }) {
    const iconKey = course?.iconKey || course?.courseForJacket?.meta?.icon || 'general';
    const isLab = Boolean(course?.courseForJacket?.meta?.isLab);
    const isCourseDesign = Boolean(course?.courseForJacket?.meta?.isCourseDesign);
    const tierKey = String(course?.tier || 'MASTER').toUpperCase();
    const levelNum = Number(course?.level) || 12.0;
    const isBoss = Boolean(course?.isBoss);
    const isRemaster = tierKey === 'REMASTER';
    const isHighTier = isBoss || isRemaster || tierKey === 'MASTER' || levelNum >= 13.0;
    const isCompact = size === 'sm' || !showBadges;

    const pal = SUBJECT_PALETTE[iconKey] || SUBJECT_PALETTE.general;
    const tier = TIER_SPEC[tierKey] || TIER_SPEC.MASTER;
    const seed = useMemo(() => hashSeed(`${course?.name || ''}|${iconKey}|${tierKey}`), [course?.name, iconKey, tierKey]);
    const flip = seed % 2 === 1;

    // 配色矩阵：魔王曲黑红金、Re:MASTER 瓷白紫棱镜、其余学科深底纯色几何
    const baseBg = isBoss ? '#09090b' : isRemaster ? '#faf5ff' : pal.bg;
    const splitPanel = isBoss ? '#9f1239' : isRemaster ? '#e9d5ff' : pal.panel;
    const glyphMain = isBoss ? '#ffffff' : isRemaster ? '#581c87' : '#ffffff';
    const glyphAccent = isBoss ? '#facc15' : isRemaster ? '#9333ea' : pal.acc2;
    const badgeLabel = isBoss ? 'BOSS' : (levelNum >= 14.0 && !isRemaster ? '14+' : levelNum >= 13.5 && tierKey === 'MASTER' ? '13+' : tier.short);

    return (
        <svg
            viewBox="0 0 100 100"
            role="img"
            aria-label={course?.name || pal.code}
            className={`block select-none ${className}`}
            shapeRendering="geometricPrecision"
        >
            {/* 1. 纯色基底 */}
            <rect x="0" y="0" width="100" height="100" fill={baseBg} />

            {/* 2. 主斜切几何色块（无模糊渐变，按课名确定性翻转方向） */}
            <polygon
                points={flip ? '0,0 100,0 100,48 0,76' : '0,0 100,0 100,76 0,48'}
                fill={splitPanel}
            />

            {/* 3. 高阶曲目专属几何纹理：魔王曲警示斜纹 / Re:MASTER 棱镜切面 / MASTER 13+ 电光折线 */}
            {isBoss ? (
                <g>
                    <polygon points="0,0 26,0 0,26" fill="#facc15" />
                    <polygon points="100,100 68,100 100,68" fill="#e11d48" />
                    <line x1="-6" y1="84" x2="84" y2="-6" stroke="#f43f5e" strokeWidth="4" opacity="0.55" />
                    <line x1="16" y1="106" x2="106" y2="16" stroke="#facc15" strokeWidth="3" opacity="0.65" />
                </g>
            ) : isRemaster ? (
                <g>
                    <polygon points="0,0 44,0 0,44" fill="#c084fc" opacity="0.55" />
                    <polygon points="100,0 100,38 66,0" fill="#38bdf8" opacity="0.5" />
                    <polygon points="0,100 36,100 0,64" fill="#f472b6" opacity="0.45" />
                    <polygon points="100,100 54,100 100,54" fill="#a855f7" opacity="0.45" />
                    <polyline points="8,88 88,8" stroke="#ffffff" strokeWidth="3" opacity="0.9" />
                </g>
            ) : isHighTier ? (
                <g>
                    <polygon points="0,0 32,0 0,32" fill={tier.accent2} opacity="0.35" />
                    <polygon points="100,100 66,100 100,66" fill={pal.acc1} opacity="0.35" />
                    <line x1="0" y1="74" x2="100" y2="28" stroke={pal.acc1} strokeWidth="3" opacity="0.5" />
                </g>
            ) : (
                <g>
                    <polygon points="100,100 72,100 100,72" fill={pal.acc1} opacity="0.28" />
                    <line x1="0" y1="68" x2="100" y2="38" stroke="#ffffff" strokeWidth="2" opacity="0.22" />
                </g>
            )}

            {/* 4. 中心学科矢量图标（轨道节点紧凑模式略微上移，避开底部节次条零遮挡） */}
            <g transform={isCompact ? 'translate(50 42) scale(0.96) translate(-50 -50)' : 'translate(50 47) scale(0.84) translate(-50 -50)'}>
                <SubjectGlyph iconKey={iconKey} color={glyphMain} accent={glyphAccent} />
            </g>

            {/* 5. 高对比顶部难度角标（仅详情卡/领奖弹窗展示四角文字，轨道节点保持纯净无遮挡） */}
            {!isCompact && (
                <>
                    <polygon
                        points="58,0 100,0 100,20 66,20"
                        fill={isBoss ? '#e11d48' : tier.badgeBg}
                    />
                    <text
                        x="81"
                        y="14"
                        textAnchor="middle"
                        fill={isBoss ? '#ffffff' : tier.badgeInk}
                        fontSize="10.5"
                        fontWeight="900"
                        fontFamily='"Barlow", system-ui, sans-serif'
                        letterSpacing="0.4"
                    >
                        {badgeLabel}
                    </text>

                    {/* 底部左学科 4 字符印章 */}
                    <rect
                        x="0"
                        y="80"
                        width="44"
                        height="20"
                        fill={isRemaster ? '#581c87' : 'rgba(15,23,42,0.88)'}
                    />
                    <text
                        x="22"
                        y="93.5"
                        textAnchor="middle"
                        fill="#ffffff"
                        fontSize="10"
                        fontWeight="900"
                        fontFamily='"Barlow", system-ui, sans-serif'
                        letterSpacing="0.8"
                    >
                        {pal.code}
                    </text>

                    {/* 实验 / 课程设计角标（对齐 rating.js isLab / isCourseDesign 语义） */}
                    {isLab && (
                        <>
                            <rect
                                x="66"
                                y="80"
                                width="34"
                                height="20"
                                fill={isCourseDesign ? '#e11d48' : '#0f766e'}
                            />
                            <text
                                x="83"
                                y="93.5"
                                textAnchor="middle"
                                fill="#ffffff"
                                fontSize="9.5"
                                fontWeight="900"
                                fontFamily='"Barlow", system-ui, sans-serif'
                                letterSpacing="0.5"
                            >
                                {isCourseDesign ? 'DES' : 'LAB'}
                            </text>
                        </>
                    )}
                </>
            )}

            {/* 6. 极细内描边锁定外框锐度 */}
            <rect
                x="1.5"
                y="1.5"
                width="97"
                height="97"
                fill="none"
                stroke={isBoss ? '#facc15' : isRemaster ? '#9333ea' : 'rgba(255,255,255,0.28)'}
                strokeWidth={isBoss || isRemaster ? '3' : '2'}
            />
        </svg>
    );
}
