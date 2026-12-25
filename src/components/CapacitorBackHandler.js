'use client';

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';

async function applyNativeStatusBar() {
    if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
    try {
        await StatusBar.setOverlaysWebView({ overlay: false });
        await StatusBar.setBackgroundColor({ color: '#1e293b' });
        await StatusBar.setStyle({ style: Style.Dark });
    } catch {}
}

/**
 * 1) 接管安卓物理/手势返回键：优先关闭当前打开的弹窗/大图预览，其次正常回退页面，仅在首页才退出 App。
 * 2) 统一联动安卓深色状态栏（#1e293b + 白色图标，与 [USST] 上理DX 顶栏无缝衔接，兼容全面屏挖孔）。
 */
export default function CapacitorBackHandler() {
    useEffect(() => {
        if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;

        applyNativeStatusBar();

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
            try { handle?.remove?.(); } catch {}
        };
    }, []);

    return null;
}
