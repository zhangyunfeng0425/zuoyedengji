import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations";
import { hashPassword, createSession } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(request: Request) {
  try {
    // 速率限制检查
    const ip = getClientIp(request);
    const { allowed, resetIn } = checkRateLimit(ip);

    if (!allowed) {
      return NextResponse.json(
        {
          error: "注册请求过于频繁，请稍后再试",
          resetIn
        },
        { status: 429 }
      );
    }

    const body = await request.json();
    const parsed = registerSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "输入数据无效", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { username, password, displayName } = parsed.data;

    const existing = await prisma.teacher.findUnique({
      where: { username },
    });

    if (existing) {
      return NextResponse.json(
        { error: "用户名已被注册" },
        { status: 409 }
      );
    }

    const passwordHash = await hashPassword(password);

    const teacher = await prisma.teacher.create({
      data: {
        username,
        passwordHash,
        displayName,
      },
    });

    await createSession(teacher.id);

    return NextResponse.json(
      { id: teacher.id, username: teacher.username, displayName: teacher.displayName },
      { status: 201 }
    );
  } catch (error) {
    console.error("Register error:", error);
    return NextResponse.json({ error: "注册失败" }, { status: 500 });
  }
}
