'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { buildB50Data } from '@/utils/rating';
import { renderB50Canvas, B50_THEMES } from '@/utils/b50Canvas';
import {
    getProfile, saveProfile,
    getStoredReport, saveStoredReport,
    getB50Prefs, saveB50Prefs,
} from '@/utils/storage';
import { isNativeMobile, fetchImageDataUrlNative, saveAndSharePngNative } from '@/utils/mobileClient';
import { DressModal, ChallengeAndTuneModal } from '@/components/PlayerModals';
import ASSET_MANIFEST from '../../../public/assets/manifest.json';

const AP_GPA_THRESHOLD = 4.5;

function loadImageFromSrc(src) {
    return new Promise((resolve) => {
        if (!src) return resolve(null);
        const setAndLoad = (target) => {
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = target;
        };
        if (/^https?:\/\//i.test(src)) {
            if (isNativeMobile()) {
                fetchImageDataUrlNative(src)
                    .then(dataUrl => (dataUrl ? setAndLoad(dataUrl) : resolve(null)))
                    .catch(() => resolve(null));
                return;
            }
            setAndLoad(`/api/assets/proxy?url=${encodeURIComponent(src)}`);
            return;
        }
        setAndLoad(src);
    });
}

export default function B50Page() {
    const canvasRef = useRef(null);
    const jsonInputRef = useRef(null);
    const [report, setReport] = useState(null);
    const [status, setStatus] = useState('');
    const [profile, setProfile] = useState({ nickname: '', avatarDataUrl: '' });
    const [prefs, setPrefs] = useState({
        attendanceMap: {},
        multiplierMap: {},
        activeTerm: '',
        equippedPlateId: '',
        equippedTitleId: '',
        showPlate: true,
        selectedPlateUrl: '',
        selectedIconUrl: '',
    });
    const [playerName, setPlayerName] = useState('USSTer');
    const [titleText, setTitleText] = useState('上海理工大学');
    const [subTitleText, setSubTitleText] = useState('USST · ACADEMIC B40');
    const [activeTerm, setActiveTerm] = useState('');
    const [equippedPlateId, setEquippedPlateId] = useState('');
    const [equippedTitleId, setEquippedTitleId] = useState('');
    const [showPlate, setShowPlate] = useState(true);
    const [attendanceMap, setAttendanceMap] = useState({});
    const [multiplierMap, setMultiplierMap] = useState({});
    const [images, setImages] = useState({ avatar: null, plate: null, bg: null, divider: null, partner: null, partners: [] });
    const [plateThemeId, setPlateThemeId] = useState(B50_THEMES[0].id);
    const [styleSeed, setStyleSeed] = useState(20270808);
    const [fontsReady, setFontsReady] = useState(false);
    const [zoomSrc, setZoomSrc] = useState('');
    const [dressOpen, setDressOpen] = useState(false);
    const [challengeOpen, setChallengeOpen] = useState(false);

    const pickRandom = (arr, exclude = null) => {
        if (!arr || !arr.length) return null;
        const pool = exclude && arr.length > 1 ? arr.filter(x => x !== exclude) : arr;
        return pool[Math.floor(Math.random() * pool.length)];
    };

    const applyRandomAssets = async (mf, keepUserAvatar = false, forcedPlateUrl = '', forcedIconUrl = '') => {
        if (!mf) return;
        const plateUrl = forcedPlateUrl || pickRandom(mf.plates);
        const iconUrl = keepUserAvatar ? null : (forcedIconUrl || pickRandom(mf.icons));
        const partnerUrls = Array.isArray(mf.partners) ? mf.partners : [];

        const [plateImg, iconImg, ...partnerImgs] = await Promise.all([
            loadImageFromSrc(plateUrl),
            iconUrl ? loadImageFromSrc(iconUrl) : Promise.resolve(null),
            ...partnerUrls.map(u => loadImageFromSrc(u)),
        ]);

        setImages(prev => ({
            ...prev,
            plate: plateImg || prev.plate,
            partners: partnerImgs.filter(Boolean),
            partner: partnerImgs.find(Boolean) || prev.partner,
            avatar: keepUserAvatar ? prev.avatar : (iconImg || prev.avatar),
        }));
    };

    useEffect(() => {
        if (typeof document !== 'undefined' && document.fonts?.ready) {
            Promise.allSettled([
                document.fonts.load('800 33px "Barlow"'),
                document.fonts.ready,
            ]).then(() => setFontsReady(true));
        }
        setPlateThemeId('cherry');
        setStyleSeed(Math.floor(Math.random() * 900000) + 100000);

        const prof = getProfile();
        setProfile(prof);
        if (prof.nickname && !/^\d{8,}$/.test(prof.nickname.trim())) setPlayerName(prof.nickname);
        if (prof.titleText) setTitleText(prof.titleText);
        if (prof.subTitleText) setSubTitleText(prof.subTitleText);
        const userHasAv = Boolean(prof.avatarDataUrl);
        if (userHasAv) {
            loadImageFromSrc(prof.avatarDataUrl).then(img => {
                if (img) setImages(prev => ({ ...prev, avatar: img }));
            });
        }

        const loadedPrefs = getB50Prefs();
        setPrefs(loadedPrefs);
        if (loadedPrefs.attendanceMap) setAttendanceMap(loadedPrefs.attendanceMap);
        if (loadedPrefs.multiplierMap) setMultiplierMap(loadedPrefs.multiplierMap);
        if (loadedPrefs.activeTerm) setActiveTerm(loadedPrefs.activeTerm);
        if (loadedPrefs.equippedPlateId) setEquippedPlateId(loadedPrefs.equippedPlateId);
        if (loadedPrefs.equippedTitleId) setEquippedTitleId(loadedPrefs.equippedTitleId);
        setShowPlate(loadedPrefs.showPlate !== false);

        loadImageFromSrc('/assets/divider_mascot_10.png').then(img => {
            if (img) setImages(prev => ({ ...prev, dividerChara: img }));
        });

        applyRandomAssets(ASSET_MANIFEST, userHasAv, loadedPrefs.selectedPlateUrl || '', loadedPrefs.selectedIconUrl || '');

        const cached = getStoredReport();
        if (cached?.semesters?.length) {
            setReport(cached);
            if (!loadedPrefs.activeTerm) setActiveTerm(cached.semesters[0]?.title || '');
            setStatus('');
            return;
        }
        setStatus('');
    }, []);

    useEffect(() => {
        if (!activeTerm) return;
        setPrefs(saveB50Prefs({ activeTerm }));
    }, [activeTerm]);

    const b50Data = useMemo(() => {
        if (!report) return null;
        return buildB50Data(report, {
            apGpaThreshold: AP_GPA_THRESHOLD,
            attendanceMap,
            multiplierMap,
            currentTermTitle: activeTerm || null,
        });
    }, [report, attendanceMap, multiplierMap, activeTerm]);

    const equippedPlate = useMemo(() => {
        if (!b50Data) return null;
        return b50Data.unlockedPlates.find(p => p.id === equippedPlateId) || b50Data.defaultPlate || null;
    }, [b50Data, equippedPlateId]);

    const equippedTitle = useMemo(() => {
        if (!b50Data) return null;
        return b50Data.unlockedTitles?.find(t => t.id === equippedTitleId) || b50Data.defaultTitle || null;
    }, [b50Data, equippedTitleId]);

    useEffect(() => {
        if (!b50Data || !canvasRef.current) return;
        renderB50Canvas(canvasRef.current, b50Data, {
            playerName, titleText, subTitleText,
            equippedPlate: showPlate ? equippedPlate : null,
            equippedTitle,
            showPlate,
            footerText: 'USST · ACADEMIC B40',
            themeId: plateThemeId,
            styleSeed,
        }, images);
    }, [b50Data, playerName, titleText, subTitleText, equippedPlate, equippedTitle, showPlate, images, plateThemeId, styleSeed, fontsReady]);

    useEffect(() => {
        const onBack = (e) => {
            if (zoomSrc) { setZoomSrc(''); e.preventDefault(); return; }
            if (dressOpen) { setDressOpen(false); e.preventDefault(); return; }
            if (challengeOpen) { setChallengeOpen(false); e.preventDefault(); return; }
        };
        const onKey = (e) => {
            if (e.key !== 'Escape') return;
            if (zoomSrc) { setZoomSrc(''); e.preventDefault(); return; }
            if (dressOpen) { setDressOpen(false); e.preventDefault(); return; }
            if (challengeOpen) { setChallengeOpen(false); e.preventDefault(); return; }
        };
        window.addEventListener('capacitor-back', onBack);
        window.addEventListener('keydown', onKey);
        return () => {
            window.removeEventListener('capacitor-back', onBack);
            window.removeEventListener('keydown', onKey);
        };
    }, [zoomSrc, dressOpen, challengeOpen]);

    const handleSaveProfile = (patch) => {
        const next = saveProfile(patch);
        setProfile(next);
        if (patch.nickname !== undefined) {
            const cleaned = String(next.nickname || '').trim();
            setPlayerName(cleaned && !/^\d{8,}$/.test(cleaned) ? cleaned : 'USSTer');
        }
        if (patch.avatarDataUrl !== undefined) {
            const targetSrc = next.avatarDataUrl || prefs.selectedIconUrl || (ASSET_MANIFEST?.icons?.[0] || '');
            if (targetSrc) {
                loadImageFromSrc(targetSrc).then(img => {
                    if (img) setImages(prev => ({ ...prev, avatar: img }));
                });
            }
        }
    };

    const handleSavePrefs = (patch) => {
        const next = saveB50Prefs(patch);
        setPrefs(next);
        if (patch.equippedPlateId !== undefined) setEquippedPlateId(next.equippedPlateId || '');
        if (patch.equippedTitleId !== undefined) setEquippedTitleId(next.equippedTitleId || '');
        if (patch.showPlate !== undefined) setShowPlate(next.showPlate !== false);
        if (patch.attendanceMap !== undefined) setAttendanceMap(next.attendanceMap || {});
        if (patch.multiplierMap !== undefined) setMultiplierMap(next.multiplierMap || {});
        if (patch.activeTerm !== undefined) setActiveTerm(next.activeTerm || '');
        if (patch.selectedPlateUrl) {
            loadImageFromSrc(patch.selectedPlateUrl).then(img => {
                if (img) setImages(prev => ({ ...prev, plate: img }));
            });
        }
        if (patch.selectedIconUrl && !profile.avatarDataUrl) {
            loadImageFromSrc(patch.selectedIconUrl).then(img => {
                if (img) setImages(prev => ({ ...prev, avatar: img }));
            });
        }
    };

    const handleDownload = async () => {
        if (!canvasRef.current) return;
        const url = canvasRef.current.toDataURL('image/png');
        const fileName = `USST-ACADEMIC-B40-${b50Data?.totalRating || 0}.png`;
        if (isNativeMobile()) {
            try {
                const res = await saveAndSharePngNative(url, fileName);
                setStatus(res?.savedToDocuments
                    ? `已保存至 Documents/${fileName}，也可直接分享`
                    : '已导出高清成图，请选择保存或分享');
            } catch (err) {
                setStatus('导出失败：' + (err?.message || '请重试'));
            }
            return;
        }
        const a = document.createElement('a');
        a.href = url;
        a.download = fileName;
        a.click();
    };

    const handleImportJson = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const text = (await file.text()).replace(/^\uFEFF/, '');
            const json = JSON.parse(text);
            const data = json.data || json;
            if (!data.semesters) throw new Error('JSON 缺少 semesters 字段');
            saveStoredReport(data);
            setReport(data);
            setActiveTerm(data.semesters?.[0]?.title || '');
            setStatus(`已导入：${file.name}`);
        } catch (err) {
            setStatus('导入失败：' + err.message);
        }
    };

    return (
        <div className="relative h-[100dvh] overflow-hidden lg:h-auto lg:min-h-screen lg:overflow-visible w-full text-slate-900 flex flex-col">
            {/* 固定静态底板：杜绝安卓拖动时背景晃动 */}
            <div className="fixed inset-0 -z-10 pointer-events-none b40-sky-bg" />

            {/* 统一纯色扁平顶栏（锁死在滚动区外 + 全面屏顶部安全区；桌面端不重复放导出按钮） */}
            <header className="bg-[#1e293b] text-white border-b-2 border-[#4f46e5] shrink-0 z-30 pt-[env(safe-area-inset-top)] lg:sticky lg:top-0 lg:pt-0">
                <div className="h-11 lg:h-12 px-2.5 md:px-5 max-w-[1380px] mx-auto flex items-center justify-between">
                    <Link
                        href="/"
                        className="px-2.5 py-1 rounded bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-black transition"
                    >
                        ‹ 上理DX
                    </Link>
                    <div className="flex items-center gap-1.5">
                        <span className="px-1.5 py-0.5 rounded bg-[#4f46e5] text-white text-[10.5px] font-black tracking-wider">
                            B40
                        </span>
                        <span className="text-xs lg:text-sm font-black tracking-wide">成绩海报</span>
                    </div>
                    <button
                        type="button"
                        onClick={handleDownload}
                        disabled={!b50Data}
                        className="lg:hidden px-2.5 py-1 rounded bg-[#4f46e5] hover:bg-[#4338ca] text-white text-xs font-black disabled:opacity-40 cursor-pointer transition"
                    >
                        保存图片
                    </button>
                    <span className="hidden lg:inline-block w-16" aria-hidden="true" />
                </div>
            </header>

            <div className="flex-1 min-h-0 overflow-y-auto overscroll-y-none lg:overflow-visible">
                <div className="max-w-[1360px] w-full mx-auto p-2.5 md:p-4 lg:py-4 lg:px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] grid grid-cols-1 lg:grid-cols-[316px_minmax(0,1fr)] gap-3 lg:gap-5 items-start">
                    {/* 左侧：独立轻盈的工坊控制面板（去重、不复用首页斜切翼/双切角模板） */}
                    <aside className="min-w-0 lg:sticky lg:top-16">
                        <div className="rounded-2xl bg-white/95 border border-slate-200/90 shadow-[0_8px_28px_-12px_rgba(15,23,42,0.12)] overflow-hidden">
                            {/* 顶部纯色细色条 */}
                            <div className="h-1.5 w-full bg-[#4f46e5]" />

                            <div className="p-3.5 space-y-3.5">
                                {/* 1. 精简核心成绩指标（无重复 B40 横幅、无厚重黑盒） */}
                                {b50Data && (
                                    <div className="space-y-2.5">
                                        <div className="flex items-baseline justify-between gap-2">
                                            <div>
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-[10px] font-mono font-bold tracking-wider text-slate-400">
                                                        DX RATING
                                                    </span>
                                                    <span
                                                        className="px-1.5 py-0.5 rounded text-[9.5px] font-black text-white leading-none"
                                                        style={{ background: b50Data.dan?.color || '#4f46e5' }}
                                                    >
                                                        {b50Data.dan?.label}
                                                    </span>
                                                </div>
                                                <div
                                                    className="text-[36px] font-black italic leading-none mt-1 tracking-tight text-slate-900"
                                                    style={{ fontFamily: '"Barlow", system-ui, sans-serif' }}
                                                >
                                                    {b50Data.totalRating}
                                                </div>
                                            </div>
                                            <div className="text-right">
                                                <div className="text-[10px] font-mono font-bold tracking-wider text-slate-400">
                                                    GPA · {b50Data.totalCredit}学分
                                                </div>
                                                <div
                                                    className="text-[26px] font-black italic leading-none mt-1 text-[#4f46e5]"
                                                    style={{ fontFamily: '"Barlow", system-ui, sans-serif' }}
                                                >
                                                    {Number(b50Data.gpa || 0).toFixed(2)}
                                                </div>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between text-[11px] font-mono font-bold px-2.5 py-1.5 rounded-lg bg-slate-100/80 text-slate-600">
                                            <span>往期 B30 <strong className="text-slate-900">{b50Data.b35Rating}</strong> ({b50Data.b35.length})</span>
                                            <span className="text-slate-300">|</span>
                                            <span>当期 B10 <strong className="text-slate-900">{b50Data.b15Rating}</strong> ({b50Data.b15.length})</span>
                                        </div>
                                    </div>
                                )}

                                {/* 2. 学期选择 */}
                                {b50Data?.allTerms?.length > 0 && (
                                    <div className="space-y-1.5 pt-2.5 border-t border-slate-100">
                                        <label className="text-[11px] font-black text-slate-700 block">
                                            当期 B10 学期
                                        </label>
                                        <select
                                            value={activeTerm}
                                            onChange={e => setActiveTerm(e.target.value)}
                                            className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#4f46e5] focus:bg-white transition"
                                        >
                                            {b50Data.allTerms.map(t => <option key={t} value={t}>{t}</option>)}
                                        </select>
                                    </div>
                                )}

                                {/* 3. 装扮 / 牌子 / 换风格 单行工具条 */}
                                <div className="grid grid-cols-3 gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setDressOpen(true)}
                                        disabled={!b50Data}
                                        className="arcade-press rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 hover:text-[#4f46e5] py-2 text-[11px] font-black text-slate-700 disabled:opacity-40 cursor-pointer transition"
                                    >
                                        🎨 装扮
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setChallengeOpen(true)}
                                        disabled={!b50Data}
                                        className="arcade-press rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 hover:text-[#4f46e5] py-2 text-[11px] font-black text-slate-700 disabled:opacity-40 cursor-pointer transition"
                                    >
                                        🏅 牌子({b50Data?.unlockedPlates?.length || 0})
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setStyleSeed(s => s + 1)}
                                        disabled={!b50Data}
                                        className="arcade-press rounded-lg border border-slate-200 bg-slate-50 hover:bg-indigo-50 hover:border-indigo-300 hover:text-[#4f46e5] py-2 text-[11px] font-black text-slate-700 disabled:opacity-40 cursor-pointer transition"
                                        title="切换海报曲绘配色风格"
                                    >
                                        🎲 风格
                                    </button>
                                </div>

                                {/* 4. 唯一主操作按钮 */}
                                <button
                                    type="button"
                                    onClick={handleDownload}
                                    disabled={!b50Data}
                                    className="w-full rounded-lg flat-btn bg-[#4f46e5] hover:bg-[#4338ca] text-white font-black text-xs py-2.5 disabled:opacity-40 cursor-pointer"
                                >
                                    保存海报图片
                                </button>

                                {status && (
                                    <p className="text-[11px] font-bold text-emerald-600 text-center truncate">{status}</p>
                                )}
                            </div>
                        </div>
                    </aside>

                    {/* 右侧：极简纯白画廊展板（无厚重黑框、无多余装饰，严格受限于列宽与视口高度，杜绝跨列重叠） */}
                    <main className="relative min-w-0 w-full flex flex-col items-center">
                        <div className="w-full min-w-0 overflow-hidden rounded-2xl bg-white/95 border border-slate-200/90 shadow-[0_12px_36px_-14px_rgba(15,23,42,0.14)] p-2 lg:p-3 flex flex-col items-center">
                            {b50Data ? (
                                <>
                                    <canvas
                                        ref={canvasRef}
                                        onClick={() => canvasRef.current && setZoomSrc(canvasRef.current.toDataURL('image/png'))}
                                        style={{ aspectRatio: '2000 / 1760' }}
                                        className="block w-full h-auto max-w-full lg:w-auto lg:max-w-full lg:max-h-[calc(100vh-116px)] rounded-lg cursor-zoom-in"
                                    />
                                </>
                            ) : (
                                <div className="w-full py-16 text-center space-y-3">
                                    <div className="text-3xl">📊</div>
                                    <div className="text-sm font-black text-slate-800">暂无成绩数据</div>
                                    <div className="text-xs font-semibold text-slate-500">登录上理教务后自动生成你的 B40 成绩海报</div>
                                    <div className="flex items-center justify-center pt-1">
                                        <Link
                                            href="/login"
                                            className="flat-btn px-5 py-2 rounded-md bg-[#4f46e5] text-white text-xs font-black"
                                        >
                                            前往登录同步成绩
                                        </Link>
                                    </div>
                                </div>
                            )}
                        </div>
                    </main>
                </div>
            </div>

            {zoomSrc && (
                <div
                    onClick={() => setZoomSrc('')}
                    className="fixed inset-0 z-50 bg-slate-950/90 backdrop-blur-sm flex items-center justify-center p-3 cursor-zoom-out"
                >
                    <img src={zoomSrc} alt="B40 高清预览" className="max-w-full max-h-full rounded-xl shadow-2xl" />
                </div>
            )}

            <DressModal
                open={dressOpen}
                onClose={() => setDressOpen(false)}
                b50={b50Data}
                profile={profile}
                prefs={prefs}
                displayName={playerName}
                onSaveProfile={handleSaveProfile}
                onSavePrefs={handleSavePrefs}
            />
            <ChallengeAndTuneModal
                open={challengeOpen}
                onClose={() => setChallengeOpen(false)}
                b50={b50Data}
                prefs={prefs}
                equippedPlate={equippedPlate}
                equippedTitle={equippedTitle}
                onSavePrefs={handleSavePrefs}
            />
        </div>
    );
}
