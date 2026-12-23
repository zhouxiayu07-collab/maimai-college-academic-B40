import crypto from 'crypto';
import { CookieJar } from 'tough-cookie';
import makeFetchCookie from 'fetch-cookie';

const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36';
const TONGJI_RSA_PUB = '-----BEGIN PUBLIC KEY-----\n' +
    'MIGfMA0GCSqGSIb3DQEBAQUAA4GNADCBiQKBgQC9t16RqQWUE/J1IyOfoNHc4r/h6RPnXcWTJ4IbhQVUsEqMMm65F0hiytAgozXmVw68yPJywbpblDrx9zl1wdRcdHCoUvmPdr9/oCQtpQyVc7BXZIN6wJlD6MTeMeni+N0toNPxfXjiAawjNHGZZuT8wQpNEMwsVyJ/lonXaVdGZwIDAQAB\n' +
    '-----END PUBLIC KEY-----';

const FIVE_LEVEL_SCORE_MAP = {
    '优': 95,
    '优秀': 95,
    '良': 85,
    '良好': 85,
    '中': 75,
    '中等': 75,
    '及格': 65,
    '通过': 80,
    '合格': 80,
    '不及格': 45,
    '不通过': 45,
};

function encryptByRSA(msg) {
    return crypto.publicEncrypt(
        { key: TONGJI_RSA_PUB, padding: crypto.constants.RSA_PKCS1_PADDING },
        Buffer.from(String(msg || ''), 'utf8')
    ).toString('base64');
}

async function followRedirects(f, startUrl, init = {}, maxHops = 15) {
    let url = startUrl;
    let opts = { ...init, redirect: 'manual', signal: AbortSignal.timeout(15000) };
    for (let i = 0; i < maxHops; i++) {
        const res = await f(url, opts);
        const loc = res.headers.get('location');
        if (res.status >= 300 && res.status < 400 && loc) {
            url = new URL(loc, url).toString();
            opts = { method: 'GET', headers: { 'User-Agent': UA }, redirect: 'manual', signal: AbortSignal.timeout(15000) };
            continue;
        }
        return { res, url, text: await res.text() };
    }
    throw new Error('同济统一身份认证重定向次数过多');
}

/**
 * 纯 HTTP 登录同济大学 1.tongji.edu.cn（IAM OAuth2 + RSA 加密）
 */
export async function loginTongji(username, password) {
    const user = String(username || '').trim();
    const pass = String(password || '');
    if (!user || !pass) throw new Error('请输入学号和密码');

    const jar = new CookieJar();
    const f = makeFetchCookie(fetch, jar);

    // Step 1: 获取 IAM 认证页与动态参数
    const s1 = await followRedirects(f, 'https://1.tongji.edu.cn/api/ssoservice/system/loginIn', {
        headers: { 'User-Agent': UA },
    });

    const formMatch = s1.text.match(/<form[^>]*id="authen1Form"[^>]*action=['"]([^'"]+)['"]/i);
    if (!formMatch) {
        throw new Error('无法解析同济统一身份认证表单，请稍后重试');
    }
    const actionUrl = new URL(formMatch[1].replace(/&amp;/g, '&'), s1.url).toString();
    const lcKeyMatch = s1.text.match(/id="authnLcKey"[^>]*value=['"]([^'"]+)['"]/i);
    const authnLcKey = lcKeyMatch ? lcKeyMatch[1] : '';
    const spAuthMatch = s1.text.match(/#spAuthChainCode1["']\)\.val\(['"]([^'"]+)['"]\)/i)
        || s1.text.match(/\$\(spCode\)\.val\(['"]([^'"]+)['"]\)/i);
    const spAuthChainCode = spAuthMatch ? spAuthMatch[1] : '';

    // Step 2: RSA 加密密码并 AJAX 校验 ActionAuthChain
    const encPwd = encryptByRSA(pass);
    const ajaxUrl = `https://iam.tongji.edu.cn/idp/authcenter/ActionAuthChain?authnLcKey=${encodeURIComponent(authnLcKey)}`;
    const ajaxBody = `j_username=${encodeURIComponent(user)}&j_password=${encPwd}&j_checkcode=%E8%AF%B7%E8%BE%93%E5%85%A5%E9%AA%8C%E8%AF%81%E7%A0%81&op=login&spAuthChainCode=${encodeURIComponent(spAuthChainCode)}&authnLcKey=${encodeURIComponent(authnLcKey)}`;
    const rAjax = await f(ajaxUrl, {
        method: 'POST',
        headers: {
            'User-Agent': UA,
            'Content-Type': 'application/x-www-form-urlencoded; charset=UTF-8',
            'Referer': s1.url,
            'Origin': 'https://iam.tongji.edu.cn',
            'X-Requested-With': 'XMLHttpRequest',
        },
        body: ajaxBody,
        signal: AbortSignal.timeout(15000),
    });
    const ajaxText = await rAjax.text();
    let ajaxJson = {};
    try { ajaxJson = JSON.parse(ajaxText); } catch { /* ignore */ }
    if (String(ajaxJson.loginFailed) === 'true') {
        throw new Error('学号或密码错误（若连续输错触发验证码，请稍后再试）');
    }

    // Step 3: 提交表单到 AuthnEngine 完成 OAuth2 回调
    const formBody = new URLSearchParams({
        j_username: user,
        j_password: encPwd,
        j_checkcode: '请输入验证码',
        op: 'login',
        spAuthChainCode,
        authnLcKey,
    });
    const s3 = await followRedirects(f, actionUrl, {
        method: 'POST',
        headers: {
            'User-Agent': UA,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Referer': s1.url,
            'Origin': 'https://iam.tongji.edu.cn',
        },
        body: formBody.toString(),
    });

    if (!s3.url.includes('1.tongji.edu.cn/ssologin')) {
        throw new Error('同济统一身份认证未跳转到教务系统，请检查账号密码');
    }

    // Step 4: 用 ssologin 回调参数换取 1.tongji.edu.cn sessionid
    const u3 = new URL(s3.url);
    const token = u3.searchParams.get('token') || '';
    const uid = u3.searchParams.get('uid') || '';
    const tsParam = u3.searchParams.get('ts') || '';
    if (!token || !uid) {
        throw new Error('未获取到同济教务会话令牌');
    }

    const rEx = await f('https://1.tongji.edu.cn/api/sessionservice/session/login', {
        method: 'POST',
        headers: {
            'User-Agent': UA,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Referer': s3.url,
            'Origin': 'https://1.tongji.edu.cn',
        },
        body: new URLSearchParams({ token, uid, ts: tsParam }).toString(),
        signal: AbortSignal.timeout(15000),
    });
    const exJson = await rEx.json();
    if (exJson?.code !== 200 || !exJson?.data?.sessionid) {
        throw new Error(exJson?.msg || '同济教务会话建立失败');
    }

    const userObj = exJson.data.user || {};
    const studentId = exJson.data.uid || user;

    // 补充抓取学生学籍信息（精准获取学院 facultyI18n 与专业 professionI18n）
    let facultyName = userObj.facultyName || '';
    let majorName = '';
    let grade = userObj.grade || '';
    try {
        const stuRes = await f(`https://1.tongji.edu.cn/api/studentservice/studentInfo/findStuInfoListByUserId?studentId=${encodeURIComponent(studentId)}`, {
            headers: { 'User-Agent': UA, 'Accept': 'application/json', 'Referer': 'https://1.tongji.edu.cn/' },
            signal: AbortSignal.timeout(8000),
        });
        if (stuRes.ok) {
            const stuJson = await stuRes.json();
            const d = stuJson?.data || {};
            if (d.facultyI18n) facultyName = d.facultyI18n;
            if (d.professionI18n) majorName = d.professionI18n;
            if (d.grade) grade = d.grade;
        }
    } catch { /* fallback to session user */ }

    return {
        jar,
        fetchCookie: f,
        studentId,
        user: {
            studentId,
            name: userObj.name || '',
            facultyName,
            college: facultyName,
            major: majorName || facultyName,
            grade,
        },
    };
}

/**
 * 根据同济新课程代码（3位开课学院 + 年级位 + 类别位 + 2位序号）与教务模块名
 * 自动解析培养方案课程类别：
 *   0xxx / 通识模块 -> 通识选修课
 *   x1xx -> 通识必修课
 *   x2xx -> 公共基础课
 *   x3xx -> 专业基础课
 *   x4xx -> 专业必修课
 *   x5xx -> 专业选修课
 *   x6xx -> 实践环节课程
 */
export function parseTongjiCourseCode(code, publicCoursesName = '') {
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

/**
 * 抓取同济大学个人全部成绩并归一化为 B40 标准结构
 */
export async function fetchTongjiGradeReport(session) {
    const { fetchCookie: f, studentId, user } = session;
    const ts = Date.now();
    const url = `https://1.tongji.edu.cn/api/scoremanagementservice/scoreGrades/getMyGrades?studentId=${encodeURIComponent(studentId)}&_t=${ts}`;
    const res = await f(url, {
        headers: {
            'User-Agent': UA,
            'Accept': 'application/json, text/plain, */*',
            'Referer': 'https://1.tongji.edu.cn/oldStysteMyGrades',
        },
        signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) {
        throw new Error(`同济成绩接口请求失败（HTTP ${res.status}）`);
    }
    const json = await res.json();
    if (json?.code !== 200 || !json?.data) {
        throw new Error(json?.msg || '未获取到有效的同济成绩数据');
    }

    const data = json.data;
    const rawTerms = Array.isArray(data.term) ? data.term : [];

    // 整理各学期课程（按 termcode / calName 新到旧排序）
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

    // 计算加权均分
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
        school: 'TONGJI',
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
