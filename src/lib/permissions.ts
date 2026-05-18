import { prisma } from "./prisma";

export async function getAndVerifyClass(
  classId: number,
  teacherId: number
) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });

  if (!classData || classData.teacherId !== teacherId) {
    return null;
  }

  return classData;
}

export async function getAndVerifyAssignment(
  assignmentId: number,
  classId: number
) {
  const assignment = await prisma.assignment.findUnique({
    where: { id: assignmentId },
  });

  if (!assignment || assignment.classId !== classId) {
    return null;
  }

  return assignment;
}

export async function getAndVerifyStudent(
  studentId: number,
  classId: number
) {
  const student = await prisma.student.findUnique({
    where: { id: studentId },
  });

  if (!student || student.classId !== classId) {
    return null;
  }

  return student;
}

export async function getAndVerifyRecord(
  recordId: number,
  assignmentId: number,
  classId: number
) {
  const record = await prisma.assignmentRecord.findUnique({
    where: { id: recordId },
  });

  if (!record || record.assignmentId !== assignmentId || record.classId !== classId) {
    return null;
  }

  return record;
}
