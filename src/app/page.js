'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    getProfile, saveProfile,
    getStoredReport, saveStoredReport, clearStoredReport,
    getB50Prefs, saveB50Prefs, clearB50Prefs,
    getTheme, saveTheme,
} from '@/utils/storage';
import {
    isNativeMobile,
    clearNativeCookies,
    nativeRefreshGradesWithSession,
    nativeIdsLoginAndFetch,
} from '@/utils/mobileClient';
import { getSessionCreds, clearSessionCreds } from '@/utils/sessionCreds';
import ASSET_MANIFEST from '../../public/assets/manifest.json';
import { buildB50Data } from '@/utils/rating';

function fileToDataUrl(file) {
    return new Promise((resolve, reject) => {
        if (!file) return reject(new Error('未选择文件'));
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('读取图片失败'));
        reader.readAsDataURL(file);
    });
}

export default function UserCenterPage() {
    const router = useRouter();
    const avatarInputRef = useRef(null);
    const [theme, setTheme] = useState('dark');
    const [profile, setProfile] = useState({
        nickname: '',
        avatarDataUrl: '',
        titleText: '上海理工大学',
        subTitleText: 'USST · ACADEMIC B40',
    });
    const [report, setReport] = useState(null);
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
    const [challengeOpen, setChallengeOpen] = useState(false);
    const [challengeTab, setChallengeTab] = useState('dan');
    const [courseTuneOpen, setCourseTuneOpen] = useState(false);
    const [dressOpen, setDressOpen] = useState(false);
    const [dressTab, setDressTab] = useState('plates');
    const [dressQuery, setDressQuery] = useState('');
    const [manifest] = useState(() => ASSET_MANIFEST || { plates: [], danPlates: {}, icons: [], frames: [] });
    const [customPlateUrl, setCustomPlateUrl] = useState('');
    const [customIconUrl, setCustomIconUrl] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [refreshMsg, setRefreshMsg] = useState('');
    const [authChecked, setAuthChecked] = useState(false);

    useEffect(() => {
        setTheme(getTheme());
        const p = getProfile();
        setProfile(p);
        const stored = getStoredReport();
        setPrefs(getB50Prefs());
        if (!stored?.semesters?.length) {
            router.replace('/login');
            return;
        }
        setReport(stored);
        setAuthChecked(true);
    }, [router]);

    useEffect(() => {
        const onBack = (e) => {
            if (dressOpen) { setDressOpen(false); e.preventDefault(); return; }
            if (challengeOpen) { setChallengeOpen(false); e.preventDefault(); return; }
            if (courseTuneOpen) { setCourseTuneOpen(false); e.preventDefault(); return; }
        };
        window.addEventListener('capacitor-back', onBack);
        return () => window.removeEventListener('capacitor-back', onBack);
    }, [dressOpen, challengeOpen, courseTuneOpen]);

    const b50 = useMemo(() => {
        if (!report) return null;
        return buildB50Data(report, {
            apGpaThreshold: 4.5,
            attendanceMap: prefs.attendanceMap,
            multiplierMap: prefs.multiplierMap,
            currentTermTitle: prefs.activeTerm || null,
        });
    }, [report, prefs]);

    const equippedPlate = useMemo(() => {
        if (!b50) return null;
        return b50.unlockedPlates?.find(x => x.id === prefs.equippedPlateId) || b50.defaultPlate || null;
    }, [b50, prefs.equippedPlateId]);

    const equippedTitle = useMemo(() => {
        if (!b50) return null;
        return b50.unlockedTitles?.find(x => x.id === prefs.equippedTitleId) || b50.defaultTitle || null;
    }, [b50, prefs.equippedTitleId]);

    const dark = theme === 'dark';

    const toggleTheme = () => {
        const next = dark ? 'light' : 'dark';
        setTheme(next);
        saveTheme(next);
    };

    const handleAvatarChange = async (e) => {
        const file = e.target.files?.[0];
        if (!file) return;
        try {
            const dataUrl = await fileToDataUrl(file);
            setProfile(saveProfile({ avatarDataUrl: dataUrl }));
            setPrefs(saveB50Prefs({ selectedIconUrl: '' }));
        } catch {}
    };

    const equipPlate = (id) => {
        const next = saveB50Prefs({ equippedPlateId: id });
        setPrefs(next);
    };

    const equipTitle = (id) => {
        const next = saveB50Prefs({ equippedTitleId: id });
        setPrefs(next);
    };

    const toggleShowPlate = () => {
        const next = saveB50Prefs({ showPlate: prefs.showPlate === false ? true : false });
        setPrefs(next);
    };

    const selectPlateUrl = (url) => {
        const next = saveB50Prefs({ selectedPlateUrl: url });
        setPrefs(next);
    };

    const selectIconUrl = (url) => {
        if (url) {
            setProfile(saveProfile({ avatarDataUrl: '' }));
        }
        const next = saveB50Prefs({ selectedIconUrl: url });
        setPrefs(next);
    };

    const toggleAttendance = (key) => {
        const map = { ...(prefs.attendanceMap || {}) };
        map[key] = map[key] === true ? false : true;
        const next = saveB50Prefs({ attendanceMap: map });
        setPrefs(next);
    };

    const updateMul = (key, val) => {
        const map = { ...(prefs.multiplierMap || {}) };
        if (val === '' || val == null) delete map[key];
        else map[key] = Number(val);
        const next = saveB50Prefs({ multiplierMap: map });
        setPrefs(next);
    };

    const handleRefreshGrades = async () => {
        if (refreshing) return;
        setRefreshing(true);
        setRefreshMsg('');
        try {
            let nextData = null;
            const creds = getSessionCreds();
            if (isNativeMobile()) {
                try {
                    nextData = await nativeRefreshGradesWithSession(report?.studentId || creds?.username || '');
                } catch {
                    if (creds) {
                        nextData = await nativeIdsLoginAndFetch(creds.username, creds.password);
                    }
                }
            } else if (creds) {
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: creds.username, password: creds.password, method: 'ids' }),
                });
                const json = await res.json();
                if (res.ok && json.code === 200) nextData = json.data;
            }
            if (!nextData) {
                router.push('/login');
                return;
            }
            saveStoredReport(nextData);
            setReport(nextData);
            if (nextData?.attendance?.byCourseKey && Object.keys(nextData.attendance.byCourseKey).length > 0) {
                const merged = { ...(prefs.attendanceMap || {}), ...nextData.attendance.byCourseKey };
                setPrefs(saveB50Prefs({ attendanceMap: merged }));
            }
            setRefreshMsg('成绩已更新');
            setTimeout(() => setRefreshMsg(''), 2500);
        } catch (err) {
            setRefreshMsg(err?.message || '刷新失败，请重新登录');
            setTimeout(() => setRefreshMsg(''), 3000);
        } finally {
            setRefreshing(false);
        }
    };

    const handleLogout = () => {
        clearStoredReport();
        clearB50Prefs();
        clearSessionCreds();
        clearNativeCookies();
        saveProfile({ avatarDataUrl: '', nickname: '' });
        setProfile(getProfile());
        setPrefs(getB50Prefs());
        setReport(null);
        router.replace('/login');
    };

    const displayName = (profile.nickname && !/^\d{8,}$/.test(profile.nickname.trim()))
        ? profile.nickname.trim()
        : 'USSTer';

    if (!authChecked) {
        return <div className={`min-h-screen ${dark ? 'bg-[#14141a]' : 'bg-[#fdf2f8]'}`} />;
    }

    return (
        <div className={`min-h-screen flex flex-col transition-colors duration-200 ${
            dark ? 'bg-[#14141a] text-slate-100' : 'bg-gradient-to-br from-[#fdf2f8] via-[#f5f7ff] to-[#f0f9ff] text-slate-800'
        }`}>
            {/* 顶部导航栏 */}
            <header className={`h-14 flex items-center justify-center relative border-b backdrop-blur-md ${
                dark ? 'bg-[#1a1a22]/90 border-[#262733]' : 'bg-white/85 border-slate-200/80 shadow-sm shadow-slate-200/40'
            }`}>
                <h1 className="text-[16px] font-bold tracking-wide">USST · ACADEMIC B40</h1>
            </header>

            {/* 主体内容 */}
            <main className="flex-1 flex flex-col items-center px-4 pt-8 pb-16">
                <div className="w-full max-w-[420px] space-y-6">
                    {/* 顶部大卡片 */}
                    <section className={`relative rounded-[22px] border px-6 pt-9 pb-7 shadow-xl ${
                        dark
                            ? 'bg-[#20212b] border-[#2e3040] shadow-black/40'
                            : 'bg-white border-slate-200 shadow-slate-300/40'
                    }`}>
                        {/* 右上角主题切换圆钮 */}
                        <button
                            onClick={toggleTheme}
                            aria-label="切换深浅色主题"
                            className={`absolute -top-3.5 -right-2.5 w-11 h-11 rounded-full flex items-center justify-center border shadow-lg transition hover:scale-105 ${
                                dark
                                    ? 'bg-[#2b2d3e] border-[#3d4057] text-indigo-300'
                                    : 'bg-white border-slate-200 text-amber-500'
                            }`}
                        >
                            {dark ? (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
                                    <path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z" />
                                </svg>
                            ) : (
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                                    <circle cx="12" cy="12" r="4" />
                                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M4.93 19.07l1.41-1.41M17.66 6.34l1.41-1.41" />
                                </svg>
                            )}
                        </button>

                        {/* 头像（点击可上传） */}
                        <div className="flex flex-col items-center">
                            <button
                                onClick={() => avatarInputRef.current?.click()}
                                title="点击上传自定义头像"
                                className="group relative w-[92px] h-[92px] rounded-2xl overflow-hidden border-[3px] border-white/90 shadow-lg transition hover:scale-105"
                            >
                                {profile.avatarDataUrl ? (
                                    <img src={profile.avatarDataUrl} alt="头像" className="w-full h-full object-cover" />
                                ) : (
                                    <div className="w-full h-full bg-gradient-to-br from-pink-300 via-purple-300 to-sky-300 flex flex-col items-center justify-center text-white">
                                        <svg width="42" height="42" viewBox="0 0 24 24" fill="currentColor" className="opacity-95">
                                            <circle cx="12" cy="8" r="4" />
                                            <path d="M4 20c0-4 3.6-7 8-7s8 3 8 7" />
                                        </svg>
                                    </div>
                                )}
                                <div className="absolute inset-x-0 bottom-0 bg-black/55 text-[10px] font-bold text-white py-0.5 opacity-90 group-hover:opacity-100">
                                    上传头像
                                </div>
                            </button>
                            <input
                                ref={avatarInputRef}
                                type="file"
                                accept="image/*"
                                onChange={handleAvatarChange}
                                className="hidden"
                            />

                            {/* 昵称（紧贴头像下方，直接点击编辑，回车 / 失焦保存） */}
                            <div className="mt-4 w-full max-w-[240px]">
                                <div className={`group flex items-center gap-1.5 rounded-xl border px-3 py-1.5 transition ${
                                    dark
                                        ? 'bg-[#1a1b24] border-[#2e3040] focus-within:border-indigo-400'
                                        : 'bg-slate-50 border-slate-200 focus-within:border-indigo-400'
                                }`}>
                                    <input
                                        key={displayName}
                                        defaultValue={displayName === '请先登录' ? '' : displayName}
                                        maxLength={16}
                                        placeholder="点击设置昵称"
                                        aria-label="显示昵称"
                                        onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                                        onBlur={e => {
                                            const v = e.target.value.trim();
                                            if (v !== (profile.nickname || '')) setProfile(saveProfile({ nickname: v }));
                                        }}
                                        className="flex-1 min-w-0 bg-transparent text-center text-[20px] font-black tracking-wide outline-none"
                                    />
                                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={dark ? 'text-indigo-300' : 'text-indigo-500'}>
                                        <path d="M12 20h9" />
                                        <path d="M16.5 3.5a2.12 2.12 0 013 3L7 19l-4 1 1-4Z" />
                                    </svg>
                                </div>
                            </div>
                        </div>

                        {/* 内嵌欢迎 / Rating 卡片 */}
                        <div className={`mt-5 rounded-2xl border px-5 py-5 text-center ${
                            dark
                                ? 'bg-[#1a1b24] border-[#2e3040]'
                                : 'bg-slate-50 border-slate-200'
                        }`}>
                            {b50 ? (
                                <>
                                    <div className="flex items-center justify-center gap-2">
                                        <span className={`text-xs font-bold tracking-wider ${dark ? 'text-indigo-300' : 'text-indigo-600'}`}>
                                            USST RATING · {b50.dan.label}
                                        </span>
                                        {equippedPlate && (
                                            <span className={`text-[10px] font-black text-white px-2 py-0.5 rounded-full shadow ${
                                                equippedPlate.kind === '神'
                                                    ? 'bg-gradient-to-r from-pink-400 via-purple-500 to-sky-400'
                                                    : equippedPlate.kind === '将'
                                                        ? 'bg-gradient-to-r from-amber-400 to-rose-500'
                                                        : 'bg-gradient-to-r from-emerald-400 to-teal-600'
                                            }`}>
                                                {equippedPlate.label}
                                            </span>
                                        )}
                                    </div>
                                    <div className={`mt-1 text-[42px] leading-none font-black font-mono bg-clip-text text-transparent ${
                                        dark
                                            ? 'bg-gradient-to-r from-amber-300 via-pink-400 to-sky-400'
                                            : 'bg-gradient-to-r from-amber-500 via-pink-500 to-indigo-600'
                                    }`}>
                                        {b50.totalRating}
                                    </div>
                                    <div className={`mt-3 text-xs font-semibold ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                        B30: {b50.b35Rating}（{b50.b35.length}/30） · B10: {b50.b15Rating}（{b50.b15.length}/10）
                                    </div>
                                    <div className={`mt-1.5 text-[13px] font-semibold ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                                        GPA {Number(b50.gpa || 0).toFixed(2)} · {b50.totalCredit} 学分 · 均分 {b50.avgScore.toFixed(2)}
                                    </div>
                                </>
                            ) : (
                                <>
                                    <div className={`text-[15px] font-bold ${dark ? 'text-slate-300' : 'text-slate-600'}`}>
                                        欢迎使用
                                    </div>
                                    <div className={`mt-1.5 text-[30px] font-black tracking-wide ${dark ? 'text-[#5b6078]' : 'text-slate-400'}`}>
                                        请先登录
                                    </div>
                                    <div className={`mt-2 text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                        登录获取教务成绩QwQ
                                    </div>
                                </>
                            )}
                        </div>
                    </section>

                    {/* 主按钮区 */}
                    {report ? (
                        <div className="space-y-3">
                            <Link
                                href="/b50"
                                className={`block w-full text-center rounded-full py-3.5 text-[16px] font-bold text-white bg-gradient-to-r from-[#4b4fb8] via-[#5c5ad4] to-[#6366f1] shadow-lg hover:opacity-95 transition ${
                                    dark ? 'shadow-indigo-900/40' : 'shadow-indigo-300/60'
                                }`}
                            >
                                生成 / 查看 B40 成绩图
                            </Link>

                            {/* 移自 /b50 的设置入口 */}
                            <div className="grid grid-cols-3 gap-2">
                                <button
                                    onClick={() => setDressOpen(true)}
                                    className={`rounded-xl py-2.5 px-2 text-xs font-bold border transition ${
                                        dark
                                            ? 'bg-[#20212b] border-[#313347] text-indigo-200 hover:bg-[#2a2c3a]'
                                            : 'bg-white border-slate-200 text-indigo-700 hover:bg-indigo-50'
                                    }`}
                                >
                                    姓名框 / 头像
                                </button>
                                <button
                                    onClick={() => setChallengeOpen(true)}
                                    className={`rounded-xl py-2.5 px-2 text-xs font-bold border transition ${
                                        dark
                                            ? 'bg-[#20212b] border-[#313347] text-indigo-200 hover:bg-[#2a2c3a]'
                                            : 'bg-white border-slate-200 text-indigo-700 hover:bg-indigo-50'
                                    }`}
                                >
                                    佩戴牌子 ({b50?.unlockedPlates?.length || 0})
                                </button>
                                <button
                                    onClick={() => setCourseTuneOpen(true)}
                                    className={`rounded-xl py-2.5 px-2 text-xs font-bold border transition ${
                                        dark
                                            ? 'bg-[#20212b] border-[#313347] text-indigo-200 hover:bg-[#2a2c3a]'
                                            : 'bg-white border-slate-200 text-indigo-700 hover:bg-indigo-50'
                                    }`}
                                >
                                    倍率 / FC
                                </button>
                            </div>

                            <div className={`grid grid-cols-2 gap-3 pt-3 border-t ${dark ? 'border-[#2e3040]' : 'border-slate-200'}`}>
                                <button
                                    onClick={handleRefreshGrades}
                                    disabled={refreshing}
                                    className={`rounded-full py-2.5 text-sm font-semibold border transition disabled:opacity-50 ${
                                        dark
                                            ? 'bg-[#20212b] border-[#313347] text-slate-200 hover:bg-[#2a2c3a]'
                                            : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                                    }`}
                                >
                                    {refreshing ? '正在拉取…' : (refreshMsg || '重新拉取成绩')}
                                </button>
                                <button
                                    onClick={handleLogout}
                                    className={`rounded-full py-2.5 text-sm font-semibold border transition ${
                                        dark
                                            ? 'bg-[#20212b] border-[#313347] text-rose-400 hover:bg-rose-500/10'
                                            : 'bg-white border-slate-200 text-rose-600 hover:bg-rose-50'
                                    }`}
                                >
                                    退出登录
                                </button>
                            </div>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            <Link
                                href="/login"
                                className={`block w-full text-center rounded-full py-3.5 text-[17px] font-bold text-white bg-gradient-to-r from-[#3f4499] to-[#4e53b8] shadow-lg hover:brightness-110 transition ${
                                    dark ? 'shadow-indigo-950/50' : 'shadow-indigo-300/60'
                                }`}
                            >
                                点击登录
                            </Link>
                        </div>
                    )}
                </div>
            </main>

            {/* 段位课题 & 佩戴牌子弹窗 */}
            {challengeOpen && b50 && (
                <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className={`w-full max-w-[600px] max-h-[84vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
                        dark ? 'bg-[#20212b] border-[#313347] text-slate-100' : 'bg-white border-slate-200 text-slate-800'
                    }`}>
                        <div className={`px-5 py-3.5 flex items-center justify-between border-b ${
                            dark ? 'border-[#2e3040]' : 'border-slate-200'
                        }`}>
                            <div>
                                <h3 className="font-black text-base">段位认定 &amp; 佩戴牌子</h3>
                                <p className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                    当前最高段位：{b50.dan.label} · 已解锁 {b50.unlockedPlates.length}/{b50.plates.length} 枚牌子（计入待修课程）
                                </p>
                            </div>
                            <button
                                onClick={() => setChallengeOpen(false)}
                                className={`w-8 h-8 rounded-full flex items-center justify-center ${dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'}`}
                            >
                                ✕
                            </button>
                        </div>

                        <div className={`px-5 pt-3 grid grid-cols-3 gap-2 ${dark ? 'bg-[#1c1d27]' : 'bg-slate-50'}`}>
                            {[
                                { k: 'dan', l: '段位认定' },
                                { k: 'plate', l: '牌子（将/极/神）' },
                                { k: 'title', l: `称号 (${b50.unlockedTitles?.length || 0}/${b50.titles?.length || 0})` },
                            ].map(t => (
                                <button
                                    key={t.k}
                                    onClick={() => setChallengeTab(t.k)}
                                    className={`py-2 text-sm font-bold rounded-t-xl border-b-2 transition ${
                                        challengeTab === t.k
                                            ? (dark ? 'border-indigo-400 text-indigo-400' : 'border-indigo-600 text-indigo-600')
                                            : (dark ? 'border-transparent text-slate-400 hover:text-slate-200' : 'border-transparent text-slate-500 hover:text-slate-800')
                                    }`}
                                >
                                    {t.l}
                                </button>
                            ))}
                        </div>

                        <div className="p-4 overflow-y-auto space-y-2">
                            {challengeTab === 'dan' ? (
                                <div className="space-y-4">
                                    <div>
                                        <div className="text-[11px] font-bold text-slate-400 mb-2 flex items-center gap-1.5">
                                            <span className="w-1 h-3 rounded bg-indigo-400" />
                                            普通段位（当前：{b50.dan.label}）
                                        </div>
                                        <div className="space-y-2">
                                            {(b50.normalDanTiers || b50.danTiers).map(d => (
                                                <div
                                                    key={d.id}
                                                    className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${
                                                        d.unlocked
                                                            ? (dark ? 'bg-indigo-500/15 border-indigo-400/50' : 'bg-indigo-50 border-indigo-200')
                                                            : (dark ? 'bg-[#1a1b24] border-[#2e3040] opacity-75' : 'bg-slate-50 border-slate-200 opacity-75')
                                                    }`}
                                                >
                                                    <div className="flex items-center gap-3">
                                                        <span
                                                            className="w-16 text-center py-1 rounded-lg text-xs font-black text-white shadow"
                                                            style={{ background: d.unlocked ? d.color : '#64748b' }}
                                                        >
                                                            {d.label}
                                                        </span>
                                                        <div>
                                                            <div className="font-semibold text-xs">{d.desc}</div>
                                                            <div className="text-[11px] text-slate-400">进度：{d.progress}</div>
                                                        </div>
                                                    </div>
                                                    <span className={`text-[11px] font-black px-2 py-0.5 rounded-full ${
                                                        d.unlocked
                                                            ? (dark ? 'bg-emerald-500/20 text-emerald-400' : 'bg-emerald-100 text-emerald-700')
                                                            : (dark ? 'bg-slate-500/20 text-slate-400' : 'bg-slate-200/80 text-slate-500')
                                                    }`}>
                                                        {d.unlocked ? '已达成' : '未达成'}
                                                    </span>
                                                </div>
                                            ))}
                                        </div>
                                    </div>

                                    {b50.shinDanTiers?.length > 0 && (
                                        <div>
                                            <div className={`text-[11px] font-bold mb-2 flex items-center gap-1.5 ${dark ? 'text-amber-400' : 'text-amber-700'}`}>
                                                <span className={`w-1 h-3 rounded ${dark ? 'bg-amber-400' : 'bg-amber-500'}`} />
                                                真段位挑战（解锁对应官方段位姓名框 · 当前：{b50.highestShinDan?.label || '未解锁'}）
                                            </div>
                                            <div className="space-y-2">
                                                {b50.shinDanTiers.map(d => (
                                                    <div
                                                        key={d.id}
                                                        className={`flex items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm ${
                                                            d.unlocked
                                                                ? (dark ? 'bg-amber-500/15 border-amber-400/50' : 'bg-amber-50 border-amber-200')
                                                                : (dark ? 'bg-[#1a1b24] border-[#2e3040] opacity-70' : 'bg-slate-50 border-slate-200 opacity-70')
                                                        }`}
                                                    >
                                                        <div className="flex items-center gap-3">
                                                            <span
                                                                className="w-16 text-center py-1 rounded-lg text-xs font-black text-white shadow"
                                                                style={{ background: d.unlocked ? d.color : '#64748b' }}
                                                            >
                                                                {d.label}
                                                            </span>
                                                            <div>
                                                                <div className="font-semibold text-xs">{d.desc}</div>
                                                                <div className="text-[11px] text-slate-400">进度：{d.progress}</div>
                                                            </div>
                                                        </div>
                                                        <span className={`shrink-0 text-[11px] font-black px-2 py-0.5 rounded-full ${
                                                            d.unlocked
                                                                ? (dark ? 'bg-amber-500/25 text-amber-300' : 'bg-amber-100 text-amber-700')
                                                                : (dark ? 'bg-slate-500/20 text-slate-400' : 'bg-slate-200/80 text-slate-500')
                                                        }`}>
                                                            {d.unlocked ? '已解锁框' : '未达成'}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ) : challengeTab === 'title' ? (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                                    {(b50.titles || []).map(t => {
                                        const isEq = equippedTitle?.id === t.id;
                                        const rStyle = {
                                            rainbow: 'from-pink-400 via-amber-300 to-sky-400 text-slate-900 border-white',
                                            gold: 'from-amber-300 via-yellow-400 to-amber-500 text-amber-950 border-amber-200',
                                            silver: 'from-slate-200 via-white to-slate-300 text-slate-800 border-slate-300',
                                            bronze: 'from-orange-200 via-amber-300 to-orange-400 text-amber-950 border-orange-300',
                                            normal: 'from-white to-slate-100 text-slate-700 border-slate-300',
                                        }[t.rarity] || 'from-white to-slate-100 text-slate-700 border-slate-300';
                                        const rLabel = { rainbow: '虹', gold: '金', silver: '银', bronze: '铜', normal: '白' }[t.rarity] || '白';
                                        return (
                                            <button
                                                key={t.id}
                                                disabled={!t.unlocked}
                                                onClick={() => { equipTitle(t.id); setChallengeOpen(false); }}
                                                className={`text-left rounded-xl border p-2.5 flex items-center gap-2.5 transition ${
                                                    t.unlocked
                                                        ? (isEq
                                                            ? 'border-pink-400 bg-pink-500/15'
                                                            : (dark ? 'bg-[#1a1b24] border-[#2e3040] hover:border-pink-400/60' : 'bg-white border-slate-200 hover:border-pink-300'))
                                                        : (dark ? 'bg-[#1a1b24]/60 border-[#282a38] opacity-55 cursor-not-allowed' : 'bg-slate-50 border-slate-200 opacity-55 cursor-not-allowed')
                                                }`}
                                            >
                                                <span className={`shrink-0 w-7 h-7 rounded-lg flex items-center justify-center text-[11px] font-black border bg-gradient-to-br ${t.unlocked ? rStyle : 'from-slate-500 to-slate-600 text-slate-200 border-slate-500'}`}>
                                                    {rLabel}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-xs font-black truncate">{t.label}</div>
                                                    <div className="text-[10px] text-slate-400 truncate">
                                                        {isEq ? '当前佩戴中' : t.desc}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                </div>
                            ) : (
                                <div className="space-y-2.5">
                                    <div className="flex items-center justify-between gap-2">
                                        <div className="text-[11px] font-bold text-slate-400 flex items-center gap-1.5">
                                            <span className="w-1 h-3 rounded bg-indigo-400" />
                                            所属专业大类：{b50.majorTrackLabel || '通用 / 公共基础'}
                                        </div>
                                        <button
                                            type="button"
                                            onClick={toggleShowPlate}
                                            className={`text-[11px] font-bold px-2.5 py-1 rounded-full border transition ${
                                                prefs.showPlate !== false
                                                    ? 'bg-emerald-500/20 border-emerald-400/50 text-emerald-300'
                                                    : 'bg-slate-500/20 border-slate-400/40 text-slate-400'
                                            }`}
                                        >
                                            {prefs.showPlate !== false ? '顶栏展示牌子：开' : '顶栏展示牌子：关'}
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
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
                                                disabled={!p.unlocked}
                                                onClick={() => { equipPlate(p.id); setChallengeOpen(false); }}
                                                className={`text-left rounded-xl border p-2.5 flex items-center gap-2.5 transition ${
                                                    p.unlocked
                                                        ? (isEq
                                                            ? 'border-indigo-400 bg-indigo-500/15'
                                                            : (dark ? 'bg-[#1a1b24] border-[#2e3040] hover:border-indigo-400/60' : 'bg-white border-slate-200 hover:border-indigo-300'))
                                                        : (dark ? 'bg-[#1a1b24]/60 border-[#282a38] opacity-60 cursor-not-allowed' : 'bg-slate-50 border-slate-200 opacity-60 cursor-not-allowed')
                                                }`}
                                            >
                                                <span className={`shrink-0 w-16 text-center py-1 rounded-lg text-xs font-black text-white bg-gradient-to-r ${p.unlocked ? bgClass : 'from-slate-500 to-slate-600'}`}>
                                                    {p.label}
                                                </span>
                                                <div className="min-w-0 flex-1">
                                                    <div className="text-[11px] font-semibold truncate">{p.style.tag} · {p.progress}</div>
                                                    <div className="text-[10px] text-slate-400 truncate">
                                                        {isEq ? '当前佩戴中' : (p.unlocked ? '点击佩戴' : (p.pending > 0 ? `待修 ${p.pending} 门` : p.desc))}
                                                    </div>
                                                </div>
                                            </button>
                                        );
                                    })}
                                    </div>
                                </div>
                            )}
                        </div>
                    </div>
                </div>
            )}

            {/* 内置实时画廊：姓名框 / 头像装扮弹窗（实时预览 + 搜索过滤 + 已解锁真段位框联动） */}
            {dressOpen && b50 && (() => {
                const baseLabel = (u) => {
                    const m = String(u || '').match(/UI_(Plate|Icon|Frame)_(\d+)/);
                    if (m) return `${m[1] === 'Plate' ? '姓名框' : m[1] === 'Icon' ? '头像' : '框体'} #${m[2]}`;
                    return String(u || '').split('/').pop()?.replace(/\.(png|webp|jpg)$/i, '') || '素材';
                };
                const q = dressQuery.trim().toLowerCase();
                const plateItems = (manifest.plates || [])
                    .map(url => ({ url, label: baseLabel(url) }))
                    .filter(it => !q || it.label.toLowerCase().includes(q) || it.url.toLowerCase().includes(q));
                const iconItems = (manifest.icons || [])
                    .map(url => ({ url, label: baseLabel(url) }))
                    .filter(it => !q || it.label.toLowerCase().includes(q) || it.url.toLowerCase().includes(q));
                const danItems = (b50.shinDanTiers || [])
                    .map(d => ({ ...d, url: manifest.danPlates?.[d.plateKey] || '' }))
                    .filter(d => d.url && (!q || d.label.toLowerCase().includes(q) || d.plateKey.toLowerCase().includes(q)));

                const previewPlateUrl = prefs.selectedPlateUrl || (manifest.plates?.[0] || '');
                const previewIconUrl = profile.avatarDataUrl || prefs.selectedIconUrl || (manifest.icons?.[0] || '');
                const previewName = displayName === '请先登录' ? 'USSTer' : displayName;

                return (
                <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className={`w-full max-w-[680px] max-h-[88vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
                        dark ? 'bg-[#20212b] border-[#313347] text-slate-100' : 'bg-white border-slate-200 text-slate-800'
                    }`}>
                        {/* 顶部标题 */}
                        <div className={`px-5 py-3 flex items-center justify-between border-b ${
                            dark ? 'border-[#2e3040]' : 'border-slate-200'
                        }`}>
                            <div>
                                <h3 className="font-black text-base">内置实时画廊：姓名框 &amp; 头像</h3>
                                <p className="text-[11px] text-slate-400">
                                    点选即实时预览名牌效果，自动保存并同步到 B50 成图
                                </p>
                            </div>
                            <button
                                onClick={() => setDressOpen(false)}
                                className={`w-8 h-8 rounded-full flex items-center justify-center ${dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'}`}
                            >
                                ✕
                            </button>
                        </div>

                        {/* 实时迷你名牌预览条 */}
                        <div className={`px-5 py-3 border-b ${dark ? 'bg-[#171821] border-[#2e3040]' : 'bg-slate-100 border-slate-200'}`}>
                            <div className="relative h-[86px] w-full rounded-xl overflow-hidden border-2 border-white/80 shadow-lg bg-gradient-to-r from-sky-200 via-pink-100 to-purple-200">
                                {previewPlateUrl && (
                                    <img
                                        src={previewPlateUrl}
                                        alt="当前预览姓名框"
                                        className="absolute inset-0 w-full h-full object-cover"
                                    />
                                )}
                                <div className="absolute inset-y-0 left-0 w-[64%] bg-gradient-to-r from-white/98 via-white/92 to-transparent" />
                                <div
                                    className="absolute inset-y-0 left-0 w-[64%] opacity-70"
                                    style={{
                                        backgroundImage:
                                            'repeating-linear-gradient(115deg, transparent 0 46px, rgba(244,114,182,0.20) 46px 62px, transparent 62px 76px, rgba(125,211,252,0.28) 76px 84px), radial-gradient(rgba(244,114,182,0.22) 1.6px, transparent 1.8px)',
                                        backgroundSize: 'auto, 12px 12px',
                                        WebkitMaskImage: 'linear-gradient(90deg, #000 40%, transparent)',
                                        maskImage: 'linear-gradient(90deg, #000 40%, transparent)',
                                    }}
                                />
                                <div className="absolute left-0 bottom-0 h-[3px] w-[64%] bg-gradient-to-r from-pink-400 via-yellow-300 to-sky-300" />
                                <div className="relative z-10 h-full px-3 flex items-center gap-3">
                                    <div className="w-16 h-16 rounded-xl overflow-hidden border-2 border-white shadow bg-slate-900 shrink-0">
                                        {previewIconUrl ? (
                                            <img src={previewIconUrl} alt="预览头像" className="w-full h-full object-cover" />
                                        ) : null}
                                    </div>
                                    <div className="flex flex-col gap-1 min-w-0">
                                        <div className="flex items-center gap-1.5">
                                            <span className="px-2 py-0.5 rounded bg-slate-900/80 text-amber-300 text-[10px] font-black font-mono">
                                                USST {b50.totalRating}
                                            </span>
                                            {prefs.showPlate !== false && equippedPlate && (
                                                <span className={`px-2 py-0.5 rounded text-white text-[10px] font-black ${
                                                    equippedPlate.kind === '神' ? 'bg-gradient-to-r from-pink-500 via-purple-500 to-sky-400'
                                                    : equippedPlate.kind === '将' ? 'bg-gradient-to-r from-amber-500 to-rose-500'
                                                    : 'bg-gradient-to-r from-emerald-500 to-teal-600'
                                                }`}>
                                                    {equippedPlate.label}
                                                </span>
                                            )}
                                        </div>
                                        <div className="px-2.5 py-0.5 rounded-lg bg-white/95 text-slate-900 flex items-center gap-2 shadow">
                                            <span className="text-sm font-black truncate max-w-[140px]">{previewName}</span>
                                            <span className="px-1.5 py-0.5 rounded bg-gradient-to-b from-amber-400 to-amber-700 text-white text-[10px] font-black">
                                                {b50.dan.label}
                                            </span>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* 标签页 + 实时搜索 */}
                        <div className={`px-5 pt-2.5 pb-2 space-y-2 ${dark ? 'bg-[#1c1d27]' : 'bg-slate-50'}`}>
                            <div className="grid grid-cols-3 gap-2">
                                {[
                                    { k: 'plates', l: `装饰姓名框 (${(manifest.plates || []).length})` },
                                    { k: 'danPlates', l: `真段位框 (${b50.unlockedShinPlateKeys?.length || 0}/${danItems.length || 8})` },
                                    { k: 'icons', l: `头像素材 (${(manifest.icons || []).length})` },
                                ].map(t => (
                                    <button
                                        key={t.k}
                                        onClick={() => { setDressTab(t.k); setDressQuery(''); }}
                                        className={`py-2 text-xs font-bold rounded-t-xl border-b-2 transition ${
                                            dressTab === t.k
                                                ? 'border-pink-400 text-pink-400'
                                                : 'border-transparent text-slate-400 hover:text-slate-200'
                                        }`}
                                    >
                                        {t.l}
                                    </button>
                                ))}
                            </div>
                            <div className="flex items-center gap-2">
                                <input
                                    value={dressQuery}
                                    onChange={e => setDressQuery(e.target.value)}
                                    placeholder="实时搜索编号或名称（例如 206001 / 真六段）…"
                                    className={`flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none ${
                                        dark ? 'bg-[#14151c] border-[#2e3040] text-white placeholder-slate-500' : 'bg-white border-slate-200'
                                    }`}
                                />
                                {dressQuery && (
                                    <button
                                        onClick={() => setDressQuery('')}
                                        className="px-2 py-1 text-[11px] font-semibold text-slate-400 hover:text-white"
                                    >
                                        清空
                                    </button>
                                )}
                            </div>
                        </div>

                        {/* 画廊网格 */}
                        <div className="p-4 overflow-y-auto space-y-3">
                            {dressTab === 'plates' && (
                                <>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            onClick={() => selectPlateUrl('')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                                                !prefs.selectedPlateUrl
                                                    ? 'bg-indigo-500 border-indigo-400 text-white'
                                                    : (dark ? 'bg-[#1a1b24] border-[#2e3040] text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600')
                                            }`}
                                        >
                                            每次随机
                                        </button>
                                        <a
                                            href="https://sdgb.lemonno.xyz/"
                                            target="_blank"
                                            rel="noreferrer"
                                            className="ml-auto text-xs font-semibold text-sky-400 hover:underline"
                                        >
                                            更多素材站 (sdgb.lemonno.xyz) ↗
                                        </a>
                                    </div>
                                    <div className="flex gap-2">
                                        <input
                                            value={customPlateUrl}
                                            onChange={e => setCustomPlateUrl(e.target.value)}
                                            placeholder="粘贴姓名框图片直链 https://..."
                                            className={`flex-1 min-w-0 rounded-xl border px-3 py-1.5 text-xs outline-none ${
                                                dark ? 'bg-[#1a1b24] border-[#2e3040] text-white' : 'bg-slate-50 border-slate-200'
                                            }`}
                                        />
                                        <button
                                            onClick={() => { if (customPlateUrl.trim()) selectPlateUrl(customPlateUrl.trim()); }}
                                            className="px-3 py-1.5 rounded-xl bg-pink-500 text-white text-xs font-bold hover:brightness-110"
                                        >
                                            应用
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        {plateItems.map(({ url, label }) => {
                                            const active = prefs.selectedPlateUrl === url;
                                            return (
                                                <button
                                                    key={url}
                                                    onClick={() => selectPlateUrl(url)}
                                                    className={`rounded-xl overflow-hidden border-2 text-left transition ${
                                                        active ? 'border-pink-400 ring-2 ring-pink-400/40' : (dark ? 'border-[#2e3040] hover:border-slate-500' : 'border-slate-200 hover:border-indigo-300')
                                                    }`}
                                                >
                                                    <img loading="lazy" src={url} alt={label} className="w-full h-14 object-contain bg-slate-900/90" />
                                                    <div className={`px-2.5 py-1 flex items-center justify-between text-[11px] font-semibold ${dark ? 'bg-[#1a1b24]' : 'bg-slate-50'}`}>
                                                        <span className="truncate">{label}</span>
                                                        {active && <span className="text-pink-400 font-bold">当前使用</span>}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                        {!plateItems.length && (
                                            <div className="col-span-full py-6 text-center text-xs text-slate-400">未找到匹配的姓名框</div>
                                        )}
                                    </div>
                                </>
                            )}

                            {dressTab === 'danPlates' && (
                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {danItems.map(d => {
                                        const active = prefs.selectedPlateUrl === d.url;
                                        return (
                                            <button
                                                key={d.id}
                                                disabled={!d.unlocked}
                                                onClick={() => selectPlateUrl(d.url)}
                                                className={`rounded-xl overflow-hidden border-2 text-left transition ${
                                                    d.unlocked
                                                        ? (active ? 'border-amber-400 ring-2 ring-amber-400/40' : (dark ? 'border-[#2e3040] hover:border-amber-400/60' : 'border-slate-200 hover:border-amber-300'))
                                                        : 'border-[#282a38] opacity-45 grayscale cursor-not-allowed'
                                                }`}
                                            >
                                                <img loading="lazy" src={d.url} alt={d.label} className="w-full h-14 object-contain bg-slate-900/90" />
                                                <div className={`px-2.5 py-1.5 flex items-center justify-between text-[11px] font-bold ${dark ? 'bg-[#1a1b24]' : 'bg-slate-50'}`}>
                                                    <span>{d.label}</span>
                                                    <span className={d.unlocked ? 'text-amber-400' : 'text-slate-500'}>
                                                        {active ? '已佩戴' : (d.unlocked ? '点击佩戴' : `未达成 (${d.progress})`)}
                                                    </span>
                                                </div>
                                            </button>
                                        );
                                    })}
                                    {!danItems.length && (
                                        <div className="col-span-full py-6 text-center text-xs text-slate-400">未找到匹配的真段位框</div>
                                    )}
                                </div>
                            )}

                            {dressTab === 'icons' && (
                                <>
                                    <div className="flex flex-wrap items-center gap-2">
                                        <button
                                            onClick={() => avatarInputRef.current?.click()}
                                            className="px-3 py-1.5 rounded-lg bg-indigo-500 text-white text-xs font-bold hover:brightness-110"
                                        >
                                            上传本地头像
                                        </button>
                                        <button
                                            onClick={() => selectIconUrl('')}
                                            className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                                                !profile.avatarDataUrl && !prefs.selectedIconUrl
                                                    ? 'bg-pink-500 border-pink-400 text-white'
                                                    : (dark ? 'bg-[#1a1b24] border-[#2e3040] text-slate-300' : 'bg-slate-50 border-slate-200 text-slate-600')
                                            }`}
                                        >
                                            每次随机
                                        </button>
                                        <a
                                            href="https://sdgb.lemonno.xyz/"
                                            target="_blank"
                                            rel="noreferrer"
                                            className="ml-auto text-xs font-semibold text-sky-400 hover:underline"
                                        >
                                            更多头像 ↗
                                        </a>
                                    </div>
                                    <div className="flex gap-2">
                                        <input
                                            value={customIconUrl}
                                            onChange={e => setCustomIconUrl(e.target.value)}
                                            placeholder="粘贴头像图片直链 https://..."
                                            className={`flex-1 rounded-xl border px-3 py-1.5 text-xs outline-none ${
                                                dark ? 'bg-[#1a1b24] border-[#2e3040] text-white' : 'bg-slate-50 border-slate-200'
                                            }`}
                                        />
                                        <button
                                            onClick={() => { if (customIconUrl.trim()) selectIconUrl(customIconUrl.trim()); }}
                                            className="px-3 py-1.5 rounded-xl bg-pink-500 text-white text-xs font-bold hover:brightness-110"
                                        >
                                            应用
                                        </button>
                                    </div>
                                    <div className="grid grid-cols-3 sm:grid-cols-5 gap-2.5">
                                        {iconItems.map(({ url, label }) => {
                                            const active = !profile.avatarDataUrl && prefs.selectedIconUrl === url;
                                            return (
                                                <button
                                                    key={url}
                                                    onClick={() => selectIconUrl(url)}
                                                    className={`rounded-xl overflow-hidden border-2 transition ${
                                                        active ? 'border-pink-400 ring-2 ring-pink-400/40' : (dark ? 'border-[#2e3040] hover:border-slate-500' : 'border-slate-200 hover:border-indigo-300')
                                                    }`}
                                                >
                                                    <img loading="lazy" src={url} alt={label} className="w-full aspect-square object-cover bg-slate-900" />
                                                    <div className={`px-1 py-0.5 text-[10px] text-center truncate ${dark ? 'bg-[#1a1b24]' : 'bg-slate-50'}`}>
                                                        {label}
                                                    </div>
                                                </button>
                                            );
                                        })}
                                        {!iconItems.length && (
                                            <div className="col-span-full py-6 text-center text-xs text-slate-400">未找到匹配的头像</div>
                                        )}
                                    </div>
                                </>
                            )}
                        </div>
                    </div>
                </div>
                );
            })()}

            {/* 课程难度倍率 & 全勤 (FC/AP) 微调弹窗 */}
            {courseTuneOpen && b50 && (
                <div className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4">
                    <div className={`w-full max-w-[520px] max-h-[84vh] flex flex-col rounded-2xl border shadow-2xl overflow-hidden ${
                        dark ? 'bg-[#20212b] border-[#313347] text-slate-100' : 'bg-white border-slate-200 text-slate-800'
                    }`}>
                        <div className={`px-5 py-3.5 flex items-center justify-between border-b ${
                            dark ? 'border-[#2e3040]' : 'border-slate-200'
                        }`}>
                            <div>
                                <h3 className="font-black text-base">课程倍率与全勤 (FC / AP)</h3>
                                <p className={`text-[11px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                    {report?.attendance?.ok
                                        ? `已同步一网畅学（匹配 ${report.attendance.summary?.matchedCount || 0} 门课）· 可点击标签手动覆盖`
                                        : `无签到数据的课程不计 FC / AP，可点击标签手动标记 · AP 满绩线 GPA 4.5（${report?.attendance?.message || '未连接一网畅学'}）`}
                                </p>
                            </div>
                            <button
                                onClick={() => setCourseTuneOpen(false)}
                                className={`w-8 h-8 rounded-full flex items-center justify-center ${dark ? 'hover:bg-white/10' : 'hover:bg-slate-100'}`}
                            >
                                ✕
                            </button>
                        </div>
                        <div className="p-4 overflow-y-auto space-y-1.5">
                            {[...b50.b15, ...b50.b35].map(c => {
                                const att = report?.attendance?.detailsByCourseKey?.[c.key];
                                return (
                                <div
                                    key={c.key}
                                    className={`flex items-center gap-2.5 text-xs rounded-xl px-3 py-2 border ${
                                        dark ? 'bg-[#1a1b24] border-[#2d2f40]' : 'bg-slate-50 border-slate-100'
                                    }`}
                                >
                                    <button
                                        onClick={() => toggleAttendance(c.key)}
                                        title="点击切换全勤状态（无数据时点一下手动标记为全勤）"
                                        className={`shrink-0 w-11 py-1 rounded-md font-black text-white ${
                                            c.badge === 'AP' ? 'bg-gradient-to-r from-amber-400 to-pink-500' :
                                            c.badge === 'FC+' ? 'bg-gradient-to-r from-emerald-400 to-green-600 ring-1 ring-amber-300' :
                                            c.badge === 'FC' ? 'bg-emerald-500' : (c.hasAttendanceData ? 'bg-slate-500/60' : 'bg-slate-500/30 text-slate-300')
                                        }`}
                                    >
                                        {c.badge || (c.hasAttendanceData ? '缺勤' : '无数据')}
                                    </button>
                                    <div className="min-w-0 flex-1">
                                        <div className="truncate font-semibold">{c.courseName}</div>
                                        <div className={`text-[10px] ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                                            {c.credit} 学分 · {c.scoreVal}分 · D={c.constant.toFixed(1)} → R={c.rating}
                                            {att && (
                                                <span className={`ml-1.5 font-semibold ${att.absent > 0 ? (dark ? 'text-rose-400' : 'text-rose-600') : (dark ? 'text-emerald-400' : 'text-emerald-600')}`}>
                                                    {att.total > 0 && (
                                                        <>
                                                            {att.absent > 0 ? `旷课 ${att.absent} · ` : ''}签到 {att.present}/{att.total}
                                                            {att.late > 0 ? ` · 迟到 ${att.late}` : ''}
                                                            {att.leave > 0 ? ` · 请假 ${att.leave}` : ''}
                                                        </>
                                                    )}
                                                    {att.homework?.total > 0 && (
                                                        <span className={`ml-1.5 ${dark ? 'text-sky-300' : 'text-sky-700'}`}>
                                                            作业 {att.homework.submitted}/{att.homework.total}
                                                            {att.homework.allOnTime ? ' (及时)' : att.homework.late > 0 ? ` (迟交${att.homework.late})` : ''}
                                                            {att.homework.avgScore != null ? ` · 均${att.homework.avgScore}` : ''}
                                                        </span>
                                                    )}
                                                    {att.exams?.total > 0 && (
                                                        <span className={`ml-1.5 ${dark ? 'text-violet-300' : 'text-violet-700'}`}>
                                                            测验 {att.exams.submitted}/{att.exams.total}
                                                            {att.exams.avgScore != null ? ` · 均${att.exams.avgScore}` : ''}
                                                        </span>
                                                    )}
                                                </span>
                                            )}
                                        </div>
                                    </div>
                                    <input
                                        type="number"
                                        step="0.05"
                                        min="0.5"
                                        max="2.0"
                                        value={prefs.multiplierMap?.[c.key] ?? c.meta.mul}
                                        onChange={e => updateMul(c.key, e.target.value)}
                                        className={`w-16 rounded-lg border px-1.5 py-1 text-center font-mono ${
                                            dark ? 'bg-[#2a2b36] border-[#3a3d52] text-white' : 'bg-white border-slate-200'
                                        }`}
                                    />
                                </div>
                                );
                            })}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
