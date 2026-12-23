'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { buildB50Data } from '@/utils/rating';
import { renderB50Canvas, B50_THEMES } from '@/utils/b50Canvas';
import {
    getProfile,
    getStoredReport, saveStoredReport,
    getB50Prefs, saveB50Prefs,
    getTheme, saveTheme,
} from '@/utils/storage';
import { isNativeMobile, fetchImageDataUrlNative, saveAndSharePngNative } from '@/utils/mobileClient';

const AP_GPA_THRESHOLD = 4.5; // 固定满绩线 4.5（95 分）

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
    const [theme, setTheme] = useState('dark');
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
        // 优先使用用户选定的姓名框（含已解锁真段位姓名框）或外部 URL，否则随机装饰框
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
        setTheme(getTheme());
        // 固定使用浅粉色主题（cherry），不再随机切换其他背景色
        setPlateThemeId('cherry');
        setStyleSeed(Math.floor(Math.random() * 900000) + 100000);

        // 读取用户中心保存的头像与姓名（绝不显示学号）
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

        // 读取用户在用户中心配置的考勤、倍率、佩戴牌子、展示开关与当期学期
        const prefs = getB50Prefs();
        if (prefs.attendanceMap) setAttendanceMap(prefs.attendanceMap);
        if (prefs.multiplierMap) setMultiplierMap(prefs.multiplierMap);
        if (prefs.activeTerm) setActiveTerm(prefs.activeTerm);
        if (prefs.equippedPlateId) setEquippedPlateId(prefs.equippedPlateId);
        if (prefs.equippedTitleId) setEquippedTitleId(prefs.equippedTitleId);
        setShowPlate(prefs.showPlate !== false);

        // 加载中间分割条「10」吉祥物立绘
        loadImageFromSrc('/assets/divider_mascot_10.png').then(img => {
            if (img) setImages(prev => ({ ...prev, dividerChara: img }));
        });

        // 出图前加载用户选定的姓名框/头像，未指定时自动随机搭配
        fetch('/assets/manifest.json')
            .then(r => r.json())
            .then(mf => {
                applyRandomAssets(mf, userHasAv, prefs.selectedPlateUrl || '', prefs.selectedIconUrl || '');
            })
            .catch(() => {
                if (prefs.selectedPlateUrl) {
                    loadImageFromSrc(prefs.selectedPlateUrl).then(img => {
                        if (img) setImages(prev => ({ ...prev, plate: img }));
                    });
                }
                if (!userHasAv && prefs.selectedIconUrl) {
                    loadImageFromSrc(prefs.selectedIconUrl).then(img => {
                        if (img) setImages(prev => ({ ...prev, avatar: img }));
                    });
                }
            });

        // 优先使用登录抓取到的成绩，其次回退到本地预览文件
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

    const dark = theme === 'dark';

    const toggleTheme = () => {
        const next = dark ? 'light' : 'dark';
        setTheme(next);
        saveTheme(next);
    };

    const handleDownload = async () => {
        if (!canvasRef.current) return;
        const url = canvasRef.current.toDataURL('image/png');
        const fileName = `USST-ACADEMIC-B40-${b50Data?.totalRating || 0}.png`;
        if (isNativeMobile()) {
            try {
                await saveAndSharePngNative(url, fileName);
                setStatus('已导出高清成图，请选择保存至相册或分享');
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
        <div className={`min-h-screen flex flex-col transition-colors ${
            dark ? 'bg-[#14141a] text-slate-100' : 'bg-gradient-to-br from-[#fdf2f8] via-[#f5f7ff] to-[#f0f9ff] text-slate-800'
        }`}>
            {/* 顶部栏 */}
            <header className={`h-14 px-3 flex items-center justify-between border-b backdrop-blur-md ${
                dark ? 'bg-[#1a1a22]/90 border-[#262733]' : 'bg-white/85 border-slate-200/80 shadow-sm shadow-slate-200/40'
            }`}>
                <Link
                    href="/"
                    className={`flex items-center gap-1 text-sm font-semibold px-2.5 py-1.5 rounded-lg transition ${
                        dark ? 'text-slate-200 hover:bg-white/10' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                >
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M15 18l-6-6 6-6" />
                    </svg>
                    用户中心
                </Link>
                <span className="text-[15px] font-bold tracking-wide">USST · ACADEMIC B40</span>
                <button
                    onClick={toggleTheme}
                    className={`w-9 h-9 rounded-full flex items-center justify-center border ${
                        dark ? 'bg-[#252636] border-[#36384e] text-indigo-300' : 'bg-slate-50 border-slate-200 text-amber-500'
                    }`}
                >
                    {dark ? '☾' : '☀'}
                </button>
            </header>

            <div className="flex-1 max-w-[1620px] w-full mx-auto p-4 md:p-5 grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-5 items-start">
                {/* 左侧精简导出面板 */}
                <aside className={`xl:sticky xl:top-4 rounded-2xl border p-5 space-y-4 ${
                    dark ? 'bg-[#20212b] border-[#2e3040] shadow-xl' : 'bg-white/90 backdrop-blur border-slate-200/80 shadow-lg shadow-slate-200/70'
                }`}>
                    <div>
                        <h1 className="text-lg font-black tracking-tight">USST · ACADEMIC B40</h1>
                        <p className={`text-xs mt-1 ${dark ? 'text-slate-400' : 'text-slate-500'}`}>{status}</p>
                    </div>

                    {b50Data && (
                        <div className="space-y-2.5">
                            <div className="rounded-xl bg-gradient-to-r from-[#454aa8] via-[#6d5ce7] to-[#ec4899] text-white px-4 py-3 flex items-center justify-between shadow">
                                <div>
                                    <div className="text-[11px] opacity-90 font-semibold">USST RATING · {b50Data.dan.label}</div>
                                    <div className="text-3xl font-black font-mono leading-tight">{b50Data.totalRating}</div>
                                </div>
                                <div className="text-right text-xs opacity-90 font-semibold">
                                    <div>GPA {Number(b50Data.gpa || 0).toFixed(2)}</div>
                                    <div>{b50Data.totalCredit} 学分</div>
                                </div>
                            </div>
                            <div className="grid grid-cols-2 gap-2.5 text-center">
                                <div className={`rounded-xl border p-2.5 ${dark ? 'bg-[#1a1b24] border-[#2e3040]' : 'bg-purple-50 border-purple-100'}`}>
                                    <div className={`text-[11px] font-semibold ${dark ? 'text-indigo-300' : 'text-purple-600'}`}>
                                        往期 B30 ({b50Data.b35.length}/30)
                                    </div>
                                    <div className="text-lg font-black font-mono">{b50Data.b35Rating}</div>
                                </div>
                                <div className={`rounded-xl border p-2.5 ${dark ? 'bg-[#1a1b24] border-[#2e3040]' : 'bg-sky-50 border-sky-100'}`}>
                                    <div className={`text-[11px] font-semibold ${dark ? 'text-sky-300' : 'text-sky-600'}`}>
                                        当期 B10 ({b50Data.b15.length}/10)
                                    </div>
                                    <div className="text-lg font-black font-mono">{b50Data.b15Rating}</div>
                                </div>
                            </div>
                        </div>
                    )}

                    <div className="flex gap-2">
                        <button
                            onClick={handleDownload}
                            disabled={!b50Data}
                            className="flex-1 rounded-xl bg-gradient-to-r from-[#4046a8] via-[#5c5ad4] to-[#7c3aed] text-white font-bold py-2.5 shadow hover:brightness-110 disabled:opacity-40"
                        >
                            导出高清 PNG
                        </button>
                        <label className={`cursor-pointer rounded-xl px-3 py-2.5 text-sm font-semibold border ${
                            dark ? 'bg-[#2a2b36] border-[#3a3c4f] text-slate-200 hover:bg-[#323446]' : 'bg-slate-100 border-slate-200 text-slate-700 hover:bg-slate-200'
                        }`}>
                            导入 JSON
                            <input type="file" accept=".json" onChange={handleImportJson} className="hidden" />
                        </label>
                    </div>

                    {b50Data?.allTerms?.length > 0 && (
                        <div className="space-y-1.5">
                            <label className={`text-xs font-bold flex items-center gap-1.5 ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                                <span className="w-1 h-3 rounded bg-indigo-400" />
                                当期 B10 学期
                            </label>
                            <select
                                value={activeTerm}
                                onChange={e => setActiveTerm(e.target.value)}
                                className={`w-full rounded-xl border px-3 py-2 text-sm outline-none ${
                                    dark ? 'bg-[#2a2b36] border-[#37394a] text-white' : 'bg-slate-50 border-slate-200'
                                }`}
                            >
                                {b50Data.allTerms.map(t => <option key={t} value={t}>{t}</option>)}
                            </select>
                        </div>
                    )}
                </aside>

                {/* 右侧画布预览 */}
                <main className={`rounded-2xl border p-3 md:p-4 flex flex-col items-center ${
                    dark ? 'bg-[#1a1b24] border-[#2e3040] shadow-xl' : 'bg-white/90 backdrop-blur border-slate-200/80 shadow-lg shadow-slate-200/70'
                }`}>
                    <canvas
                        ref={canvasRef}
                        onClick={() => canvasRef.current && setZoomSrc(canvasRef.current.toDataURL('image/png'))}
                        className="w-full max-w-[1000px] h-auto rounded-xl shadow-md cursor-zoom-in"
                    />
                    <p className={`mt-2 text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>点击成图可放大查看细节</p>
                    {zoomSrc && (
                        <div className="fixed inset-0 z-[60] bg-black/85 backdrop-blur-sm overflow-auto">
                            <button
                                onClick={() => setZoomSrc('')}
                                aria-label="关闭"
                                className="fixed top-3 right-3 z-[61] w-10 h-10 rounded-full bg-white/15 hover:bg-white/25 text-white text-lg flex items-center justify-center"
                            >
                                ✕
                            </button>
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={zoomSrc} alt="USST ACADEMIC B40" className="block max-w-none w-[1400px] md:w-[1600px] mx-auto" onClick={() => setZoomSrc('')} />
                        </div>
                    )}
                </main>
            </div>
        </div>
    );
}
