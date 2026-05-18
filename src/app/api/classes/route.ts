import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { classSchema } from "@/lib/validations";
import { getSessionTeacherId } from "@/lib/auth";

export async function GET() {
  try {
    const teacherId = await getSessionTeacherId();
    if (!teacherId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const classes = await prisma.class.findMany({
      where: { teacherId },
      include: {
        _count: {
          select: { students: true, assignments: true },
        },
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json(classes);
  } catch (error) {
    console.error("Get classes error:", error);
    return NextResponse.json({ error: "获取班级列表失败" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const teacherId = await getSessionTeacherId();
    if (!teacherId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const body = await request.json();
    const parsed = classSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "输入数据无效", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const cls = await prisma.class.create({
      data: {
        teacherId,
        name: parsed.data.name,
        description: parsed.data.description || null,
      },
    });

    return NextResponse.json(cls, { status: 201 });
  } catch (error) {
    console.error("Create class error:", error);
    return NextResponse.json({ error: "创建班级失败" }, { status: 500 });
  }
}
