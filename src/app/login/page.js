'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    getRememberedAccount, saveRememberedAccount,
    getStoredReport, saveStoredReport, saveProfile, saveB50Prefs, clearB50Prefs,
    getTheme,
} from '@/utils/storage';
import { isNativeMobile, nativeIdsLoginAndFetch } from '@/utils/mobileClient';
import { setSessionCreds } from '@/utils/sessionCreds';

export default function LoginPage() {
    const router = useRouter();
    const [theme, setTheme] = useState('dark');
    const method = 'ids';
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPwd, setShowPwd] = useState(false);
    const [remember, setRemember] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [hasReport, setHasReport] = useState(false);

    useEffect(() => {
        setTheme(getTheme());
        setHasReport(Boolean(getStoredReport()?.semesters?.length));
        const saved = getRememberedAccount();
        if (saved?.remember) {
            setRemember(true);
            setUsername(saved.username || '');
        }
    }, []);

    const dark = theme === 'dark';

    const handleSubmit = async (e) => {
        e.preventDefault();
        setError('');
        if (!username.trim() || !password) {
            setError('请输入学号和密码');
            return;
        }
        setLoading(true);
        try {
            let reportData;
            if (isNativeMobile()) {
                reportData = await nativeIdsLoginAndFetch(username.trim(), password);
            } else {
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: username.trim(), password, method }),
                });
                const json = await res.json();
                if (!res.ok || json.code !== 200) {
                    throw new Error(json.message || '登录失败，请检查账号密码');
                }
                reportData = json.data;
            }
            saveStoredReport(reportData);
            clearB50Prefs();
            setSessionCreds(username.trim(), password);
            // 若成功从一网畅学同步到考勤，自动回填到 attendanceMap（无旷课=全勤FC，有旷课=取消FC）
            if (reportData?.attendance?.byCourseKey && Object.keys(reportData.attendance.byCourseKey).length > 0) {
                saveB50Prefs({ attendanceMap: reportData.attendance.byCourseKey });
            }
            // 不自动将教务真实姓名填入昵称，保持留空（默认显示 USSTer，由用户自行设置）
            saveProfile({
                avatarDataUrl: '',
                nickname: '',
            });
            saveRememberedAccount(
                remember ? { remember: true, username: username.trim(), method } : { remember: false, username: '', method: 'ids' }
            );
            router.push('/');
        } catch (err) {
            setError(err.message || '网络异常，请稍后重试');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className={`min-h-screen relative overflow-hidden flex flex-col transition-colors ${
            dark ? 'bg-[#14141a] text-slate-100' : 'bg-gradient-to-br from-[#fdf2f8] via-[#f5f7ff] to-[#f0f9ff] text-slate-800'
        }`}>
            {/* 左上返回按钮（仅已有登录数据时显示，避免未登录时循环回跳） */}
            <header className="h-14 flex items-center px-3 z-10">
                {hasReport && (
                    <Link
                        href="/"
                        aria-label="返回用户中心"
                        className={`w-10 h-10 rounded-full flex items-center justify-center transition ${
                            dark ? 'hover:bg-white/10 text-slate-200' : 'hover:bg-black/5 text-slate-700'
                        }`}
                    >
                        <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M15 18l-6-6 6-6" />
                        </svg>
                    </Link>
                )}
            </header>

            {/* 居中登录卡片 */}
            <main className="flex-1 flex items-center justify-center px-5 pb-20 z-10">
                <form
                    onSubmit={handleSubmit}
                    className={`w-full max-w-[390px] rounded-[22px] border px-6 py-8 shadow-2xl ${
                        dark
                            ? 'bg-[#20212b]/95 border-[#2f3142] shadow-black/50'
                            : 'bg-white border-slate-200 shadow-slate-300/50'
                    }`}
                >
                    {/* 顶部发光图标与标题 */}
                    <div className="flex flex-col items-center">
                        <div className="w-[74px] h-[74px] rounded-2xl bg-gradient-to-br from-pink-400 via-purple-400 to-sky-400 p-[3px] shadow-lg shadow-purple-500/25">
                            <div className="w-full h-full rounded-[13px] bg-gradient-to-br from-indigo-950 via-purple-900 to-pink-900 flex flex-col items-center justify-center text-white">
                                <span className="text-xl font-black tracking-tight leading-none">DX</span>
                                <span className="text-[10px] font-bold tracking-widest opacity-85 mt-0.5">USST</span>
                            </div>
                        </div>
                        <h1 className="mt-4 text-[22px] font-black tracking-tight text-center">USST · ACADEMIC B40</h1>
                        <p className={`mt-1 text-xs ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                            查分从未如此简单(•̀ω•́)✧
                        </p>
                    </div>

                    {/* 表单输入（蓝竖条标签 + 密码睁闭眼） */}
                    <div className="mt-6 space-y-4">
                        <div>
                            <label className="flex items-center gap-1.5 text-sm font-semibold mb-1.5">
                                <span className="w-[3px] h-3.5 rounded bg-indigo-400" />
                                学号
                            </label>
                            <input
                                type="text"
                                value={username}
                                onChange={e => setUsername(e.target.value)}
                                placeholder="请输入上理工学号"
                                autoComplete="username"
                                className={`w-full rounded-xl border px-3.5 py-3 text-sm outline-none transition ${
                                    dark
                                        ? 'bg-[#2a2b36] border-[#37394a] text-white placeholder-slate-500 focus:border-indigo-400'
                                        : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500'
                                }`}
                            />
                        </div>

                        <div>
                            <label className="flex items-center gap-1.5 text-sm font-semibold mb-1.5">
                                <span className="w-[3px] h-3.5 rounded bg-indigo-400" />
                                密码
                            </label>
                            <div className="relative">
                                <input
                                    type={showPwd ? 'text' : 'password'}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="请输入统一身份认证密码"
                                    autoComplete="current-password"
                                    className={`w-full rounded-xl border px-3.5 py-3 pr-11 text-sm outline-none transition ${
                                        dark
                                            ? 'bg-[#2a2b36] border-[#37394a] text-white placeholder-slate-500 focus:border-indigo-400'
                                            : 'bg-slate-50 border-slate-200 text-slate-900 focus:border-indigo-500'
                                    }`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPwd(v => !v)}
                                    aria-label="显示或隐藏密码"
                                    className={`absolute right-3 top-1/2 -translate-y-1/2 transition ${
                                        dark ? 'text-slate-400 hover:text-slate-200' : 'text-slate-500 hover:text-slate-800'
                                    }`}
                                >
                                    {showPwd ? (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M17.94 17.94A10.94 10.94 0 0112 20c-7 0-11-8-11-8a21.77 21.77 0 015.06-5.94M9.9 4.24A9.12 9.12 0 0112 4c7 0 11 8 11 8a21.8 21.8 0 01-2.16 3.19" />
                                            <line x1="1" y1="1" x2="23" y2="23" />
                                        </svg>
                                    ) : (
                                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                            <circle cx="12" cy="12" r="3" />
                                        </svg>
                                    )}
                                </button>
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={remember}
                                onChange={e => setRemember(e.target.checked)}
                                className="w-4 h-4 rounded accent-indigo-500"
                            />
                            <span className={dark ? 'text-slate-300' : 'text-slate-600'}>记住学号（密码不保存）</span>
                        </label>
                    </div>

                    {error && (
                        <div className={`mt-4 rounded-xl border px-3 py-2 text-xs font-medium ${
                            dark ? 'bg-rose-500/15 border-rose-500/30 text-rose-300' : 'bg-rose-50 border-rose-200 text-rose-700'
                        }`}>
                            {error}
                        </div>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className={`mt-6 w-full rounded-xl py-3.5 text-[16px] font-bold text-white bg-gradient-to-r from-[#4046a8] to-[#565dd4] shadow-lg hover:brightness-110 transition disabled:opacity-50 ${
                            dark ? 'shadow-indigo-950/60' : 'shadow-indigo-300/60'
                        }`}
                    >
                        {loading ? '正在登录并抓取成绩…' : '登录并获取成绩'}
                    </button>

                    <p className={`mt-4 text-[11px] leading-relaxed text-center ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                        账号密码仅用于本次登录，不会被保存或上传到第三方。
                    </p>
                </form>
            </main>

            {/* 底部柔和波浪装饰（参照 EasyMai 登录页） */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 opacity-70">
                <svg viewBox="0 0 1440 120" className="w-full h-24 md:h-28" preserveAspectRatio="none">
                    <path
                        d="M0,64 C240,120 480,10 720,56 C960,102 1200,20 1440,64 L1440,120 L0,120 Z"
                        fill={dark ? '#23243a' : '#e0e7ff'}
                    />
                    <path
                        d="M0,84 C320,30 640,118 960,72 C1200,38 1340,80 1440,76 L1440,120 L0,120 Z"
                        fill={dark ? '#2a2d4c' : '#c7d2fe'}
                        opacity="0.7"
                    />
                </svg>
            </div>
        </div>
    );
}
