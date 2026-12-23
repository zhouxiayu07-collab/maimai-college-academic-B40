'use client';

import { useEffect } from 'react';
import { Capacitor } from '@capacitor/core';
import { App } from '@capacitor/app';

/**
 * 接管安卓物理/手势返回键：在子页面（如 /b50、/login）正常返回上一页，
 * 仅在无法继续回退且位于首页时退出 App，不再一按返回就闪退。
 */
export default function CapacitorBackHandler() {
    useEffect(() => {
        if (typeof window === 'undefined' || !Capacitor.isNativePlatform()) return;
        let handle = null;
        App.addListener('backButton', ({ canGoBack }) => {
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
