'use client';

/**
 * 本地状态存取工具（头像 / 昵称 / 称号 / 主题 / 成绩缓存 / 考勤与倍率）
 * 全部保存在浏览器 localStorage（打包进 Capacitor 后保存在手机本地）
 */
const KEYS = {
    PROFILE: 'usst_mai_profile',
    REPORT: 'usst_mai_report',
    PREFS: 'usst_b50_prefs',
    THEME: 'usst_mai_theme',
    REMEMBER: 'usst_mai_remember',
    TIMETABLE: 'usst_mai_timetable_state',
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
        titleText: '上海理工大学',
        subTitleText: 'USST · ACADEMIC B40',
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

export function getTimetableState() {
    return readJson(KEYS.TIMETABLE, {
        selectedWeek: -1, // -1 = 自动跟随本周，0 = 全周，1..20 = 指定教学周
        termStartDate: '', // 第 1 周周一日期（YYYY-MM-DD），空则自动推算
        customCourses: [],
        deletedIds: [],
        manualClearedIds: [],
        activeTimetableTitle: '',
        activeTimetablePlate: '',
    });
}

export function saveTimetableState(patch) {
    const next = { ...getTimetableState(), ...patch };
    writeJson(KEYS.TIMETABLE, next);
    return next;
}

export function clearTimetableState() {
    if (typeof window === 'undefined') return;
    try { localStorage.removeItem(KEYS.TIMETABLE); } catch {}
}
