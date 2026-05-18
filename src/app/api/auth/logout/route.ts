import { NextResponse } from "next/server";
import { destroySession, getSessionTeacherId } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function POST() {
  try {
    const teacherId = await getSessionTeacherId();
    // 幂等：无论是否有 session，都尝试清理并返回成功
    if (teacherId) {
      await destroySession();
    }
    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Logout error:", error);
    return NextResponse.json({ error: "退出失败" }, { status: 500 });
  }
}
