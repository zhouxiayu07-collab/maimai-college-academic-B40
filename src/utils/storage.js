'use client';

/**
 * 本地状态存取工具（头像 / 昵称 / 称号 / 主题 / 成绩缓存 / 考勤与倍率）
 * 全部保存在浏览器 localStorage（打包进 Capacitor 后保存在手机本地）
 */
const KEYS = {
    PROFILE: 'tongji_mai_profile',
    REPORT: 'tongji_mai_report',
    PREFS: 'tongji_b40_prefs',
    THEME: 'tongji_mai_theme',
    REMEMBER: 'tongji_mai_remember',
};

function readJson(key, fallback) {
    if (typeof window === 'undefined') return fallback;
    try {
        const raw = localStorage.getItem(key);
        return raw ? JSON.parse(raw) : fallback;
    } catch {
        return fallback;
    }
}

function writeJson(key, val) {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(key, JSON.stringify(val));
    } catch {}
}

export function getProfile() {
    return readJson(KEYS.PROFILE, {
        nickname: '',
        avatarDataUrl: '',
        titleText: '同济大学',
        subTitleText: 'TJU · ACADEMIC B40',
    });
}

export function saveProfile(patch) {
    const next = { ...getProfile(), ...patch };
    writeJson(KEYS.PROFILE, next);
    return next;
}

export function getStoredReport() {
    return readJson(KEYS.REPORT, null);
}

export function saveStoredReport(report) {
    writeJson(KEYS.REPORT, report);
}

export function clearStoredReport() {
    if (typeof window === 'undefined') return;
    try { localStorage.removeItem(KEYS.REPORT); } catch {}
}

export function getB50Prefs() {
    return readJson(KEYS.PREFS, {
        attendanceMap: {},
        multiplierMap: {},
        activeTerm: '',
        equippedPlateId: '',
        equippedTitleId: '',
        showPlate: true,
        selectedPlateUrl: '',
        selectedIconUrl: '',
    });
}

export function saveB50Prefs(patch) {
    const next = { ...getB50Prefs(), ...patch };
    writeJson(KEYS.PREFS, next);
    return next;
}

export function clearB50Prefs() {
    if (typeof window === 'undefined') return;
    try { localStorage.removeItem(KEYS.PREFS); } catch {}
}

export function getTheme() {
    if (typeof window === 'undefined') return 'dark';
    return localStorage.getItem(KEYS.THEME) || 'dark';
}

export function saveTheme(theme) {
    if (typeof window === 'undefined') return;
    try {
        localStorage.setItem(KEYS.THEME, theme);
        window.dispatchEvent(new CustomEvent('usst-theme-change', { detail: theme }));
    } catch {}
}

export function getRememberedAccount() {
    return readJson(KEYS.REMEMBER, { remember: false, username: '', method: 'ids' });
}

export function saveRememberedAccount(val) {
    writeJson(KEYS.REMEMBER, val);
}
