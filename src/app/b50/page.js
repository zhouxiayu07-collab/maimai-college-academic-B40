'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { buildB50Data } from '@/utils/rating';
import { renderB50Canvas, B50_THEMES } from '@/utils/b50Canvas';
import {
    getProfile,
    getStoredReport, saveStoredReport,
    getB50Prefs, saveB50Prefs,
} from '@/utils/storage';
import { isNativeMobile, fetchImageDataUrlNative, saveAndSharePngNative } from '@/utils/mobileClient';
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
    const [report, setReport] = useState(null);
    const [status, setStatus] = useState('正在读取成绩数据…');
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
        if (prof.nickname && !/^\d{8,}$/.test(prof.nickname.trim())) setPlayerName(prof.nickname);
        if (prof.titleText) setTitleText(prof.titleText);
        if (prof.subTitleText) setSubTitleText(prof.subTitleText);
        const userHasAv = Boolean(prof.avatarDataUrl);
        if (userHasAv) {
            loadImageFromSrc(prof.avatarDataUrl).then(img => {
                if (img) setImages(prev => ({ ...prev, avatar: img }));
            });
        }

        const prefs = getB50Prefs();
        if (prefs.attendanceMap) setAttendanceMap(prefs.attendanceMap);
        if (prefs.multiplierMap) setMultiplierMap(prefs.multiplierMap);
        if (prefs.activeTerm) setActiveTerm(prefs.activeTerm);
        if (prefs.equippedPlateId) setEquippedPlateId(prefs.equippedPlateId);
        if (prefs.equippedTitleId) setEquippedTitleId(prefs.equippedTitleId);
        setShowPlate(prefs.showPlate !== false);

        loadImageFromSrc('/assets/divider_mascot_10.png').then(img => {
            if (img) setImages(prev => ({ ...prev, dividerChara: img }));
        });

        applyRandomAssets(ASSET_MANIFEST, userHasAv, prefs.selectedPlateUrl || '', prefs.selectedIconUrl || '');

        const cached = getStoredReport();
        if (cached?.semesters?.length) {
            setReport(cached);
            if (!prefs.activeTerm) setActiveTerm(cached.semesters[0]?.title || '');
            const count = cached.semesters.reduce((a, s) => a + s.courses.length, 0);
            setStatus(`已加载成绩（${count} 门课）`);
            return;
        }
        setStatus('暂无成绩，请先前往登录页获取或导入 JSON');
    }, []);

    useEffect(() => {
        if (!activeTerm) return;
        saveB50Prefs({ activeTerm });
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
            if (zoomSrc) {
                setZoomSrc('');
                e.preventDefault();
            }
        };
        window.addEventListener('capacitor-back', onBack);
        return () => window.removeEventListener('capacitor-back', onBack);
    }, [zoomSrc]);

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
        <div className="min-h-screen w-full b40-sky-bg text-slate-900 flex flex-col">
            {/* 统一纯色扁平顶栏 */}
            <header className="h-13 px-3 md:px-5 bg-[#1e293b] text-white border-b-2 border-[#4f46e5] flex items-center justify-between sticky top-0 z-30">
                <Link
                    href="/"
                    className="px-3 py-1 rounded bg-white/15 hover:bg-white/25 text-white text-xs font-black transition"
                >
                    ‹ 课表跑图
                </Link>
                <div className="flex items-center gap-2">
                    <span className="px-2 py-0.5 rounded-sm bg-[#facc15] text-slate-900 text-xs font-black">
                        BEST 40
                    </span>
                    <span className="text-sm font-black tracking-wide hidden sm:inline">USST · ACADEMIC B40</span>
                </div>
                <button
                    type="button"
                    onClick={handleDownload}
                    disabled={!b50Data}
                    className="px-3 py-1 rounded bg-[#facc15] hover:bg-amber-300 text-slate-900 text-xs font-black disabled:opacity-40 cursor-pointer transition"
                >
                    导出 PNG
                </button>
            </header>

            <div className="flex-1 max-w-[1440px] w-full mx-auto p-3 md:p-5 grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-5 items-start">
                {/* 左侧纯色扁平操作面板 */}
                <aside className="lg:sticky lg:top-16 rounded-lg flat-card bg-white overflow-hidden">
                    <div className="bg-[#4f46e5] px-4 py-3 text-center">
                        <div className="text-xl font-black italic tracking-wider text-white leading-none">
                            BEST 40 RECORD
                        </div>
                        <div className="inline-block mt-1 px-2 py-0.5 rounded-sm bg-slate-900/80 text-[#facc15] text-[10px] font-black tracking-[0.18em]">
                            学业成绩海报生成
                        </div>
                    </div>

                    <div className="p-4 space-y-3.5">
                        <p className="text-xs font-bold text-slate-500 text-center">{status}</p>

                        {b50Data && (
                            <div className="space-y-2.5">
                                <div className="rounded-lg bg-[#1e293b] text-white px-4 py-3 flex items-center justify-between">
                                    <div>
                                        <div className="text-[10.5px] text-[#facc15] font-black">USST RATING · {b50Data.dan.label}</div>
                                        <div className="text-3xl font-black font-mono leading-tight">{b50Data.totalRating}</div>
                                    </div>
                                    <div className="text-right text-xs font-bold text-slate-200">
                                        <div>GPA {Number(b50Data.gpa || 0).toFixed(2)}</div>
                                        <div>{b50Data.totalCredit} 学分</div>
                                    </div>
                                </div>
                                <div className="grid grid-cols-2 rounded-lg overflow-hidden border border-slate-200 divide-x divide-slate-200 text-center">
                                    <div className="bg-[#eef2ff] p-2">
                                        <div className="text-[10.5px] font-bold text-indigo-700">
                                            往期 B30 ({b50Data.b35.length}/30)
                                        </div>
                                        <div className="text-lg font-black font-mono text-slate-900">{b50Data.b35Rating}</div>
                                    </div>
                                    <div className="bg-[#ecfdf5] p-2">
                                        <div className="text-[10.5px] font-bold text-emerald-700">
                                            当期 B10 ({b50Data.b15.length}/10)
                                        </div>
                                        <div className="text-lg font-black font-mono text-slate-900">{b50Data.b15Rating}</div>
                                    </div>
                                </div>
                            </div>
                        )}

                        <div className="flex gap-2">
                            <button
                                type="button"
                                onClick={handleDownload}
                                disabled={!b50Data}
                                className="flex-1 rounded-md bg-[#4f46e5] hover:bg-[#4338ca] text-white font-black text-xs py-2.5 disabled:opacity-40 cursor-pointer transition"
                            >
                                导出高清 PNG
                            </button>
                            <label className="cursor-pointer rounded-md border border-slate-300 bg-white hover:bg-slate-50 px-3 py-2.5 text-xs font-black text-slate-800 transition">
                                导入 JSON
                                <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
                            </label>
                        </div>

                        {b50Data?.allTerms?.length > 0 && (
                            <div className="space-y-1.5">
                                <label className="text-xs font-black text-slate-800 flex items-center gap-1.5">
                                    <span className="w-1.5 h-3 rounded-sm bg-[#4f46e5]" />
                                    当期 B10 学期
                                </label>
                                <select
                                    value={activeTerm}
                                    onChange={e => setActiveTerm(e.target.value)}
                                    className="w-full rounded-md border border-slate-300 bg-slate-50 px-3 py-2 text-xs font-bold text-slate-900 outline-none focus:border-[#4f46e5] focus:bg-white"
                                >
                                    {b50Data.allTerms.map(t => <option key={t} value={t}>{t}</option>)}
                                </select>
                            </div>
                        )}
                    </div>
                </aside>

                {/* 右侧高清画布预览 */}
                <main className="rounded-lg flat-card bg-white p-3 md:p-4 flex flex-col items-center">
                    <canvas
                        ref={canvasRef}
                        onClick={() => canvasRef.current && setZoomSrc(canvasRef.current.toDataURL('image/png'))}
                        className="w-full max-w-[1000px] h-auto rounded border border-slate-200 cursor-zoom-in"
                    />
                    <p className="mt-2.5 text-[11px] font-bold text-slate-500">
                        点击成绩海报可全屏放大查看
                    </p>
                </main>
            </div>

            {zoomSrc && (
                <div
                    onClick={() => setZoomSrc('')}
                    className="fixed inset-0 z-50 bg-black/85 backdrop-blur-sm flex items-center justify-center p-3 cursor-zoom-out"
                >
                    <img src={zoomSrc} alt="B40 高清预览" className="max-w-full max-h-full rounded-xl shadow-2xl" />
                </div>
            )}
        </div>
    );
}
