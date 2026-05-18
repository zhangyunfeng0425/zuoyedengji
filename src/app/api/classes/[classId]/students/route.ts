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

    const students = await prisma.student.findMany({
      where: { classId },
      orderBy: { studentNo: "asc" },
    });

    return NextResponse.json(students);
  } catch (error) {
    console.error("Get students error:", error);
    return NextResponse.json({ error: "获取学生列表失败" }, { status: 500 });
  }
}

export async function POST(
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
    const parsed = studentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "输入数据无效", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    // 使用事务：创建学生 + 为所有已有作业创建 records
    const student = await prisma.$transaction(async (tx) => {
      const newStudent = await tx.student.create({
        data: {
          classId,
          studentNo: parsed.data.studentNo,
          name: parsed.data.name,
        },
      });

      // 获取该班级所有作业
      const assignments = await tx.assignment.findMany({
        where: { classId },
        select: { id: true },
      });

      // 为新学生创建所有作业的记录
      if (assignments.length > 0) {
        await tx.assignmentRecord.createMany({
          data: assignments.map((a) => ({
            assignmentId: a.id,
            studentId: newStudent.id,
            classId,
            teacherId,
            status: "not_revised",
          })),
        });
      }

      return newStudent;
    });

    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    console.error("Create student error:", error);

    if ((error as { code?: string }).code === "P2002") {
      return NextResponse.json(
        { error: "该学号已存在" },
        { status: 409 }
      );
    }

    return NextResponse.json({ error: "创建学生失败" }, { status: 500 });
  }
}
