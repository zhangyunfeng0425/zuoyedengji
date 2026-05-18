"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import {
  ArrowLeft,
  Plus,
  BookOpen,
  Pencil,
  Trash2,
  ChevronRight,
} from "lucide-react";
import { ToastProvider, useToast } from "@/components/toast";
import Header from "@/components/header";
import ConfirmDialog from "@/components/confirm-dialog";
import { formatDate } from "@/lib/utils";

interface Teacher {
  id: number;
  username: string;
  displayName: string;
}

interface Assignment {
  id: number;
  title: string;
  description: string | null;
  assignedDate: string;
  dueDate: string | null;
  _count: {
    records: number;
  };
}

interface AssignmentFormData {
  title: string;
  description: string;
  assignedDate: string;
  dueDate: string;
}

function AssignmentsContent() {
  const router = useRouter();
  const params = useParams();
  const classId = params.classId as string;
  const { toast } = useToast();

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingAssignment, setEditingAssignment] = useState<Assignment | null>(
    null
  );
  const [formData, setFormData] = useState<AssignmentFormData>({
    title: "",
    description: "",
    assignedDate: "",
    dueDate: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [deletingAssignment, setDeletingAssignment] =
    useState<Assignment | null>(null);
  const [deleting, setDeleting] = useState(false);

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

  const fetchAssignments = useCallback(async () => {
    try {
      const res = await fetch(`/api/classes/${classId}/assignments`);
      if (!res.ok) {
        toast("获取作业列表失败", "error");
        return;
      }
      const data = await res.json();
      setAssignments(data);
    } catch {
      toast("获取作业列表失败", "error");
    }
  }, [classId, toast]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await fetchTeacher();
      await fetchAssignments();
      setLoading(false);
    }
    init();
  }, [fetchTeacher, fetchAssignments]);

  function openCreateModal() {
    setEditingAssignment(null);
    setFormData({
      title: "",
      description: "",
      assignedDate: "",
      dueDate: "",
    });
    setModalOpen(true);
  }

  function openEditModal(assignment: Assignment) {
    setEditingAssignment(assignment);
    setFormData({
      title: assignment.title,
      description: assignment.description || "",
      assignedDate: assignment.assignedDate
        ? formatDate(assignment.assignedDate)
        : "",
      dueDate: assignment.dueDate ? formatDate(assignment.dueDate) : "",
    });
    setModalOpen(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formData.title.trim() || !formData.assignedDate.trim()) {
      toast("请填写完整信息", "error");
      return;
    }

    const assignedDateObj = new Date(formData.assignedDate);
    if (isNaN(assignedDateObj.getTime())) {
      toast("布置日期格式无效", "error");
      return;
    }

    let dueDateObj: Date | null = null;
    if (formData.dueDate.trim()) {
      dueDateObj = new Date(formData.dueDate);
      if (isNaN(dueDateObj.getTime())) {
        toast("截止日期格式无效", "error");
        return;
      }
      if (dueDateObj < assignedDateObj) {
        toast("截止日期不能早于布置日期", "error");
        return;
      }
    }

    setSubmitting(true);
    try {
      const url = editingAssignment
        ? `/api/classes/${classId}/assignments/${editingAssignment.id}`
        : `/api/classes/${classId}/assignments`;
      const method = editingAssignment ? "PATCH" : "POST";

      const body: Record<string, unknown> = {
        title: formData.title.trim(),
        assignedDate: assignedDateObj.toISOString(),
      };
      if (formData.description.trim()) {
        body.description = formData.description.trim();
      }
      if (dueDateObj) {
        body.dueDate = dueDateObj.toISOString();
      }

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });

      if (!res.ok) {
        toast(editingAssignment ? "更新失败" : "创建失败", "error");
        return;
      }

      toast(editingAssignment ? "更新成功" : "创建成功", "success");
      setModalOpen(false);
      await fetchAssignments();
    } catch {
      toast(editingAssignment ? "更新失败" : "创建失败", "error");
    } finally {
      setSubmitting(false);
    }
  }

  function openDeleteDialog(assignment: Assignment) {
    setDeletingAssignment(assignment);
    setDeleteDialogOpen(true);
  }

  async function handleDelete() {
    if (!deletingAssignment) return;
    setDeleting(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/assignments/${deletingAssignment.id}`,
        {
          method: "DELETE",
        }
      );
      if (!res.ok) {
        toast("删除失败", "error");
        return;
      }
      toast("删除成功", "success");
      setDeleteDialogOpen(false);
      setDeletingAssignment(null);
      await fetchAssignments();
    } catch {
      toast("删除失败", "error");
    } finally {
      setDeleting(false);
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
          <h1 className="text-2xl font-bold text-gray-900">作业列表</h1>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition"
          >
            <Plus size={16} />
            布置作业
          </button>
        </div>

        {assignments.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <BookOpen size={40} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 text-sm">暂无作业</p>
          </div>
        ) : (
          <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    作业标题
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    布置日期
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    截止日期
                  </th>
                  <th className="px-6 py-3 text-right text-xs font-medium text-gray-500 uppercase tracking-wider">
                    操作
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {assignments.map((assignment) => (
                  <tr
                    key={assignment.id}
                    onClick={() =>
                      router.push(
                        `/classes/${classId}/assignments/${assignment.id}`
                      )
                    }
                    className="hover:bg-gray-50 transition cursor-pointer"
                  >
                    <td className="px-6 py-4">
                      <div className="text-sm font-medium text-gray-900">
                        {assignment.title}
                      </div>
                      {assignment.description && (
                        <div className="text-sm text-gray-500 mt-0.5 line-clamp-1">
                          {assignment.description}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {formatDate(assignment.assignedDate)}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-sm text-gray-600">
                      {assignment.dueDate
                        ? formatDate(assignment.dueDate)
                        : "—"}
                    </td>
                    <td className="px-6 py-4 whitespace-nowrap text-right text-sm">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openEditModal(assignment);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-700 bg-blue-50 rounded-md hover:bg-blue-100 transition"
                        >
                          <Pencil size={12} />
                          编辑
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            openDeleteDialog(assignment);
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-red-700 bg-red-50 rounded-md hover:bg-red-100 transition"
                        >
                          <Trash2 size={12} />
                          删除
                        </button>
                        <ChevronRight
                          size={16}
                          className="text-gray-400 ml-1"
                        />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">
              {editingAssignment ? "编辑作业" : "布置作业"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  标题
                </label>
                <input
                  type="text"
                  value={formData.title}
                  onChange={(e) =>
                    setFormData((prev) => ({ ...prev, title: e.target.value }))
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  placeholder="请输入作业标题"
                  required
                />
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">
                  描述
                </label>
                <textarea
                  value={formData.description}
                  onChange={(e) =>
                    setFormData((prev) => ({
                      ...prev,
                      description: e.target.value,
                    }))
                  }
                  rows={3}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm resize-none"
                  placeholder="请输入作业描述（可选）"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    布置日期
                  </label>
                  <input
                    type="date"
                    value={formData.assignedDate}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        assignedDate: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    截止日期
                  </label>
                  <input
                    type="date"
                    value={formData.dueDate}
                    onChange={(e) =>
                      setFormData((prev) => ({
                        ...prev,
                        dueDate: e.target.value,
                      }))
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {submitting
                    ? "处理中..."
                    : editingAssignment
                    ? "保存"
                    : "创建"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={deleteDialogOpen}
        title="确认删除"
        message={
          deletingAssignment
            ? `确定要删除作业「${deletingAssignment.title}」吗？此操作不可恢复。`
            : ""
        }
        onConfirm={handleDelete}
        onCancel={() => {
          setDeleteDialogOpen(false);
          setDeletingAssignment(null);
        }}
        confirmText="删除"
        loading={deleting}
      />
    </div>
  );
}

export default function AssignmentsPage() {
  return (
    <ToastProvider>
      <AssignmentsContent />
    </ToastProvider>
  );
}
