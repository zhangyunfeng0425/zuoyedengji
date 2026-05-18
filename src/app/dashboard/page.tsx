"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Plus,
  Users,
  BookOpen,
  Edit,
  Trash2,
  FolderOpen,
  ArrowRight,
} from "lucide-react";
import { ToastProvider, useToast } from "@/components/toast";
import ConfirmDialog from "@/components/confirm-dialog";
import Header from "@/components/header";
import { formatDate } from "@/lib/utils";

interface Teacher {
  id: number;
  username: string;
  displayName: string;
}

interface ClassItem {
  id: number;
  name: string;
  description: string | null;
  createdAt: string | Date;
  _count: {
    students: number;
    assignments: number;
  };
}

function DashboardContent() {
  const router = useRouter();
  const { toast } = useToast();

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [classes, setClasses] = useState<ClassItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [modalOpen, setModalOpen] = useState(false);
  const [editingClass, setEditingClass] = useState<ClassItem | null>(null);
  const [formName, setFormName] = useState("");
  const [formDescription, setFormDescription] = useState("");
  const [formSubmitting, setFormSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<ClassItem | null>(null);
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

  const fetchClasses = useCallback(async () => {
    try {
      const res = await fetch("/api/classes");
      if (!res.ok) {
        toast("获取班级列表失败", "error");
        return;
      }
      const data = await res.json();
      setClasses(data);
    } catch {
      toast("获取班级列表失败", "error");
    }
  }, [toast]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await fetchTeacher();
      await fetchClasses();
      setLoading(false);
    }
    init();
  }, [fetchTeacher, fetchClasses]);

  function openCreateModal() {
    setEditingClass(null);
    setFormName("");
    setFormDescription("");
    setModalOpen(true);
  }

  function openEditModal(cls: ClassItem) {
    setEditingClass(cls);
    setFormName(cls.name);
    setFormDescription(cls.description || "");
    setModalOpen(true);
  }

  function closeModal() {
    setModalOpen(false);
    setEditingClass(null);
    setFormName("");
    setFormDescription("");
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!formName.trim()) return;

    setFormSubmitting(true);
    try {
      if (editingClass) {
        const res = await fetch(`/api/classes/${editingClass.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            description: formDescription.trim() || undefined,
          }),
        });
        if (!res.ok) {
          toast("更新班级失败", "error");
          return;
        }
        toast("班级更新成功", "success");
      } else {
        const res = await fetch("/api/classes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: formName.trim(),
            description: formDescription.trim() || undefined,
          }),
        });
        if (!res.ok) {
          toast("创建班级失败", "error");
          return;
        }
        toast("班级创建成功", "success");
      }
      closeModal();
      await fetchClasses();
    } catch {
      toast(editingClass ? "更新班级失败" : "创建班级失败", "error");
    } finally {
      setFormSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    try {
      const res = await fetch(`/api/classes/${deleteTarget.id}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        toast("删除班级失败", "error");
        return;
      }
      toast("班级删除成功", "success");
      setDeleteTarget(null);
      await fetchClasses();
    } catch {
      toast("删除班级失败", "error");
    } finally {
      setDeleteLoading(false);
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
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-2xl font-bold text-gray-900">我的班级</h2>
          <button
            onClick={openCreateModal}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition"
          >
            <Plus size={16} />
            新建班级
          </button>
        </div>

        {classes.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-24 bg-white rounded-xl border border-gray-200">
            <FolderOpen size={48} className="text-gray-300 mb-4" />
            <p className="text-gray-500 text-sm">暂无班级，点击上方按钮创建</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
            {classes.map((cls) => (
              <div
                key={cls.id}
                className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition cursor-pointer group"
                onClick={() => router.push(`/classes/${cls.id}`)}
              >
                <div className="flex items-start justify-between mb-3">
                  <h3 className="text-lg font-semibold text-gray-900 group-hover:text-blue-600 transition">
                    {cls.name}
                  </h3>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        openEditModal(cls);
                      }}
                      className="p-1.5 text-gray-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition"
                      title="编辑"
                    >
                      <Edit size={14} />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteTarget(cls);
                      }}
                      className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 rounded-lg transition"
                      title="删除"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                </div>
                {cls.description && (
                  <p className="text-sm text-gray-600 mb-4 line-clamp-2">
                    {cls.description}
                  </p>
                )}
                <div className="flex items-center gap-4 text-sm text-gray-500">
                  <div className="flex items-center gap-1">
                    <Users size={14} />
                    <span>{cls._count.students} 名学生</span>
                  </div>
                  <div className="flex items-center gap-1">
                    <BookOpen size={14} />
                    <span>{cls._count.assignments} 个作业</span>
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between">
                  <div className="text-xs text-gray-400">
                    创建于 {formatDate(cls.createdAt)}
                  </div>
                  <Link
                    href={`/classes/${cls.id}`}
                    className="inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-800 transition"
                    onClick={(e) => e.stopPropagation()}
                  >
                    进入班级
                    <ArrowRight size={12} />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50">
          <div className="bg-white rounded-xl shadow-xl max-w-md w-full mx-4 p-6">
            <h3 className="text-lg font-semibold mb-4">
              {editingClass ? "编辑班级" : "新建班级"}
            </h3>
            <form onSubmit={handleSubmit}>
              <div className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    班级名称
                  </label>
                  <input
                    type="text"
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="请输入班级名称"
                    required
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">
                    描述（可选）
                  </label>
                  <textarea
                    value={formDescription}
                    onChange={(e) => setFormDescription(e.target.value)}
                    placeholder="请输入班级描述"
                    rows={3}
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm resize-none"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={formSubmitting}
                  className="px-4 py-2 text-sm font-medium text-gray-700 bg-gray-100 rounded-lg hover:bg-gray-200 transition"
                >
                  取消
                </button>
                <button
                  type="submit"
                  disabled={formSubmitting || !formName.trim()}
                  className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
                >
                  {formSubmitting
                    ? "保存中..."
                    : editingClass
                    ? "保存"
                    : "创建"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={!!deleteTarget}
        title="删除班级"
        message={
          deleteTarget
            ? `确定要删除班级「${deleteTarget.name}」吗？该班级下的所有学生和作业都将被删除，此操作不可撤销。`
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

export default function DashboardPage() {
  return (
    <ToastProvider>
      <DashboardContent />
    </ToastProvider>
  );
}
