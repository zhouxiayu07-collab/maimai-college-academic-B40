'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
    getRememberedAccount, saveRememberedAccount,
    getStoredReport, saveStoredReport, saveProfile, saveB50Prefs, clearB50Prefs,
} from '@/utils/storage';
import { isNativeMobile, nativeIdsLoginAndFetch } from '@/utils/mobileClient';
import { setSessionCreds } from '@/utils/sessionCreds';

export default function LoginPage() {
    const router = useRouter();
    const method = 'ids';
    const [username, setUsername] = useState('');
    const [password, setPassword] = useState('');
    const [showPwd, setShowPwd] = useState(false);
    const [remember, setRemember] = useState(false);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState('');
    const [hasReport, setHasReport] = useState(false);

    useEffect(() => {
        setHasReport(Boolean(getStoredReport()?.semesters?.length));
        const saved = getRememberedAccount();
        if (saved?.remember) {
            setRemember(true);
            setUsername(saved.username || '');
        }
    }, []);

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
            if (reportData?.attendance?.byCourseKey && Object.keys(reportData.attendance.byCourseKey).length > 0) {
                saveB50Prefs({ attendanceMap: reportData.attendance.byCourseKey });
            }
            saveProfile({ avatarDataUrl: '', nickname: '' });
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
        <div className="min-h-screen w-full b40-sky-bg b40-dots text-slate-800 flex flex-col relative overflow-hidden">
            <header className="h-14 flex items-center px-3 z-10">
                {hasReport && (
                    <Link
                        href="/"
                        className="flat-btn px-3 py-1.5 bg-white text-xs font-black text-slate-900 hover:bg-[#facc15] transition"
                    >
                        ‹ 返回课表跑图
                    </Link>
                )}
            </header>

            <main className="flex-1 flex items-center justify-center px-4 pb-16 z-10">
                <form
                    onSubmit={handleSubmit}
                    className="w-full max-w-[390px] flat-card bg-white overflow-hidden"
                >
                    <div className="bg-[#4f46e5] px-5 py-5 text-center border-b-2 border-slate-900 relative overflow-hidden">
                        <div className="pointer-events-none absolute -left-3 top-0 bottom-0 w-8 bg-slate-900/20 -skew-x-12" />
                        <div className="pointer-events-none absolute -right-3 top-0 bottom-0 w-8 bg-[#facc15] -skew-x-12" />
                        <div className="relative z-10 text-[24px] font-black italic tracking-wider text-white leading-none">
                            USST · ACADEMIC B40
                        </div>
                        <div className="relative z-10 inline-block mt-2 px-2.5 py-0.5 bg-slate-900 text-[#facc15] text-[10px] font-black tracking-[0.2em]">
                            B40 学业成绩 × 课表跑图
                        </div>
                    </div>

                    <div className="p-6 space-y-4">
                        <div>
                            <label className="flex items-center gap-1.5 text-xs font-black text-slate-900 mb-1.5">
                                <span className="w-2 h-3.5 bg-[#4f46e5]" />
                                上理工学号
                            </label>
                            <input
                                type="text"
                                value={username}
                                onChange={e => setUsername(e.target.value)}
                                placeholder="请输入学号"
                                autoComplete="username"
                                className="w-full border-2 border-slate-900 bg-slate-50 px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none focus:bg-white transition"
                            />
                        </div>

                        <div>
                            <label className="flex items-center gap-1.5 text-xs font-black text-slate-700 mb-1.5">
                                <span className="w-1.5 h-3.5 rounded-full bg-gradient-to-b from-[#4b4fb8] to-[#ec4899]" />
                                统一身份认证密码
                            </label>
                            <div className="relative">
                                <input
                                    type={showPwd ? 'text' : 'password'}
                                    value={password}
                                    onChange={e => setPassword(e.target.value)}
                                    placeholder="请输入统一身份认证密码"
                                    autoComplete="current-password"
                                    className="w-full rounded-xl border border-purple-200 bg-purple-50/50 px-3.5 py-2.5 pr-11 text-sm font-bold text-slate-900 outline-none focus:border-indigo-500 focus:bg-white transition"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPwd(v => !v)}
                                    aria-label="显示或隐藏密码"
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-indigo-600 transition cursor-pointer"
                                >
                                    {showPwd ? '🙈' : '👁'}
                                </button>
                            </div>
                        </div>

                        <label className="flex items-center gap-2 text-xs font-bold text-slate-600 cursor-pointer select-none">
                            <input
                                type="checkbox"
                                checked={remember}
                                onChange={e => setRemember(e.target.checked)}
                                className="w-4 h-4 rounded accent-pink-500"
                            />
                            记住学号（密码仅存本次会话，绝不落盘）
                        </label>

                        {error && (
                            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-2xl py-3.5 text-sm font-black text-white bg-gradient-to-r from-[#4b4fb8] via-[#6d5ce7] to-[#ec4899] shadow-lg hover:opacity-95 active:scale-[0.99] transition disabled:opacity-50 cursor-pointer"
                        >
                            {loading ? '正在同步课表、一网畅学与成绩…' : '登录 · 开启课表跑图'}
                        </button>

                        <p className="text-[11px] leading-relaxed text-center text-slate-500 font-medium">
                            登录后直达 AREA SELECT 课表跑图，同时生成 B40 成绩图。
                        </p>
                    </div>
                </form>
            </main>
        </div>
    );
}
