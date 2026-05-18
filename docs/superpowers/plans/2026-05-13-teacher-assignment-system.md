# 教师作业管理系统 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 构建一个教师专用的作业管理系统，支持班级管理、学生管理、作业创建与状态跟踪、多维度统计报表。

**Architecture:** Next.js 14 App Router 全栈应用。后端使用 Next.js API Routes + Prisma ORM + SQLite。前端使用 React Server/Client Components + Tailwind CSS。认证基于 Cookie Session（自建 session 表）。

**Tech Stack:** Next.js 14, React 18, TypeScript, Tailwind CSS, Prisma (SQLite), bcrypt, zod, date-fns, lucide-react

---

## Current State

以下文件已存在且无需修改：
- `prisma/schema.prisma` — 6 张表完整模型
- `src/lib/prisma.ts` — Prisma Client 单例
- `src/lib/auth.ts` — Session 管理、密码加密
- `src/lib/validations.ts` — zod 校验规则
- `src/lib/utils.ts` — 日期格式化、状态映射
- `src/middleware.ts` — 路由保护
- `src/app/api/auth/*` — 注册/登录/退出/当前用户 API
- `src/app/api/classes/route.ts` — 班级列表/创建 API
- `src/app/api/classes/[classId]/route.ts` — 班级详情/修改/删除 API
- `src/app/login/page.tsx` — 登录页
- `src/app/register/page.tsx` — 注册页
- `src/app/page.tsx` — 首页重定向
- `src/components/toast.tsx` — Toast 通知
- `src/components/confirm-dialog.tsx` — 确认对话框
- `src/components/header.tsx` — 顶部导航栏

---

## File Structure (Remaining)

### Dashboard
- `src/app/dashboard/page.tsx` — 教师后台首页，班级列表、创建/编辑/删除班级

### Class Detail
- `src/app/classes/[classId]/page.tsx` — 班级详情页，展示学生/作业/统计入口

### Student Management
- `src/app/api/classes/[classId]/students/route.ts` — 学生列表/添加 API
- `src/app/api/classes/[classId]/students/import/route.ts` — 批量导入 API
- `src/app/api/classes/[classId]/students/[studentId]/route.ts` — 学生修改/删除 API
- `src/app/api/classes/[classId]/students/[studentId]/report/route.ts` — 单个学生报表 API
- `src/app/classes/[classId]/students/page.tsx` — 学生管理页面

### Assignment Management
- `src/app/api/classes/[classId]/assignments/route.ts` — 作业列表/创建 API（创建时自动为所有学生生成 records）
- `src/app/api/classes/[classId]/assignments/[assignmentId]/route.ts` — 作业详情/修改/删除 API
- `src/app/api/classes/[classId]/assignments/[assignmentId]/records/route.ts` — 作业记录列表 API
- `src/app/api/classes/[classId]/assignments/[assignmentId]/records/[recordId]/route.ts` — 记录状态更新 API
- `src/app/api/classes/[classId]/assignments/[assignmentId]/report/route.ts` — 作业完成情况报表 API
- `src/app/classes/[classId]/assignments/page.tsx` — 作业列表页面
- `src/app/classes/[classId]/assignments/[assignmentId]/page.tsx` — 作业详情页（学生状态面板）

### Reports
- `src/app/api/classes/[classId]/reports/range/route.ts` — 时间段矩阵报表 API
- `src/app/classes/[classId]/assignments/[assignmentId]/report/page.tsx` — 作业统计页
- `src/app/classes/[classId]/reports/range/page.tsx` — 时间段统计页（矩阵 + CSV 导出）
- `src/app/classes/[classId]/students/[studentId]/report/page.tsx` — 单个学生统计页

---

## Task 1: Dashboard Page

**Files:**
- Create: `src/app/dashboard/page.tsx`

- [ ] **Step 1: Create Dashboard page**

Create `src/app/dashboard/page.tsx`:

```tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Header from "@/components/header";
import ConfirmDialog from "@/components/confirm-dialog";
import { ToastProvider, useToast } from "@/components/toast";
import { formatDate } from "@/lib/utils";
import { Plus, Users, BookOpen, Edit, Trash2, FolderOpen } from "lucide-react";

interface ClassItem {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  updatedAt: string;
  _count: { students: number; assignments: number };
}

interface TeacherInfo {
  id: number;
  username: string;
  displayName: string;
}

export default function DashboardPage() {
  return (
    <ToastProvider>
      <DashboardContent />
    </ToastProvider>
  );
}

function DashboardContent() {
  const router = useRouter();
  const { toast } = useToast();
  const [teacher, setTeacher] = useState<TeacherInfo | null>(null);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [createName, setCreateName] = useState("");
  const [createDesc, setCreateDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const [showEdit, setShowEdit] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null);
  const [editName, setEditName] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editing, setEditing] = useState(false);

  const [showDelete, setShowDelete] = useState(false);
  const [deletingClass, setDeletingClass] = useState<ClassItem | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchClasses = useCallback(async () => {
    try {
      const res = await fetch("/api/classes");
      if (res.ok) {
        const data = await res.json();
        setClasses(data);
      }
    } catch {
      toast("获取班级列表失败", "error");
    }
  }, [toast]);

  useEffect(() => {
    async function init() {
      try {
        const res = await fetch("/api/auth/me");
        if (res.ok) {
          const data = await res.json();
          setTeacher(data);
        } else {
          router.push("/login");
          return;
        }
        await fetchClasses();
      } catch {
        toast("初始化失败", "error");
      } finally {
        setLoading(false);
      }
    }
    init();
  }, [router, fetchClasses, toast]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!createName.trim()) return;
    setCreating(true);
    try {
      const res = await fetch("/api/classes", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: createName, description: createDesc }),
      });
      if (res.ok) {
        toast("创建成功");
        setShowCreate(false);
        setCreateName("");
        setCreateDesc("");
        await fetchClasses();
      } else {
        const data = await res.json();
        toast(data.error || "创建失败", "error");
      }
    } catch {
      toast("创建失败", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingClass || !editName.trim()) return;
    setEditing(true);
    try {
      const res = await fetch(`/api/classes/${editingClass.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: editName, description: editDesc }),
      });
      if (res.ok) {
        toast("修改成功");
        setShowEdit(false);
        await fetchClasses();
      } else {
        const data = await res.json();
        toast(data.error || "修改失败", "error");
      }
    } catch {
      toast("修改失败", "error");
    } finally {
      setEditing(false);
    }
  }

  async function handleDelete() {
    if (!deletingClass) return;
    setDeleting(true);
    try {
      const res = await fetch(`/api/classes/${deletingClass.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        toast("删除成功");
        setShowDelete(false);
        await fetchClasses();
      } else {
        const data = await res.json();
        toast(data.error || "删除失败", "error");
      }
    } catch {
      toast("删除失败", "error");
    } finally {
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header teacherName={teacher?.displayName || ""} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-semibold text-gray-900">我的班级</h2>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <Plus size={18} />
            创建班级
          </button>
        </div>

        {classes.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-gray-200">
            <FolderOpen className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500">暂无班级，点击上方按钮创建</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition cursor-pointer"
                onClick={() => router.push(`/classes/${cls.id}`)}
              >
                <div className="flex items-start justify-between mb-4">
                  <h3 className="text-lg font-semibold text-gray-900">{cls.name}</h3>
                  <div className="flex gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingClass(cls);
                        setEditName(cls.name);
                        setEditDesc(cls.description || "");
                        setShowEdit(true);
                      }}
                      className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                    >
                      <Edit size={16} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeletingClass(cls);
                        setShowDelete(true);
                      }}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                    >
                      <Trash2 size={16} />
                    </button>
                  </div>
                </div>
                {cls.description && (
                  <p className="text-sm text-gray-500 mb-4 line-clamp-2">{cls.description}</p>
                )}
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <div className="flex items-center gap-1">
                    <Users size={16} />
                    <span>{cls._count.students} 名学生</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <BookOpen size={16} />
                    <span>{cls._count.assignments} 项作业</span>
                  </div>
                </div>
                <p className="mt-3 text-xs text-gray-400">
                  创建于 {formatDate(cls.createdAt)}
                </p>
              </div>
            ))}
          </div>
        )}
      </main>

      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">创建班级</h3>
            <form onSubmit={handleCreate} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">班级名称</label>
                <input
                  type="text"
                  value={createName}
                  onChange={(e) => setCreateName(e.target.value)}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">班级描述（可选）</label>
                <textarea
                  value={createDesc}
                  onChange={(e) => setCreateDesc(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {creating ? "创建中..." : "创建"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {showEdit && editingClass && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">编辑班级</h3>
            <form onSubmit={handleEdit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">班级名称</label>
                <input
                  type="text"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  required
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">班级描述（可选）</label>
                <textarea
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  rows={3}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                />
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowEdit(false)}
                  className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={editing}
                  className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50"
                >
                  {editing ? "保存中..." : "保存"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={showDelete}
        title="删除班级"
        message={`确定要删除班级「${deletingClass?.name}」吗？该班级下的所有学生、作业和记录将被一并删除，此操作不可恢复。`}
        onConfirm={handleDelete}
        onCancel={() => setShowDelete(false)}
        loading={deleting}
      />
    </div>
  );
}
```

- [ ] **Step 2: Test Dashboard page**

Run: `npm run dev`
Open: `http://localhost:3000`

Test steps:
1. Register a new teacher account
2. Verify redirect to /dashboard
3. Create a class named "三年级一班"
4. Verify class card appears with 0 students, 0 assignments
5. Edit the class name
6. Verify the name updates
7. Delete the class
8. Verify the class disappears

---

## Task 2: Student Management APIs

**Files:**
- Create: `src/app/api/classes/[classId]/students/route.ts`
- Create: `src/app/api/classes/[classId]/students/import/route.ts`
- Create: `src/app/api/classes/[classId]/students/[studentId]/route.ts`

- [ ] **Step 1: Create student list/add API**

Create `src/app/api/classes/[classId]/students/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { studentSchema } from "@/lib/validations";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    if (!(await verifyClassOwnership(classId, teacherId))) {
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
    if (!(await verifyClassOwnership(classId, teacherId))) {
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

    const existing = await prisma.student.findUnique({
      where: {
        classId_studentNo: {
          classId,
          studentNo: parsed.data.studentNo,
        },
      },
    });

    if (existing) {
      return NextResponse.json(
        { error: "该学号在班级中已存在" },
        { status: 409 }
      );
    }

    const student = await prisma.student.create({
      data: {
        classId,
        studentNo: parsed.data.studentNo,
        name: parsed.data.name,
      },
    });

    return NextResponse.json(student, { status: 201 });
  } catch (error) {
    console.error("Create student error:", error);
    return NextResponse.json({ error: "添加学生失败" }, { status: 500 });
  }
}
```

- [ ] **Step 2: Create student import API**

Create `src/app/api/classes/[classId]/students/import/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const { text } = await request.json();
    if (!text || typeof text !== "string") {
      return NextResponse.json({ error: "请输入导入内容" }, { status: 400 });
    }

    const lines = text.trim().split("\n").filter((line) => line.trim());
    const students: { studentNo: string; name: string }[] = [];
    const errors: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      const parts = line.split(/\s+/);
      if (parts.length < 2) {
        errors.push(`第 ${i + 1} 行格式错误: ${line}`);
        continue;
      }
      const studentNo = parts[0];
      const name = parts.slice(1).join(" ");
      if (!studentNo || !name) {
        errors.push(`第 ${i + 1} 行数据不完整: ${line}`);
        continue;
      }
      students.push({ studentNo, name });
    }

    if (students.length === 0) {
      return NextResponse.json(
        { error: "未能解析出有效学生数据", details: errors },
        { status: 400 }
      );
    }

    const existingNos = await prisma.student.findMany({
      where: { classId },
      select: { studentNo: true },
    });
    const existingSet = new Set(existingNos.map((s) => s.studentNo));

    const duplicates = students.filter((s) => existingSet.has(s.studentNo));
    const newStudents = students.filter((s) => !existingSet.has(s.studentNo));

    if (newStudents.length > 0) {
      await prisma.student.createMany({
        data: newStudents.map((s) => ({
          classId,
          studentNo: s.studentNo,
          name: s.name,
        })),
        skipDuplicates: true,
      });
    }

    return NextResponse.json({
      success: true,
      imported: newStudents.length,
      skipped: duplicates.length,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("Import students error:", error);
    return NextResponse.json({ error: "导入失败" }, { status: 500 });
  }
}
```

- [ ] **Step 3: Create student update/delete API**

Create `src/app/api/classes/[classId]/students/[studentId]/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { studentSchema } from "@/lib/validations";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    const studentId = parseInt(params.studentId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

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

    if (parsed.data.studentNo !== student.studentNo) {
      const existing = await prisma.student.findUnique({
        where: {
          classId_studentNo: {
            classId,
            studentNo: parsed.data.studentNo,
          },
        },
      });
      if (existing) {
        return NextResponse.json(
          { error: "该学号在班级中已存在" },
          { status: 409 }
        );
      }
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
    const studentId = parseInt(params.studentId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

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
```

- [ ] **Step 4: Test student APIs**

Run: `npm run dev`
Use curl or browser devtools:

```bash
curl -X POST http://localhost:3000/api/classes/1/students \
  -H "Content-Type: application/json" \
  -d '{"studentNo":"001","name":"张三"}'

curl "http://localhost:3000/api/classes/1/students"

curl -X POST http://localhost:3000/api/classes/1/students/import \
  -H "Content-Type: application/json" \
  -d '{"text":"002 李四\n003 王五"}'

curl -X PATCH http://localhost:3000/api/classes/1/students/1 \
  -H "Content-Type: application/json" \
  -d '{"studentNo":"001","name":"张三丰"}'

curl -X DELETE http://localhost:3000/api/classes/1/students/1
```

---

## Task 3: Assignment Management APIs

**Files:**
- Create: `src/app/api/classes/[classId]/assignments/route.ts`
- Create: `src/app/api/classes/[classId]/assignments/[assignmentId]/route.ts`
- Create: `src/app/api/classes/[classId]/assignments/[assignmentId]/records/route.ts`
- Create: `src/app/api/classes/[classId]/assignments/[assignmentId]/records/[recordId]/route.ts`

- [ ] **Step 1: Create assignment list/create API**

Create `src/app/api/classes/[classId]/assignments/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assignmentSchema } from "@/lib/validations";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const assignments = await prisma.assignment.findMany({
      where: { classId, teacherId },
      include: {
        _count: { select: { records: true } },
      },
      orderBy: { assignedDate: "desc" },
    });

    return NextResponse.json(assignments);
  } catch (error) {
    console.error("Get assignments error:", error);
    return NextResponse.json({ error: "获取作业列表失败" }, { status: 500 });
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
    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const body = await request.json();
    const parsed = assignmentSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "输入数据无效", details: parsed.error.flatten().fieldErrors },
        { status: 400 }
      );
    }

    const students = await prisma.student.findMany({
      where: { classId },
    });

    const assignment = await prisma.$transaction(async (tx) => {
      const assignment = await tx.assignment.create({
        data: {
          classId,
          teacherId,
          title: parsed.data.title,
          description: parsed.data.description || null,
          assignedDate: new Date(parsed.data.assignedDate),
          dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
        },
      });

      if (students.length > 0) {
        await tx.assignmentRecord.createMany({
          data: students.map((s) => ({
            assignmentId: assignment.id,
            studentId: s.id,
            classId,
            teacherId,
            status: "not_revised",
          })),
        });
      }

      return assignment;
    });

    return NextResponse.json(assignment, { status: 201 });
  } catch (error) {
    console.error("Create assignment error:", error);
    return NextResponse.json({ error: "创建作业失败" }, { status: 500 });
  }
}
```

- [ ] **Step 2: Create assignment detail/update/delete API**

Create `src/app/api/classes/[classId]/assignments/[assignmentId]/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { assignmentSchema } from "@/lib/validations";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    const assignmentId = parseInt(params.assignmentId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!assignment || assignment.classId !== classId) {
      return NextResponse.json({ error: "作业不存在" }, { status: 404 });
    }

    return NextResponse.json(assignment);
  } catch (error) {
    console.error("Get assignment error:", error);
    return NextResponse.json({ error: "获取作业详情失败" }, { status: 500 });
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
    const assignmentId = parseInt(params.assignmentId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!assignment || assignment.classId !== classId) {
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

    const updated = await prisma.assignment.update({
      where: { id: assignmentId },
      data: {
        title: parsed.data.title,
        description: parsed.data.description || null,
        assignedDate: new Date(parsed.data.assignedDate),
        dueDate: parsed.data.dueDate ? new Date(parsed.data.dueDate) : null,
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
    const assignmentId = parseInt(params.assignmentId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!assignment || assignment.classId !== classId) {
      return NextResponse.json({ error: "作业不存在" }, { status: 404 });
    }

    await prisma.assignment.delete({ where: { id: assignmentId } });

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Delete assignment error:", error);
    return NextResponse.json({ error: "删除作业失败" }, { status: 500 });
  }
}
```

- [ ] **Step 3: Create assignment records list API**

Create `src/app/api/classes/[classId]/assignments/[assignmentId]/records/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    const assignmentId = parseInt(params.assignmentId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!assignment || assignment.classId !== classId) {
      return NextResponse.json({ error: "作业不存在" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");

    const records = await prisma.assignmentRecord.findMany({
      where: {
        assignmentId,
        classId,
        teacherId,
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      include: {
        student: {
          select: { id: true, studentNo: true, name: true },
        },
      },
      orderBy: { student: { studentNo: "asc" } },
    });

    return NextResponse.json(records);
  } catch (error) {
    console.error("Get records error:", error);
    return NextResponse.json({ error: "获取记录失败" }, { status: 500 });
  }
}
```

- [ ] **Step 4: Create record status update API**

Create `src/app/api/classes/[classId]/assignments/[assignmentId]/records/[recordId]/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { recordUpdateSchema } from "@/lib/validations";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    const assignmentId = parseInt(params.assignmentId);
    const recordId = parseInt(params.recordId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const record = await prisma.assignmentRecord.findUnique({
      where: { id: recordId },
    });

    if (!record || record.classId !== classId || record.assignmentId !== assignmentId) {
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

    const updated = await prisma.assignmentRecord.update({
      where: { id: recordId },
      data: {
        status: parsed.data.status,
        note: parsed.data.note || null,
        checkedAt: new Date(),
      },
    });

    return NextResponse.json(updated);
  } catch (error) {
    console.error("Update record error:", error);
    return NextResponse.json({ error: "更新记录失败" }, { status: 500 });
  }
}
```

---

## Task 4: Report APIs

**Files:**
- Create: `src/app/api/classes/[classId]/assignments/[assignmentId]/report/route.ts`
- Create: `src/app/api/classes/[classId]/reports/range/route.ts`
- Create: `src/app/api/classes/[classId]/students/[studentId]/report/route.ts`

- [ ] **Step 1: Create assignment report API**

Create `src/app/api/classes/[classId]/assignments/[assignmentId]/report/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    const assignmentId = parseInt(params.assignmentId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const assignment = await prisma.assignment.findUnique({
      where: { id: assignmentId },
    });

    if (!assignment || assignment.classId !== classId) {
      return NextResponse.json({ error: "作业不存在" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const statusFilter = searchParams.get("status");

    const records = await prisma.assignmentRecord.findMany({
      where: {
        assignmentId,
        classId,
        teacherId,
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      include: {
        student: {
          select: { id: true, studentNo: true, name: true },
        },
      },
      orderBy: { student: { studentNo: "asc" } },
    });

    const stats = {
      total: records.length,
      correct: records.filter((r) => r.status === "correct").length,
      revised: records.filter((r) => r.status === "revised").length,
      notRevised: records.filter((r) => r.status === "not_revised").length,
    };

    return NextResponse.json({ assignment, records, stats });
  } catch (error) {
    console.error("Get assignment report error:", error);
    return NextResponse.json({ error: "获取报表失败" }, { status: 500 });
  }
}
```

- [ ] **Step 2: Create range report API**

Create `src/app/api/classes/[classId]/reports/range/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");

    if (!startDate || !endDate) {
      return NextResponse.json(
        { error: "请提供开始日期和结束日期" },
        { status: 400 }
      );
    }

    const assignments = await prisma.assignment.findMany({
      where: {
        classId,
        teacherId,
        assignedDate: {
          gte: new Date(startDate),
          lte: new Date(endDate + "T23:59:59.999Z"),
        },
      },
      orderBy: { assignedDate: "asc" },
    });

    const students = await prisma.student.findMany({
      where: { classId },
      orderBy: { studentNo: "asc" },
    });

    const assignmentIds = assignments.map((a) => a.id);

    const records = await prisma.assignmentRecord.findMany({
      where: {
        assignmentId: { in: assignmentIds },
        classId,
        teacherId,
      },
      include: {
        student: {
          select: { id: true, studentNo: true, name: true },
        },
      },
    });

    const matrix = students.map((student) => {
      const row: Record<string, string> = {};
      assignments.forEach((assignment) => {
        const record = records.find(
          (r) => r.studentId === student.id && r.assignmentId === assignment.id
        );
        row[`a_${assignment.id}`] = record ? record.status : "not_revised";
      });
      return {
        student,
        statuses: row,
      };
    });

    return NextResponse.json({ assignments, students, matrix });
  } catch (error) {
    console.error("Get range report error:", error);
    return NextResponse.json({ error: "获取报表失败" }, { status: 500 });
  }
}
```

- [ ] **Step 3: Create student report API**

Create `src/app/api/classes/[classId]/students/[studentId]/report/route.ts`:

```ts
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getSessionTeacherId } from "@/lib/auth";

async function verifyClassOwnership(classId: number, teacherId: number) {
  const classData = await prisma.class.findUnique({
    where: { id: classId },
  });
  return classData && classData.teacherId === teacherId;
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
    const studentId = parseInt(params.studentId);

    if (!(await verifyClassOwnership(classId, teacherId))) {
      return NextResponse.json({ error: "班级不存在" }, { status: 404 });
    }

    const student = await prisma.student.findUnique({
      where: { id: studentId },
    });

    if (!student || student.classId !== classId) {
      return NextResponse.json({ error: "学生不存在" }, { status: 404 });
    }

    const { searchParams } = new URL(request.url);
    const startDate = searchParams.get("startDate");
    const endDate = searchParams.get("endDate");
    const statusFilter = searchParams.get("status");

    const dateFilter: any = {};
    if (startDate) dateFilter.gte = new Date(startDate);
    if (endDate) dateFilter.lte = new Date(endDate + "T23:59:59.999Z");

    const records = await prisma.assignmentRecord.findMany({
      where: {
        studentId,
        classId,
        teacherId,
        ...(Object.keys(dateFilter).length > 0
          ? { assignment: { assignedDate: dateFilter } }
          : {}),
        ...(statusFilter ? { status: statusFilter } : {}),
      },
      include: {
        assignment: {
          select: { id: true, title: true, assignedDate: true },
        },
      },
      orderBy: { assignment: { assignedDate: "desc" } },
    });

    const total = records.length;
    const correct = records.filter((r) => r.status === "correct").length;
    const revised = records.filter((r) => r.status === "revised").length;
    const notRevised = records.filter((r) => r.status === "not_revised").length;

    return NextResponse.json({
      student,
      records,
      stats: {
        total,
        correct,
        revised,
        notRevised,
        correctRate: total > 0 ? Math.round((correct / total) * 100) : 0,
      },
    });
  } catch (error) {
    console.error("Get student report error:", error);
    return NextResponse.json({ error: "获取报表失败" }, { status: 500 });
  }
}
```

---

## Task 5: Class Detail Page

**Files:**
- Create: `src/app/classes/[classId]/page.tsx`

- [ ] **Step 1: Create class detail page**

Create `src/app/classes/[classId]/page.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Header from "@/components/header";
import { ToastProvider, useToast } from "@/components/toast";
import { formatDate } from "@/lib/utils";
import {
  Users,
  BookOpen,
  BarChart3,
  ChevronRight,
  Calendar,
} from "lucide-react";

interface ClassDetail {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  studentsCount: number;
  assignmentsCount: number;
}

interface AssignmentItem {
  id: number;
  title: string;
  assignedDate: string;
  dueDate: string | null;
}

export default function ClassDetailPage() {
  return (
    <ToastProvider>
      <ClassDetailContent />
    </ToastProvider>
  );
}

function ClassDetailContent() {
  const router = useRouter();
  const params = useParams();
  const classId = parseInt(params.classId as string);
  const { toast } = useToast();

  const [cls, setCls] = useState<ClassDetail | null>(null);
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const [classRes, assignmentsRes] = await Promise.all([
          fetch(`/api/classes/${classId}`),
          fetch(`/api/classes/${classId}/assignments`),
        ]);

        if (classRes.ok) {
          setCls(await classRes.json());
        } else if (classRes.status === 404) {
          router.push("/dashboard");
          return;
        }

        if (assignmentsRes.ok) {
          setAssignments(await assignmentsRes.json());
        }
      } catch {
        toast("获取数据失败", "error");
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [classId, router, toast]);

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  if (!cls) return null;

  return (
    <div className="min-h-screen bg-gray-50">
      <Header teacherName="" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <button
            onClick={() => router.push("/dashboard")}
            className="text-sm text-gray-500 hover:text-blue-600 mb-2"
          >
            ← 返回班级列表
          </button>
          <h1 className="text-2xl font-bold text-gray-900">{cls.name}</h1>
          {cls.description && (
            <p className="text-gray-500 mt-1">{cls.description}</p>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-8">
          <div
            className="bg-white rounded-xl border border-gray-200 p-6 cursor-pointer hover:shadow-md transition"
            onClick={() => router.push(`/classes/${classId}/students`)}
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">学生名单</p>
                <p className="text-2xl font-bold text-gray-900">
                  {cls.studentsCount} 人
                </p>
              </div>
              <Users className="text-blue-600" size={32} />
            </div>
            <div className="mt-4 flex items-center text-sm text-blue-600">
              管理学生 <ChevronRight size={16} />
            </div>
          </div>

          <div
            className="bg-white rounded-xl border border-gray-200 p-6 cursor-pointer hover:shadow-md transition"
            onClick={() =>
              router.push(`/classes/${classId}/assignments`)
            }
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">作业任务</p>
                <p className="text-2xl font-bold text-gray-900">
                  {cls.assignmentsCount} 项
                </p>
              </div>
              <BookOpen className="text-green-600" size={32} />
            </div>
            <div className="mt-4 flex items-center text-sm text-green-600">
              管理作业 <ChevronRight size={16} />
            </div>
          </div>

          <div
            className="bg-white rounded-xl border border-gray-200 p-6 cursor-pointer hover:shadow-md transition"
            onClick={() =>
              router.push(`/classes/${classId}/reports/range`)
            }
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-gray-500 mb-1">统计报表</p>
                <p className="text-2xl font-bold text-gray-900">查看</p>
              </div>
              <BarChart3 className="text-purple-600" size={32} />
            </div>
            <div className="mt-4 flex items-center text-sm text-purple-600">
              查看报表 <ChevronRight size={16} />
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <h2 className="text-lg font-semibold mb-4">最近作业</h2>
          {assignments.length === 0 ? (
            <p className="text-gray-500 text-center py-8">暂无作业</p>
          ) : (
            <div className="space-y-3">
              {assignments.slice(0, 5).map((a) => (
                <div
                  key={a.id}
                  className="flex items-center justify-between p-4 bg-gray-50 rounded-lg hover:bg-gray-100 cursor-pointer transition"
                  onClick={() =>
                    router.push(`/classes/${classId}/assignments/${a.id}`)
                  }
                >
                  <div>
                    <p className="font-medium text-gray-900">{a.title}</p>
                    <div className="flex items-center gap-4 mt-1 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <Calendar size={14} />
                        布置于 {formatDate(a.assignedDate)}
                      </span>
                      {a.dueDate && (
                        <span>截止 {formatDate(a.dueDate)}</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={18} className="text-gray-400" />
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}
```

---

## Task 6: Student Management Page

**Files:**
- Create: `src/app/classes/[classId]/students/page.tsx`

- [ ] **Step 1: Create student management page**

Create `src/app/classes/[classId]/students/page.tsx`:

```tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import Header from "@/components/header";
import ConfirmDialog from "@/components/confirm-dialog";
import { ToastProvider, useToast } from "@/components/toast";
import { Plus, Upload, Edit, Trash2, ChevronLeft, User } from "lucide-react";

interface Student {
  id: number;
  studentNo: string;
  name: string;
}

export default function StudentsPage() {
  return (
    <ToastProvider>
      <StudentsContent />
    </ToastProvider>
  );
}

function StudentsContent() {
  const router = useRouter();
  const params = useParams();
  const classId = parseInt(params.classId as string);
  const { toast } = useToast();

  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  const [showAdd, setShowAdd] = useState(false);
  const [addNo, setAddNo] = useState("");
  const [addName, setAddName] = useState("");
  const [adding, setAdding] = useState(false);

  const [showImport, setShowImport] = useState(false);
  const [importText, setImportText] = useState("");
  const [importing, setImporting] = useState(false);

  const [showEdit, setShowEdit] = useState(false);
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [editNo, setEditNo] = useState("");
  const [editName, setEditName] = useState("");
  const [editing, setEditing] = useState(false);

  const [showDelete, setShowDelete] = useState(false);
  const [deletingStudent, setDeletingStudent] = useState<Student | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchStudents = useCallback(async () => {
    try {
      const res = await fetch(`/api/classes/${classId}/students`);
      if (res.ok) setStudents(await res.json());
    } catch {
      toast("获取学生列表失败", "error");
    }
  }, [classId, toast]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await fetchStudents();
      setLoading(false);
    }
    init();
  }, [fetchStudents]);

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    setAdding(true);
    try {
      const res = await fetch(`/api/classes/${classId}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentNo: addNo, name: addName }),
      });
      if (res.ok) {
        toast("添加成功");
        setShowAdd(false);
        setAddNo("");
        setAddName("");
        await fetchStudents();
      } else {
        const data = await res.json();
        toast(data.error || "添加失败", "error");
      }
    } catch {
      toast("添加失败", "error");
    } finally {
      setAdding(false);
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    setImporting(true);
    try {
      const res = await fetch(`/api/classes/${classId}/students/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: importText }),
      });
      const data = await res.json();
      if (res.ok) {
        toast(`导入成功 ${data.imported} 人${data.skipped ? `，跳过 ${data.skipped} 人` : ""}`);
        setShowImport(false);
        setImportText("");
        await fetchStudents();
      } else {
        toast(data.error || "导入失败", "error");
      }
    } catch {
      toast("导入失败", "error");
    } finally {
      setImporting(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent) return;
    setEditing(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/students/${editingStudent.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ studentNo: editNo, name: editName }),
        }
      );
      if (res.ok) {
        toast("修改成功");
        setShowEdit(false);
        await fetchStudents();
      } else {
        const data = await res.json();
        toast(data.error || "修改失败", "error");
      }
    } catch {
      toast("修改失败", "error");
    } finally {
      setEditing(false);
    }
  }

  async function handleDelete() {
    if (!deletingStudent) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/students/${deletingStudent.id}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        toast("删除成功");
        setShowDelete(false);
        await fetchStudents();
      } else {
        toast("删除失败", "error");
      }
    } catch {
      toast("删除失败", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header teacherName="" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <button
              onClick={() => router.push(`/classes/${classId}`)}
              className="text-sm text-gray-500 hover:text-blue-600 mb-2 flex items-center gap-1"
            >
              <ChevronLeft size={16} /> 返回班级
            </button>
            <h2 className="text-xl font-semibold text-gray-900">学生管理</h2>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => setShowImport(true)}
              className="flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
            >
              <Upload size={18} />
              批量导入
            </button>
            <button
              onClick={() => setShowAdd(true)}
              className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
            >
              <Plus size={18} />
              添加学生
            </button>
          </div>
        </div>

        {loading ? (
          <div className="text-center py-20 text-gray-500">加载中...</div>
        ) : students.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-gray-200">
            <User className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500">暂无学生，请添加或导入</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    学号
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    姓名
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {students.map((s) => (
                  <tr key={s.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {s.studentNo}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-900">
                      {s.name}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <button
                        onClick={() => {
                          setEditingStudent(s);
                          setEditNo(s.studentNo);
                          setEditName(s.name);
                          setShowEdit(true);
                        }}
                        className="text-blue-600 hover:text-blue-800 mr-3"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={() => {
                          setDeletingStudent(s);
                          setShowDelete(true);
                        }}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {showAdd && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
              <h3 className="text-lg font-semibold mb-4">添加学生</h3>
              <form onSubmit={handleAdd} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">学号</label>
                  <input
                    value={addNo}
                    onChange={(e) => setAddNo(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">姓名</label>
                  <input
                    value={addName}
                    onChange={(e) => setAddName(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowAdd(false)}
                    className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={adding}
                    className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg disabled:opacity-50"
                  >
                    {adding ? "添加中..." : "添加"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showImport && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
              <h3 className="text-lg font-semibold mb-4">批量导入学生</h3>
              <p className="text-sm text-gray-500 mb-3">
                每行一个学生，格式：学号 姓名
              </p>
              <form onSubmit={handleImport} className="space-y-4">
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  rows={8}
                  placeholder={`001 张三\n002 李四\n003 王五`}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none font-mono text-sm"
                />
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowImport(false)}
                    className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={importing}
                    className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg disabled:opacity-50"
                  >
                    {importing ? "导入中..." : "导入"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showEdit && editingStudent && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
              <h3 className="text-lg font-semibold mb-4">编辑学生</h3>
              <form onSubmit={handleEdit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">学号</label>
                  <input
                    value={editNo}
                    onChange={(e) => setEditNo(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">姓名</label>
                  <input
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowEdit(false)}
                    className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={editing}
                    className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg disabled:opacity-50"
                  >
                    {editing ? "保存中..." : "保存"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={showDelete}
          title="删除学生"
          message={`确定要删除学生「${deletingStudent?.name}（${deletingStudent?.studentNo}）」吗？该学生的所有作业记录也将被删除。`}
          onConfirm={handleDelete}
          onCancel={() => setShowDelete(false)}
          loading={deleting}
        />
      </main>
    </div>
  );
}
```

---

## Task 7: Assignment List & Create Page

**Files:**
- Create: `src/app/classes/[classId]/assignments/page.tsx`

- [ ] **Step 1: Create assignment list page**

Create `src/app/classes/[classId]/assignments/page.tsx`:

```tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import Header from "@/components/header";
import ConfirmDialog from "@/components/confirm-dialog";
import { ToastProvider, useToast } from "@/components/toast";
import { formatDate } from "@/lib/utils";
import { Plus, Edit, Trash2, ChevronLeft, BookOpen } from "lucide-react";

interface Assignment {
  id: number;
  title: string;
  description: string | null;
  assignedDate: string;
  dueDate: string | null;
  _count: { records: number };
}

export default function AssignmentsPage() {
  return (
    <ToastProvider>
      <AssignmentsContent />
    </ToastProvider>
  );
}

function AssignmentsContent() {
  const router = useRouter();
  const params = useParams();
  const classId = parseInt(params.classId as string);
  const { toast } = useToast();

  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  const [showCreate, setShowCreate] = useState(false);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [assignedDate, setAssignedDate] = useState("");
  const [dueDate, setDueDate] = useState("");
  const [creating, setCreating] = useState(false);

  const [showEdit, setShowEdit] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editDesc, setEditDesc] = useState("");
  const [editAssignedDate, setEditAssignedDate] = useState("");
  const [editDueDate, setEditDueDate] = useState("");
  const [editing, setEditing] = useState(false);

  const [showDelete, setShowDelete] = useState(false);
  const [deletingAssignment, setDeletingAssignment] = useState<Assignment | null>(null);
  const [deleting, setDeleting] = useState(false);

  const fetchAssignments = useCallback(async () => {
    try {
      const res = await fetch(`/api/classes/${classId}/assignments`);
      if (res.ok) setAssignments(await res.json());
    } catch {
      toast("获取作业列表失败", "error");
    }
  }, [classId, toast]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await fetchAssignments();
      setLoading(false);
    }
    init();
  }, [fetchAssignments]);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setCreating(true);
    try {
      const res = await fetch(`/api/classes/${classId}/assignments`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title,
          description: desc,
          assignedDate,
          dueDate: dueDate || undefined,
        }),
      });
      if (res.ok) {
        toast("创建成功");
        setShowCreate(false);
        setTitle("");
        setDesc("");
        setAssignedDate("");
        setDueDate("");
        await fetchAssignments();
      } else {
        const data = await res.json();
        toast(data.error || "创建失败", "error");
      }
    } catch {
      toast("创建失败", "error");
    } finally {
      setCreating(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingAssignment) return;
    setEditing(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/assignments/${editingAssignment.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: editTitle,
            description: editDesc,
            assignedDate: editAssignedDate,
            dueDate: editDueDate || undefined,
          }),
        }
      );
      if (res.ok) {
        toast("修改成功");
        setShowEdit(false);
        await fetchAssignments();
      } else {
        const data = await res.json();
        toast(data.error || "修改失败", "error");
      }
    } catch {
      toast("修改失败", "error");
    } finally {
      setEditing(false);
    }
  }

  async function handleDelete() {
    if (!deletingAssignment) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/assignments/${deletingAssignment.id}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        toast("删除成功");
        setShowDelete(false);
        await fetchAssignments();
      } else {
        toast("删除失败", "error");
      }
    } catch {
      toast("删除失败", "error");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header teacherName="" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <div>
            <button
              onClick={() => router.push(`/classes/${classId}`)}
              className="text-sm text-gray-500 hover:text-blue-600 mb-2 flex items-center gap-1"
            >
              <ChevronLeft size={16} /> 返回班级
            </button>
            <h2 className="text-xl font-semibold text-gray-900">作业管理</h2>
          </div>
          <button
            onClick={() => setShowCreate(true)}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            <Plus size={18} />
            布置作业
          </button>
        </div>

        {loading ? (
          <div className="text-center py-20 text-gray-500">加载中...</div>
        ) : assignments.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-gray-200">
            <BookOpen className="mx-auto h-12 w-12 text-gray-400 mb-4" />
            <p className="text-gray-500">暂无作业，点击上方按钮创建</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    作业标题
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    布置日期
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                    截止日期
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {assignments.map((a) => (
                  <tr
                    key={a.id}
                    className="hover:bg-gray-50 cursor-pointer"
                    onClick={() =>
                      router.push(`/classes/${classId}/assignments/${a.id}`)
                    }
                  >
                    <td className="px-6 py-4 text-sm text-gray-900">
                      <div className="font-medium">{a.title}</div>
                      {a.description && (
                        <div className="text-gray-500 text-xs mt-0.5 line-clamp-1">
                          {a.description}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {formatDate(a.assignedDate)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-500">
                      {a.dueDate ? formatDate(a.dueDate) : "—"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setEditingAssignment(a);
                          setEditTitle(a.title);
                          setEditDesc(a.description || "");
                          setEditAssignedDate(a.assignedDate.slice(0, 10));
                          setEditDueDate(a.dueDate ? a.dueDate.slice(0, 10) : "");
                          setShowEdit(true);
                        }}
                        className="text-blue-600 hover:text-blue-800 mr-3"
                      >
                        <Edit size={16} />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeletingAssignment(a);
                          setShowDelete(true);
                        }}
                        className="text-red-600 hover:text-red-800"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {showCreate && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
              <h3 className="text-lg font-semibold mb-4">布置作业</h3>
              <form onSubmit={handleCreate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">作业标题</label>
                  <input
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">作业说明（可选）</label>
                  <textarea
                    value={desc}
                    onChange={(e) => setDesc(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">布置日期</label>
                  <input
                    type="date"
                    value={assignedDate}
                    onChange={(e) => setAssignedDate(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">截止日期（可选）</label>
                  <input
                    type="date"
                    value={dueDate}
                    onChange={(e) => setDueDate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowCreate(false)}
                    className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={creating}
                    className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg disabled:opacity-50"
                  >
                    {creating ? "创建中..." : "创建"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {showEdit && editingAssignment && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
            <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
              <h3 className="text-lg font-semibold mb-4">编辑作业</h3>
              <form onSubmit={handleEdit} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">作业标题</label>
                  <input
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">作业说明（可选）</label>
                  <textarea
                    value={editDesc}
                    onChange={(e) => setEditDesc(e.target.value)}
                    rows={3}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none resize-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">布置日期</label>
                  <input
                    type="date"
                    value={editAssignedDate}
                    onChange={(e) => setEditAssignedDate(e.target.value)}
                    required
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">截止日期（可选）</label>
                  <input
                    type="date"
                    value={editDueDate}
                    onChange={(e) => setEditDueDate(e.target.value)}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
                  />
                </div>
                <div className="flex justify-end gap-3">
                  <button
                    type="button"
                    onClick={() => setShowEdit(false)}
                    className="px-4 py-2 text-sm text-gray-700 bg-gray-100 rounded-lg"
                  >
                    取消
                  </button>
                  <button
                    type="submit"
                    disabled={editing}
                    className="px-4 py-2 text-sm text-white bg-blue-600 rounded-lg disabled:opacity-50"
                  >
                    {editing ? "保存中..." : "保存"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        <ConfirmDialog
          open={showDelete}
          title="删除作业"
          message={`确定要删除作业「${deletingAssignment?.title}」吗？该作业的所有学生记录也将被删除。`}
          onConfirm={handleDelete}
          onCancel={() => setShowDelete(false)}
          loading={deleting}
        />
      </main>
    </div>
  );
}
```

---

## Task 8: Assignment Detail Page (Status Toggle)

**Files:**
- Create: `src/app/classes/[classId]/assignments/[assignmentId]/page.tsx`

- [ ] **Step 1: Create assignment detail page with status toggle**

Create `src/app/classes/[classId]/assignments/[assignmentId]/page.tsx`:

```tsx
"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import Header from "@/components/header";
import { ToastProvider, useToast } from "@/components/toast";
import { statusMap, formatDate } from "@/lib/utils";
import { ChevronLeft, Filter } from "lucide-react";

interface RecordItem {
  id: number;
  status: "correct" | "revised" | "not_revised";
  note: string | null;
  student: {
    id: number;
    studentNo: string;
    name: string;
  };
}

interface AssignmentDetail {
  id: number;
  title: string;
  description: string | null;
  assignedDate: string;
  dueDate: string | null;
}

const statusCycle: Record<string, string> = {
  not_revised: "revised",
  revised: "correct",
  correct: "not_revised",
};

export default function AssignmentDetailPage() {
  return (
    <ToastProvider>
      <AssignmentDetailContent />
    </ToastProvider>
  );
}

function AssignmentDetailContent() {
  const router = useRouter();
  const params = useParams();
  const classId = parseInt(params.classId as string);
  const assignmentId = parseInt(params.assignmentId as string);
  const { toast } = useToast();

  const [assignment, setAssignment] = useState<AssignmentDetail | null>(null);
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterStatus, setFilterStatus] = useState<string>("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

  const fetchData = useCallback(async () => {
    try {
      const [assignmentRes, recordsRes] = await Promise.all([
        fetch(`/api/classes/${classId}/assignments/${assignmentId}`),
        fetch(
          `/api/classes/${classId}/assignments/${assignmentId}/records${
            filterStatus ? `?status=${filterStatus}` : ""
          }`
        ),
      ]);

      if (assignmentRes.ok) {
        setAssignment(await assignmentRes.json());
      }
      if (recordsRes.ok) {
        setRecords(await recordsRes.json());
      }
    } catch {
      toast("获取数据失败", "error");
    } finally {
      setLoading(false);
    }
  }, [classId, assignmentId, filterStatus, toast]);

  useEffect(() => {
    setLoading(true);
    fetchData();
  }, [fetchData]);

  async function toggleStatus(record: RecordItem) {
    setUpdatingId(record.id);
    const newStatus = statusCycle[record.status];
    try {
      const res = await fetch(
        `/api/classes/${classId}/assignments/${assignmentId}/records/${record.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: newStatus }),
        }
      );
      if (res.ok) {
        setRecords((prev) =>
          prev.map((r) =>
            r.id === record.id ? { ...r, status: newStatus as any } : r
          )
        );
      } else {
        toast("更新失败", "error");
      }
    } catch {
      toast("更新失败", "error");
    } finally {
      setUpdatingId(null);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="text-gray-500">加载中...</div>
      </div>
    );
  }

  if (!assignment) return null;

  const stats = {
    total: records.length,
    correct: records.filter((r) => r.status === "correct").length,
    revised: records.filter((r) => r.status === "revised").length,
    notRevised: records.filter((r) => r.status === "not_revised").length,
  };

  return (
    <div className="min-h-screen bg-gray-50">
      <Header teacherName="" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <button
            onClick={() => router.push(`/classes/${classId}/assignments`)}
            className="text-sm text-gray-500 hover:text-blue-600 mb-2 flex items-center gap-1"
          >
            <ChevronLeft size={16} /> 返回作业列表
          </button>
          <h1 className="text-2xl font-bold text-gray-900">{assignment.title}</h1>
          {assignment.description && (
            <p className="text-gray-500 mt-1">{assignment.description}</p>
          )}
          <div className="flex gap-4 mt-2 text-sm text-gray-500">
            <span>布置于 {formatDate(assignment.assignedDate)}</span>
            {assignment.dueDate && (
              <span>截止 {formatDate(assignment.dueDate)}</span>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-4 mb-6">
          <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-gray-200 text-sm">
            <span className="text-gray-500">全对</span>
            <span className="font-semibold text-green-700">{stats.correct}</span>
          </div>
          <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-gray-200 text-sm">
            <span className="text-gray-500">已订正</span>
            <span className="font-semibold text-blue-700">{stats.revised}</span>
          </div>
          <div className="flex items-center gap-2 bg-white px-4 py-2 rounded-lg border border-gray-200 text-sm">
            <span className="text-gray-500">未订正</span>
            <span className="font-semibold text-red-700">{stats.notRevised}</span>
          </div>
          <div className="flex items-center gap-2 ml-auto">
            <Filter size={16} className="text-gray-400" />
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm focus:ring-2 focus:ring-blue-500 outline-none"
            >
              <option value="">全部状态</option>
              <option value="correct">全对</option>
              <option value="revised">已订正</option>
              <option value="not_revised">未订正</option>
            </select>
          </div>
        </div>

        {records.length === 0 ? (
          <div className="text-center py-20 bg-white rounded-xl border border-gray-200">
            <p className="text-gray-500">暂无记录</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {records.map((record) => {
              const style = statusMap[record.status];
              return (
                <button
                  key={record.id}
                  onClick={() => toggleStatus(record)}
                  disabled={updatingId === record.id}
                  className={`p-4 rounded-xl border-2 text-left transition hover:shadow-md ${
                    updatingId === record.id ? "opacity-50" : ""
                  } ${
                    record.status === "correct"
                      ? "border-green-200 bg-green-50"
                      : record.status === "revised"
                      ? "border-blue-200 bg-blue-50"
                      : "border-red-200 bg-red-50"
                  }`}
                >
                  <div className="text-xs text-gray-500 mb-1">
                    {record.student.studentNo}
                  </div>
                  <div className="font-medium text-gray-900 mb-2">
                    {record.student.name}
                  </div>
                  <div
                    className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${style.bg} ${style.color}`}
                  >
                    {style.label}
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}
```

---

## Task 9: Assignment Report Page

**Files:**
- Create: `src/app/classes/[classId]/assignments/[assignmentId]/report/page.tsx`

- [ ] **Step 1: Create assignment report page**

Create `src/app/classes/[classId]/assignments/[assignmentId]/report/page.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Header from "@/components/header";
import { statusMap } from "@/lib/utils";
import { ChevronLeft } from "lucide-react";

interface ReportRecord {
  id: number;
  status: string;
  student: {
    studentNo: string;
    name: string;
  };
}

export default function AssignmentReportPage() {
  const router = useRouter();
  const params = useParams();
  const classId = parseInt(params.classId as string);
  const assignmentId = parseInt(params.assignmentId as string);

  const [records, setRecords] = useState<ReportRecord[]>([]);
  const [stats, setStats] = useState({
    total: 0,
    correct: 0,
    revised: 0,
    notRevised: 0,
  });
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await fetch(
          `/api/classes/${classId}/assignments/${assignmentId}/report${
            filter ? `?status=${filter}` : ""
          }`
        );
        if (res.ok) {
          const data = await res.json();
          setRecords(data.records);
          setStats(data.stats);
        }
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    }
    fetchData();
  }, [classId, assignmentId, filter]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header teacherName="" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <button
            onClick={() => router.push(`/classes/${classId}/assignments/${assignmentId}`)}
            className="text-sm text-gray-500 hover:text-blue-600 mb-2 flex items-center gap-1"
          >
            <ChevronLeft size={16} /> 返回作业详情
          </button>
          <h1 className="text-2xl font-bold text-gray-900">作业完成情况统计</h1>
        </div>

        <div className="grid grid-cols-4 gap-4 mb-6">
          <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
            <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
            <div className="text-sm text-gray-500">总人数</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
            <div className="text-2xl font-bold text-green-600">{stats.correct}</div>
            <div className="text-sm text-gray-500">全对</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
            <div className="text-2xl font-bold text-blue-600">{stats.revised}</div>
            <div className="text-sm text-gray-500">已订正</div>
          </div>
          <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
            <div className="text-2xl font-bold text-red-600">{stats.notRevised}</div>
            <div className="text-sm text-gray-500">未订正</div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-semibold">学生列表</h2>
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-3 py-2 border border-gray-300 rounded-lg text-sm"
            >
              <option value="">全部</option>
              <option value="correct">全对</option>
              <option value="revised">已订正</option>
              <option value="not_revised">未订正</option>
            </select>
          </div>

          {loading ? (
            <p className="text-gray-500 text-center py-8">加载中...</p>
          ) : records.length === 0 ? (
            <p className="text-gray-500 text-center py-8">无记录</p>
          ) : (
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">学号</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">姓名</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">状态</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {records.map((r) => {
                  const style = statusMap[r.status];
                  return (
                    <tr key={r.id}>
                      <td className="px-6 py-4 text-sm text-gray-900">{r.student.studentNo}</td>
                      <td className="px-6 py-4 text-sm text-gray-900">{r.student.name}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${style.bg} ${style.color}`}>
                          {style.label}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      </main>
    </div>
  );
}
```

---

## Task 10: Range Report Page (Matrix + CSV Export)

**Files:**
- Create: `src/app/classes/[classId]/reports/range/page.tsx`

- [ ] **Step 1: Create range report page**

Create `src/app/classes/[classId]/reports/range/page.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Header from "@/components/header";
import { statusMap, formatDate } from "@/lib/utils";
import { ChevronLeft, Download } from "lucide-react";

interface AssignmentItem {
  id: number;
  title: string;
  assignedDate: string;
}

interface StudentItem {
  id: number;
  studentNo: string;
  name: string;
}

interface MatrixRow {
  student: StudentItem;
  statuses: Record<string, string>;
}

export default function RangeReportPage() {
  const router = useRouter();
  const params = useParams();
  const classId = parseInt(params.classId as string);

  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!startDate || !endDate) return;

    setLoading(true);
    setHasSearched(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/reports/range?startDate=${startDate}&endDate=${endDate}`
      );
      if (res.ok) {
        const data = await res.json();
        setAssignments(data.assignments);
        setMatrix(data.matrix);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  function exportCSV() {
    if (assignments.length === 0 || matrix.length === 0) return;

    const headers = ["学号", "姓名", ...assignments.map((a) => a.title)];
    const rows = matrix.map((row) => [
      row.student.studentNo,
      row.student.name,
      ...assignments.map((a) => {
        const status = row.statuses[`a_${a.id}`];
        return statusMap[status]?.label || status;
      }),
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob(["﻿" + csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `作业统计_${startDate}_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <Header teacherName="" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <button
            onClick={() => router.push(`/classes/${classId}`)}
            className="text-sm text-gray-500 hover:text-blue-600 mb-2 flex items-center gap-1"
          >
            <ChevronLeft size={16} /> 返回班级
          </button>
          <h1 className="text-2xl font-bold text-gray-900">时间段统计</h1>
        </div>

        <form
          onSubmit={handleSearch}
          className="bg-white rounded-xl border border-gray-200 p-6 mb-6"
        >
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                开始日期
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                required
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                结束日期
              </label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                required
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "查询中..." : "查询"}
            </button>
            {hasSearched && assignments.length > 0 && (
              <button
                type="button"
                onClick={exportCSV}
                className="flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
              >
                <Download size={16} />
                导出 CSV
              </button>
            )}
          </div>
        </form>

        {hasSearched && assignments.length === 0 && (
          <div className="text-center py-20 bg-white rounded-xl border border-gray-200">
            <p className="text-gray-500">该时间段内无作业记录</p>
          </div>
        )}

        {hasSearched && assignments.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="min-w-full">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase sticky left-0 bg-gray-50">
                    学号
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase sticky left-0 bg-gray-50">
                    姓名
                  </th>
                  {assignments.map((a) => (
                    <th
                      key={a.id}
                      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase min-w-[120px]"
                    >
                      <div>{a.title}</div>
                      <div className="text-gray-400 font-normal">
                        {formatDate(a.assignedDate)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {matrix.map((row) => (
                  <tr key={row.student.id} className="hover:bg-gray-50">
                    <td className="px-4 py-3 text-sm text-gray-900 sticky left-0 bg-white">
                      {row.student.studentNo}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 sticky left-0 bg-white">
                      {row.student.name}
                    </td>
                    {assignments.map((a) => {
                      const status = row.statuses[`a_${a.id}`];
                      const style = statusMap[status];
                      return (
                        <td key={a.id} className="px-4 py-3">
                          <span
                            className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${style.bg} ${style.color}`}
                          >
                            {style.label}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}
```

---

## Task 11: Student Report Page

**Files:**
- Create: `src/app/classes/[classId]/students/[studentId]/report/page.tsx`

- [ ] **Step 1: Create student report page**

Create `src/app/classes/[classId]/students/[studentId]/report/page.tsx`:

```tsx
"use client";

import { useState, useEffect } from "react";
import { useRouter, useParams } from "next/navigation";
import Header from "@/components/header";
import { statusMap, formatDate } from "@/lib/utils";
import { ChevronLeft } from "lucide-react";

interface RecordItem {
  id: number;
  status: string;
  note: string | null;
  assignment: {
    title: string;
    assignedDate: string;
  };
}

interface Stats {
  total: number;
  correct: number;
  revised: number;
  notRevised: number;
  correctRate: number;
}

export default function StudentReportPage() {
  const router = useRouter();
  const params = useParams();
  const classId = parseInt(params.classId as string);
  const studentId = parseInt(params.studentId as string);

  const [studentName, setStudentName] = useState("");
  const [studentNo, setStudentNo] = useState("");
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [loading, setLoading] = useState(true);

  async function fetchData() {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (startDate) query.set("startDate", startDate);
      if (endDate) query.set("endDate", endDate);
      if (filterStatus) query.set("status", filterStatus);

      const res = await fetch(
        `/api/classes/${classId}/students/${studentId}/report?${query.toString()}`
      );
      if (res.ok) {
        const data = await res.json();
        setStudentName(data.student.name);
        setStudentNo(data.student.studentNo);
        setRecords(data.records);
        setStats(data.stats);
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    fetchData();
  }, [classId, studentId]);

  return (
    <div className="min-h-screen bg-gray-50">
      <Header teacherName="" />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="mb-6">
          <button
            onClick={() => router.push(`/classes/${classId}/students`)}
            className="text-sm text-gray-500 hover:text-blue-600 mb-2 flex items-center gap-1"
          >
            <ChevronLeft size={16} /> 返回学生列表
          </button>
          <h1 className="text-2xl font-bold text-gray-900">
            {studentName} ({studentNo})
          </h1>
          <p className="text-gray-500 mt-1">作业历史与统计</p>
        </div>

        {stats && (
          <div className="grid grid-cols-5 gap-4 mb-6">
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
              <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
              <div className="text-sm text-gray-500">作业总数</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
              <div className="text-2xl font-bold text-green-600">{stats.correct}</div>
              <div className="text-sm text-gray-500">全对</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
              <div className="text-2xl font-bold text-blue-600">{stats.revised}</div>
              <div className="text-sm text-gray-500">已订正</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
              <div className="text-2xl font-bold text-red-600">{stats.notRevised}</div>
              <div className="text-sm text-gray-500">未订正</div>
            </div>
            <div className="bg-white p-4 rounded-xl border border-gray-200 text-center">
              <div className="text-2xl font-bold text-purple-600">{stats.correctRate}%</div>
              <div className="text-sm text-gray-500">全对率</div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">开始日期</label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">结束日期</label>
              <input
                type="date"
                value={endDate}
                onChange={(e) => setEndDate(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">状态筛选</label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none"
              >
                <option value="">全部</option>
                <option value="correct">全对</option>
                <option value="revised">已订正</option>
                <option value="not_revised">未订正</option>
              </select>
            </div>
            <button
              onClick={fetchData}
              disabled={loading}
              className="px-6 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50"
            >
              {loading ? "查询中..." : "查询"}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="min-w-full">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">日期</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">作业标题</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">状态</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">备注</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {records.map((r) => {
                const style = statusMap[r.status];
                return (
                  <tr key={r.id} className="hover:bg-gray-50">
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {formatDate(r.assignment.assignedDate)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {r.assignment.title}
                    </td>
                    <td className="px-6 py-4">
                      <span className={`inline-block px-2 py-0.5 rounded text-xs font-medium ${style.bg} ${style.color}`}>
                        {style.label}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {r.note || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {records.length === 0 && (
            <p className="text-center py-8 text-gray-500">无记录</p>
          )}
        </div>
      </main>
    </div>
  );
}
```

---

## Self-Review

**1. Spec coverage:**
- 教师注册/登录/退出 ✓ (Task 1 + existing auth files)
- 班级 CRUD ✓ (Task 1)
- 学生管理 + 批量导入 ✓ (Task 2 + Task 6)
- 作业 CRUD + 自动创建 records ✓ (Task 3 + Task 7)
- 作业状态点击切换 ✓ (Task 8)
- 按作业查询完成情况 ✓ (Task 9)
- 按时间段查询矩阵 + CSV 导出 ✓ (Task 10)
- 单个学生统计 ✓ (Task 11)
- 权限校验 (teacherId 限定) ✓ (all API tasks)
- 级联删除 ✓ (Prisma onDelete: Cascade)

**2. Placeholder scan:** No TBD/TODO/fill in details found. All steps contain complete code.

**3. Type consistency:** Status values (`correct`, `revised`, `not_revised`) consistent across schema, validations, utils, and all API/page tasks.

---

## Execution Handoff

Plan complete and saved to `docs/superpowers/plans/2026-05-13-teacher-assignment-system.md`. Two execution options:

**1. Subagent-Driven (recommended)** - I dispatch a fresh subagent per task, review between tasks, fast iteration

**2. Inline Execution** - Execute tasks in this session using executing-plans, batch execution with checkpoints

Which approach?
