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

    const { searchParams } = new URL(request.url);
    const startDateStr = searchParams.get("startDate");
    const endDateStr = searchParams.get("endDate");

    if (!startDateStr || !endDateStr) {
      return NextResponse.json(
        { error: "请提供开始日期和结束日期" },
        { status: 400 }
      );
    }

    // 验证日期格式
    if (!isValidDateString(startDateStr) || !isValidDateString(endDateStr)) {
      return NextResponse.json(
        { error: "日期格式无效" },
        { status: 400 }
      );
    }

    // 使用 UTC 日期范围
    const { start } = getDateRangeUTC(startDateStr);
    const { end } = getDateRangeUTC(endDateStr);

    if (!validateDateRange(start, end)) {
      return NextResponse.json(
        { error: "开始日期不能晚于结束日期" },
        { status: 400 }
      );
    }

    const assignments = await prisma.assignment.findMany({
      where: {
        classId,
        assignedDate: {
          gte: start,
          lte: end,
        },
      },
      select: {
        id: true,
        title: true,
        assignedDate: true,
      },
      orderBy: {
        assignedDate: "asc",
      },
    });

    const students = await prisma.student.findMany({
      where: { classId },
      select: {
        id: true,
        studentNo: true,
        name: true,
      },
      orderBy: {
        studentNo: "asc",
      },
    });

    const assignmentIds = assignments.map((a) => a.id);
    const records = await prisma.assignmentRecord.findMany({
      where: {
        classId,
        assignmentId: { in: assignmentIds },
      },
      select: {
        assignmentId: true,
        studentId: true,
        status: true,
      },
    });

    const recordMap = new Map<string, string>();
    for (const r of records) {
      recordMap.set(`${r.studentId}_${r.assignmentId}`, r.status);
    }

    const matrix = students.map((student) => {
      const statuses: Record<string, string> = {};
      for (const a of assignments) {
        const key = `a_${a.id}`;
        const status = recordMap.get(`${student.id}_${a.id}`);
        // 区分：无记录用 "no_record"，有记录用实际状态
        statuses[key] = status || "no_record";
      }
      return {
        student,
        statuses,
      };
    });

    return NextResponse.json({ assignments, matrix });
  } catch (error) {
    console.error("Get range report error:", error);
    return NextResponse.json({ error: "获取时间段统计失败" }, { status: 500 });
  }
}