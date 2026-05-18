import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionTeacherId } from "@/lib/auth";
import { getDateRangeUTC, validateDateRange, isValidDateString } from "@/lib/date-utils";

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

    const { searchParams } = new URL(request.url);
    const startDateStr = searchParams.get("startDate");
    const endDateStr = searchParams.get("endDate");
    const status = searchParams.get("status") || undefined;

    const dateFilter: { gte?: Date; lte?: Date } = {};

    if (startDateStr) {
      if (!isValidDateString(startDateStr)) {
        return NextResponse.json(
          { error: "开始日期格式无效" },
          { status: 400 }
        );
      }
      const { start } = getDateRangeUTC(startDateStr);
      dateFilter.gte = start;
    }

    if (endDateStr) {
      if (!isValidDateString(endDateStr)) {
        return NextResponse.json(
          { error: "结束日期格式无效" },
          { status: 400 }
        );
      }
      const { end } = getDateRangeUTC(endDateStr);
      dateFilter.lte = end;
    }

    if (dateFilter.gte && dateFilter.lte && !validateDateRange(dateFilter.gte, dateFilter.lte)) {
      return NextResponse.json(
        { error: "开始日期不能晚于结束日期" },
        { status: 400 }
      );
    }

    const records = await prisma.assignmentRecord.findMany({
      where: {
        studentId,
        classId,
        ...(status ? { status } : {}),
        ...(Object.keys(dateFilter).length > 0
          ? {
              assignment: {
                assignedDate: dateFilter,
              },
            }
          : {}),
      },
      include: {
        assignment: {
          select: {
            title: true,
            assignedDate: true,
          },
        },
      },
      orderBy: {
        assignment: {
          assignedDate: "desc",
        },
      },
    });

    const total = records.length;
    const correct = records.filter((r) => r.status === "correct").length;
    const revised = records.filter((r) => r.status === "revised").length;
    const notRevised = records.filter((r) => r.status === "not_revised").length;
    const correctRate = total > 0 ? Math.round((correct / total) * 100) : 0;

    return NextResponse.json({
      student: {
        id: student.id,
        studentNo: student.studentNo,
        name: student.name,
      },
      records,
      stats: {
        total,
        correct,
        revised,
        notRevised,
        correctRate,
      },
    });
  } catch (error) {
    console.error("Get student report error:", error);
    return NextResponse.json({ error: "获取学生统计失败" }, { status: 500 });
  }
}
