"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, Upload, Plus, Edit, Trash2, User, BarChart3 } from "lucide-react";
import { ToastProvider, useToast } from "@/components/toast";
import ConfirmDialog from "@/components/confirm-dialog";
import Header from "@/components/header";

interface Teacher {
  id: number;
  username: string;
  displayName: string;
}

interface Student {
  id: number;
  classId: number;
  studentNo: string;
  name: string;
  createdAt: string;
  updatedAt: string;
}

function StudentsContent() {
  const router = useRouter();
  const params = useParams();
  const classId = params.classId as string;
  const { toast } = useToast();

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [students, setStudents] = useState<Student[]>([]);
  const [loading, setLoading] = useState(true);

  const [addModalOpen, setAddModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);

  const [studentNo, setStudentNo] = useState("");
  const [studentName, setStudentName] = useState("");
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [importText, setImportText] = useState("");

  const [submitting, setSubmitting] = useState(false);
  const [importing, setImporting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Student | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);

  const fetchTeacher = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      if (!res.ok) {
        router.push("/login");
        return;
      }
      const data = await res.json();
      setTeacher(data);
    } catch {
      router.push("/login");
    }
  }, [router]);

  const fetchStudents = useCallback(async () => {
    try {
      const res = await fetch(`/api/classes/${classId}/students`);
      if (!res.ok) {
        toast("获取学生列表失败", "error");
        return;
      }
      const data = await res.json();
      setStudents(data);
    } catch {
      toast("获取学生列表失败", "error");
    }
  }, [classId, toast]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await fetchTeacher();
      await fetchStudents();
      setLoading(false);
    }
    init();
  }, [fetchTeacher, fetchStudents]);

  function openAddModal() {
    setStudentNo("");
    setStudentName("");
    setAddModalOpen(true);
  }

  function openEditModal(student: Student) {
    setEditingStudent(student);
    setStudentNo(student.studentNo);
    setStudentName(student.name);
    setEditModalOpen(true);
  }

  function openImportModal() {
    setImportText("");
    setImportModalOpen(true);
  }

  function closeModals() {
    setAddModalOpen(false);
    setEditModalOpen(false);
    setImportModalOpen(false);
    setStudentNo("");
    setStudentName("");
    setImportText("");
    setEditingStudent(null);
  }

  async function handleAdd(e: React.FormEvent) {
    e.preventDefault();
    if (!studentNo.trim() || !studentName.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch(`/api/classes/${classId}/students`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentNo: studentNo.trim(),
          name: studentName.trim(),
        }),
      });

      if (res.status === 409) {
        const data = await res.json();
        toast(data.error || "该学号已存在", "error");
        return;
      }

      if (!res.ok) {
        toast("添加学生失败", "error");
        return;
      }

      toast("学生添加成功", "success");
      closeModals();
      await fetchStudents();
    } catch {
      toast("添加学生失败", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingStudent || !studentNo.trim() || !studentName.trim()) return;

    setSubmitting(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/students/${editingStudent.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            studentNo: studentNo.trim(),
            name: studentName.trim(),
          }),
        }
      );

      if (!res.ok) {
        toast("更新学生失败", "error");
        return;
      }

      toast("学生更新成功", "success");
      closeModals();
      await fetchStudents();
    } catch {
      toast("更新学生失败", "error");
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;

    setDeleteLoading(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/students/${deleteTarget.id}`,
        {
          method: "DELETE",
        }
      );

      if (!res.ok) {
        toast("删除学生失败", "error");
        return;
      }

      toast("学生删除成功", "success");
      setDeleteTarget(null);
      await fetchStudents();
    } catch {
      toast("删除学生失败", "error");
    } finally {
      setDeleteLoading(false);
    }
  }

  async function handleImport(e: React.FormEvent) {
    e.preventDefault();
    if (!importText.trim()) return;

    setImporting(true);
    try {
      const res = await fetch(`/api/classes/${classId}/students/import`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: importText.trim() }),
      });

      if (!res.ok) {
        toast("导入失败", "error");
        return;
      }

      const data = await res.json();
      toast(`导入成功：${data.imported} 条，跳过：${data.skipped} 条`, "success");
      closeModals();
      await fetchStudents();
    } catch {
      toast("导入失败", "error");
    } finally {
      setImporting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        {teacher && <Header teacherName={teacher.displayName} />}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center justify-center h-64">
            <div className="text-gray-500">加载中...</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {teacher && <Header teacherName={teacher.displayName} />}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button
          onClick={() => router.push(`/classes/${classId}`)}
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 mb-6 transition"
        >
          <ArrowLeft size={16} />
          返回班级详情
        </button>

        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-gray-900">学生管理</h2>
          <div className="flex items-center gap-3">
            <button
              onClick={openImportModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-white border border-gray-300 text-gray-700 text-sm font-medium rounded-lg hover:bg-gray-50 transition"
            >
              <Upload size={16} />
              批量导入
            </button>
            <button
              onClick={openAddModal}
              className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition"
            >
              <Plus size={16} />
              添加学生
            </button>
          </div>
        </div>

        {students.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 bg-white rounded-xl border border-gray-200">
            <User size={48} className="text-gray-300 mb-4" />
            <p className="text-gray-500 text-sm">暂无学生，点击上方按钮添加</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="w-full text-sm">
              <thead className="bg-gray-50 border-b border-gray-200">
                <tr>
                  <th className="px-6 py-3 text-left font-medium text-gray-700">
                    学号
                  </th>
                  <th className="px-6 py-3 text-left font-medium text-gray-700">
                    姓名
                  </th>
                  <th className="px-6 py-3 text-right font-medium text-gray-700">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-100">
                {students.map((student) => (
                  <tr key={student.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 text-gray-900">{student.studentNo}</td>
                    <td className="px-6 py-4 text-gray-900">
                      <button
                        onClick={() =>
                          router.push(
                            `/classes/${classId}/students/${student.id}/report`
                          )
                        }
                        className="hover:text-blue-600 hover:underline transition text-left"
                      >
                        {student.name}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          onClick={() =>
                            router.push(
                              `/classes/${classId}/students/${student.id}/report`
                            )
                          }
                          className="p-1.5 text-gray-400 hover:text-purple-600 hover:bg-purple-50 rounded-lg transition"
                          title="统计"
                        >
                          <BarChart3 size={14} />
                        </button>
                        <button
                          onClick={() => openEditModal(student)}
                          className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                          title="编辑"
                        >
                          <Edit size={14} />
                        </button>
                        <button
                          onClick={() => setDeleteTarget(student)}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                          title="删除"
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {(addModalOpen || editModalOpen) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">
              {editModalOpen ? "编辑学生" : "添加学生"}
            </h3>
            <form onSubmit={editModalOpen ? handleEdit : handleAdd}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    学号
                  </label>
                  <input
                    type="text"
                    value={studentNo}
                    onChange={(e) => setStudentNo(e.target.value)}
                    placeholder="请输入学号"
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    姓名
                  </label>
                  <input
                    type="text"
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="请输入姓名"
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={closeModals}
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting || !studentNo.trim() || !studentName.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {submitting
                    ? "保存中..."
                    : editModalOpen
                    ? "保存"
                    : "添加"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {importModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">批量导入学生</h3>
            <form onSubmit={handleImport}>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  学生信息
                </label>
                <textarea
                  value={importText}
                  onChange={(e) => setImportText(e.target.value)}
                  placeholder={`001 张三\n002 李四`}
                  rows={8}
                  required
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm resize-none"
                />
                <p className="text-xs text-gray-500 mt-2">
                  每行一条，格式：学号 姓名（用空格分隔）
                </p>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={closeModals}
                  disabled={importing}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={importing || !importText.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {importing ? "导入中..." : "导入"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="删除学生"
        message={
          deleteTarget
            ? `确定要删除学生「${deleteTarget.name}」（学号：${deleteTarget.studentNo}）吗？此操作不可撤销。`
            : ""
        }
        onConfirm={handleDelete}
        onCancel={() => setDeleteTarget(null)}
        confirmText="删除"
        cancelText="取消"
        loading={deleteLoading}
      />
    </div>
  );
}

export default function StudentsPage() {
  return (
    <ToastProvider>
      <StudentsContent />
    </ToastProvider>
  );
}
