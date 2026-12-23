import makeFetchCookie from 'fetch-cookie'

import apiConfig from "@/config/api.config";
import loginConfig from "@/config/login.config";

/**
 * 通过教务系统的 SSO 入口（jwgl/sso/jziotlogin）使用统一身份认证登录。
 * 流程：jziotlogin -> ehall -> ids6 登录页 -> 提交账号密码 -> 回跳 jwgl ticketlogin。
 */
class Ids_Sso {
    constructor() {
        const cookieJar = new makeFetchCookie.toughCookie.CookieJar(null);
        this.fetch = makeFetchCookie(fetch, cookieJar);
        this.cookieJar = cookieJar;
        this.header = {
            'User-Agent': apiConfig.edge_user_agent,
        };
    }

    // 手动跟随重定向，直到返回非 3xx
    async follow(url, maxHops = 15) {
        let res;
        for (let i = 0; i < maxHops; i++) {
            res = await this.fetch(url.replace('http://jwgl.usst.edu.cn', 'https://jwgl.usst.edu.cn'), {
                headers: this.header,
                redirect: 'manual',
                cache: 'no-cache',
                signal: AbortSignal.timeout(15000),
            });
            const location = res.headers.get('location');
            if (res.status >= 300 && res.status < 400 && location) {
                url = new URL(location, url).href;
            } else {
                break;
            }
        }
        return {res, url};
    }

    /**
     * @returns {Promise<[string|null, CookieJar, null]>}
     */
    async loginIntoJwgl(username, password) {
        if (!username || !password) {
            throw new Error('未配置统一身份认证账号或密码');
        }
        const {res: pageRes, url: loginUrl} = await this.follow(loginConfig.ids.jwglUrl);
        const html = await pageRes.text();

        const getValue = (name) => {
            const m = html.match(new RegExp('<input[^>]*name="' + name + '"[^>]*>'));
            const v = m && m[0].match(/value="([^"]*)"/);
            return v ? v[1] : '';
        };

        const needCaptchaRes = await this.fetch(
            `${loginConfig.ids.needCaptchaUrl}?username=${encodeURIComponent(username)}&_=${Date.now()}`,
            {headers: this.header, cache: 'no-cache', signal: AbortSignal.timeout(10000)}
        );
        const needCaptcha = (await needCaptchaRes.text()).trim() === 'true';

        const data = {
            username,
            password,
            lt: getValue('lt'),
            dllt: getValue('dllt'),
            execution: getValue('execution'),
            _eventId: getValue('_eventId'),
            rmShown: getValue('rmShown'),
        };

        if (needCaptcha) {
            const img = await this.fetch(`${loginConfig.ids.captchaUrl}?ts=${Math.floor(Date.now() / 1000)}`, {
                headers: this.header,
                cache: 'no-cache',
                signal: AbortSignal.timeout(10000),
            });
            const b64 = Buffer.from(await img.arrayBuffer()).toString('base64');
            const solved = await (await fetch(apiConfig.captcha.ids, {
                method: 'POST',
                headers: {'Content-Type': 'text/plain'},
                body: b64,
                cache: 'no-cache',
                signal: AbortSignal.timeout(10000),
            })).json();
            if (solved.code !== 0) {
                throw new Error('验证码识别失败');
            }
            data.captchaResponse = solved.result.toLowerCase();
        }

        const postRes = await this.fetch(loginUrl, {
            method: 'POST',
            headers: {...this.header, 'Content-Type': 'application/x-www-form-urlencoded'},
            body: new URLSearchParams(data),
            redirect: 'manual',
            cache: 'no-cache',
            signal: AbortSignal.timeout(15000),
        });

        if (postRes.status !== 302) {
            const text = await postRes.text();
            const m = text.match(/id="(?:msg|showErrorTip)"[^>]*>([^<]*)/);
            throw new Error('统一身份认证登录失败: ' + ((m && m[1].trim()) || '未重定向'));
        }

        const {url: finalUrl} = await this.follow(new URL(postRes.headers.get('location'), loginUrl).href);
        if (!finalUrl.startsWith('https://jwgl.usst.edu.cn/jwglxt/')) {
            throw new Error('登录后未进入教务系统: ' + finalUrl);
        }

        // 个人信息在课表接口的 xsxx 字段中返回，此处不再单独校验
        return [null, this.cookieJar, null];
    }
}

export default Ids_Sso;
