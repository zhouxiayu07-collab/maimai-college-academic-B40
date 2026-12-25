import makeFetchCookie from 'fetch-cookie';

import apiConfig from "@/config/api.config";
import loginConfig from "@/config/login.config";
import IdsSso from "@/utils/ids_sso";
import JwglLogin from "@/utils/jwgl_login";

const GRADE_URL = 'https://jwgl.usst.edu.cn/jwglxt/cjcx/cjcx_cxXsfxcjIndex.html?doType=query';
const INDEX_URL = 'https://jwgl.usst.edu.cn/jwglxt/xtgl/index_initMenu.html';
const CURRICULUM_URL = 'https://jwgl.usst.edu.cn/jwglxt/xsxy/xsxyqk_cxJxzxjhxfyqKcxz.html?gnmkdm=N105515';
const TIMETABLE_URL = 'https://jwgl.usst.edu.cn/jwglxt/kbcx/xskbcx_cxXsgrkb.html?gnmkdm=N253508';
const EXAM_BASE_URL = 'https://jwgl.usst.edu.cn/jwglxt/kwgl/kscx_cxXsksxxIndex.html';

function parseExamDateTime(rawStr) {
    const s = String(rawStr || '').trim();
    const dm = s.match(/(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})/);
    const tm = s.match(/(\d{1,2}:\d{2})\s*[-~至]\s*(\d{1,2}:\d{2})/);
    const dateStr = dm
        ? `${dm[1]}-${String(dm[2]).padStart(2, '0')}-${String(dm[3]).padStart(2, '0')}`
        : '';
    const timeRange = tm
        ? `${tm[1].padStart(5, '0')}-${tm[2].padStart(5, '0')}`
        : '08:30-10:30';
    return { dateStr, timeRange };
}

/**
 * 从正方教务菜单 HTML 中自动发现考试查询真实路径与 gnmkdm
 */
function discoverExamEndpointsFromMenu(menuHtml) {
    const urls = [];
    if (menuHtml && typeof menuHtml === 'string') {
        // 典型正方菜单调用：clickMenu('N358105','/kwgl/kscx_cxXsksxxIndex.html','考试信息查询',...)
        const re = /clickMenu\s*\(\s*['"]([^'"]+)['"]\s*,\s*['"]([^'"]*kscx[^'"]*)['"]/gi;
        let m;
        while ((m = re.exec(menuHtml)) !== null) {
            const gnmkdm = m[1].trim();
            const path = m[2].trim();
            const fullBase = path.startsWith('http')
                ? path
                : `https://jwgl.usst.edu.cn/jwglxt${path.startsWith('/') ? '' : '/'}${path}`;
            const sep = fullBase.includes('?') ? '&' : '?';
            urls.push(`${fullBase}${sep}doType=query&gnmkdm=${encodeURIComponent(gnmkdm)}`);
            urls.push(`${fullBase}${sep}doType=query`);
        }
    }
    // 标准正方接口兜底（不带 gnmkdm 优先，避免不同高校模块代码不一致导致无权限）
    urls.push(`${EXAM_BASE_URL}?doType=query`);
    urls.push(`${EXAM_BASE_URL}?doType=query&gnmkdm=N358105`);
    urls.push(`${EXAM_BASE_URL}?doType=query&gnmkdm=N358101`);
    return [...new Set(urls)];
}

/**
 * 抓取正方教务处学生个人考试安排（自动发现菜单路径 + 兼容不带 gnmkdm + 多学期/全学期兜底）
 * 失败或尚未公布考场时优雅返回诊断对象/null，不阻塞成绩与课表查询
 */
export async function fetchExamSchedule(cookieJar, xnm = '', xqm = '') {
    try {
        const term = (xnm && xqm) ? { xnm: String(xnm), xqm: String(xqm) } : getCurrentAcademicTerm();
        const prev = term.xqm === '12'
            ? { xnm: term.xnm, xqm: '3' }
            : { xnm: String(Number(term.xnm) - 1), xqm: '12' };
        const f = makeFetchCookie(fetch, cookieJar);

        let menuHtml = '';
        try {
            const menuRes = await f(INDEX_URL, {
                method: 'GET',
                headers: { 'User-Agent': apiConfig.edge_user_agent },
                cache: 'no-cache',
                signal: AbortSignal.timeout(10000),
            });
            menuHtml = await menuRes.text();
        } catch {}

        const candidateUrls = discoverExamEndpointsFromMenu(menuHtml);
        const termCandidates = [
            { xnm: term.xnm, xqm: term.xqm, label: `${term.xnm}-${term.xqm}` },
            { xnm: prev.xnm, xqm: prev.xqm, label: `${prev.xnm}-${prev.xqm}` },
            { xnm: '', xqm: '', label: 'all' },
        ];

        let matched = null;
        let lastDiag = 'no_json';

        for (const url of candidateUrls) {
            let endpointValidJson = false;
            for (const tc of termCandidates) {
                try {
                    const res = await f(url, {
                        method: 'POST',
                        headers: {
                            'User-Agent': apiConfig.edge_user_agent,
                            'Content-Type': 'application/x-www-form-urlencoded',
                            'Referer': url.replace(/\?doType=query&?/, '?').replace(/\?$/, ''),
                            'X-Requested-With': 'XMLHttpRequest',
                        },
                        body: new URLSearchParams({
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
                        }),
                        cache: 'no-cache',
                        signal: AbortSignal.timeout(12000),
                    });
                    const text = await res.text();
                    if (!text.trimStart().startsWith('{')) {
                        lastDiag = `non_json(${res.status})`;
                        break; // 该 URL 返回 HTML/无权限，直接换下一个候选 URL
                    }
                    endpointValidJson = true;
                    const json = JSON.parse(text);
                    const list = Array.isArray(json?.items) ? json.items : [];
                    if (list.length > 0) {
                        matched = { url, xnm: tc.xnm, xqm: tc.xqm, label: tc.label, list };
                        break;
                    }
                    lastDiag = `empty(${tc.label})`;
                } catch (err) {
                    lastDiag = `err(${err?.name || 'fetch'})`;
                }
            }
            if (matched) break;
            if (endpointValidJson) break; // 接口有效但本学期/上学期/全学期均返回 0 条
        }

        if (!matched) {
            console.log(`[exams] 0 items (${lastDiag}), tried=${candidateUrls.length}`);
            return {
                fetchedAt: new Date().toISOString(),
                xnm: term.xnm,
                xqm: term.xqm,
                items: [],
                diag: lastDiag,
            };
        }

        // 若通过全学期兜底拉到多学期历史考试，只保留最新有考试的学年学期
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
            const { dateStr, timeRange } = parseExamDateTime(rawTime);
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

        console.log(`[exams] ok term=${matched.label} raw=${rawList.length} parsed=${items.length} sampleDates=${items.slice(0, 3).map(x => x.dateStr).join(',')}`);
        return {
            fetchedAt: new Date().toISOString(),
            xnm: matched.xnm || String(rawList[0]?.xnm || term.xnm),
            xqm: matched.xqm || String(rawList[0]?.xqm || term.xqm),
            items,
            diag: items.length ? 'ok' : `parsed_0_from_${rawList.length}`,
        };
    } catch (e) {
        console.log('[exams] error:', e?.message || e);
        return null;
    }
}

export function getCurrentAcademicTerm() {
    const now = new Date();
    const y = now.getFullYear();
    const m = now.getMonth() + 1; // 1..12
    if (m >= 8) return { xnm: String(y), xqm: '3' };
    if (m === 1) return { xnm: String(y - 1), xqm: '3' };
    return { xnm: String(y - 1), xqm: '12' };
}

/**
 * 抓取学生个人课表（正方教务 kbcx/xskbcx_cxXsgrkb.html）
 * 失败时优雅返回 null，绝不阻塞成绩查询
 */
export async function fetchTimetable(cookieJar, xnm = '', xqm = '') {
    try {
        const term = (xnm && xqm) ? { xnm: String(xnm), xqm: String(xqm) } : getCurrentAcademicTerm();
        const f = makeFetchCookie(fetch, cookieJar);
        const queryTerm = async (year, sem) => {
            const res = await f(TIMETABLE_URL, {
                method: 'POST',
                headers: {
                    'User-Agent': apiConfig.edge_user_agent,
                    'Content-Type': 'application/x-www-form-urlencoded',
                    'Referer': INDEX_URL,
                },
                body: new URLSearchParams({
                    xnm: year,
                    xqm: sem,
                    kzlx: 'ck',
                }),
                cache: 'no-cache',
                signal: AbortSignal.timeout(15000),
            });
            const text = await res.text();
            if (!text.trimStart().startsWith('{')) return null;
            const json = JSON.parse(text);
            const kbList = Array.isArray(json?.kbList) ? json.kbList : [];
            const sectionTimes = extractSectionTimesFromKbJson(json);
            return kbList.length ? { xnm: year, xqm: sem, kbList, sectionTimes } : null;
        };

        const extractSectionTimesFromKbJson = (json) => {
            const map = {};
            const candidates = [json?.jcList, json?.jcsjList, json?.sjdList, json?.jcxxList].filter(Array.isArray);
            for (const arr of candidates) {
                for (const row of arr) {
                    const idx = Number(row.jc || row.jcdm || row.xh || row.jcmc?.match?.(/\d+/)?.[0]);
                    const s = String(row.qssj || row.kssj || row.start || '').match(/(\d{1,2}:\d{2})/)?.[1];
                    const e = String(row.jssj || row.end || '').match(/(\d{1,2}:\d{2})/)?.[1];
                    if (idx >= 1 && idx <= 15 && s && e) {
                        map[idx] = { start: s.padStart(5, '0'), end: e.padStart(5, '0') };
                    }
                }
            }
            return Object.keys(map).length >= 6 ? map : null;
        };

        let result = await queryTerm(term.xnm, term.xqm);
        // 若当前推断学期为空（例如假期刚切换学期），尝试上一学期
        if (!result) {
            const prev = term.xqm === '12'
                ? { xnm: term.xnm, xqm: '3' }
                : { xnm: String(Number(term.xnm) - 1), xqm: '12' };
            result = await queryTerm(prev.xnm, prev.xqm);
        }
        if (!result) return null;

        // 额外尝试从教务节次时间接口抓取最新作息表（失败则优雅回退到本地 40 分钟上理作息表）
        let sectionTimes = result.sectionTimes || null;
        if (!sectionTimes) {
            try {
                const jcRes = await f('https://jwgl.usst.edu.cn/jwglxt/kbcx/xskbcx_cxXskbcxIndex.html?gnmkdm=N2151', {
                    method: 'GET',
                    headers: { 'User-Agent': apiConfig.edge_user_agent, 'Referer': INDEX_URL },
                    cache: 'no-cache',
                    signal: AbortSignal.timeout(8000),
                });
                const html = await jcRes.text();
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

        const items = result.kbList.map((item, idx) => ({
            id: `kb_${item.kch_id || item.kch || idx}_${item.xqj || ''}_${item.jcs || ''}_${idx}`,
            courseId: String(item.kch_id || item.kch || '').trim(),
            courseName: String(item.kcmc || '').trim(),
            weekday: Number(item.xqj) || 1, // 1..7 (周一..周日)
            slots: String(item.jcs || '').trim(), // e.g. "1-2"
            weeks: String(item.zcd || '').trim(), // e.g. "1-16周"
            room: String(item.cdmc || '').trim() || '待定教室',
            teacher: String(item.xm || '').trim(),
            credit: num(item.xf),
            examMethod: String(item.khfsmc || '').trim(),
        })).filter(c => c.courseName);

        return items.length ? {
            fetchedAt: new Date().toISOString(),
            xnm: result.xnm,
            xqm: result.xqm,
            sectionTimes,
            items,
        } : null;
    } catch {
        return null;
    }
}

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
    // 纯二元 P/F（无百分制且无有效绩点）不计入 GPA 与加权分分母，避免拉低均分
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

/**
 * 累计学分/加权平均分/GPA：
 * 同一门课有补考、重修时按课程号合并，优先取已通过记录中（重修 > 绩点 > 分数）最优的一条。
 * 二元 P/F（通过/合格）计入已修学分，但不拉低加权平均分与 GPA。
 */
export function calcCumulative(courses) {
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
        if (isGpaCounted(effective) && !isPfOrExempt(effective)) {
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
            const credits = Math.round(s.courses.reduce((t, c) => t + (isPassed(c) ? c.credit : 0), 0) * 100) / 100;
            const counted = s.courses.filter(c => isGpaCounted(c) && !isPfOrExempt(c));
            const gpaCredits = counted.reduce((t, c) => t + c.credit, 0);
            const w = (fn) => gpaCredits ? Math.round(counted.reduce((t, c) => t + fn(c) * c.credit, 0) / gpaCredits * 100) / 100 : 0;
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
