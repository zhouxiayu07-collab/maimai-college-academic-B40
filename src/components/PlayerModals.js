'use client';

import { useRef, useState } from 'react';
import ASSET_MANIFEST from '../../public/assets/manifest.json';

function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        if (!file) return reject(new Error('未选择文件'));
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('读取图片失败'));
        reader.readAsDataURL(file);
    });
}

/**
 * 1) 装扮 / 昵称 / 头像弹窗（统一课表跑图浅色街机风格）
 */
export function DressModal({
    open,
    onClose,
    b50,
    profile,
    prefs,
    displayName,
    onSaveProfile,
    onSavePrefs,
}) {
    const avatarInputRef = useRef(null);
    const [tab, setTab] = useState('plates');
    const [query, setQuery] = useState('');
    const [nickInput, setNickInput] = useState(profile.nickname || '');

    if (!open || !b50) return null;

    const baseLabel = (u) => {
        const m = String(u || '').match(/UI_(Plate|Icon|Frame)_(\d+)/);
        if (m) return `${m[1] === 'Plate' ? '姓名框' : '头像'} #${m[2]}`;
        return String(u || '').split('/').pop()?.replace(/\.(png|webp|jpg)$/i, '') || '素材';
    };
    const q = query.trim().toLowerCase();
    const plateItems = (ASSET_MANIFEST.plates || [])
        .map(url => ({ url, label: baseLabel(url) }))
        .filter(it => !q || it.label.toLowerCase().includes(q) || it.url.toLowerCase().includes(q));
    const iconItems = (ASSET_MANIFEST.icons || [])
        .map(url => ({ url, label: baseLabel(url) }))
        .filter(it => !q || it.label.toLowerCase().includes(q) || it.url.toLowerCase().includes(q));
    const danItems = (b50.shinDanTiers || [])
        .map(d => ({ ...d, url: ASSET_MANIFEST.danPlates?.[d.plateKey] || '' }))
        .filter(d => d.url && (!q || d.label.toLowerCase().includes(q)));

    const previewPlateUrl = prefs.selectedPlateUrl || (ASSET_MANIFEST.plates?.[0] || '');
    const previewIconUrl = profile.avatarDataUrl || prefs.selectedIconUrl || (ASSET_MANIFEST.icons?.[0] || '');

    const handleAvatarUpload = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const dataUrl = await fileToDataUrl(file);
            onSaveProfile({ avatarDataUrl: dataUrl });
            onSavePrefs({ selectedIconUrl: '' });
        } catch {}
    };

    const handleNickSave = () => {
        const v = nickInput.trim();
        onSaveProfile({ nickname: v });
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="reward-pop w-full max-w-[420px] max-h-[86vh] flex flex-col rounded-3xl bg-white text-slate-900 border-2 border-white shadow-2xl overflow-hidden">
                <div className="bg-gradient-to-r from-[#454aa8] via-[#6d5ce7] to-[#ec4899] text-white px-4 py-2.5 flex items-center justify-between shrink-0">
                    <span className="font-black text-xs tracking-wide">🎨 姓名框 / 头像 / 昵称装扮</span>
                    <button type="button" onClick={onClose} className="w-6 h-6 rounded-full bg-white/20 text-xs font-black cursor-pointer">
                        ✕
                    </button>
                </div>

                {/* 实时名牌预览 + 昵称/上传头像 */}
                <div className="p-3 bg-purple-50/70 border-b border-purple-100 space-y-2 shrink-0">
                    <div className="relative h-[74px] w-full rounded-2xl overflow-hidden border-2 border-white shadow bg-gradient-to-r from-sky-200 via-pink-100 to-purple-200 flex items-center gap-2.5 p-2">
                        {previewPlateUrl && (
                            <img src={previewPlateUrl} alt="预览姓名框" className="absolute inset-0 w-full h-full object-cover pointer-events-none" />
                        )}
                        <div
                            className="absolute inset-y-0 left-0 w-[68%] pointer-events-none"
                            style={{ background: 'linear-gradient(90deg, rgba(255,255,255,0.96) 0%, rgba(255,255,255,0.88) 65%, rgba(255,255,255,0) 100%)' }}
                        />
                        <button
                            type="button"
                            onClick={() => avatarInputRef.current?.click()}
                            className="relative z-10 w-12 h-12 shrink-0 rounded-xl border-2 border-white overflow-hidden shadow bg-gradient-to-br from-pink-400 to-sky-400 cursor-pointer"
                            title="点击上传本地头像"
                        >
                            {previewIconUrl ? (
                                <img src={previewIconUrl} alt="头像" className="w-full h-full object-cover" />
                            ) : (
                                <span className="text-white font-black text-lg">☺</span>
                            )}
                            <span className="absolute inset-x-0 bottom-0 bg-black/55 text-white text-[8px] font-bold py-0.5 text-center">
                                上传
                            </span>
                        </button>
                        <input ref={avatarInputRef} type="file" accept="image/*" onChange={handleAvatarUpload} className="hidden" />
                        <div className="relative z-10 flex-1 min-w-0">
                            <div className="flex items-center gap-1">
                                <span className="px-1.5 py-0.5 rounded bg-gradient-to-r from-[#454aa8] to-[#ec4899] text-white font-mono font-black text-[10px]">
                                    DX {b50.totalRating}
                                </span>
                                <span className="px-1.5 py-0.5 rounded text-white font-black text-[10px]" style={{ background: b50.dan.color }}>
                                    {b50.dan.label}
                                </span>
                            </div>
                            <div className="text-sm font-black truncate mt-0.5">{nickInput.trim() || displayName}</div>
                        </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                        <input
                            type="text"
                            value={nickInput}
                            maxLength={16}
                            onChange={(e) => setNickInput(e.target.value)}
                            onBlur={handleNickSave}
                            onKeyDown={(e) => { if (e.key === 'Enter') { handleNickSave(); e.currentTarget.blur(); } }}
                            placeholder="自定义显示昵称（默认 USSTer）"
                            className="flex-1 rounded-xl border border-purple-200 bg-white px-2.5 py-1.5 text-xs font-bold outline-none focus:border-indigo-500"
                        />
                        <button
                            type="button"
                            onClick={handleNickSave}
                            className="px-3 py-1.5 rounded-xl bg-gradient-to-r from-[#4b4fb8] to-[#ec4899] text-white text-xs font-bold shadow cursor-pointer"
                        >
                            保存昵称
                        </button>
                    </div>
                </div>

                {/* 标签与搜索 */}
                <div className="px-3 pt-2 pb-1.5 flex items-center gap-1.5 shrink-0 border-b border-slate-100">
                    {[
                        { k: 'plates', l: `姓名框 (${plateItems.length})` },
                        { k: 'dan', l: `段位框 (${danItems.length})` },
                        { k: 'icons', l: `头像 (${iconItems.length})` },
                    ].map(t => (
                        <button
                            key={t.k}
                            type="button"
                            onClick={() => setTab(t.k)}
                            className={`flex-1 py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer ${
                                tab === t.k
                                    ? 'bg-gradient-to-r from-[#4b4fb8] to-[#ec4899] text-white shadow-sm'
                                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                            }`}
                        >
                            {t.l}
                        </button>
                    ))}
                </div>

                <div className="px-3 pt-2 shrink-0">
                    <input
                        type="text"
                        value={query}
                        onChange={(e) => setQuery(e.target.value)}
                        placeholder="搜索编号或名称…"
                        className="w-full rounded-xl border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-xs outline-none focus:border-indigo-400"
                    />
                </div>

                <div className="p-3 overflow-y-auto flex-1">
                    {tab === 'plates' && (
                        <div className="grid grid-cols-2 gap-2">
                            {plateItems.map(it => {
                                const sel = prefs.selectedPlateUrl === it.url;
                                return (
                                    <button
                                        key={it.url}
                                        type="button"
                                        onClick={() => onSavePrefs({ selectedPlateUrl: it.url })}
                                        className={`rounded-xl overflow-hidden border-2 text-left transition cursor-pointer ${
                                            sel ? 'border-pink-500 ring-2 ring-pink-300' : 'border-slate-200 hover:border-indigo-300'
                                        }`}
                                    >
                                        <img src={it.url} alt={it.label} className="w-full h-12 object-cover" />
                                        <div className="px-2 py-1 text-[10px] font-bold truncate bg-white">{it.label}</div>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {tab === 'dan' && (
                        <div className="space-y-2">
                            {danItems.map(d => {
                                const sel = prefs.selectedPlateUrl === d.url;
                                return (
                                    <button
                                        key={d.id}
                                        type="button"
                                        disabled={!d.unlocked}
                                        onClick={() => d.unlocked && onSavePrefs({ selectedPlateUrl: d.url })}
                                        className={`w-full rounded-xl overflow-hidden border-2 text-left transition ${
                                            !d.unlocked
                                                ? 'border-slate-200 opacity-55 cursor-not-allowed'
                                                : sel
                                                    ? 'border-amber-500 ring-2 ring-amber-300 cursor-pointer'
                                                    : 'border-slate-200 hover:border-amber-400 cursor-pointer'
                                        }`}
                                    >
                                        <img src={d.url} alt={d.label} className="w-full h-14 object-cover" />
                                        <div className="px-2.5 py-1.5 bg-white flex items-center justify-between text-[11px]">
                                            <span className="font-black">{d.label} · {d.desc}</span>
                                            <span className={`font-bold ${d.unlocked ? 'text-emerald-600' : 'text-slate-400'}`}>
                                                {d.unlocked ? (sel ? '使用中 ✓' : '点击装备') : d.progress}
                                            </span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {tab === 'icons' && (
                        <div className="grid grid-cols-4 gap-2">
                            {iconItems.map(it => {
                                const sel = !profile.avatarDataUrl && prefs.selectedIconUrl === it.url;
                                return (
                                    <button
                                        key={it.url}
                                        type="button"
                                        onClick={() => {
                                            onSaveProfile({ avatarDataUrl: '' });
                                            onSavePrefs({ selectedIconUrl: it.url });
                                        }}
                                        className={`rounded-xl overflow-hidden border-2 transition cursor-pointer ${
                                            sel ? 'border-pink-500 ring-2 ring-pink-300' : 'border-slate-200 hover:border-indigo-300'
                                        }`}
                                    >
                                        <img src={it.url} alt={it.label} className="w-full aspect-square object-cover" />
                                    </button>
                                );
                            })}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

/**
 * 2) 段位 / 牌子 / 称号 / 倍率与FC 综合弹窗（统一课表跑图浅色街机风格）
 */
export function ChallengeAndTuneModal({
    open,
    onClose,
    b50,
    prefs,
    equippedPlate,
    equippedTitle,
    onSavePrefs,
}) {
    const [tab, setTab] = useState('plate');
    if (!open || !b50) return null;

    const toggleAttendance = (key) => {
        const map = { ...(prefs.attendanceMap || {}) };
        map[key] = map[key] === true ? false : true;
        onSavePrefs({ attendanceMap: map });
    };

    const updateMul = (key, val) => {
        const map = { ...(prefs.multiplierMap || {}) };
        if (val === '' || val == null) delete map[key];
        else map[key] = Number(val);
        onSavePrefs({ multiplierMap: map });
    };

    return (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-3">
            <div className="reward-pop w-full max-w-[440px] max-h-[86vh] flex flex-col rounded-3xl bg-white text-slate-900 border-2 border-white shadow-2xl overflow-hidden">
                <div className="bg-gradient-to-r from-[#454aa8] via-[#6d5ce7] to-[#ec4899] text-white px-4 py-2.5 flex items-center justify-between shrink-0">
                    <div>
                        <div className="font-black text-xs tracking-wide">🏅 段位认定 / 牌子 / 称号 / FC微调</div>
                        <div className="text-[10px] opacity-90">
                            {b50.dan.label} · 已解锁 {b50.unlockedPlates.length}/{b50.plates.length} 牌子
                        </div>
                    </div>
                    <button type="button" onClick={onClose} className="w-6 h-6 rounded-full bg-white/20 text-xs font-black cursor-pointer">
                        ✕
                    </button>
                </div>

                <div className="px-3 pt-2.5 pb-2 grid grid-cols-4 gap-1.5 bg-slate-50 border-b border-slate-100 shrink-0">
                    {[
                        { k: 'plate', l: '牌子' },
                        { k: 'title', l: '称号' },
                        { k: 'dan', l: '段位' },
                        { k: 'tune', l: '倍率/FC' },
                    ].map(t => (
                        <button
                            key={t.k}
                            type="button"
                            onClick={() => setTab(t.k)}
                            className={`py-1.5 rounded-xl text-[11px] font-black transition cursor-pointer ${
                                tab === t.k
                                    ? 'bg-gradient-to-r from-[#4b4fb8] to-[#ec4899] text-white shadow-sm'
                                    : 'bg-white border border-slate-200 text-slate-600'
                            }`}
                        >
                            {t.l}
                        </button>
                    ))}
                </div>

                <div className="p-3 overflow-y-auto flex-1 space-y-2">
                    {tab === 'plate' && (
                        <>
                            <div className="flex items-center justify-between text-[11px] px-1">
                                <span className="font-bold text-slate-500">专业大类：{b50.majorTrackLabel || '通用'}</span>
                                <button
                                    type="button"
                                    onClick={() => onSavePrefs({ showPlate: prefs.showPlate === false })}
                                    className={`px-2 py-0.5 rounded-full font-bold border cursor-pointer ${
                                        prefs.showPlate !== false
                                            ? 'bg-emerald-50 border-emerald-300 text-emerald-700'
                                            : 'bg-slate-100 border-slate-300 text-slate-500'
                                    }`}
                                >
                                    B40展示牌子：{prefs.showPlate !== false ? '开' : '关'}
                                </button>
                            </div>
                            <div className="space-y-1.5">
                                {b50.plates.map(p => {
                                    const isEq = equippedPlate?.id === p.id;
                                    const bgClass = p.kind === '神'
                                        ? 'from-pink-400 via-purple-500 to-sky-400'
                                        : p.kind === '将'
                                            ? 'from-amber-400 to-rose-500'
                                            : 'from-emerald-400 to-teal-600';
                                    return (
                                        <button
                                            key={p.id}
                                            type="button"
                                            disabled={!p.unlocked}
                                            onClick={() => onSavePrefs({ equippedPlateId: p.id })}
                                            className={`w-full text-left rounded-xl border p-2 flex items-center gap-2.5 transition ${
                                                p.unlocked
                                                    ? (isEq ? 'border-pink-400 bg-pink-50/70' : 'bg-white border-slate-200 hover:border-indigo-300 cursor-pointer')
                                                    : 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed'
                                            }`}
                                        >
                                            <span className={`shrink-0 w-16 text-center py-1 rounded-lg text-[11px] font-black text-white bg-gradient-to-r ${p.unlocked ? bgClass : 'from-slate-400 to-slate-500'}`}>
                                                {p.label}
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <div className="text-[11px] font-bold truncate">{p.style.tag} · {p.progress}</div>
                                                <div className="text-[10px] text-slate-500 truncate">
                                                    {isEq ? '当前佩戴中 ✓' : (p.unlocked ? '点击佩戴' : (p.pending > 0 ? `待修 ${p.pending} 门` : p.desc))}
                                                </div>
                                            </div>
                                        </button>
                                    );
                                })}
                            </div>
                        </>
                    )}

                    {tab === 'title' && (
                        <div className="space-y-1.5">
                            {(b50.titles || []).map(t => {
                                const isEq = equippedTitle?.id === t.id;
                                const rLabel = { rainbow: '虹', gold: '金', silver: '银', bronze: '铜', normal: '白' }[t.rarity] || '白';
                                return (
                                    <button
                                        key={t.id}
                                        type="button"
                                        disabled={!t.unlocked}
                                        onClick={() => onSavePrefs({ equippedTitleId: t.id })}
                                        className={`w-full text-left rounded-xl border p-2 flex items-center gap-2.5 transition ${
                                            t.unlocked
                                                ? (isEq ? 'border-pink-400 bg-pink-50/70' : 'bg-white border-slate-200 hover:border-pink-300 cursor-pointer')
                                                : 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed'
                                        }`}
                                    >
                                        <span className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-black ${
                                            t.unlocked ? 'bg-gradient-to-br from-amber-300 to-pink-400 text-slate-900' : 'bg-slate-300 text-slate-600'
                                        }`}>
                                            {rLabel}
                                        </span>
                                        <div className="min-w-0 flex-1">
                                            <div className="text-xs font-black truncate">{t.label}</div>
                                            <div className="text-[10px] text-slate-500 truncate">{isEq ? '当前佩戴中 ✓' : t.desc}</div>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    )}

                    {tab === 'dan' && (
                        <div className="space-y-2">
                            {(b50.normalDanTiers || b50.danTiers || []).map(d => (
                                <div
                                    key={d.id}
                                    className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs ${
                                        d.unlocked ? 'bg-indigo-50/80 border-indigo-200' : 'bg-slate-50 border-slate-200 opacity-70'
                                    }`}
                                >
                                    <div className="flex items-center gap-2.5">
                                        <span className="w-14 text-center py-0.5 rounded-lg text-[11px] font-black text-white" style={{ background: d.unlocked ? d.color : '#94a3b8' }}>
                                            {d.label}
                                        </span>
                                        <div>
                                            <div className="font-bold text-[11px]">{d.desc}</div>
                                            <div className="text-[10px] text-slate-500">{d.progress}</div>
                                        </div>
                                    </div>
                                    <span className={`text-[10px] font-black px-2 py-0.5 rounded-full ${d.unlocked ? 'bg-emerald-100 text-emerald-700' : 'bg-slate-200 text-slate-500'}`}>
                                        {d.unlocked ? '已达成' : '未达成'}
                                    </span>
                                </div>
                            ))}
                        </div>
                    )}

                    {tab === 'tune' && (
                        <div className="space-y-1.5">
                            <p className="text-[11px] text-slate-500 px-1">
                                可手动切换单科全勤（FC）状态或调整课程难度倍率，实时同步到 B40 成图。
                            </p>
                            {[...(b50.b35 || []), ...(b50.b15 || [])].map(c => (
                                <div key={c.key} className="rounded-xl border border-slate-200 bg-slate-50/70 px-2.5 py-2 flex items-center justify-between gap-2 text-xs">
                                    <div className="min-w-0 flex-1">
                                        <div className="font-black truncate text-slate-800">{c.courseName}</div>
                                        <div className="text-[10px] text-slate-500">
                                            定数 {c.constant} · 分数 {c.scoreValue} · Rating {c.rating}
                                        </div>
                                    </div>
                                    <button
                                        type="button"
                                        onClick={() => toggleAttendance(c.key)}
                                        className={`px-2 py-1 rounded-lg text-[10px] font-black border cursor-pointer ${
                                            prefs.attendanceMap?.[c.key] === true
                                                ? 'bg-emerald-500 text-white border-emerald-500'
                                                : 'bg-white text-slate-500 border-slate-300'
                                        }`}
                                    >
                                        {prefs.attendanceMap?.[c.key] === true ? 'FC ✓' : 'FC'}
                                    </button>
                                    <select
                                        value={prefs.multiplierMap?.[c.key] ?? ''}
                                        onChange={(e) => updateMul(c.key, e.target.value)}
                                        className="rounded-lg border border-slate-300 bg-white px-1.5 py-1 text-[10px] font-bold outline-none"
                                    >
                                        <option value="">默认</option>
                                        <option value="1.45">1.45 白</option>
                                        <option value="1.35">1.35 紫</option>
                                        <option value="1.20">1.20 红</option>
                                        <option value="1.05">1.05 黄</option>
                                        <option value="0.90">0.90 绿</option>
                                    </select>
                                </div>
                            ))}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
}

/**
 * 3) 账号 / 成绩与课表同步 / 退出登录弹窗
 */
export function AccountSyncModal({
    open,
    onClose,
    b50,
    isRealTimetable,
    examTotalCount = 0,
    examDiag = '',
    examWeeks = [],
    onJumpToWeek,
    refreshing,
    refreshMsg,
    onRefresh,
    onLogout,
}) {
    if (!open) return null;
    const examStatusText = examTotalCount > 0
        ? `已同步 ${examTotalCount} 场${examWeeks.length ? `（第${examWeeks.join('、')}周）` : ''} 🔥`
        : examDiag && examDiag.startsWith('empty')
            ? '本学期暂未公布考场安排'
            : '暂未公布或待同步';
    return (
        <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
            <div className="reward-pop w-full max-w-[360px] flat-card bg-white text-slate-900 overflow-hidden">
                <div className="bg-slate-900 text-white px-4 py-2.5 border-b-2 border-slate-900 flex items-center justify-between">
                    <span className="font-black text-xs tracking-wide">⚙ 学业概览 &amp; 教务同步</span>
                    <button type="button" onClick={onClose} className="w-6 h-6 bg-white/15 hover:bg-rose-600 text-xs font-black cursor-pointer">
                        ✕
                    </button>
                </div>
                <div className="p-4 space-y-3">
                    {b50 && (
                        <div className="rounded-2xl bg-gradient-to-r from-indigo-50 via-purple-50 to-pink-50 border border-purple-200 p-3 text-center space-y-1">
                            <div className="text-[11px] font-bold text-indigo-600">
                                USST RATING · {b50.dan.label}
                            </div>
                            <div className="text-3xl font-black font-mono bg-gradient-to-r from-amber-500 via-pink-500 to-indigo-600 bg-clip-text text-transparent">
                                {b50.totalRating}
                            </div>
                            <div className="text-[11px] font-semibold text-slate-600">
                                B30: {b50.b35Rating} ({b50.b35.length}/30) · B10: {b50.b15Rating} ({b50.b15.length}/10)
                            </div>
                            <div className="text-[11px] font-semibold text-slate-500">
                                GPA {Number(b50.gpa || 0).toFixed(2)} · {b50.totalCredit} 学分 · 均分 {b50.avgScore.toFixed(2)}
                            </div>
                        </div>
                    )}

                    <div className="rounded-xl bg-slate-50 border border-slate-200 px-3 py-2 text-[11px] font-semibold text-slate-600 space-y-1">
                        <div className="flex items-center justify-between">
                            <span>教务课表状态</span>
                            <span className={isRealTimetable ? 'text-emerald-600 font-black' : 'text-amber-600 font-black'}>
                                {isRealTimetable ? '已同步真实课表 ✓' : '待同步'}
                            </span>
                        </div>
                        <div className="flex items-center justify-between gap-2">
                            <span className="shrink-0">教务考试安排</span>
                            <span className={`text-right ${examTotalCount > 0 ? 'text-rose-600 font-black' : 'text-slate-400 font-bold'}`}>
                                {examStatusText}
                            </span>
                        </div>
                        {examTotalCount > 0 && examWeeks.length > 0 && onJumpToWeek && (
                            <div className="pt-1 flex flex-wrap gap-1.5 justify-end">
                                {examWeeks.map(w => (
                                    <button
                                        key={w}
                                        type="button"
                                        onClick={() => {
                                            onJumpToWeek(w);
                                            onClose();
                                        }}
                                        className="px-2 py-0.5 rounded-full bg-rose-100 hover:bg-rose-200 text-rose-700 text-[10px] font-black cursor-pointer"
                                    >
                                        🔥 跳至第 {w} 周考试
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    <button
                        type="button"
                        onClick={onRefresh}
                        disabled={refreshing}
                        className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#10b981] to-[#0ea5e9] text-white font-black text-xs shadow cursor-pointer disabled:opacity-50"
                    >
                        {refreshing ? '正在同步教务成绩与课表…' : (refreshMsg || '🔄 重新拉取成绩与真实课表')}
                    </button>

                    <button
                        type="button"
                        onClick={onLogout}
                        className="w-full py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 border border-rose-200 text-rose-600 font-black text-xs cursor-pointer"
                    >
                        退出登录并切换账号
                    </button>
                </div>
            </div>
        </div>
    );
}
