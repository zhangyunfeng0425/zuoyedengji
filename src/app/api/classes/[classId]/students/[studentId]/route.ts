import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { studentSchema } from "@/lib/validations";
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
  { params }: { params: { classId: string; studentId: string } }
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

    const studentId = parseInt(params.studentId);
    const student = await prisma.student.findUnique({
      where: { id: studentId },
    });

    if (!student || student.classId !== classId) {
      return NextResponse.json({ error: "学生不存在" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = studentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "输入数据无效", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const updated = await prisma.student.update({
      where: { id: studentId },
      data: {
        studentNo: parsed.data.studentNo,
        name: parsed.data.name,
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Update student error:", error);

    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json(
        { error: "该学号已存在" },
        { status: 409 }
      );
    }

    return NextResponse.json({ error: "更新学生失败" }, { status: 500 });
  }
}

export async function DELETE(
  request: Request,
  { params }: { params: { classId: string; studentId: string } }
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

    const studentId = parseInt(params.studentId);
    const student = await prisma.student.findUnique({
      where: { id: studentId },
    });

    if (!student || student.classId !== classId) {
      return NextResponse.json({ error: "学生不存在" }, { status: 404 });
    }

    await prisma.student.delete({ where: { id: studentId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete student error:", error);
    return NextResponse.json({ error: "删除学生失败" }, { status: 500 });
  }
}
