import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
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
  { params }: { params: { classId: string; assignmentId: string } }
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

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status") || undefined;

    const records = await prisma.assignmentRecord.findMany({
      where: {
        assignmentId,
        classId,
        ...(status ? { status } : {}),
      },
      include: {
        student: {
          select: {
            id: true,
            studentNo: true,
            name: true,
          },
        },
      },
      orderBy: {
        student: {
          studentNo: "asc",
        },
      },
    });

    return NextResponse.json(records);
  } catch (error) {
    console.error("Get records error:", error);
    return NextResponse.json({ error: "获取记录列表失败" }, { status: 500 });
  }
}
