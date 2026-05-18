// 简单的内存速率限制器
// 注意：生产环境建议使用 Redis 等分布式存储

interface RateLimitRecord {
  count: number;
  resetAt: number;
}

const attempts = new Map<string, RateLimitRecord>();

const RATE_LIMIT_WINDOW = 60 * 60 * 1000; // 1 小时
const RATE_LIMIT_MAX = 5; // 每小时最多 5 次

/**
 * 检查 IP 是否超出速率限制
 * @param ip 客户端 IP
 * @returns allowed: 是否允许，remaining: 剩余次数
 */
export function checkRateLimit(ip: string): { allowed: boolean; remaining: number; resetIn?: number } {
  const now = Date.now();
  const record = attempts.get(ip);

  // 如果没有记录或已过期，重置
  if (!record || now > record.resetAt) {
    attempts.set(ip, { count: 1, resetAt: now + RATE_LIMIT_WINDOW });
    return { allowed: true, remaining: RATE_LIMIT_MAX - 1 };
  }

  // 如果已达上限，拒绝
  if (record.count >= RATE_LIMIT_MAX) {
    return {
      allowed: false,
      remaining: 0,
      resetIn: Math.ceil((record.resetAt - now) / 1000) // 剩余秒数
    };
  }

  // 增加计数
  record.count++;
  return { allowed: true, remaining: RATE_LIMIT_MAX - record.count };
}

/**
 * 获取客户端 IP 地址
 */
export function getClientIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) {
    return forwarded.split(",")[0].trim();
  }

  const realIp = request.headers.get("x-real-ip");
  if (realIp) {
    return realIp;
  }

  // 在开发环境中返回固定值
  return "127.0.0.1";
}
