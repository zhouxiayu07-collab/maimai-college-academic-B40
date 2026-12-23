// 系统配置信息

module.exports = {
    // 安全密钥，强烈建议设置，对应环境变量 SECRET_KEY
    secretKey: process.env.SECRET_KEY,
    // REDIS 配置信息，对应环境变量 REDIS_URL, REDIS_PREFIX
    redis: {
        url: process.env.REDIS_URL || 'redis://localhost:6379',
        prefix: process.env.REDIS_PREFIX || 'ULTC:'
    },
    // 频率限制，若鉴权失败，x秒内禁止访问
    rateLimit: 5
}
