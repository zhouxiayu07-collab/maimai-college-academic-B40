import makeFetchCookie from 'fetch-cookie';

import apiConfig from "@/config/api.config";
import loginConfig from "@/config/login.config";
import IdsSso from "@/utils/ids_sso";
import JwglLogin from "@/utils/jwgl_login";

const GRADE_URL = 'https://jwgl.usst.edu.cn/jwglxt/cjcx/cjcx_cxXsfxcjIndex.html?doType=query';
const INDEX_URL = 'https://jwgl.usst.edu.cn/jwglxt/xtgl/index_initMenu.html';
const CURRICULUM_URL = 'https://jwgl.usst.edu.cn/jwglxt/xsxy/xsxyqk_cxJxzxjhxfyqKcxz.html?gnmkdm=N105515';

/**
 * 尝试抓取学生个人培养方案各模块（专业必修/学科基础/公共必修/实践环节等）
 * 失败时优雅返回 null，不阻塞成绩查询
 */
export async function fetchCurriculumPlan(cookieJar) {
    try {
        const f = makeFetchCookie(fetch, cookieJar);
        const res = await f(CURRICULUM_URL, {
            method: 'POST',
            headers: {
                'User-Agent': apiConfig.edge_user_agent,
                'Content-Type': 'application/x-www-form-urlencoded',
                'Referer': INDEX_URL,
            },
            body: new URLSearchParams({
                gnmkdm: 'N105515',
            }),
            cache: 'no-cache',
            signal: AbortSignal.timeout(15000),
        });
        const text = await res.text();
        if (!text.trimStart().startsWith('{') && !text.trimStart().startsWith('[')) {
            return null;
        }
        const raw = JSON.parse(text);
        const list = Array.isArray(raw) ? raw : (raw.items || raw.list || []);
        if (!list.length) return null;

        const modules = [];
        for (const item of list) {
            const name = String(item.xfyqjdName || item.kcxzmc || item.name || '').trim();
            if (!name || /其他|总计|合计/.test(name)) continue;
            const reqCredit = num(item.yxxf ?? item.yqxf ?? item.xf);
            const earnedCredit = num(item.tgxf ?? item.yhdxf ?? item.hdxff);
            const reqCount = Math.max(0, Math.round(num(item.yqms ?? item.zms)));
            const courseList = Array.isArray(item.kclist) ? item.kclist : [];
            const courseIds = courseList.map(c => String(c.kch || c.courseId || '')).filter(Boolean);
            modules.push({
                name,
                requiredCredit: reqCredit,
                earnedCredit,
                requiredCount: reqCount > 0 ? reqCount : courseIds.length,
                courseIds,
                pendingCount: reqCount > 0 ? Math.max(0, reqCount - courseList.filter(c => num(c.cj) >= 60 || num(c.jd) > 0).length) : Math.max(0, Math.ceil((reqCredit - earnedCredit) / 2)),
            });
        }
        return modules.length ? { fetchedAt: new Date().toISOString(), modules } : null;
    } catch {
        return null;
    }
}

const num = (v) => {
    const n = parseFloat(v);
    return Number.isFinite(n) ? n : 0;
};

/**
 * 拉取原始成绩列表（全部学年学期）
 * @param cookieJar 已登录教务系统的 cookieJar
 * @param xnm 学年，空字符串为全部
 * @param xqm 学期，空字符串为全部（3=第一学期，12=第二学期，16=短学期）
 */
export async function fetchRawGrades(cookieJar, xnm = '', xqm = '') {
    const f = makeFetchCookie(fetch, cookieJar);
    const res = await f(GRADE_URL, {
        method: 'POST',
        headers: {
            'User-Agent': apiConfig.edge_user_agent,
            'Content-Type': 'application/x-www-form-urlencoded',
            'Referer': INDEX_URL,
        },
        body: new URLSearchParams({
            xnm,
            xqm,
            _search: 'false',
            nd: String(Date.now()),
            'queryModel.showCount': '500',
            'queryModel.currentPage': '1',
            'queryModel.sortName': '',
            'queryModel.sortOrder': 'asc',
        }),
        cache: 'no-cache',
        signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    if (!text.trimStart().startsWith('{')) {
        throw new Error('未获取到有效的成绩数据，会话可能已失效');
    }
    return JSON.parse(text).items || [];
}

/**
 * 把教务原始字段整理为精简结构
 */
export function normalizeGrade(item) {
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

/**
 * 累计学分/加权平均分/GPA：
 * 同一门课有补考、重修时按课程号合并，优先取已通过记录中（重修 > 绩点 > 分数）最优的一条。
 */
export function calcCumulative(courses) {
    const groups = new Map();
    for (const c of courses) {
        const key = c.courseId || c.courseName;
        if (!key) continue;
        if (!groups.has(key)) groups.set(key, []);
        groups.get(key).push(c);
    }

    let totalCredit = 0, scoreW = 0, gpaW = 0, validCredit = 0;
    for (const records of groups.values()) {
        const passed = records.filter(isPassed);
        const pool = passed.length ? passed : records;
        const effective = pool.reduce((best, cur) => {
            const a = [best.examNature.includes('重修') ? 1 : 0, best.gpa, scoreOf(best)];
            const b = [cur.examNature.includes('重修') ? 1 : 0, cur.gpa, scoreOf(cur)];
            for (let i = 0; i < 3; i++) {
                if (b[i] !== a[i]) return b[i] > a[i] ? cur : best;
            }
            return best;
        });
        if (isPassed(effective)) totalCredit += effective.credit;
        if (effective.credit > 0) {
            scoreW += scoreOf(effective) * effective.credit;
            gpaW += effective.gpa * effective.credit;
            validCredit += effective.credit;
        }
    }
    const round = (x) => Math.round(x * 100) / 100;
    return {
        totalCredit: round(totalCredit),
        weightedScore: validCredit ? round(scoreW / validCredit) : 0,
        gpa: validCredit ? round(gpaW / validCredit) : 0,
    };
}

const termOrder = (code) => ({'3': 1, '12': 2, '16': 3}[code] || 1);

/**
 * 完整成绩报告：按学期分组（新到旧）+ 累计统计
 */
export function buildGradeReport(rawItems) {
    const first = rawItems.find(x => x.zymc || x.jgmc || x.zyfxmc) || {};
    const major = (first.zymc || first.zyfxmc || '').trim();
    const college = (first.jgmc || '').trim();
    const courses = rawItems.map(normalizeGrade);
    const groups = new Map();
    for (const c of courses) {
        const title = c.year && c.semester ? `${c.year}学年 第${c.semester}学期` : '其他学期';
        if (!groups.has(title)) groups.set(title, {title, yearCode: c.yearCode, semesterCode: c.semesterCode, courses: []});
        groups.get(title).courses.push(c);
    }
    const semesters = [...groups.values()]
        .sort((a, b) => (num(b.yearCode) - num(a.yearCode)) || (termOrder(b.semesterCode) - termOrder(a.semesterCode)))
        .map(s => {
            const credits = s.courses.reduce((t, c) => t + c.credit, 0);
            const w = (fn) => credits ? Math.round(s.courses.reduce((t, c) => t + fn(c) * c.credit, 0) / credits * 100) / 100 : 0;
            return {
                title: s.title,
                totalCredit: credits,
                weightedScore: w(scoreOf),
                gpa: w(c => c.gpa),
                courses: s.courses,
            };
        });
    return {major, college, summary: calcCumulative(courses), semesters};
}

/**
 * 登录并获取成绩报告（按 LOGIN_METHOD 选择登录方式）
 */
export async function getGradeReport(xnm = '', xqm = '') {
    let cookieJar, studentName = null, studentId = null;
    if (loginConfig.loginMethod === 'ids') {
        [, cookieJar] = await new IdsSso().loginIntoJwgl(loginConfig.ids.params.username, loginConfig.ids.params.password);
        studentId = loginConfig.ids.params.username;
    } else {
                let info;
        [studentName, cookieJar, info] = await new JwglLogin().login(loginConfig.jwgl.params.username, loginConfig.jwgl.params.password);
        studentId = info && info['xh_id'];
    }
    const raw = await fetchRawGrades(cookieJar, xnm, xqm);
    return {studentId, studentName, fetchedAt: new Date().toISOString(), ...buildGradeReport(raw)};
}

export function gradeReportToCsv(report) {
    const esc = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const head = ['学期', '课程号', '课程名', '学分', '成绩', '百分制', '绩点', '考核方式', '考试性质', '课程类别'];
    const rows = [head.map(esc).join(',')];
    for (const s of report.semesters) {
        for (const c of s.courses) {
            rows.push([s.title, c.courseId, c.courseName, c.credit, c.score, c.percentScore, c.gpa, c.examMethod, c.examNature, c.courseCategory].map(esc).join(','));
        }
    }
    return '\ufeff' + rows.join('\r\n');
}
