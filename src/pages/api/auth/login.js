import IdsSso from "@/utils/ids_sso";
import JwglLogin from "@/utils/jwgl_login";
import { fetchRawGrades, fetchCurriculumPlan, fetchTimetable, fetchExamSchedule, buildGradeReport } from "@/utils/grades";
import { fetchTronClassAttendance, matchAttendanceToReport } from "@/utils/tronclass";

// 轻量内存限流：单 IP 每 5 分钟最多 15 次登录尝试
const LOGIN_WINDOW_MS = 5 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 15;
const loginHits = new Map();

function isRateLimited(req) {
    const fwd = String(req.headers['x-forwarded-for'] || '').split(',')[0].trim();
    const ip = fwd || req.socket?.remoteAddress || 'unknown';
    const now = Date.now();
    const list = (loginHits.get(ip) || []).filter(ts => now - ts < LOGIN_WINDOW_MS);
    if (list.length >= LOGIN_MAX_ATTEMPTS) {
        loginHits.set(ip, list);
        return true;
    }
    list.push(now);
    loginHits.set(ip, list);
    if (loginHits.size > 2000) {
        for (const [k, v] of loginHits) {
            if (!v.length || now - v[v.length - 1] >= LOGIN_WINDOW_MS) loginHits.delete(k);
        }
    }
    return false;
}

/**
 * 教务登录并直接返回成绩报告 + 一网畅学考勤状态（不落盘保存密码）
 * POST /api/auth/login
 * Body: { username, password, method?: 'ids' | 'jwgl' }
 */
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        res.status(405).json({ code: 405, message: 'Method Not Allowed.' });
        return;
    }
    if (isRateLimited(req)) {
        res.status(429).json({ code: 429, message: '登录尝试过于频繁，请 5 分钟后再试' });
        return;
    }

    const { username, password, method = 'ids' } = req.body || {};
    const u = String(username || '').trim();
    const p = String(password || '');

    if (!u || !p) {
        res.status(400).json({ code: 400, message: '请输入学号和密码' });
        return;
    }

    try {
        let cookieJar;
        let studentName = null;
        if (method === 'jwgl') {
            const info = await new JwglLogin().login(u, p);
            studentName = info[0] || null;
            cookieJar = info[1];
        } else {
            [, cookieJar] = await new IdsSso().loginIntoJwgl(u, p);
        }

        const [raw, curriculum, timetable, exams, tronAttendance] = await Promise.all([
            fetchRawGrades(cookieJar, '', ''),
            fetchCurriculumPlan(cookieJar),
            fetchTimetable(cookieJar),
            fetchExamSchedule(cookieJar),
            fetchTronClassAttendance(cookieJar, u).catch(err => ({
                ok: false,
                source: 'tronclass',
                courses: [],
                message: err?.message || '一网畅学考勤拉取失败',
            })),
        ]);
        const built = buildGradeReport(raw);
        const attendance = matchAttendanceToReport(built, tronAttendance);
        const report = {
            studentId: u,
            studentName,
            fetchedAt: new Date().toISOString(),
            curriculum,
            timetable,
            exams,
            attendance,
            ...built,
        };

        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        res.status(200).json({ code: 200, data: report });
    } catch (e) {
        console.error('[auth/login]', e);
        res.status(401).json({ code: 401, message: e.message || '登录失败，请检查学号或密码' });
    }
}
