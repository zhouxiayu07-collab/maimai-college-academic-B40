import dns from 'dns/promises';
import net from 'net';

/**
 * 轻量图片代理接口：解决第三方收藏品站无 CORS 头导致的 Canvas 导出报错问题。
 * 安全限制：仅允许公网 http/https 图片、DNS 校验防 SSRF、最多 3 次校验重定向、10s 超时、5 MB 体积上限。
 */
const ALLOWED_PROTOCOLS = new Set(['https:', 'http:']);
const MAX_BYTES = 5 * 1024 * 1024;
const TIMEOUT_MS = 10000;
const MAX_REDIRECTS = 3;

function isPrivateIp(ip) {
    if (!ip) return true;
    const clean = ip.replace(/^::ffff:/i, '');
    if (net.isIPv4(clean)) {
        const [a, b] = clean.split('.').map(Number);
        if (a === 0 || a === 10 || a === 127) return true;
        if (a === 169 && b === 254) return true;
        if (a === 172 && b >= 16 && b <= 31) return true;
        if (a === 192 && b === 168) return true;
        if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
        if (a >= 224) return true; // multicast / reserved
        return false;
    }
    if (net.isIPv6(clean)) {
        const lower = clean.toLowerCase();
        if (lower === '::' || lower === '::1') return true;
        if (lower.startsWith('fc') || lower.startsWith('fd')) return true; // ULA
        if (lower.startsWith('fe8') || lower.startsWith('fe9') || lower.startsWith('fea') || lower.startsWith('feb')) return true; // link-local
        if (lower.startsWith('ff')) return true; // multicast
        return false;
    }
    return true;
}

async function assertSafePublicUrl(urlStr) {
    let parsed;
    try {
        parsed = new URL(urlStr);
    } catch {
        throw new Error('无效的 URL');
    }
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol)) {
        throw new Error('仅支持 http/https 图片地址');
    }
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (!host || host === 'localhost' || host.endsWith('.local') || host.endsWith('.internal')) {
        throw new Error('不允许代理本地或内网地址');
    }
    if (net.isIP(host)) {
        if (isPrivateIp(host)) throw new Error('不允许代理内网 IP');
        return parsed;
    }
    const records = await dns.lookup(host, { all: true });
    if (!records.length || records.some(r => isPrivateIp(r.address))) {
        throw new Error('目标域名解析到了内网地址，已拒绝');
    }
    return parsed;
}

async function readLimitedBuffer(res, maxBytes) {
    const cl = Number(res.headers.get('content-length') || 0);
    if (cl > maxBytes) throw new Error('图片体积超过 5 MB 上限');
    const reader = res.body?.getReader?.();
    if (!reader) {
        const ab = await res.arrayBuffer();
        if (ab.byteLength > maxBytes) throw new Error('图片体积超过 5 MB 上限');
        return Buffer.from(ab);
    }
    const chunks = [];
    let total = 0;
    while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        total += value.byteLength;
        if (total > maxBytes) {
            await reader.cancel().catch(() => {});
            throw new Error('图片体积超过 5 MB 上限');
        }
        chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, total);
}

export default async function handler(req, res) {
    if (req.method !== 'GET') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }
    const rawUrl = String(req.query.url || '').trim();
    if (!rawUrl) {
        return res.status(400).json({ error: '缺少 url 参数' });
    }

    try {
        let currentUrl = (await assertSafePublicUrl(rawUrl)).toString();
        let upstream = null;
        for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
            const parsed = await assertSafePublicUrl(currentUrl);
            upstream = await fetch(parsed.toString(), {
                headers: {
                    'User-Agent': 'Mozilla/5.0 (compatible; USST-Academic-B40/1.0)',
                    'Accept': 'image/*,*/*;q=0.8',
                    'Referer': `${parsed.protocol}//${parsed.host}/`,
                },
                redirect: 'manual',
                signal: AbortSignal.timeout(TIMEOUT_MS),
            });
            if (upstream.status >= 300 && upstream.status < 400) {
                const loc = upstream.headers.get('location');
                if (!loc || hop === MAX_REDIRECTS) {
                    return res.status(502).json({ error: '图片重定向次数过多' });
                }
                currentUrl = new URL(loc, parsed).toString();
                continue;
            }
            break;
        }

        if (!upstream || !upstream.ok) {
            return res.status(upstream?.status || 502).end();
        }
        const contentType = (upstream.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
        if (!contentType.startsWith('image/') || contentType === 'image/svg+xml') {
            return res.status(415).json({ error: '目标地址不是受支持的位图图片资源' });
        }
        const buf = await readLimitedBuffer(upstream, MAX_BYTES);
        res.setHeader('Content-Type', contentType);
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Cache-Control', 'public, max-age=86400');
        return res.status(200).send(buf);
    } catch (err) {
        const msg = err?.message || '拉取外部图片失败';
        const isClientErr = /无效|仅支持|不允许|内网/.test(msg);
        const isTooLarge = /超过 5 MB/.test(msg);
        return res.status(isTooLarge ? 413 : isClientErr ? 400 : 502).json({ error: msg });
    }
}
