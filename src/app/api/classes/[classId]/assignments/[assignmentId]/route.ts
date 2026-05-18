import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assignmentSchema } from "@/lib/validations";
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

    return NextResponse.json(assignment);
  } catch (error) {
    console.error("Get assignment error:", error);
    return NextResponse.json({ error: "获取作业失败" }, { status: 500 });
  }
}

export async function PATCH(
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
    const existing = await prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!existing || existing.classId !== classId) {
      return NextResponse.json({ error: "作业不存在" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = assignmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "输入数据无效", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const { title, description, assignedDate, dueDate } = parsed.data;

    const updated = await prisma.assignment.update({
      where: { id: assignmentId },
      data: {
        title,
        description,
        assignedDate: new Date(assignedDate),
        dueDate: dueDate ? new Date(dueDate) : null,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Update assignment error:", error);
    return NextResponse.json({ error: "更新作业失败" }, { status: 500 });
  }
}

export async function DELETE(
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
    const existing = await prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!existing || existing.classId !== classId) {
      return NextResponse.json({ error: "作业不存在" }, { status: 404 });
    }

    await prisma.assignment.delete({
      where: { id: assignmentId },
    });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete assignment error:", error);
    return NextResponse.json({ error: "删除作业失败" }, { status: 500 });
  }
}
