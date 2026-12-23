import { loginTongji, fetchTongjiGradeReport } from '@/utils/tongji';

const RATE_WINDOW_MS = 5 * 60 * 1000;
const RATE_MAX_ATTEMPTS = 20;
const rateBuckets = new Map();

function checkRateLimit(ip) {
    const now = Date.now();
    const prev = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
    if (prev.length >= RATE_MAX_ATTEMPTS) return false;
    prev.push(now);
    rateBuckets.set(ip, prev);
    return true;
}

export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ ok: false, message: 'Method Not Allowed' });
    }

    const ip = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || 'local').split(',')[0].trim();
    if (!checkRateLimit(ip)) {
        return res.status(429).json({ ok: false, message: '登录尝试过于频繁，请稍后再试' });
    }

    const { username, password } = req.body || {};
    if (!username || !password) {
        return res.status(400).json({ ok: false, message: '请输入同济学号与统一身份认证密码' });
    }

    try {
        const session = await loginTongji(username, password);
        const report = await fetchTongjiGradeReport(session);
        return res.status(200).json({
            ok: true,
            studentName: session.user?.name || '',
            report,
        });
    } catch (e) {
        return res.status(401).json({
            ok: false,
            message: e?.message || '同济教务登录失败',
        });
    }
}
