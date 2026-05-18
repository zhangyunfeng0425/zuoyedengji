import { NextResponse } from "next/server";
import { getCurrentTeacher } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const teacher = await getCurrentTeacher();

    if (!teacher) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    return NextResponse.json({
      id: teacher.id,
      username: teacher.username,
      displayName: teacher.displayName,
    });
  } catch (error) {
    console.error("Get me error:", error);
    return NextResponse.json({ error: "获取用户信息失败" }, { status: 500 });
  }
}
