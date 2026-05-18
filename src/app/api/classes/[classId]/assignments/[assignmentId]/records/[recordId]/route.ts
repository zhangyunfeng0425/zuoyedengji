import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordUpdateSchema } from "@/lib/validations";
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

export async function PATCH(
  request: Request,
  { params }: { params: { classId: string; assignmentId: string; recordId: string } }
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

    const assignmentId = parseInt(params.assignmentId);
    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!assignment || assignment.classId !== classId) {
      return NextResponse.json({ error: "作业不存在" }, { status: 404 });
    }

    const recordId = parseInt(params.recordId);
    const record = await prisma.assignmentRecord.findUnique({
      where: { id: recordId },
    });

    if (!record || record.assignmentId !== assignmentId || record.classId !== classId) {
      return NextResponse.json({ error: "记录不存在" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = recordUpdateSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "输入数据无效", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { status, note } = parsed.data;

    // 乐观锁更新：版本号必须匹配
    const updated = await prisma.assignmentRecord.updateMany({
      where: {
        id: recordId,
        version: record.version, // 版本号匹配
      },
      data: {
        status,
        note,
        checkedAt: new Date(),
        version: { increment: 1 }, // 版本号 +1
      },
    });

    // 若更新失败（版本号不匹配），返回冲突错误
    if (updated.count === 0) {
      return NextResponse.json(
        { error: "数据已被其他用户修改，请刷新后重试", conflict: true },
        { status: 409 }
      );
    }

    // 返回更新后的完整记录
    const freshRecord = await prisma.assignmentRecord.findUnique({
      where: { id: recordId },
      include: {
        student: {
          select: { id: true, studentNo: true, name: true },
        },
      },
    });

    return NextResponse.json(freshRecord);
  } catch (error) {
    console.error("Update record error:", error);
    return NextResponse.json({ error: "更新记录失败" }, { status: 500 });
  }
}
