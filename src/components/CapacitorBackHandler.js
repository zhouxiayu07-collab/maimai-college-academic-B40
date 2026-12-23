'use client';

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { getTheme } from '@/utils/storage';

async function applyNativeStatusBar(theme) {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
    try {
        const isDark = theme !== 'light';
        await StatusBar.setBackgroundColor({ color: isDark ? '#14141a' : '#fdf2f8' });
        await StatusBar.setStyle({ style: isDark ? Style.Dark : Style.Light });
    } catch {}
}

/**
 * 1) 接管安卓物理/手势返回键：优先关闭当前打开的弹窗/大图预览，其次正常回退页面，仅在首页才退出 App。
 * 2) 自动联动安卓状态栏深浅色（深色 #14141a 白字 / 浅色 #fdf2f8 黑字）。
 */
export default function CapacitorBackHandler() {
    useEffect(() => {
        if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;

        applyNativeStatusBar(getTheme());
        const onThemeChange = (e) => applyNativeStatusBar(e?.detail || getTheme());
        window.addEventListener('usst-theme-change', onThemeChange);

        let handle = null;
        App.addListener('backButton', ({ canGoBack }) => {
            const ev = new CustomEvent('capacitor-back', { cancelable: true });
            const notHandled = window.dispatchEvent(ev);
            if (!notHandled) return; // 已被当前弹窗/大图预览消费

            const path = window.location.pathname.replace(/\/+$/, '') || '/';
            if (canGoBack && path !== '/') {
                window.history.back();
            } else {
                App.exitApp();
            }
        }).then(h => { handle = h; }).catch(() => {});

        return () => {
            window.removeEventListener('usst-theme-change', onThemeChange);
            try { handle?.remove?.(); } catch {}
        };
    }, []);

    return null;
}
