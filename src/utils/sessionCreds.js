'use client';

/**
 * 仅保存在当前运行内存中的会话凭据（绝不落盘到 localStorage / 文件系统）。
 * 用于同一次打开 App 期间点击「重新拉取成绩」时免重输密码；退出登录或关闭 App 即清空。
 */
let memCreds = null;

export function setSessionCreds(username, password) {
    if (!username || !password) {
        memCreds = null;
        return;
    }
    memCreds = { username: String(username), password: String(password) };
}

export function getSessionCreds() {
    return memCreds;
}

export function clearSessionCreds() {
    memCreds = null;
}
