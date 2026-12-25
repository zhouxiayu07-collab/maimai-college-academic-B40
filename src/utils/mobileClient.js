'use client';

import { Capacitor, CapacitorCookies, CapacitorHttp } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

// 与服务端 api.config.js 保持一致的桌面端 UA，避免 ids6 返回移动端加密登录页模板
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/96.0.4664.110 Safari/537.36 Edg/96.0.1054.62';
const IDS_JWGL_URL = 'https://jwgl.usst.edu.cn/sso/jziotlogin';
const NEED_CAPTCHA_URL = 'https://ids6.usst.edu.cn/authserver/needCaptcha.html';
const CAPTCHA_URL = 'https://ids6.usst.edu.cn/authserver/captcha.html';
const CAPTCHA_API = 'https://wlkcard.slact.cn/ai/captcha/ids';
const GRADE_URL = 'https://jwgl.usst.edu.cn/jwglxt/cjcx/cjcx_cxXsfxcjIndex.html?doType=query';
const INDEX_URL = 'https://jwgl.usst.edu.cn/jwglxt/xtgl/index_initMenu.html';
const CURRICULUM_URL = 'https://jwgl.usst.edu.cn/jwglxt/xsxy/xsxyqk_cxJxzxjhxfyqKcxz.html?gnmkdm=N105515';
const TIMETABLE_URL = 'https://jwgl.usst.edu.cn/jwglxt/kbcx/xskbcx_cxXsgrkb.html?gnmkdm=N253508';
const EXAM_URL = 'https://jwgl.usst.edu.cn/jwglxt/kwgl/kscx_cxXsksxxIndex.html?doType=query&gnmkdm=N358105';
const TRON_BASE = 'https://1906.usst.edu.cn';
const TRON_AUTH_URL = 'https://1906.usst.edu.cn:8600/auth/realms/usst/protocol/openid-connect/auth';
const TRON_TOKEN_URL = 'https://1906.usst.edu.cn:8600/auth/realms/usst/protocol/openid-connect/token';
const TRON_REDIRECT = 'https://mobile-download.tronclass.com.cn/callback.html';

export function isNativeMobile() {
    return typeof window !== 'undefined' && Capacitor.isNativePlatform();
}

const num = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
};

function normalizeGrade(item) {
    return {
        courseId: item.kch || '',
        courseName: item.kcmc || '',
        credit: num(item.xf),
        score: item.cj ?? '',
        percentScore: item.bfzcj ?? '',
        usualScore: item.pscj ?? '',
        examScore: item.qmcj ?? '',
        gpa: num(item.jd),
        year: item.xnmmc || '',
        yearCode: item.xnm || '',
        semester: item.xqmmc || '',
        semesterCode: item.xqm || '',
        examMethod: (item.khfsmc || '').trim(),
        examNature: (item.ksxz || '').trim(),
        courseCategory: item.kclbmc || '',
        teacher: item.jsxm || '',
    };
}

const FIVE_LEVEL_SCORE = {
    '优': 95, '优秀': 95,
    '良': 85, '良好': 85,
    '中': 75, '中等': 75,
    '及格': 65,
    '不及格': 45,
};

const scoreOf = (g) => {
    if (g.percentScore !== '' && g.percentScore != null && Number.isFinite(Number(g.percentScore))) {
        return Number(g.percentScore);
    }
    const raw = String(g.score ?? '').trim();
    if (raw !== '' && Number.isFinite(Number(raw))) return Number(raw);
    if (raw in FIVE_LEVEL_SCORE) return FIVE_LEVEL_SCORE[raw];
    return 0;
};

const isPfOrExempt = (g) => /^(通过|合格|不通过|不合格|免修|免考|缓考|缺考|取消|未录入|待录|无成绩|旷考)$/.test(String(g.score ?? '').trim())
    && (g.percentScore === '' || g.percentScore == null);

const isGpaCounted = (g) => {
    const raw = String(g.score ?? '').trim();
    if (g.credit <= 0) return false;
    if (/^(缓考|缺考|免修|免考|取消|未录入|待录|无成绩|旷考)$/.test(raw)) return false;
    if (/^(通过|合格|不通过|不合格)$/.test(raw) && !(g.gpa > 0) && (g.percentScore === '' || g.percentScore == null)) {
        return false;
    }
    return (g.percentScore !== '' && g.percentScore != null && Number.isFinite(Number(g.percentScore)))
        || (raw !== '' && Number.isFinite(Number(raw)))
        || (raw in FIVE_LEVEL_SCORE)
        || g.gpa > 0;
};

const isPassed = (g) => {
    const raw = String(g.score ?? '').trim();
    if (/^(通过|合格|免修|免考)$/.test(raw)) return true;
    if (/^(不通过|不合格|缓考|缺考|取消|未录入|待录|无成绩|旷考|不及格)$/.test(raw)) return false;
    return g.gpa > 0 || scoreOf(g) >= 60;
};

function calcCumulative(courses) {
    if (!Array.isArray(courses) || courses.length === 0) {
        return { totalCredit: 0, weightedScore: 0, gpa: 0 };
    }
    const groups = new Map();
    for (const c of courses) {
        const key = c.courseId || c.courseName;
        if (!key) continue;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
    }
    let earnedCredit = 0;
    let gpaW = 0;
    let scoreW = 0;
    let totalW = 0;
    for (const list of groups.values()) {
        const passed = list.filter(isPassed);
        const pool = passed.length ? passed : list;
        const effective = pool.reduce((best, cur) => {
            const a = [best.examNature.includes('重修') ? 1 : 0, best.gpa, scoreOf(best)];
            const b = [cur.examNature.includes('重修') ? 1 : 0, cur.gpa, scoreOf(cur)];
            for (let i = 0; i < 3; i++) {
                if (b[i] !== a[i]) return b[i] > a[i] ? cur : best;
            }
            return best;
        });
        if (isPassed(effective)) earnedCredit += effective.credit;
        if (isGpaCounted(effective) && !isPfOrExempt(effective)) {
            gpaW += effective.gpa * effective.credit;
            scoreW += scoreOf(effective) * effective.credit;
            totalW += effective.credit;
        }
    }
    return {
        totalCredit: Math.round(earnedCredit * 100) / 100,
        weightedScore: totalW ? Math.round((scoreW / totalW) * 100) / 100 : 0,
        gpa: totalW ? Math.round((gpaW / totalW) * 100) / 100 : 0,
    };
}

function buildGradeReport(rawItems) {
    const first = rawItems[0] || {};
    const major = String(first.zymc || first.zyh_id || '').trim();
    const college = String(first.jgmc || first.xymc || '').trim();
    const studentName = String(first.xm || '').trim() || null;

    const courses = rawItems.map(normalizeGrade);
    const map = new Map();
    for (const c of courses) {
        const k = `${c.yearCode}-${c.semesterCode}`;
        if (!map.has(k)) {
            map.set(k, {
                yearCode: c.yearCode,
                semesterCode: c.semesterCode,
                title: `${c.year}学年 第${c.semester}学期`,
                courses: [],
            });
        }
        map.get(k).courses.push(c);
    }

    const semesters = [...map.values()]
        .sort((a, b) => (b.yearCode.localeCompare(a.yearCode) || Number(b.semesterCode) - Number(a.semesterCode)))
        .map(s => {
            const totalCredit = s.courses.reduce((a, c) => a + (isPassed(c) ? c.credit : 0), 0);
            const counted = s.courses.filter(c => isGpaCounted(c) && !isPfOrExempt(c));
            const gpaCredits = counted.reduce((a, c) => a + c.credit, 0);
            const w = (fn) => gpaCredits
                ? Math.round((counted.reduce((a, c) => a + fn(c) * c.credit, 0) / gpaCredits) * 100) / 100
                : 0;
            return {
                ...s,
                totalCredit: Math.round(totalCredit * 100) / 100,
                weightedScore: w(scoreOf),
                gpa: w(c => c.gpa),
            };
        });

    return {
        major,
        college,
        studentName,
        summary: calcCumulative(courses),
        semesters,
    };
}

function getHeader(headers, key) {
    if (!headers) return '';
    const lower = key.toLowerCase();
    for (const k of Object.keys(headers)) {
        if (k.toLowerCase() === lower) {
            const v = headers[k];
            return Array.isArray(v) ? v[0] : String(v);
        }
    }
    return '';
}

async function followNative(url, maxHops = 15) {
    let cur = url;
    let res = null;
    for (let i = 0; i < maxHops; i++) {
        // 与 ids_sso.js 保持一致：仅升级 jwgl 为 https，ehall 允许按原协议跳转（network_security_config 已放行 *.usst.edu.cn）
        cur = cur.replace('http://jwgl.usst.edu.cn', 'https://jwgl.usst.edu.cn');
        res = await CapacitorHttp.get({
            url: cur,
            headers: { 'User-Agent': UA },
            disableRedirects: true,
        });
        const loc = getHeader(res.headers, 'location');
        if (res.status >= 300 && res.status < 400 && loc) {
            cur = new URL(loc, cur).href;
        } else {
            break;
        }
    }
    return { res, url: cur };
}

function normalizeCourseName(name) {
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

function stripCourseParens(name) {
    return normalizeCourseName(name).replace(/\([^)]*\)/g, '').trim();
}

function isLabLikeCourse(name) {
    return /(实验|实训|实习|课程设计|综合设计|上机)/.test(String(name || ''));
}

async function fetchTronClassNative(expectedStudentId) {
    try {
        const authStart = `${TRON_AUTH_URL}?${new URLSearchParams({
            client_id: 'TronClassApp',
            redirect_uri: TRON_REDIRECT,
            response_type: 'code',
            scope: 'openid',
        })}`;
        let cur = authStart;
        let code = '';
        for (let i = 0; i < 16; i++) {
            cur = cur.replace(/^http:\/\/([a-z0-9.-]*\.usst\.edu\.cn)/i, 'https://$1');
            const res = await CapacitorHttp.get({
                url: cur,
                headers: { 'User-Agent': UA },
                disableRedirects: true,
            });
            const loc = getHeader(res.headers, 'location');
            if (loc) {
                const nextUrl = new URL(loc, cur).href;
                const m = nextUrl.match(/[?&]code=([^&#]+)/);
                if (m) {
                    code = decodeURIComponent(m[1]);
                    break;
                }
                cur = nextUrl;
            } else {
                const m = cur.match(/[?&]code=([^&#]+)/);
                if (m) code = decodeURIComponent(m[1]);
                break;
            }
        }
        if (!code) return { ok: false, source: 'tronclass', courses: [], message: '一网畅学静默授权未返回授权码' };

        const tokRes = await CapacitorHttp.post({
            url: TRON_TOKEN_URL,
            headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
            data: new URLSearchParams({
                grant_type: 'authorization_code',
                client_id: 'TronClassApp',
                code,
                redirect_uri: TRON_REDIRECT,
            }).toString(),
        });
        const tok = typeof tokRes.data === 'string' ? JSON.parse(tokRes.data) : tokRes.data;
        if (!tok?.access_token) return { ok: false, source: 'tronclass', courses: [], message: '一网畅学令牌获取失败' };

        const loginRes = await CapacitorHttp.post({
            url: `${TRON_BASE}/api/login?login=access_token`,
            headers: { 'User-Agent': UA, 'Content-Type': 'application/json' },
            data: { access_token: tok.access_token },
        });
        const loginData = typeof loginRes.data === 'string' ? JSON.parse(loginRes.data) : loginRes.data;
        const sessionId = loginData?.session_id || '';
        let uid = Number(loginData?.user_id || loginData?.id || 0);
        let userNo = String(loginData?.user_no || '').trim();
        const tronHeaders = sessionId ? { 'User-Agent': UA, Cookie: `session=${sessionId}` } : { 'User-Agent': UA };

        const tronGet = async (path) => {
            const r = await CapacitorHttp.get({ url: `${TRON_BASE}${path}`, headers: tronHeaders });
            if (r.status < 200 || r.status >= 300) throw new Error(`HTTP ${r.status}`);
            return typeof r.data === 'string' ? JSON.parse(r.data) : r.data;
        };

        const mapLimit = async (items, limit, worker) => {
            const out = new Array(items.length);
            let idx = 0;
            const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
                while (idx < items.length) {
                    const cur = idx++;
                    out[cur] = await worker(items[cur], cur);
                }
            });
            await Promise.all(runners);
            return out;
        };

        const parseSub = (sub, deadlineIso) => {
            const list = Array.isArray(sub) ? sub : (sub?.list || sub?.submissions || (sub && typeof sub === 'object' ? [sub] : []));
            const rec = list.find(x => x && (x.submitted_at || x.created_at || x.updated_at || x.id || x.status === 'submitted' || x.score != null)) || null;
            if (!rec) return { submitted: false, onTime: false, late: false, leadHours: null, score: null };
            const status = String(rec.status || rec.state || '').toLowerCase();
            if (/not_submitted|unsubmitted|draft/.test(status)) return { submitted: false, onTime: false, late: false, leadHours: null, score: null };
            const subTime = rec.submitted_at || rec.updated_at || rec.created_at || null;
            const dueMs = deadlineIso ? Date.parse(deadlineIso) : NaN;
            const subMs = subTime ? Date.parse(subTime) : NaN;
            let leadHours = null;
            let late = Boolean(rec.is_late || rec.late);
            if (Number.isFinite(dueMs) && Number.isFinite(subMs)) {
                leadHours = (dueMs - subMs) / 3600000;
                if (leadHours < 0) late = true;
            }
            const rawScore = rec.score ?? rec.final_score ?? rec.grade ?? null;
            const score = rawScore !== null && rawScore !== '' && Number.isFinite(Number(rawScore)) ? Number(rawScore) : null;
            return { submitted: true, onTime: !late, late, leadHours, score };
        };

        const fetchHw = async (courseId) => {
            try {
                const actRes = await tronGet(`/api/courses/${courseId}/activities`);
                const acts = Array.isArray(actRes) ? actRes : (actRes?.activities || actRes?.data || []);
                const hwActs = acts.filter(a => String(a?.type || '').toLowerCase() === 'homework');
                if (!hwActs.length) return { total: 0, submitted: 0, onTime: 0, late: 0, missed: 0, allSubmitted: false, allOnTime: false, hwSyncBadge: null, avgScore: null };
                const states = await mapLimit(hwActs, 4, async (act) => {
                    const actId = Number(act?.id || 0);
                    const title = String(act?.title || act?.name || '').trim();
                    const startAt = act?.start_time || act?.created_at || act?.publish_time || null;
                    const endAt = act?.end_time || act?.deadline || act?.due_date || null;
                    if (!actId) return { id: 0, title, startAt, endAt, submitted: false, onTime: false, late: false, leadHours: null, score: null };
                    try {
                        const sub = await tronGet(`/api/course/activities/${actId}/students/${uid}/submission`);
                        return { id: actId, title, startAt, endAt, ...parseSub(sub, endAt) };
                    } catch {
                        return { id: actId, title, startAt, endAt, submitted: false, onTime: false, late: false, leadHours: null, score: null };
                    }
                });
                let submitted = 0, onTime = 0, late = 0, early1d = 0, early2d = 0, withDeadline = 0;
                const scores = [];
                for (const s of states) {
                    if (s?.submitted) {
                        submitted++;
                        if (s.onTime) onTime++;
                        if (s.late) late++;
                        if (s.leadHours != null) {
                            withDeadline++;
                            if (s.leadHours >= 24) early1d++;
                            if (s.leadHours >= 48) early2d++;
                        }
                    }
                    if (s?.score != null) scores.push(s.score);
                }
                const total = hwActs.length;
                const allSubmitted = total > 0 && submitted === total;
                const hwSyncBadge = !allSubmitted
                    ? null
                    : (withDeadline === total && early2d === total)
                        ? 'FDX+'
                        : (withDeadline === total && early1d === total)
                            ? 'FS'
                            : 'SYNC';
                const items = states.filter(Boolean).map(s => ({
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
                    missed: Math.max(0, total - submitted),
                    allSubmitted,
                    allOnTime: allSubmitted && late === 0,
                    hwSyncBadge,
                    avgScore: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
                    items,
                };
            } catch {
                return null;
            }
        };

        const fetchExams = async (courseId) => {
            try {
                const exRes = await tronGet(`/api/courses/${courseId}/exams`);
                const exams = Array.isArray(exRes) ? exRes : (exRes?.exams || exRes?.data || []);
                if (!exams.length) return { total: 0, submitted: 0, avgScore: null, items: [] };
                const results = await mapLimit(exams, 4, async (ex) => {
                    const exId = Number(ex?.id || 0);
                    const title = String(ex?.title || ex?.name || '随堂测验').trim();
                    const startAt = ex?.start_time || ex?.created_at || ex?.publish_time || null;
                    const endAt = ex?.end_time || ex?.deadline || ex?.due_date || null;
                    if (!exId) return { id: 0, title, startAt, endAt, submitted: false, score: null };
                    try {
                        const subRes = await tronGet(`/api/exams/${exId}/submissions`);
                        const subs = Array.isArray(subRes) ? subRes : (subRes?.submissions || subRes?.data || []);
                        if (!subs.length) return { id: exId, title, startAt, endAt, submitted: false, score: null };
                        const scores = subs.map(s => Number(s?.score ?? s?.final_score ?? NaN)).filter(Number.isFinite);
                        return { id: exId, title, startAt, endAt, submitted: true, score: scores.length ? Math.max(...scores) : null };
                    } catch {
                        return { id: exId, title, startAt, endAt, submitted: false, score: null };
                    }
                });
                const valid = results.filter(Boolean);
                const scores = valid.map(r => r.score).filter(s => s != null);
                return {
                    total: exams.length,
                    submitted: valid.filter(r => r.submitted).length,
                    avgScore: scores.length ? Math.round((scores.reduce((a, b) => a + b, 0) / scores.length) * 10) / 10 : null,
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
        };

        if (!uid || !userNo) {
            try {
                const me = await tronGet('/api/users/me');
                if (!uid) uid = Number(me?.id || me?.user?.id || 0);
                if (!userNo) userNo = String(me?.user_no || me?.student_no || me?.user?.user_no || '').trim();
            } catch {}
        }
        if (expectedStudentId && userNo && userNo !== 'null' && userNo.toLowerCase() !== String(expectedStudentId).trim().toLowerCase()) {
            return { ok: false, source: 'tronclass', courses: [], message: '一网畅学账号不一致' };
        }
        const rawData = await tronGet('/api/my-courses');
        const rawCourses = Array.isArray(rawData) ? rawData : (rawData?.courses || rawData?.data || []);

        const courses = (await mapLimit(rawCourses, 4, async (c) => {
            const courseId = Number(c?.id || c?.course_id || 0);
            const courseName = String(c?.name || c?.course_name || '').trim();
            if (!courseId || !courseName) return null;
            const termHint = String(c?.semester?.name || c?.semester?.code || c?.academic_year?.name || c?.term || '').trim();
            const [rollRes, homework, exams] = await Promise.all([
                tronGet(`/api/course/${courseId}/student/${uid}/rollcalls`).catch(() => []),
                fetchHw(courseId),
                fetchExams(courseId),
            ]);
            const list = Array.isArray(rollRes) ? rollRes : (rollRes?.rollcalls || rollRes?.data || []);
            let present = 0, absent = 0, late = 0, leave = 0, earlyLeave = 0;
            for (const item of list) {
                const st = String(item?.status || item?.state || '').toLowerCase();
                if (/on_call|present|normal|sign|attend/.test(st)) present++;
                else if (/absent|miss|unattend/.test(st)) absent++;
                else if (/late/.test(st)) late++;
                else if (/leave|excuse/.test(st)) leave++;
                else if (/early/.test(st)) earlyLeave++;
            }
            return {
                courseId, courseName, normName: normalizeCourseName(courseName), termHint,
                total: list.length, present, absent, late, leave, earlyLeave,
                fullAttendance: absent === 0,
                homework,
                exams,
            };
        })).filter(Boolean);

        return {
            ok: true,
            source: 'tronclass',
            fetchedAt: new Date().toISOString(),
            courses,
            summary: { courseCount: courses.length, withRollcalls: courses.filter(c => c.total > 0).length },
        };
    } catch (err) {
        return { ok: false, source: 'tronclass', courses: [], message: err?.message || '一网畅学同步失败' };
    }
}

function matchAttendance(built, tronResult) {
    if (!tronResult?.ok || !Array.isArray(tronResult.courses)) {
        return { ok: false, source: 'tronclass', message: tronResult?.message || '未同步一网畅学', byCourseKey: {}, detailsByCourseKey: {} };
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
            if (hint.match(/第([123])学期/)?.[1] !== semNum) return false;
        }
        if (sTitle && /第([123])学期/.test(sTitle) && /第([123])学期/.test(hint)) {
            if (sTitle.match(/第([123])学期/)?.[1] !== hint.match(/第([123])学期/)?.[1]) return false;
        }
        return true;
    };

    for (const sem of built?.semesters || []) {
        for (const c of sem.courses || []) {
            const key = `${c.yearCode || ''}-${c.semesterCode || ''}-${c.courseId || c.courseName}`;
            const targetNorm = normalizeCourseName(c.courseName);
            if (!targetNorm) continue;
            const exactAll = tronResult.courses.filter(tc => tc.normName === targetNorm);
            const exactTerm = exactAll.filter(tc => termCompatible(sem, c, tc));
            let matched = exactTerm.length === 1 ? exactTerm[0] : (exactAll.length === 1 ? exactAll[0] : null);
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

            const hasRoll = matched.total > 0;
            const hasHw = Boolean(matched.homework && matched.homework.total > 0);
            const hasExam = Boolean(matched.exams && matched.exams.total > 0);
            if (!hasRoll && !hasHw && !hasExam) continue;

            matchedCount++;
            if (hasRoll) byCourseKey[key] = matched.absent === 0;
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
    return { ok: true, source: 'tronclass', summary: { ...tronResult.summary, matchedCount }, byCourseKey, detailsByCourseKey, tronCourses };
}

export async function clearNativeCookies() {
    if (!isNativeMobile()) return;
    try {
        await CapacitorCookies.clearAllCookies();
        // Android WebView removeAllCookies 是异步的，短暂等待落盘避免竞态
        await new Promise(r => setTimeout(r, 150));
    } catch {}
}

async function fetchGradesAndExtrasNative(username) {
    const gradeRes = await CapacitorHttp.post({
        url: GRADE_URL,
        headers: {
            'User-Agent': UA,
            'Content-Type': 'application/x-www-form-urlencoded',
            Referer: INDEX_URL,
        },
        data: new URLSearchParams({
            xnm: '',
            xqm: '',
            _search: 'false',
            nd: String(Date.now()),
            'queryModel.showCount': '500',
            'queryModel.currentPage': '1',
            'queryModel.sortName': '',
            'queryModel.sortOrder': 'asc',
        }).toString(),
    });
    const rawText = typeof gradeRes.data === 'string' ? gradeRes.data : JSON.stringify(gradeRes.data || '');
    if (!rawText.trimStart().startsWith('{')) {
        throw new Error('SESSION_EXPIRED');
    }
    const gradeJson = typeof gradeRes.data === 'string' ? JSON.parse(gradeRes.data) : gradeRes.data;
    if (!Array.isArray(gradeJson?.items)) {
        throw new Error('SESSION_EXPIRED');
    }
    const rawItems = gradeJson.items;

    let curriculum = null;
    try {
        const curRes = await CapacitorHttp.post({
            url: CURRICULUM_URL,
            headers: {
                'User-Agent': UA,
                'Content-Type': 'application/x-www-form-urlencoded',
                Referer: INDEX_URL,
            },
            data: new URLSearchParams({ gnmkdm: 'N105515' }).toString(),
        });
        const curData = typeof curRes.data === 'string' ? JSON.parse(curRes.data) : curRes.data;
        const list = Array.isArray(curData) ? curData : (curData?.items || curData?.list || []);
        if (list.length) {
            curriculum = {
                fetchedAt: new Date().toISOString(),
                modules: list.map(item => ({
                    name: String(item.xfyqjdName || item.kcxzmc || item.name || '').trim(),
                    requiredCredit: num(item.yxxf ?? item.yqxf ?? item.xf),
                    earnedCredit: num(item.tgxf ?? item.yhdxf ?? item.hdxff),
                    requiredCount: Math.max(0, Math.round(num(item.yqms ?? item.zms))),
                    courseIds: (Array.isArray(item.kclist) ? item.kclist : []).map(x => String(x.kch || '')).filter(Boolean),
                    pendingCount: 0,
                })).filter(m => m.name && !/其他|总计|合计/.test(m.name)),
            };
        }
    } catch {}

    let timetable = null;
    try {
        const now = new Date();
        const y = now.getFullYear();
        const m = now.getMonth() + 1;
        const primary = m >= 8 ? { xnm: String(y), xqm: '3' } : (m === 1 ? { xnm: String(y - 1), xqm: '3' } : { xnm: String(y - 1), xqm: '12' });
        const queryKb = async (term) => {
            const kbRes = await CapacitorHttp.post({
                url: TIMETABLE_URL,
                headers: {
                    'User-Agent': UA,
                    'Content-Type': 'application/x-www-form-urlencoded',
                    Referer: INDEX_URL,
                },
                data: new URLSearchParams({ xnm: term.xnm, xqm: term.xqm, kzlx: 'ck' }).toString(),
            });
            const kbData = typeof kbRes.data === 'string' ? JSON.parse(kbRes.data) : kbRes.data;
            const list = Array.isArray(kbData?.kbList) ? kbData.kbList : [];
            const sectionTimes = {};
            for (const arr of [kbData?.jcList, kbData?.jcsjList, kbData?.sjdList, kbData?.jcxxList].filter(Array.isArray)) {
                for (const row of arr) {
                    const idx = Number(row.jc || row.jcdm || row.xh || row.jcmc?.match?.(/\d+/)?.[0]);
                    const s = String(row.qssj || row.kssj || row.start || '').match(/(\d{1,2}:\d{2})/)?.[1];
                    const e = String(row.jssj || row.end || '').match(/(\d{1,2}:\d{2})/)?.[1];
                    if (idx >= 1 && idx <= 15 && s && e) {
                        sectionTimes[idx] = { start: s.padStart(5, '0'), end: e.padStart(5, '0') };
                    }
                }
            }
            return list.length ? { ...term, list, sectionTimes: Object.keys(sectionTimes).length >= 6 ? sectionTimes : null } : null;
        };
        let kb = await queryKb(primary);
        if (!kb) {
            const prev = primary.xqm === '12'
                ? { xnm: primary.xnm, xqm: '3' }
                : { xnm: String(Number(primary.xnm) - 1), xqm: '12' };
            kb = await queryKb(prev);
        }
        if (kb) {
            let sectionTimes = kb.sectionTimes || null;
            if (!sectionTimes) {
                try {
                    const jcRes = await CapacitorHttp.get({
                        url: 'https://jwgl.usst.edu.cn/jwglxt/kbcx/xskbcx_cxXskbcxIndex.html?gnmkdm=N2151',
                        headers: { 'User-Agent': UA, Referer: INDEX_URL },
                    });
                    const html = typeof jcRes.data === 'string' ? jcRes.data : '';
                    const parsed = {};
                    const re = /(?:第?\s*(\d{1,2})\s*节|<td[^>]*>\s*(\d{1,2})\s*<\/td>)[\s\S]{0,120}?(\d{1,2}:\d{2})\s*[-~—]\s*(\d{1,2}:\d{2})/gi;
                    let mm;
                    while ((mm = re.exec(html)) !== null) {
                        const n = Number(mm[1] || mm[2]);
                        if (n >= 1 && n <= 15 && !parsed[n]) {
                            parsed[n] = { start: mm[3].padStart(5, '0'), end: mm[4].padStart(5, '0') };
                        }
                    }
                    if (Object.keys(parsed).length >= 6) sectionTimes = parsed;
                } catch {}
            }
            const items = kb.list.map((item, idx) => ({
                id: `kb_${item.kch_id || item.kch || idx}_${item.xqj || ''}_${item.jcs || ''}_${idx}`,
                courseId: String(item.kch_id || item.kch || '').trim(),
                courseName: String(item.kcmc || '').trim(),
                weekday: Number(item.xqj) || 1,
                slots: String(item.jcs || '').trim(),
                weeks: String(item.zcd || '').trim(),
                room: String(item.cdmc || '').trim() || '待定教室',
                teacher: String(item.xm || '').trim(),
                credit: num(item.xf),
                examMethod: String(item.khfsmc || '').trim(),
            })).filter(c => c.courseName);
            if (items.length) {
                timetable = { fetchedAt: new Date().toISOString(), xnm: kb.xnm, xqm: kb.xqm, sectionTimes, items };
            }
        }
    } catch {}

    let exams = null;
    try {
        const now = new Date();
        const y = now.getFullYear();
        const m = now.getMonth() + 1;
        const primary = m >= 8 ? { xnm: String(y), xqm: '3' } : (m === 1 ? { xnm: String(y - 1), xqm: '3' } : { xnm: String(y - 1), xqm: '12' });
        const prev = primary.xqm === '12'
            ? { xnm: primary.xnm, xqm: '3' }
            : { xnm: String(Number(primary.xnm) - 1), xqm: '12' };

        const candidateUrls = [];
        try {
            const menuRes = await CapacitorHttp.get({ url: INDEX_URL, headers: { 'User-Agent': UA } });
            const menuHtml = typeof menuRes.data === 'string' ? menuRes.data : '';
            const re = /clickMenu\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*kscx[^'"]*)['"]/gi;
            let mm;
            while ((mm = re.exec(menuHtml)) !== null) {
                const gn = mm[1].trim();
                const p = mm[2].trim();
                const base = p.startsWith('http') ? p : `https://jwgl.usst.edu.cn/jwglxt${p.startsWith('/') ? '' : '/'}${p}`;
                const sep = base.includes('?') ? '&' : '?';
                candidateUrls.push(`${base}${sep}doType=query&gnmkdm=${encodeURIComponent(gn)}`);
                candidateUrls.push(`${base}${sep}doType=query`);
            }
        } catch {}
        candidateUrls.push('https://jwgl.usst.edu.cn/jwglxt/kwgl/kscx_cxXsksxxIndex.html?doType=query');
        candidateUrls.push(EXAM_URL);
        const uniqueUrls = [...new Set(candidateUrls)];
        const termCandidates = [primary, prev, { xnm: '', xqm: '' }];

        let matched = null;
        for (const url of uniqueUrls) {
            let validJson = false;
            for (const tc of termCandidates) {
                try {
                    const exRes = await CapacitorHttp.post({
                        url,
                        headers: {
                            'User-Agent': UA,
                            'Content-Type': 'application/x-www-form-urlencoded',
                            Referer: url.replace(/\?doType=query&?/, '?').replace(/\?$/, ''),
                            'X-Requested-With': 'XMLHttpRequest',
                        },
                        data: new URLSearchParams({
                            xnm: tc.xnm,
                            xqm: tc.xqm,
                            ksmcdmb_id: '',
                            kch: '',
                            kc: '',
                            ksrq: '',
                            kkbm_id: '',
                            _search: 'false',
                            nd: String(Date.now()),
                            'queryModel.showCount': '100',
                            'queryModel.currentPage': '1',
                            'queryModel.sortName': '',
                            'queryModel.sortOrder': 'asc',
                            time: '0',
                        }).toString(),
                    });
                    const rawText = typeof exRes.data === 'string' ? exRes.data : JSON.stringify(exRes.data || '');
                    if (!rawText.trimStart().startsWith('{')) break;
                    validJson = true;
                    const exData = JSON.parse(rawText);
                    const list = Array.isArray(exData?.items) ? exData.items : [];
                    if (list.length > 0) {
                        matched = { ...tc, list };
                        break;
                    }
                } catch {}
            }
            if (matched || validJson) break;
        }

        if (matched) {
            let rawList = matched.list;
            if (!matched.xnm && rawList.length > 0) {
                const withTerm = rawList.filter(it => it.xnm && it.xqm);
                if (withTerm.length > 0) {
                    const termRank = (it) => (Number(it.xnm) || 0) * 100 + ({ '3': 1, '12': 2, '16': 3 }[String(it.xqm)] || 0);
                    const maxRank = Math.max(...withTerm.map(termRank));
                    rawList = withTerm.filter(it => termRank(it) === maxRank);
                }
            }
            const items = rawList.map((it, idx) => {
                const rawTime = [it.ksrq, it.kssj, it.kssjmc].filter(Boolean).join(' ').trim();
                const dm = rawTime.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
                const tm = rawTime.match(/(\d{1,2}:\d{2})\s*[-~至]\s*(\d{1,2}:\d{2})/);
                const dateStr = dm ? `${dm[1]}-${String(dm[2]).padStart(2, '0')}-${String(dm[3]).padStart(2, '0')}` : '';
                const timeRange = tm ? `${tm[1].padStart(5, '0')}-${tm[2].padStart(5, '0')}` : '08:30-10:30';
                return {
                    id: `exam_${it.kch_id || it.kch || idx}_${dateStr || idx}_${idx}`,
                    courseId: String(it.kch_id || it.kch || '').trim(),
                    courseName: String(it.kcmc || '').trim(),
                    dateStr,
                    timeRange,
                    rawTime,
                    room: String(it.cdmc || it.ksdd || it.cdbh || '').trim() || '待定考场',
                    seat: String(it.zwh || it.kszw || '').trim(),
                    examName: String(it.ksmc || it.ksmcdmb_mc || '期末考试').trim(),
                    credit: num(it.xf),
                };
            }).filter(e => e.courseName && e.dateStr);
            exams = {
                fetchedAt: new Date().toISOString(),
                xnm: matched.xnm || String(rawList[0]?.xnm || primary.xnm),
                xqm: matched.xqm || String(rawList[0]?.xqm || primary.xqm),
                items,
            };
        }
    } catch {}

    const built = buildGradeReport(rawItems);
    const tronRaw = await fetchTronClassNative(username);
    const attendance = matchAttendance(built, tronRaw);

    return {
        studentId: username,
        studentName: built.studentName,
        fetchedAt: new Date().toISOString(),
        curriculum,
        timetable,
        exams,
        attendance,
        ...built,
    };
}

/**
 * 复用当前原生 Cookie 会话直接刷新成绩（无需重输密码；会话失效时抛出 SESSION_EXPIRED）
 */
export async function nativeRefreshGradesWithSession(username) {
    return fetchGradesAndExtrasNative(username);
}

/**
 * 安卓原生统一身份认证登录 + 抓取全部成绩 + 培养方案 + 一网畅学考勤
 */
export async function nativeIdsLoginAndFetch(username, password) {
    // 每次登录前清空全局 CookieManager，等价于服务端 new CookieJar()，防止旧会话残留干扰 CAS 认证
    await clearNativeCookies();

    const { res: pageRes, url: loginUrl } = await followNative(IDS_JWGL_URL);
    const html = typeof pageRes.data === 'string' ? pageRes.data : String(pageRes.data || '');

    const getValue = (name) => {
        const m = html.match(new RegExp('<input[^>]*name="' + name + '"[^>]*>'));
        const v = m && m[0].match(/value="([^"]*)"/);
        return v ? v[1] : '';
    };

    const needCapRes = await CapacitorHttp.get({
        url: `${NEED_CAPTCHA_URL}?username=${encodeURIComponent(username)}&_=${Date.now()}`,
        headers: { 'User-Agent': UA },
    });
    const needCaptcha = String(needCapRes.data || '').trim() === 'true';

    const form = {
        username,
        password,
        lt: getValue('lt'),
        dllt: getValue('dllt'),
        execution: getValue('execution'),
        _eventId: getValue('_eventId'),
        rmShown: getValue('rmShown'),
    };

    if (needCaptcha) {
        const capImg = await CapacitorHttp.get({
            url: `${CAPTCHA_URL}?ts=${Math.floor(Date.now() / 1000)}`,
            headers: { 'User-Agent': UA },
            responseType: 'blob',
        });
        const b64 = String(capImg.data || '').replace(/^data:image\/\w+;base64,/, '').replace(/\s+/g, '');
        const solvedRes = await CapacitorHttp.post({
            url: CAPTCHA_API,
            headers: { 'Content-Type': 'text/plain' },
            data: b64,
        });
        const solved = typeof solvedRes.data === 'string' ? JSON.parse(solvedRes.data) : solvedRes.data;
        if (solved?.code !== 0) throw new Error('验证码识别失败，请稍后重试');
        form.captchaResponse = String(solved.result || '').toLowerCase();
    }

    const postRes = await CapacitorHttp.post({
        url: loginUrl,
        headers: { 'User-Agent': UA, 'Content-Type': 'application/x-www-form-urlencoded' },
        data: new URLSearchParams(form).toString(),
        disableRedirects: true,
    });
    if (postRes.status !== 302) {
        const text = typeof postRes.data === 'string' ? postRes.data : '';
        const m = text.match(/id="(?:msg|showErrorTip)"[^>]*>([^<]*)/);
        const detail = (m && m[1].trim())
            || `未重定向 (HTTP ${postRes.status}, lt=${form.lt ? 'ok' : 'empty'}, cap=${needCaptcha ? 'y' : 'n'})`;
        throw new Error('统一身份认证登录失败：' + detail);
    }

    const nextLoc = getHeader(postRes.headers, 'location');
    const { url: finalUrl } = await followNative(new URL(nextLoc, loginUrl).href);
    if (!finalUrl.startsWith('https://jwgl.usst.edu.cn/jwglxt/')) {
        throw new Error('登录后未进入教务系统');
    }

    return fetchGradesAndExtrasNative(username);
}

/**
 * 安卓原生拉取外部图片（无 CORS 限制）并转为 dataURL 供 Canvas 安全绘制和导出
 */
export async function fetchImageDataUrlNative(url) {
    const res = await CapacitorHttp.get({
        url,
        headers: { 'User-Agent': UA, Accept: 'image/*,*/*;q=0.8' },
        responseType: 'blob',
    });
    const ct = getHeader(res.headers, 'content-type') || 'image/png';
    if (!res.data) return '';
    const str = String(res.data);
    return str.startsWith('data:') ? str : `data:${ct.split(';')[0]};base64,${str}`;
}

/**
 * 安卓原生保存高清 PNG：同时写入 Documents 目录（防国产 ROM 分享面板缺「保存」项）并唤起系统分享面板
 */
export async function saveAndSharePngNative(dataUrl, fileName) {
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    let savedToDocuments = false;
    try {
        await Filesystem.writeFile({
            path: fileName,
            data: base64,
            directory: Directory.Documents,
        });
        savedToDocuments = true;
    } catch {}
    const saved = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Cache,
    });
    try {
        await Share.share({
            title: 'USST · ACADEMIC B40',
            text: '我的上理工 B40 学业成绩图',
            url: saved.uri,
            dialogTitle: '保存或分享 B40 成绩图',
        });
    } catch {}
    return { uri: saved.uri, savedToDocuments };
}
