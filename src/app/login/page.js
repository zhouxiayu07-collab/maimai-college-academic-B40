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
    const [fieldErrors, setFieldErrors] = useState({ username: '', password: '' });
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
        const cleanUser = username.trim();
        const nextFieldErrors = { username: '', password: '' };
        if (!cleanUser) {
            nextFieldErrors.username = '请输入上理工学号';
        } else if (/\s/.test(cleanUser)) {
            nextFieldErrors.username = '学号不能包含空格';
        }
        if (!password) {
            nextFieldErrors.password = '请输入统一身份认证密码';
        }
        if (nextFieldErrors.username || nextFieldErrors.password) {
            setFieldErrors(nextFieldErrors);
            setError(nextFieldErrors.username || nextFieldErrors.password);
            return;
        }
        setFieldErrors({ username: '', password: '' });
        setLoading(true);
        try {
            let reportData;
            if (isNativeMobile()) {
                reportData = await nativeIdsLoginAndFetch(cleanUser, password);
            } else {
                const res = await fetch('/api/auth/login', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ username: cleanUser, password, method }),
                });
                const json = await res.json();
                if (!res.ok || json.code !== 200) {
                    throw new Error(json.message || '登录失败，请检查账号密码');
                }
                reportData = json.data;
            }
            saveStoredReport(reportData);
            clearB50Prefs();
            setSessionCreds(cleanUser, password);
            if (reportData?.attendance?.byCourseKey && Object.keys(reportData.attendance.byCourseKey).length > 0) {
                saveB50Prefs({ attendanceMap: reportData.attendance.byCourseKey });
            }
            saveProfile({ avatarDataUrl: '', nickname: '' });
            saveRememberedAccount(
                remember ? { remember: true, username: cleanUser, method } : { remember: false, username: '', method: 'ids' }
            );
            router.push('/');
        } catch (err) {
            setError(err.message || '网络异常，请稍后重试');
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="relative h-[100dvh] overflow-hidden lg:h-auto lg:min-h-screen w-full text-slate-800 flex flex-col">
            <div className="fixed inset-0 -z-10 pointer-events-none b40-sky-bg" />
            <header className="pt-[env(safe-area-inset-top)] h-12 flex items-center px-3 z-10 shrink-0">
                {hasReport && (
                    <Link
                        href="/"
                        className="flat-btn rounded-md px-3 py-1.5 bg-white text-xs font-black text-slate-900 hover:bg-[#facc15] transition"
                    >
                        ‹ 返回上理DX
                    </Link>
                )}
            </header>

            <main className="flex-1 min-h-0 overflow-y-auto overscroll-y-none flex items-center justify-center px-4 pb-12 z-10">
                <form
                    onSubmit={handleSubmit}
                    noValidate
                    className="w-full max-w-[390px] rounded-xl flat-card bg-white overflow-hidden"
                >
                    <div className="relative bg-[#4f46e5] flex items-stretch overflow-hidden">
                        <div className="pointer-events-none absolute left-3 top-0 bottom-0 w-3 bg-[#818cf8] -skew-x-12 opacity-50" />
                        <div className="relative z-10 flex-1 pl-5 pr-2 py-4">
                            <div className="text-[20px] font-black italic tracking-wider text-white leading-none">
                                USST · 上理DX
                            </div>
                            <div className="text-[10px] font-bold text-indigo-100 mt-1 tracking-wider">
                                课表跑图 × B40 成绩海报
                            </div>
                        </div>
                        <div className="relative z-10 shrink-0 w-[108px] pl-5 pr-3 bg-slate-900 cut-wing-right flex flex-col items-end justify-center">
                            <span className="px-1.5 py-0.5 rounded-sm bg-[#facc15] text-slate-900 text-[9.5px] font-black">
                                IDS 登录
                            </span>
                            <span className="text-[9px] font-mono text-slate-400 mt-1">直连教务</span>
                        </div>
                    </div>

                    <div className="p-5 space-y-4">
                        <div>
                            <label htmlFor="usst-username" className="flex items-center gap-1.5 text-xs font-black text-slate-800 mb-1.5">
                                <span className="w-1.5 h-3.5 rounded-sm bg-[#4f46e5]" />
                                上理工学号
                            </label>
                            <input
                                id="usst-username"
                                type="text"
                                value={username}
                                onChange={e => {
                                    setUsername(e.target.value);
                                    if (fieldErrors.username || error) {
                                        setFieldErrors(prev => ({ ...prev, username: '' }));
                                        setError('');
                                    }
                                }}
                                placeholder="请输入学号"
                                autoComplete="username"
                                aria-invalid={Boolean(fieldErrors.username)}
                                className={`w-full rounded-lg border px-3.5 py-2.5 text-sm font-bold text-slate-900 outline-none transition ${
                                    fieldErrors.username
                                        ? 'border-rose-500 bg-rose-50/60 focus:border-rose-600'
                                        : 'border-slate-300 bg-slate-50 focus:border-[#4f46e5] focus:bg-white'
                                }`}
                            />
                        </div>

                        <div>
                            <label htmlFor="usst-password" className="flex items-center gap-1.5 text-xs font-black text-slate-800 mb-1.5">
                                <span className="w-1.5 h-3.5 rounded-sm bg-[#db2777]" />
                                统一身份认证密码
                            </label>
                            <div className="relative">
                                <input
                                    id="usst-password"
                                    type={showPwd ? 'text' : 'password'}
                                    value={password}
                                    onChange={e => {
                                        setPassword(e.target.value);
                                        if (fieldErrors.password || error) {
                                            setFieldErrors(prev => ({ ...prev, password: '' }));
                                            setError('');
                                        }
                                    }}
                                    placeholder="请输入统一身份认证密码"
                                    autoComplete="current-password"
                                    aria-invalid={Boolean(fieldErrors.password)}
                                    className={`w-full rounded-lg border px-3.5 py-2.5 pr-11 text-sm font-bold text-slate-900 outline-none transition ${
                                        fieldErrors.password
                                            ? 'border-rose-500 bg-rose-50/60 focus:border-rose-600'
                                            : 'border-slate-300 bg-slate-50 focus:border-[#4f46e5] focus:bg-white'
                                    }`}
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPwd(v => !v)}
                                    aria-label={showPwd ? '隐藏密码' : '显示密码'}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-[#4f46e5] transition cursor-pointer"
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
                                className="w-4 h-4 rounded accent-[#4f46e5]"
                            />
                            记住学号（密码仅存本次会话，绝不落盘）
                        </label>

                        {error && (
                            <div role="alert" className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-bold text-rose-600">
                                {error}
                            </div>
                        )}

                        <button
                            type="submit"
                            disabled={loading}
                            className="w-full rounded-lg flat-btn py-3 text-sm font-black text-white bg-[#4f46e5] hover:bg-[#4338ca] active:scale-[0.99] transition disabled:opacity-50 cursor-pointer"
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
