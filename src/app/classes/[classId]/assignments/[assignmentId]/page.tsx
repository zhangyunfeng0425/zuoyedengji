"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, BookOpen, BarChart3 } from "lucide-react";
import { ToastProvider, useToast } from "@/components/toast";
import Header from "@/components/header";
import { formatDate, statusMap, cn } from "@/lib/utils";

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
}

interface Student {
  id: number;
  studentNo: string;
  name: string;
}

interface Record {
  id: number;
  status: string;
  note: string | null;
  checkedAt: string | null;
  student: Student;
}

const statusCycle: { [key: string]: string } = {
  not_revised: "revised",
  revised: "correct",
  correct: "not_revised",
};

const statusFilterOptions = [
  { value: "", label: "全部" },
  { value: "correct", label: "全对" },
  { value: "revised", label: "已订正" },
  { value: "not_revised", label: "未订正" },
];

function AssignmentDetailContent() {
  const router = useRouter();
  const params = useParams();
  const classId = params.classId as string;
  const assignmentId = params.assignmentId as string;
  const { toast } = useToast();

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [assignment, setAssignment] = useState<Assignment | null>(null);
  const [records, setRecords] = useState<Record[]>([]);
  const [loading, setLoading] = useState(true);
  const [recordsLoading, setRecordsLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [updatingId, setUpdatingId] = useState<number | null>(null);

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

  const fetchAssignment = useCallback(async () => {
    try {
      const res = await fetch(
        `/api/classes/${classId}/assignments/${assignmentId}`
      );
      if (res.status === 404) {
        router.push(`/classes/${classId}/assignments`);
        return;
      }
      if (!res.ok) {
        toast("获取作业详情失败", "error");
        return;
      }
      const data = await res.json();
      setAssignment(data);
    } catch {
      toast("获取作业详情失败", "error");
    }
  }, [classId, assignmentId, router, toast]);

  const fetchRecords = useCallback(async () => {
    setRecordsLoading(true);
    try {
      const url = new URL(
        `/api/classes/${classId}/assignments/${assignmentId}/records`,
        window.location.origin
      );
      if (statusFilter) {
        url.searchParams.set("status", statusFilter);
      }
      const res = await fetch(url.toString());
      if (!res.ok) {
        toast("获取作业记录失败", "error");
        return;
      }
      const data = await res.json();
      setRecords(data);
    } catch {
      toast("获取作业记录失败", "error");
    } finally {
      setRecordsLoading(false);
    }
  }, [classId, assignmentId, statusFilter, toast]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await fetchTeacher();
      await fetchAssignment();
      setLoading(false);
    }
    init();
  }, [fetchTeacher, fetchAssignment]);

  useEffect(() => {
    if (!assignment) return;
    fetchRecords();
  }, [fetchRecords, assignment, statusFilter]);

  async function handleCardClick(record: Record) {
    if (updatingId === record.id) return;
    const nextStatus = statusCycle[record.status];
    if (!nextStatus) return;

    setUpdatingId(record.id);
    try {
      const res = await fetch(
        `/api/classes/${classId}/assignments/${assignmentId}/records/${record.id}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ status: nextStatus }),
        }
      );

      if (res.status === 409) {
        // 冲突：数据已被修改
        toast("数据已被其他用户修改，正在刷新...", "error");
        await fetchRecords(); // 重新获取数据
        return;
      }

      if (!res.ok) {
        toast("更新失败", "error");
        return;
      }

      const updatedRecord = await res.json();
      setRecords((prev) =>
        prev.map((r) => (r.id === record.id ? updatedRecord : r))
      );
    } catch {
      toast("更新失败", "error");
    } finally {
      setUpdatingId(null);
    }
  }

  const stats = {
    correct: records.filter((r) => r.status === "correct").length,
    revised: records.filter((r) => r.status === "revised").length,
    not_revised: records.filter((r) => r.status === "not_revised").length,
  };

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

  if (!assignment) {
    return (
      <div className="min-h-screen bg-gray-50">
        {teacher && <Header teacherName={teacher.displayName} />}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center justify-center h-64">
            <div className="text-gray-500">作业不存在或无权访问</div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {teacher && <Header teacherName={teacher.displayName} />}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <div className="flex items-center justify-between mb-6">
          <button
            onClick={() => router.push(`/classes/${classId}/assignments`)}
            className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 transition"
          >
            <ArrowLeft size={16} />
            返回作业列表
          </button>
          <button
            onClick={() =>
              router.push(
                `/classes/${classId}/assignments/${assignmentId}/report`
              )
            }
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm font-medium text-blue-700 bg-blue-50 rounded-lg hover:bg-blue-100 transition"
          >
            <BarChart3 size={14} />
            查看统计
          </button>
        </div>

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900 mb-2">
            {assignment.title}
          </h1>
          {assignment.description && (
            <p className="text-gray-600 text-sm mb-3">
              {assignment.description}
            </p>
          )}
          <div className="flex flex-wrap items-center gap-4 text-sm text-gray-500">
            <span>布置日期：{formatDate(assignment.assignedDate)}</span>
            {assignment.dueDate && (
              <span>截止日期：{formatDate(assignment.dueDate)}</span>
            )}
          </div>
        </div>

        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <div className="text-2xl font-bold text-green-700">
              {stats.correct}
            </div>
            <div className="text-xs text-gray-500 mt-1">全对</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <div className="text-2xl font-bold text-blue-700">
              {stats.revised}
            </div>
            <div className="text-xs text-gray-500 mt-1">已订正</div>
          </div>
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <div className="text-2xl font-bold text-red-700">
              {stats.not_revised}
            </div>
            <div className="text-xs text-gray-500 mt-1">未订正</div>
          </div>
        </div>

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">作业记录</h2>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            {statusFilterOptions.map((opt) => (
              <option key={opt.value} value={opt.value}>
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {recordsLoading ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <div className="text-gray-500 text-sm">加载中...</div>
          </div>
        ) : records.length === 0 ? (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <BookOpen size={40} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 text-sm">暂无记录</p>
          </div>
        ) : (
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
            {records.map((record) => {
              const status = statusMap[record.status];
              const isUpdating = updatingId === record.id;
              return (
                <button
                  key={record.id}
                  onClick={() => handleCardClick(record)}
                  disabled={isUpdating}
                  className={cn(
                    "bg-white rounded-xl border border-gray-200 p-4 text-left transition hover:shadow-md",
                    isUpdating && "opacity-60 cursor-not-allowed"
                  )}
                >
                  <div className="text-xs text-gray-400 mb-1">
                    {record.student.studentNo}
                  </div>
                  <div className="font-semibold text-gray-900 mb-2">
                    {record.student.name}
                  </div>
                  <span
                    className={cn(
                      "inline-block px-2 py-0.5 rounded-md text-xs font-medium",
                      status?.bg,
                      status?.color
                    )}
                  >
                    {isUpdating ? "更新中..." : status?.label || record.status}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}

export default function AssignmentDetailPage() {
  return (
    <ToastProvider>
      <AssignmentDetailContent />
    </ToastProvider>
  );
}
