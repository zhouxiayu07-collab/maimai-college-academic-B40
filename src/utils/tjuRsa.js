/**
 * 纯 JS BigInt RSA PKCS#1 v1.5 加密（零第三方依赖，兼容浏览器、Android WebView 与 Node.js）
 * 用于同济大学统一身份认证 iam.tongji.edu.cn 密码加密
 */

const N_HEX =
    'bdb75e91a9059413f27523239fa0d1dce2bfe1e913e75dc59327821b850554b0' +
    '4a8c326eb9174862cad020a335e6570ebcc8f272c1ba5b943af1f73975c1d45c' +
    '7470a852f98f76bf7fa0242da50c9573b05764837ac09943e8c4de31e9e2f8dd' +
    '2da0d3f17d78e201ac2334719966e4fcc10a4d10cc2c57227f9689d769574667';
const N = BigInt('0x' + N_HEX);
const E = 65537n;
const KEY_BYTES = 128; // 1024-bit RSA

function modPow(base, exp, mod) {
    let result = 1n;
    let b = base % mod;
    let e = exp;
    while (e > 0n) {
        if ((e & 1n) === 1n) result = (result * b) % mod;
        e >>= 1n;
        b = (b * b) % mod;
    }
    return result;
}

function getRandomNonZeroBytes(len) {
    const out = new Uint8Array(len);
    const hasCrypto = typeof globalThis !== 'undefined' && globalThis.crypto && globalThis.crypto.getRandomValues;
    let i = 0;
    while (i < len) {
        const tmp = new Uint8Array(len - i);
        if (hasCrypto) {
            globalThis.crypto.getRandomValues(tmp);
        } else {
            for (let j = 0; j < tmp.length; j++) tmp[j] = Math.floor(Math.random() * 256);
        }
        for (let j = 0; j < tmp.length && i < len; j++) {
            if (tmp[j] !== 0) out[i++] = tmp[j];
        }
    }
    return out;
}

function bytesToBase64(bytes) {
    if (typeof Buffer !== 'undefined') {
        return Buffer.from(bytes).toString('base64');
    }
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return btoa(bin);
}

export function encryptTongjiPassword(plainText) {
    const encoder = new TextEncoder();
    const msg = encoder.encode(String(plainText || ''));
    if (msg.length > KEY_BYTES - 11) {
        throw new Error('密码长度超出 RSA 加密限制');
    }

    // PKCS#1 v1.5 padding: 0x00 || 0x02 || PS (non-zero random) || 0x00 || M
    const psLen = KEY_BYTES - 3 - msg.length;
    const ps = getRandomNonZeroBytes(psLen);
    const em = new Uint8Array(KEY_BYTES);
    em[0] = 0x00;
    em[1] = 0x02;
    em.set(ps, 2);
    em[2 + psLen] = 0x00;
    em.set(msg, 3 + psLen);

    let m = 0n;
    for (let i = 0; i < em.length; i++) {
        m = (m << 8n) | BigInt(em[i]);
    }
    const c = modPow(m, E, N);
    const hex = c.toString(16).padStart(KEY_BYTES * 2, '0');
    const out = new Uint8Array(KEY_BYTES);
    for (let i = 0; i < KEY_BYTES; i++) {
        out[i] = parseInt(hex.slice(i * 2, i * 2 + 2), 16);
    }
    return bytesToBase64(out);
}
