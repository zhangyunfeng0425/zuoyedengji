import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { classSchema } from "@/lib/validations";
import { getSessionTeacherId } from "@/lib/auth";

async function getAndVerifyClass(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });

  if (!classData || classData.teacherId !== teacherId) {
    return null;
  }

  return classData;
}

export async function GET(
  request: Request,
  { params }: { params: { classId: string } }
) {
  try {
    const teacherId = await getSessionTeacherId();
    if (!teacherId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const classId = parseInt(params.classId);
    const classData = await getAndVerifyClass(classId, teacherId);

    if (!classData) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const studentsCount = await prisma.student.count({
      where: { classId },
    });

    const assignmentsCount = await prisma.assignment.count({
      where: { classId },
    });

    return NextResponse.json({
      ...classData,
      studentsCount,
      assignmentsCount,
    });
  } catch (error) {
    console.error("Get class error:", error);
    return NextResponse.json({ error: "获取班级详情失败" }, { status: 500 });
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: { classId: string } }
) {
  try {
    const teacherId = await getSessionTeacherId();
    if (!teacherId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const classId = parseInt(params.classId);
    const classData = await getAndVerifyClass(classId, teacherId);

    if (!classData) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = classSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "输入数据无效", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await prisma.class.update({
      where: { id: classId },
      data: parsed.data,
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Update class error:", error);
    return NextResponse.json({ error: "更新班级失败" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { classId: string } }
) {
  try {
    const teacherId = await getSessionTeacherId();
    if (!teacherId) {
      return NextResponse.json({ error: "未登录" }, { status: 401 });
    }

    const classId = parseInt(params.classId);
    const classData = await getAndVerifyClass(classId, teacherId);

    if (!classData) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    await prisma.class.delete({ where: { id: classId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete class error:", error);
    return NextResponse.json({ error: "删除班级失败" }, { status: 500 });
  }
}
