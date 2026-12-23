'use client';

/**
 * Capacitor 6 安卓端同济大学原生 HTTP 客户端
 * 无需后端服务器，直接在手机本地完成：
 *   1) iam.tongji.edu.cn OAuth2 + RSA 登录
 *   2) 1.tongji.edu.cn/api/sessionservice/session/login 会话建立
 *   3) findStuInfoListByUserId + scoreGrades/getMyGrades 成绩抓取
 *   4) 高清 B40 PNG 保存至 Documents 并调用系统分享
 */

import { Capacitor, CapacitorHttp, CapacitorCookies } from '@capacitor/core';
import { Filesystem, Directory } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import { encryptTongjiPassword } from './tjuRsa';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';

const FIVE_LEVEL_SCORE_MAP = {
    '优': 95, '优秀': 95,
    '良': 85, '良好': 85,
    '中': 75, '中等': 75,
    '及格': 65, '通过': 80, '合格': 80,
    '不及格': 45, '不通过': 45,
};

export function isNativeMobile() {
    try {
        return Capacitor.isNativePlatform();
    } catch {
        return false;
    }
}

export async function clearNativeCookies() {
    if (!isNativeMobile()) return;
    try {
        await CapacitorCookies.clearAllCookies();
        await new Promise((r) => setTimeout(r, 180));
    } catch {}
}

function getHeader(headers, name) {
    if (!headers) return '';
    const target = name.toLowerCase();
    for (const [k, v] of Object.entries(headers)) {
        if (k.toLowerCase() === target) {
            return Array.isArray(v) ? v[0] : String(v || '');
        }
    }
    return '';
}

function parseTongjiCourseCode(code, publicCoursesName = '') {
    const clean = String(code || '').trim().toUpperCase();
    const m = clean.match(/^([A-Z]{3})(\d)(\d)(\d{2})$/);
    const deptCode = m ? m[1] : '';
    const gradeDigit = m ? m[2] : '';
    const catDigit = m ? m[3] : '';

    let planCategory = '';
    if (/社会发展|人文经典|科学探索|工程能力|审美素养|国际视野|通识选修/.test(publicCoursesName)) {
        planCategory = '通识选修课';
    } else if (m) {
        if (gradeDigit === '0') planCategory = '通识选修课';
        else if (catDigit === '1') planCategory = '通识必修课';
        else if (catDigit === '2') planCategory = '公共基础课';
        else if (catDigit === '3') planCategory = '专业基础课';
        else if (catDigit === '4') planCategory = '专业必修课';
        else if (catDigit === '5') planCategory = '专业选修课';
        else if (catDigit === '6') planCategory = '实践环节课程';
    }
    return { deptCode, gradeDigit, catDigit, planCategory };
}

function scoreToNumeric(raw) {
    const s = String(raw ?? '').trim();
    const n = Number(s);
    if (s !== '' && Number.isFinite(n)) return n;
    return FIVE_LEVEL_SCORE_MAP[s] ?? 0;
}

async function nativeFollowRedirects(startUrl, options = {}, maxHops = 15) {
    let url = startUrl;
    let method = (options.method || 'GET').toUpperCase();
    let headers = { 'User-Agent': UA, ...(options.headers || {}) };
    let data = options.data;

    for (let i = 0; i < maxHops; i++) {
        const res = await CapacitorHttp.request({
            url,
            method,
            headers,
            data,
            disableRedirects: true,
            connectTimeout: 15000,
            readTimeout: 15000,
        });
        const loc = getHeader(res.headers, 'location');
        if (res.status >= 300 && res.status < 400 && loc) {
            url = new URL(loc, url).toString();
            method = 'GET';
            headers = { 'User-Agent': UA };
            data = undefined;
            continue;
        }
        const text = typeof res.data === 'string' ? res.data : JSON.stringify(res.data || '');
        return { res, url, text };
    }
    throw new Error('同济统一身份认证重定向次数过多');
}

function buildReportFromTongjiData(data, user) {
    const rawTerms = Array.isArray(data.term) ? data.term : [];
    const semesters = rawTerms
        .map((t) => {
            const list = Array.isArray(t.creditInfo) ? t.creditInfo : [];
            const courses = list.map((c) => {
                const rawScore = c.score ?? c.scoreName ?? '';
                const numScore = Number(rawScore);
                const isNumeric = String(rawScore).trim() !== '' && Number.isFinite(numScore);
                const y = c.year ? `${c.year}-${Number(c.year) + 1}` : '';
                const code = c.newCourseCode || c.courseCode || c.courseNum || '';
                const parsedCode = parseTongjiCourseCode(c.newCourseCode || '', c.publicCoursesName || '');
                return {
                    courseId: code,
                    oldCourseCode: c.courseCode || '',
                    deptCode: parsedCode.deptCode,
                    planCategory: parsedCode.planCategory,
                    courseName: c.courseName || '',
                    credit: Number(c.credit) || 0,
                    score: rawScore,
                    percentScore: isNumeric ? numScore : '',
                    gpa: Number(c.gradePoint) || 0,
                    year: y,
                    yearCode: String(c.year || ''),
                    semester: String(c.term || ''),
                    semesterCode: String(c.term || ''),
                    examMethod: String(c.examMode) === '1' ? '考试' : '考查',
                    examNature: c.scoreEaxmTypeI18n || '正常',
                    courseCategory: parsedCode.planCategory || c.publicCoursesName || '',
                    isPass: c.isPass === 1,
                    updateTime: c.updateTime || '',
                    semAvgGpa: Number(t.averagePoint) || 0,
                };
            });
            return {
                title: t.termName || `${t.calName || ''}学期`,
                calName: String(t.calName || ''),
                termcode: Number(t.termcode) || 0,
                avgGpa: Number(t.averagePoint) || 0,
                courses,
            };
        })
        .sort((a, b) => (b.termcode - a.termcode) || b.calName.localeCompare(a.calName));

    let scoreW = 0;
    let creditW = 0;
    let totalCourses = 0;
    for (const sem of semesters) {
        for (const c of sem.courses) {
            totalCourses += 1;
            const cr = Number(c.credit) || 0;
            if (cr > 0) {
                scoreW += scoreToNumeric(c.score) * cr;
                creditW += cr;
            }
        }
    }

    const totalCredit = Number(data.actualCredit) || Math.round(creditW * 10) / 10;
    const gpa = Number(data.totalGradePoint) || 0;
    const avgScore = creditW > 0 ? Math.round((scoreW / creditW) * 100) / 100 : 0;

    return {
        school: 'TJU',
        college: user.college || '',
        major: user.major || '',
        summary: {
            totalCredit: Math.round(totalCredit * 10) / 10,
            avgScore,
            gpa: Math.round(gpa * 100) / 100,
            courseCount: totalCourses,
            failingCredits: Number(data.failingCredits) || 0,
            failingCourseCount: Number(data.failingCourseCount) || 0,
        },
        studentInfo: user,
        semesters,
    };
}

export async function nativeTongjiLoginAndFetch(username, password) {
    const user = String(username || '').trim();
    const pass = String(password || '');
    if (!user || !pass) throw new Error('请输入同济学号与密码');

    await clearNativeCookies();

    // 1) 打开 SSO 认证页
    const s1 = await nativeFollowRedirects('https://1.tongji.edu.cn/api/ssoservice/system/loginIn');
    const formMatch = s1.text.match(/<form[^>]*id="authen1Form"[^>]*action=['"]([^'"]+)['"]/i);
    if (!formMatch) throw new Error('无法解析同济统一身份认证表单，请检查网络');
    const actionUrl = new URL(formMatch[1].replace(/&amp;/g, '&'), s1.url).toString();
    const lcKeyMatch = s1.text.match(/id="authnLcKey"[^>]*value=['"]([^'"]+)['"]/i);
    const authnLcKey = lcKeyMatch ? lcKeyMatch[1] : '';
    const spAuthMatch = s1.text.match(/#spAuthChainCode1["']\)\.val\(['"]([^'"]+)['"]\)/i)
        || s1.text.match(/\$\(spCode\)\.val\(['"]([^'"]+)['"]\)/i);
    const spAuthChainCode = spAuthMatch ? spAuthMatch[1] : '';

    // 2) RSA 加密并 AJAX 校验 ActionAuthChain
    const encPwd = encryptTongjiPassword(pass);
    const ajaxUrl = `https://iam.tongji.edu.cn/idp/authcenter/ActionAuthChain?authnLcKey=${encodeURIComponent(authnLcKey)}`;
    const ajaxBody = `j_username=${encodeURIComponent(user)}&j_password=${encPwd}&j_checkcode=%E8%AF%B7%E8%BE%93%E5%85%A5%E9%AA%8C%E8%AF%81%E7%A0%81&op=login&spAuthChainCode=${encodeURIComponent(spAuthChainCode)}&authnLcKey=${encodeURIComponent(authnLcKey)}`;

    const rAjax = await CapacitorHttp.post({
        url: ajaxUrl,
        headers: {
            'User-Agent': UA,
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'Referer': s1.url,
            'Origin': 'https://iam.tongji.edu.cn',
            'X-Requested-With': 'XMLHttpRequest',
        },
        data: ajaxBody,
        connectTimeout: 15000,
        readTimeout: 15000,
    });
    const ajaxJson = typeof rAjax.data === 'string' ? (() => { try { return JSON.parse(rAjax.data); } catch { return {}; } })() : (rAjax.data || {});
    if (String(ajaxJson.loginFailed) === 'true') {
        throw new Error('学号或密码错误（若触发验证码请稍后重试）');
    }

    // 3) 提交表单完成 OAuth2 回调
    const formBody = new URLSearchParams({
        j_username: user,
        j_password: encPwd,
        j_checkcode: '请输入验证码',
        op: 'login',
        spAuthChainCode,
        authnLcKey,
    }).toString();

    const s3 = await nativeFollowRedirects(actionUrl, {
        method: 'POST',
        headers: {
            'Content-Type': 'application/x-www-form-urlencoded',
            'Referer': s1.url,
            'Origin': 'https://iam.tongji.edu.cn',
        },
        data: formBody,
    });
    if (!s3.url.includes('1.tongji.edu.cn/ssologin')) {
        throw new Error('同济统一身份认证未跳转到教务系统，请检查账号密码');
    }

    // 4) 换取 sessionid
    const u3 = new URL(s3.url);
    const token = u3.searchParams.get('token') || '';
    const uid = u3.searchParams.get('uid') || '';
    const tsParam = u3.searchParams.get('ts') || '';
    const rEx = await CapacitorHttp.post({
        url: 'https://1.tongji.edu.cn/api/sessionservice/session/login',
        headers: {
            'User-Agent': UA,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Referer': s3.url,
            'Origin': 'https://1.tongji.edu.cn',
        },
        data: new URLSearchParams({ token, uid, ts: tsParam }).toString(),
        connectTimeout: 15000,
        readTimeout: 15000,
    });
    const exJson = typeof rEx.data === 'string' ? JSON.parse(rEx.data) : rEx.data;
    if (exJson?.code !== 200 || !exJson?.data?.sessionid) {
        throw new Error(exJson?.msg || '同济教务会话建立失败');
    }

    const userObj = exJson.data.user || {};
    const studentId = exJson.data.uid || user;
    let facultyName = userObj.facultyName || '';
    let majorName = '';
    let grade = userObj.grade || '';

    try {
        const stuRes = await CapacitorHttp.get({
            url: `https://1.tongji.edu.cn/api/studentservice/studentInfo/findStuInfoListByUserId?studentId=${encodeURIComponent(studentId)}`,
            headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': 'https://1.tongji.edu.cn/' },
            connectTimeout: 8000,
            readTimeout: 8000,
        });
        const stuJson = typeof stuRes.data === 'string' ? JSON.parse(stuRes.data) : stuRes.data;
        const d = stuJson?.data || {};
        if (d.facultyI18n) facultyName = d.facultyI18n;
        if (d.professionI18n) majorName = d.professionI18n;
        if (d.grade) grade = d.grade;
    } catch {}

    const userProfile = {
        studentId,
        name: userObj.name || '',
        facultyName,
        college: facultyName,
        major: majorName || facultyName,
        grade,
    };

    return await nativeFetchGradesWithSession(studentId, userProfile);
}

export async function nativeFetchGradesWithSession(studentId, userProfile = {}) {
    const sid = String(studentId || '').trim();
    if (!sid) throw new Error('缺少学号');
    const url = `https://1.tongji.edu.cn/api/scoremanagementservice/scoreGrades/getMyGrades?studentId=${encodeURIComponent(sid)}&_t=${Date.now()}`;
    const res = await CapacitorHttp.get({
        url,
        headers: {
            'User-Agent': UA,
            'Accept': 'application/json, text/plain, */*',
            'Referer': 'https://1.tongji.edu.cn/oldStysteMyGrades',
        },
        connectTimeout: 15000,
        readTimeout: 15000,
    });
    const json = typeof res.data === 'string' ? JSON.parse(res.data) : res.data;
    if (json?.code !== 200 || !json?.data) {
        throw new Error(json?.msg || '会话已过期，请重新登录');
    }
    return buildReportFromTongjiData(json.data, userProfile);
}

export async function fetchImageDataUrlNative(url) {
    if (!isNativeMobile()) return null;
    try {
        const res = await CapacitorHttp.get({
            url,
            responseType: 'blob',
            headers: { 'User-Agent': UA },
            connectTimeout: 10000,
            readTimeout: 10000,
        });
        if (res.status >= 200 && res.status < 300 && typeof res.data === 'string') {
            const clean = res.data.replace(/[\r\n\s]/g, '');
            const ct = getHeader(res.headers, 'content-type') || 'image/png';
            return `data:${ct.split(';')[0]};base64,${clean}`;
        }
    } catch {}
    return null;
}

export async function saveAndSharePngNative(dataUrl, fileName) {
    const base64Data = dataUrl.replace(/^data:image\/\w+;base64,/, '');
    let savedToDocuments = false;
    try {
        await Filesystem.writeFile({
            path: fileName,
            data: base64Data,
            directory: Directory.Documents,
            recursive: true,
        });
        savedToDocuments = true;
    } catch {}

    const cacheRes = await Filesystem.writeFile({
        path: fileName,
        data: base64Data,
        directory: Directory.Cache,
    });
    try {
        await Share.share({
            title: fileName,
            url: cacheRes.uri,
            dialogTitle: '保存或分享 TJU · ACADEMIC B40 成图',
        });
    } catch {}
    return { savedToDocuments, uri: cacheRes.uri };
}
