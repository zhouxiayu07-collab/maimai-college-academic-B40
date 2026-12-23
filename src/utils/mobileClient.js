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

const scoreOf = (g) => num(g.percentScore !== '' ? g.percentScore : g.score);
const isPassed = (g) => g.gpa > 0 || scoreOf(g) >= 60;

function calcCumulative(courses) {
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
        if (effective.credit > 0) {
            if (isPassed(effective)) earnedCredit += effective.credit;
            gpaW += effective.gpa * effective.credit;
            scoreW += scoreOf(effective) * effective.credit;
            totalW += effective.credit;
        }
    }
    return {
        totalCredit: Math.round(earnedCredit * 10) / 10,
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
            const totalCredit = s.courses.reduce((a, c) => a + c.credit, 0);
            const w = (fn) => totalCredit
                ? Math.round((s.courses.reduce((a, c) => a + fn(c) * c.credit, 0) / totalCredit) * 100) / 100
                : 0;
            return {
                ...s,
                totalCredit: Math.round(totalCredit * 10) / 10,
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
        .replace(/\s+/g, '')
        .replace(/\((\d+)组\)/g, '')
        .replace(/[_\-—·]/g, '')
        .trim();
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
        const tronHeaders = { 'User-Agent': UA, Cookie: sessionId ? `session=${sessionId}` : '' };

        if (!uid || !userNo) {
            const meRes = await CapacitorHttp.get({ url: `${TRON_BASE}/api/users/me`, headers: tronHeaders });
            const me = typeof meRes.data === 'string' ? JSON.parse(meRes.data) : meRes.data;
            if (!uid) uid = Number(me?.id || me?.user?.id || 0);
            if (!userNo) userNo = String(me?.user_no || me?.student_no || me?.user?.user_no || '').trim();
        }
        if (expectedStudentId && userNo && userNo !== 'null' && userNo.toLowerCase() !== String(expectedStudentId).trim().toLowerCase()) {
            return { ok: false, source: 'tronclass', courses: [], message: '一网畅学账号不一致' };
        }
        const coursesRes = await CapacitorHttp.get({ url: `${TRON_BASE}/api/my-courses`, headers: tronHeaders });
        const rawData = typeof coursesRes.data === 'string' ? JSON.parse(coursesRes.data) : coursesRes.data;
        const rawCourses = Array.isArray(rawData) ? rawData : (rawData?.courses || rawData?.data || []);

        const courses = [];
        for (const c of rawCourses) {
            const courseId = Number(c?.id || c?.course_id || 0);
            const courseName = String(c?.name || c?.course_name || '').trim();
            if (!courseId || !courseName) continue;
            const termHint = String(c?.semester?.name || c?.academic_year?.name || c?.term || '').trim();
            let total = 0, present = 0, absent = 0, late = 0, leave = 0, earlyLeave = 0;
            try {
                const rr = await CapacitorHttp.get({ url: `${TRON_BASE}/api/course/${courseId}/student/${uid}/rollcalls`, headers: tronHeaders });
                const rd = typeof rr.data === 'string' ? JSON.parse(rr.data) : rr.data;
                const list = Array.isArray(rd) ? rd : (rd?.rollcalls || rd?.data || []);
                total = list.length;
                for (const item of list) {
                    const st = String(item?.status || item?.state || '').toLowerCase();
                    if (/on_call|present|normal|sign|attend/.test(st)) present++;
                    else if (/absent|miss|unattend/.test(st)) absent++;
                    else if (/late/.test(st)) late++;
                    else if (/leave|excuse/.test(st)) leave++;
                    else if (/early/.test(st)) earlyLeave++;
                }
            } catch {}
            courses.push({
                courseId, courseName, normName: normalizeCourseName(courseName), termHint,
                total, present, absent, late, leave, earlyLeave,
                fullAttendance: absent === 0,
                homework: null,
                exams: null,
            });
        }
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
    for (const sem of built?.semesters || []) {
        for (const c of sem.courses || []) {
            const key = `${c.yearCode || ''}-${c.semesterCode || ''}-${c.courseId || c.courseName}`;
            const targetNorm = normalizeCourseName(c.courseName);
            if (!targetNorm) continue;
            const exact = tronResult.courses.filter(tc => tc.normName === targetNorm);
            let matched = exact.length === 1 ? exact[0] : null;
            if (!matched && targetNorm.length >= 2) {
                const sub = tronResult.courses.filter(tc => tc.normName && tc.normName.length >= 2 && (tc.normName.includes(targetNorm) || targetNorm.includes(tc.normName)));
                if (sub.length === 1) matched = sub[0];
            }
            if (!matched || matched.total <= 0) continue;
            matchedCount++;
            byCourseKey[key] = matched.absent === 0;
            detailsByCourseKey[key] = {
                total: matched.total,
                present: matched.present,
                absent: matched.absent,
                late: matched.late,
                leave: matched.leave,
                earlyLeave: matched.earlyLeave,
                homework: null,
                exams: null,
                hwAllSubmitted: false,
                hwSyncBadge: null,
                source: 'tronclass',
            };
        }
    }
    return { ok: true, source: 'tronclass', summary: { ...tronResult.summary, matchedCount }, byCourseKey, detailsByCourseKey };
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

    const built = buildGradeReport(rawItems);
    const tronRaw = await fetchTronClassNative(username);
    const attendance = matchAttendance(built, tronRaw);

    return {
        studentId: username,
        studentName: built.studentName,
        fetchedAt: new Date().toISOString(),
        curriculum,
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
 * 安卓原生保存高清 PNG 并唤起系统分享/保存面板
 */
export async function saveAndSharePngNative(dataUrl, fileName) {
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, '');
    const saved = await Filesystem.writeFile({
        path: fileName,
        data: base64,
        directory: Directory.Cache,
    });
    await Share.share({
        title: 'USST · ACADEMIC B40',
        text: '我的上理工 B40 学业成绩图',
        url: saved.uri,
        dialogTitle: '保存或分享 B40 成绩图',
    });
    return saved.uri;
}
