import makeFetchCookie from 'fetch-cookie';
import apiConfig from '@/config/api.config';

const BASE_URL = 'https://1906.usst.edu.cn';
const AUTH_SERVER_URL = 'https://1906.usst.edu.cn:8600/auth';
const OAUTH_CLIENT_ID = 'TronClassApp';
const OAUTH_REDIRECT_URI = 'https://mobile-download.tronclass.com.cn/callback.html';
const DEFAULT_TIMEOUT_MS = 10000;

function getOAuthAuthUrl() {
    const params = new URLSearchParams({
        client_id: OAUTH_CLIENT_ID,
        response_type: 'code',
        scope: 'openid',
        redirect_uri: OAUTH_REDIRECT_URI,
    });
    return `${AUTH_SERVER_URL}/realms/usst/protocol/openid-connect/auth?${params.toString()}`;
}

function withTimeout(signalMs = DEFAULT_TIMEOUT_MS) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), signalMs);
    return { signal: controller.signal, done: () => clearTimeout(timer) };
}

/**
 * 归一化课程名用于跨平台匹配（忽略空白、全角/半角括号、罗马数字、方括号与组号/双语噪声标签）
 */
export function normalizeCourseName(name) {
    return String(name || '')
        .toLowerCase()
        .replace(/（/g, '(')
        .replace(/）/g, ')')
        .replace(/【/g, '[')
        .replace(/】/g, ']')
        .replace(/Ⅰ/g, '1')
        .replace(/Ⅱ/g, '2')
        .replace(/Ⅲ/g, '3')
        .replace(/Ⅳ/g, '4')
        .replace(/\[[^\]]*\]/g, '')
        .replace(/\s+/g, '')
        .replace(/\((?:\d+组|双语|全英文|重修|实验班|卓越班|荣誉班|单班|合班)\)/g, '')
        .replace(/[_\-—·]/g, '')
        .trim();
}

export function stripCourseParens(name) {
    return normalizeCourseName(name).replace(/\([^)]*\)/g, '').trim();
}

export function isLabLikeCourse(name) {
    return /(实验|实训|实习|课程设计|综合设计|上机)/.test(String(name || ''));
}

/**
 * 复用已完成 ids6 登录的 CookieJar，静默获取一网畅学 OAuth 授权码
 */
async function obtainAuthCode(fetchWithCookies) {
    let url = getOAuthAuthUrl();
    const headers = {
        'User-Agent': apiConfig.edge_user_agent || 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    };

    for (let i = 0; i < 16; i++) {
        // 一旦重定向目标里已经携带 code，直接提取，无需请求外部回调页面
        try {
            const parsed = new URL(url);
            const code = parsed.searchParams.get('code');
            if (code) return code;
        } catch {
            // ignore invalid URL
        }

        const t = withTimeout(DEFAULT_TIMEOUT_MS);
        let res;
        try {
            res = await fetchWithCookies(url, {
                method: 'GET',
                headers,
                redirect: 'manual',
                cache: 'no-cache',
                signal: t.signal,
            });
        } finally {
            t.done();
        }

        const location = res.headers.get('location');
        if (res.status >= 300 && res.status < 400 && location) {
            const nextUrl = new URL(location, url).href;
            try {
                const parsedNext = new URL(nextUrl);
                const code = parsedNext.searchParams.get('code');
                if (code) return code;
            } catch {
                // ignore
            }
            url = nextUrl;
            continue;
        }

        // 若未拿到 code 且停留在非跳转页面，说明统一认证会话未能静默续跳
        throw new Error('未能通过统一身份认证静默获取一网畅学授权码');
    }

    throw new Error('一网畅学 OAuth 重定向次数过多');
}

/**
 * 使用授权码换取 access_token -> TronClass session_id
 */
async function exchangeCodeForSession(authCode) {
    const tokenUrl = `${AUTH_SERVER_URL}/realms/usst/protocol/openid-connect/token`;
    const body = new URLSearchParams({
        grant_type: 'authorization_code',
        client_id: OAUTH_CLIENT_ID,
        code: authCode,
        redirect_uri: OAUTH_REDIRECT_URI,
    });

    const t1 = withTimeout(DEFAULT_TIMEOUT_MS);
    let tokenRes;
    try {
        tokenRes = await fetch(tokenUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/x-www-form-urlencoded',
                'Accept': 'application/json',
            },
            body: body.toString(),
            signal: t1.signal,
        });
    } finally {
        t1.done();
    }

    if (!tokenRes.ok) {
        throw new Error(`换取一网畅学 Token 失败 (${tokenRes.status})`);
    }
    const tokenJson = await tokenRes.json();
    const accessToken = tokenJson?.access_token;
    if (!accessToken) {
        throw new Error('一网畅学 access_token 为空');
    }

    const t2 = withTimeout(DEFAULT_TIMEOUT_MS);
    let loginRes;
    try {
        loginRes = await fetch(`${BASE_URL}/api/login?login=access_token`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json; charset=utf-8',
                'Accept': 'application/json',
            },
            body: JSON.stringify({ access_token: accessToken, org_id: 1 }),
            signal: t2.signal,
        });
    } finally {
        t2.done();
    }

    if (!loginRes.ok) {
        throw new Error(`登录一网畅学失败 (${loginRes.status})`);
    }

    let sessionId = loginRes.headers.get('x-session-id') || '';
    if (!sessionId) {
        const setCookie = loginRes.headers.get('set-cookie') || '';
        const m = setCookie.match(/session_id=([^;]+)/i);
        if (m) sessionId = m[1];
    }

    const loginJson = await loginRes.json().catch(() => ({}));
    if (!sessionId) {
        sessionId = loginJson?.session_id || '';
    }
    if (!sessionId) {
        throw new Error('未获取到一网畅学 session_id');
    }

    const userObj = loginJson?.user || {};
    const userId = Number(loginJson?.user_id || loginJson?.id || userObj?.id || 0);
    const userNo = String(loginJson?.user_no || userObj?.user_no || '').trim();

    return { sessionId, userId, userNo };
}

async function tronGetJson(path, sessionId) {
    const t = withTimeout(DEFAULT_TIMEOUT_MS);
    let res;
    try {
        res = await fetch(`${BASE_URL}${path}`, {
            method: 'GET',
            headers: {
                'Accept': 'application/json',
                'x-session-id': sessionId,
                'Cookie': `session_id=${sessionId}`,
            },
            signal: t.signal,
        });
    } finally {
        t.done();
    }
    if (!res.ok) {
        throw new Error(`TronClass 请求失败 ${path} (${res.status})`);
    }
    return res.json();
}

function classifyRollcallStatus(item) {
    const raw = String(
        item?.student_status
        || item?.student_rollcall_status
        || item?.statusType
        || item?.status
        || ''
    ).toLowerCase().trim();

    if (!raw || raw === 'null') return 'unknown';
    if (raw === 'absent' || raw === 'absence' || raw === 'missed') return 'absent';
    if (raw === 'late') return 'late';
    if (raw === 'early_leave') return 'early_leave';
    if (raw === 'leave' || raw === 'excused' || raw === 'sick_leave' || raw === 'personal_leave') return 'leave';
    if (raw === 'on_call' || raw === 'on_call_fine' || raw === 'present' || raw === 'signed' || raw === 'normal') return 'present';
    return 'other';
}

async function mapWithConcurrency(items, limit, worker) {
    const results = new Array(items.length);
    let idx = 0;
    const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
        while (idx < items.length) {
            const current = idx++;
            try {
                results[current] = await worker(items[current], current);
            } catch {
                results[current] = null;
            }
        }
    });
    await Promise.all(runners);
    return results;
}

function parseSubmissionState(sub, deadlineIso) {
    if (!sub || typeof sub !== 'object') {
        return { submitted: false, onTime: false, late: false, score: null };
    }
    // 兼容单对象或 { submission } / { submissions: [...] } 结构
    const obj = sub.submission
        || (Array.isArray(sub.submissions) ? sub.submissions[0] : null)
        || sub;

    const status = String(obj?.status || obj?.submission_status || '').toLowerCase().trim();
    const submittedAt = obj?.submitted_at || obj?.created_at || obj?.updated_at || null;
    const isDraft = status === 'draft' || status === 'unsubmitted' || status === 'not_submitted';
    const hasId = Number(obj?.id || obj?.submission_id || 0) > 0;
    const submitted = !isDraft && (hasId || Boolean(submittedAt) || status === 'submitted' || status === 'graded' || status === 'finished');

    if (!submitted) {
        return { submitted: false, onTime: false, late: false, score: null };
    }

    let late = Boolean(obj?.is_late || obj?.late || status === 'late');
    let leadHours = null;
    if (deadlineIso && submittedAt) {
        const dueMs = Date.parse(deadlineIso);
        const subMs = Date.parse(submittedAt);
        if (Number.isFinite(dueMs) && Number.isFinite(subMs)) {
            leadHours = (dueMs - subMs) / 3600000;
            if (!late && leadHours < 0) late = true;
        }
    }

    const rawScore = obj?.score ?? obj?.final_score ?? obj?.mark;
    const parsedScore = rawScore !== '' && rawScore != null ? Number(rawScore) : NaN;
    return {
        submitted: true,
        onTime: !late,
        late,
        leadHours, // 距离截止时间提前的小时数（负数为迟交）
        score: Number.isFinite(parsedScore) ? parsedScore : null,
    };
}

async function fetchCourseHomeworkStats(courseId, uid, sessionId) {
    try {
        const actRes = await tronGetJson(`/api/courses/${courseId}/activities`, sessionId);
        const acts = Array.isArray(actRes) ? actRes : (actRes?.activities || actRes?.data || []);
        const hwActs = acts.filter(a => String(a?.type || '').toLowerCase() === 'homework');
        if (hwActs.length === 0) {
            return { total: 0, submitted: 0, onTime: 0, late: 0, missed: 0, allSubmitted: false, allOnTime: false, avgScore: null };
        }

        const states = await mapWithConcurrency(hwActs, 4, async (act) => {
            const actId = Number(act?.id || 0);
            const title = String(act?.title || act?.name || '').trim();
            const startAt = act?.start_time || act?.created_at || act?.publish_time || null;
            const endAt = act?.end_time || act?.deadline || act?.due_date || null;
            if (!actId) return { id: 0, title, startAt, endAt, submitted: false, onTime: false, late: false, score: null };
            try {
                const sub = await tronGetJson(`/api/course/activities/${actId}/students/${uid}/submission`, sessionId);
                return { id: actId, title, startAt, endAt, ...parseSubmissionState(sub, endAt) };
            } catch {
                return { id: actId, title, startAt, endAt, submitted: false, onTime: false, late: false, score: null };
            }
        });

        const valid = states.filter(Boolean);
        let submitted = 0;
        let onTime = 0;
        let late = 0;
        let early1d = 0;
        let early2d = 0;
        let withDeadline = 0;
        const scores = [];
        for (const s of valid) {
            if (s.submitted) {
                submitted++;
                if (s.onTime) onTime++;
                if (s.late) late++;
                if (s.leadHours != null) {
                    withDeadline++;
                    if (s.leadHours >= 24) early1d++;
                    if (s.leadHours >= 48) early2d++;
                }
            }
            if (s.score != null) scores.push(s.score);
        }
        const total = hwActs.length;
        const missed = Math.max(0, total - submitted);
        const allSubmitted = total > 0 && submitted === total;
        const allOnTime = allSubmitted && late === 0;
        // 作业同步徽章分级：FDX+（全部提前 >2 天） > FS（全部提前 ≥1 天） > SYNC（全部已交）
        const hwSyncBadge = !allSubmitted
            ? null
            : (withDeadline === total && early2d === total)
                ? 'FDX+'
                : (withDeadline === total && early1d === total)
                    ? 'FS'
                    : 'SYNC';
        const avgScore = scores.length
            ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
            : null;
        const items = valid.map(s => ({
            id: s.id,
            title: s.title || '课后作业',
            startAt: s.startAt || null,
            endAt: s.endAt || null,
            submitted: Boolean(s.submitted),
            late: Boolean(s.late),
        }));
        return {
            total,
            submitted,
            onTime,
            late,
            missed,
            early1d,
            early2d,
            allSubmitted,
            allOnTime,
            hwSyncBadge,
            avgScore,
            items,
        };
    } catch {
        return null;
    }
}

async function fetchCourseExamStats(courseId, sessionId) {
    try {
        const examRes = await tronGetJson(`/api/courses/${courseId}/exams`, sessionId);
        const exams = Array.isArray(examRes) ? examRes : (examRes?.exams || examRes?.data || []);
        if (exams.length === 0) {
            return { total: 0, submitted: 0, avgScore: null, items: [] };
        }

        const results = await mapWithConcurrency(exams, 4, async (ex) => {
            const exId = Number(ex?.id || 0);
            const title = String(ex?.title || ex?.name || '随堂测验').trim();
            const startAt = ex?.start_time || ex?.created_at || ex?.publish_time || null;
            const endAt = ex?.end_time || ex?.deadline || ex?.due_date || null;
            if (!exId) return { id: 0, title, startAt, endAt, submitted: false, score: null };
            try {
                const subRes = await tronGetJson(`/api/exams/${exId}/submissions`, sessionId);
                const list = Array.isArray(subRes) ? subRes : (subRes?.submissions || subRes?.data || []);
                if (!list.length) return { id: exId, title, startAt, endAt, submitted: false, score: null };
                const latest = list[list.length - 1];
                const rawScore = latest?.score ?? latest?.final_score;
                const parsed = rawScore !== '' && rawScore != null ? Number(rawScore) : NaN;
                return { id: exId, title, startAt, endAt, submitted: true, score: Number.isFinite(parsed) ? parsed : null };
            } catch {
                return { id: exId, title, startAt, endAt, submitted: false, score: null };
            }
        });

        const valid = results.filter(Boolean);
        let submitted = 0;
        const scores = [];
        for (const r of valid) {
            if (r.submitted) submitted++;
            if (r.score != null) scores.push(r.score);
        }
        return {
            total: exams.length,
            submitted,
            avgScore: scores.length
                ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10
                : null,
            items: valid.map(r => ({
                id: r.id,
                title: r.title || '随堂测验',
                startAt: r.startAt || null,
                endAt: r.endAt || null,
                submitted: Boolean(r.submitted),
                score: r.score,
            })),
        };
    } catch {
        return null;
    }
}

/**
 * 复用统一身份认证 CookieJar 拉取一网畅学全部在读课程考勤、作业提交/成绩与测验考试记录
 * 任意环节失败时返回 { ok: false, courses: [], message }，绝不阻断教务成绩登录
 */
export async function fetchTronClassAttendance(cookieJar, expectedStudentId = '') {
    try {
        const fetchWithCookies = makeFetchCookie(fetch, cookieJar);
        const authCode = await obtainAuthCode(fetchWithCookies);
        const session = await exchangeCodeForSession(authCode);

        let uid = session.userId;
        let userNo = session.userNo;
        if (!uid || !userNo) {
            try {
                const me = await tronGetJson('/api/users/me', session.sessionId);
                if (!uid) uid = Number(me?.id || me?.user?.id || 0);
                if (!userNo) userNo = String(me?.user_no || me?.student_no || me?.user?.user_no || '').trim();
            } catch {
                // ignore
            }
        }

        if (expectedStudentId && userNo && userNo !== 'null' && userNo.toLowerCase() !== String(expectedStudentId).trim().toLowerCase()) {
            return { ok: false, courses: [], message: '一网畅学会话账号与当前学号不一致，已跳过考勤同步' };
        }
        if (!uid) {
            return { ok: false, courses: [], message: '未能获取一网畅学用户 ID' };
        }

        const myCoursesRes = await tronGetJson('/api/my-courses', session.sessionId);
        const rawCourses = Array.isArray(myCoursesRes)
            ? myCoursesRes
            : (myCoursesRes?.courses || myCoursesRes?.data || []);

        const courses = await mapWithConcurrency(rawCourses, 4, async (c) => {
            const courseId = Number(c?.id || c?.course_id || 0);
            const courseName = String(c?.name || c?.course_name || '').trim();
            if (!courseId || !courseName) return null;

            const [rollRes, homework, exams] = await Promise.all([
                tronGetJson(`/api/course/${courseId}/student/${uid}/rollcalls`, session.sessionId).catch(() => []),
                fetchCourseHomeworkStats(courseId, uid, session.sessionId),
                fetchCourseExamStats(courseId, session.sessionId),
            ]);
            const rollList = Array.isArray(rollRes)
                ? rollRes
                : (rollRes?.rollcalls || rollRes?.data || []);

            let present = 0;
            let absent = 0;
            let late = 0;
            let leave = 0;
            let earlyLeave = 0;
            for (const r of rollList) {
                const st = classifyRollcallStatus(r);
                if (st === 'present') present++;
                else if (st === 'absent') absent++;
                else if (st === 'late') late++;
                else if (st === 'leave') leave++;
                else if (st === 'early_leave') earlyLeave++;
            }
            const total = rollList.length;
            const termHint = String(
                c?.semester?.name || c?.semester?.code || c?.academic_year?.name || c?.academic_year?.code || c?.term || c?.course_term || ''
            ).trim();
            return {
                courseId,
                courseName,
                normName: normalizeCourseName(courseName),
                termHint,
                total,
                present,
                absent,
                late,
                leave,
                earlyLeave,
                fullAttendance: absent === 0,
                homework,
                exams,
            };
        });

        const valid = courses.filter(Boolean);
        return {
            ok: true,
            source: 'tronclass',
            fetchedAt: new Date().toISOString(),
            courses: valid,
            summary: {
                courseCount: valid.length,
                withRollcalls: valid.filter(c => c.total > 0).length,
                absentCourseCount: valid.filter(c => c.absent > 0).length,
                fsPlusCount: valid.filter(c => c.homework?.allSubmitted).length,
                syncCount: valid.filter(c => c.homework?.allOnTime).length,
            },
        };
    } catch (err) {
        return {
            ok: false,
            source: 'tronclass',
            courses: [],
            message: err?.message || '一网畅学考勤拉取失败',
        };
    }
}

/**
 * 将一网畅学考勤、作业（FS+ 全交 / SYNC 及时交）、测验数据按课程名匹配到成绩报告的 courseKey
 */
export function matchAttendanceToReport(report, tronResult) {
    if (!tronResult?.ok || !Array.isArray(tronResult.courses) || tronResult.courses.length === 0) {
        return {
            ok: Boolean(tronResult?.ok),
            source: 'tronclass',
            message: tronResult?.message || '未获取到一网畅学出勤记录',
            summary: tronResult?.summary || null,
            byCourseKey: {},
            detailsByCourseKey: {},
        };
    }

    const byCourseKey = {};
    const detailsByCourseKey = {};
    let matchedCount = 0;

    const termCompatible = (sem, c, tc) => {
        if (!tc.termHint) return true;
        const hint = tc.termHint.replace(/\s+/g, '');
        const y = String(c.yearCode || c.year || '').slice(0, 4);
        const sTitle = String(sem?.title || '');
        const rangeM = hint.match(/(\d{4})[-~至/](\d{4})/);
        if (y && rangeM) {
            if (rangeM[1] !== y) return false;
        } else if (y && /\d{4}/.test(hint) && !hint.includes(y)) {
            return false;
        }
        const semNum = String(c.semester || '');
        if (semNum && /第([123])学期/.test(hint)) {
            const hSem = hint.match(/第([123])学期/)?.[1];
            if (hSem && hSem !== semNum) return false;
        }
        if (sTitle && /第([123])学期/.test(sTitle) && /第([123])学期/.test(hint)) {
            if (sTitle.match(/第([123])学期/)?.[1] !== hint.match(/第([123])学期/)?.[1]) return false;
        }
        return true;
    };

    for (const sem of report?.semesters || []) {
        for (const c of sem.courses || []) {
            const key = `${c.yearCode || ''}-${c.semesterCode || ''}-${c.courseId || c.courseName}`;
            const targetNorm = normalizeCourseName(c.courseName);
            if (!targetNorm) continue;

            // 1) 优先精确匹配（同学期优先）
            const exactAll = tronResult.courses.filter(tc => tc.normName === targetNorm);
            const exactTerm = exactAll.filter(tc => termCompatible(sem, c, tc));
            let matched = exactTerm.length === 1 ? exactTerm[0] : (exactAll.length === 1 ? exactAll[0] : null);

            // 2) 退回去括号匹配 & 包含匹配（防止理论课误配同名实验/课设课）
            if (!matched && targetNorm.length >= 2) {
                const targetLab = isLabLikeCourse(c.courseName);
                const targetBare = stripCourseParens(c.courseName);
                const bareAll = targetBare.length >= 2
                    ? tronResult.courses.filter(tc => stripCourseParens(tc.courseName) === targetBare && isLabLikeCourse(tc.courseName) === targetLab)
                    : [];
                const bareTerm = bareAll.filter(tc => termCompatible(sem, c, tc));
                if (bareTerm.length === 1) matched = bareTerm[0];
                else if (bareTerm.length === 0 && bareAll.length === 1) matched = bareAll[0];
            }
            if (!matched && targetNorm.length >= 2) {
                const targetLab = isLabLikeCourse(c.courseName);
                const subAll = tronResult.courses.filter(
                    tc => tc.normName && tc.normName.length >= 2
                        && isLabLikeCourse(tc.courseName) === targetLab
                        && (tc.normName.includes(targetNorm) || targetNorm.includes(tc.normName))
                );
                const subTerm = subAll.filter(tc => termCompatible(sem, c, tc));
                if (subTerm.length === 1) matched = subTerm[0];
                else if (subTerm.length === 0 && subAll.length === 1) matched = subAll[0];
            }
            if (!matched) continue;

            const hasRollcall = matched.total > 0;
            const hasHw = Boolean(matched.homework && matched.homework.total > 0);
            const hasExam = Boolean(matched.exams && matched.exams.total > 0);
            if (!hasRollcall && !hasHw && !hasExam) continue;

            matchedCount++;
            if (hasRollcall) {
                byCourseKey[key] = matched.absent === 0;
            }
            detailsByCourseKey[key] = {
                total: matched.total,
                present: matched.present,
                absent: matched.absent,
                late: matched.late,
                leave: matched.leave,
                earlyLeave: matched.earlyLeave,
                homework: matched.homework || null,
                exams: matched.exams || null,
                hwAllSubmitted: Boolean(matched.homework?.allSubmitted),
                hwSyncBadge: matched.homework?.hwSyncBadge || null,
                hwSync: Boolean(matched.homework?.allSubmitted),
                source: 'tronclass',
            };
        }
    }

    const tronCourses = tronResult.courses.map(tc => ({
        courseId: tc.courseId,
        courseName: tc.courseName,
        normName: tc.normName,
        termHint: tc.termHint,
        fullAttendance: Boolean(tc.fullAttendance),
        attendance: tc.total > 0 ? {
            total: tc.total,
            attended: tc.present,
            missed: tc.absent,
            late: tc.late,
            leave: tc.leave,
            earlyLeave: tc.earlyLeave,
        } : null,
        homework: tc.homework || null,
        exams: tc.exams || null,
    }));

    return {
        ok: true,
        source: 'tronclass',
        fetchedAt: tronResult.fetchedAt,
        summary: {
            ...(tronResult.summary || {}),
            matchedCount,
        },
        byCourseKey,
        detailsByCourseKey,
        tronCourses,
    };
}
