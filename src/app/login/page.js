'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    getRememberedAccount, saveRememberedAccount,
    getStoredReport, saveStoredReport, saveProfile, clearB50Prefs,
    getTheme,
} from '@/utils/storage';
import { setSessionCreds } from '@/utils/sessionCreds';
import { isNativeMobile, nativeTongjiLoginAndFetch } from '@/utils/mobileClient';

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
                reportData = await nativeTongjiLoginAndFetch(username.trim(), password);
            } else {
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: username.trim(), password }),
                });
                const json = await res.json();
                if (!res.ok || !json.ok || !json.report) {
                    throw new Error(json.message || '登录失败，请检查同济学号与密码');
                }
                reportData = json.report;
            }
            saveStoredReport(reportData);
            clearB50Prefs();
            setSessionCreds(username.trim(), password);
            // 不自动将教务真实姓名填入昵称，保持留空（默认显示 Tongjier，由用户自行设置）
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
            dark ? 'tju-blueprint-dark text-slate-100' : 'tju-blueprint-light text-slate-800'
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
                    className={`relative overflow-hidden w-full max-w-[396px] rounded-[20px] border px-6 py-8 shadow-2xl ${
                        dark
                            ? 'bg-[#0c1a33]/95 border-sky-500/30 shadow-black/60'
                            : 'bg-white/95 border-sky-200 shadow-sky-900/10'
                    }`}
                >
                    <div className="absolute top-0 inset-x-0 h-1.5 bg-gradient-to-r from-[#0052a5] via-[#06b6d4] to-[#facc15]" />
                    {/* 顶部包豪斯同济徽章与标题 */}
                    <div className="flex flex-col items-center">
                        <div className="w-[78px] h-[78px] rounded-2xl bg-gradient-to-br from-[#0052a5] via-[#0284c7] to-[#22d3ee] p-[3px] shadow-lg shadow-sky-500/30">
                            <div className="w-full h-full rounded-[13px] bg-gradient-to-br from-[#071c3e] via-[#003b73] to-[#0052a5] flex flex-col items-center justify-center text-white relative overflow-hidden">
                                <span className="absolute top-0 right-0 w-3.5 h-3.5 bg-amber-400" />
                                <span className="text-[22px] font-black italic tracking-tight leading-none">TJU</span>
                                <span className="text-[9px] font-mono font-bold tracking-widest text-sky-200 mt-1">EST.1907</span>
                            </div>
                        </div>
                        <h1 className="mt-4 text-[22px] font-black tracking-tight text-center">TJU · ACADEMIC B40</h1>
                        <p className={`mt-1 text-xs font-mono ${dark ? 'text-sky-300/80' : 'text-sky-700/80'}`}>
                            BAUHAUS BLUEPRINT // 同济教务成绩 B40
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
                                placeholder="请输入同济学号"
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
                        className={`mt-6 w-full rounded-xl py-3.5 text-[16px] font-bold text-white bg-gradient-to-r from-[#0052a5] via-[#0284c7] to-[#06b6d4] shadow-lg hover:brightness-110 transition disabled:opacity-50 ${
                            dark ? 'shadow-sky-950/70' : 'shadow-sky-300/60'
                        }`}
                    >
                        {loading ? '正在登录并抓取成绩…' : '登录并获取成绩'}
                    </button>

                    <p className={`mt-4 text-[11px] leading-relaxed text-center ${dark ? 'text-slate-400' : 'text-slate-500'}`}>
                        账号密码仅用于本次登录，不会被保存或上传到第三方。
                    </p>
                </form>
            </main>

            {/* 底部同济建筑几何折线天际线（包豪斯风格） */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 z-0 opacity-75">
                <svg viewBox="0 0 1440 120" className="w-full h-24 md:h-28" preserveAspectRatio="none">
                    <polygon
                        points="0,120 0,88 180,88 180,46 310,46 360,72 520,72 520,30 680,30 740,68 920,68 920,42 1080,42 1140,78 1310,78 1360,54 1440,54 1440,120"
                        fill={dark ? '#0d2244' : '#bfdbfe'}
                    />
                    <polyline
                        points="0,88 180,88 180,46 310,46 360,72 520,72 520,30 680,30 740,68 920,68 920,42 1080,42 1140,78 1310,78 1360,54 1440,54"
                        fill="none"
                        stroke={dark ? '#38bdf8' : '#0052a5'}
                        strokeWidth="2"
                        opacity="0.65"
                    />
                </svg>
            </div>
        </div>
    );
}
