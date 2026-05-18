import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionTeacherId } from "@/lib/auth";
import { studentSchema } from "@/lib/validations";

async function getAndVerifyClass(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });

  if (!classData || classData.teacherId !== teacherId) {
    return null;
  }

  return classData;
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
    if (typeof body.text !== "string") {
      return NextResponse.json(
        { error: "输入数据无效", details: "text 字段必须为字符串" },
        { status: 400 }
      );
    }

    const lines = body.text.split("\n");
    const errors: string[] = [];
    const newStudents: { classId: number; studentNo: string; name: string }[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (!line) continue;

      const parts = line.split(/\s+/);
      if (parts.length < 2) {
        errors.push(`第 ${i + 1} 行格式错误: "${line}"`);
        continue;
      }

      const studentNo = parts[0];
      const name = parts.slice(1).join(" ");

      // 使用统一的 schema 校验
      const parsed = studentSchema.safeParse({ studentNo, name });
      if (!parsed.success) {
        const fieldErrors = parsed.error.flatten().fieldErrors;
        const errorMsg = Object.values(fieldErrors).flat().join(", ");
        errors.push(`第 ${i + 1} 行: ${errorMsg}`);
        continue;
      }

      newStudents.push({ classId, studentNo: parsed.data.studentNo, name: parsed.data.name });
    }

    // 使用事务：创建学生 + 为所有已有作业创建 records
    const result = await prisma.$transaction(async (tx) => {
      const existingStudents = await tx.student.findMany({
        where: { classId },
        select: { studentNo: true },
      });

      const existingNos = new Set(existingStudents.map((s) => s.studentNo));
      const toCreate = newStudents.filter((s) => !existingNos.has(s.studentNo));

      // 获取该班级所有作业
      const assignments = await tx.assignment.findMany({
        where: { classId },
        select: { id: true },
      });

      // 逐个创建学生（因为 createMany 不返回 ID）
      let imported = 0;
      for (const studentData of toCreate) {
        const student = await tx.student.create({
          data: studentData,
        });
        imported++;

        // 为新学生创建所有作业的记录
        if (assignments.length > 0) {
          await tx.assignmentRecord.createMany({
            data: assignments.map((a) => ({
              assignmentId: a.id,
              studentId: student.id,
              classId,
              teacherId,
              status: "not_revised",
            })),
          });
        }
      }

      return {
        imported,
        skipped: newStudents.length - imported,
      };
    });

    const response: {
      success: true;
      imported: number;
      skipped: number;
      errors?: string[];
    } = {
      success: true,
      imported: result.imported,
      skipped: result.skipped,
    };

    if (errors.length > 0) {
      response.errors = errors;
    }

    return NextResponse.json(response);
  } catch (error) {
    console.error("Import students error:", error);
    return NextResponse.json({ error: "导入学生失败" }, { status: 500 });
  }
}
