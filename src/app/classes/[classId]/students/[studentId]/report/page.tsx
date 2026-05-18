"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { ToastProvider, useToast } from "@/components/toast";
import Header from "@/components/header";
import { statusMap, formatDate, cn } from "@/lib/utils";

interface Teacher {
  id: number;
  username: string;
  displayName: string;
}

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

function StudentReportContent() {
  const router = useRouter();
  const params = useParams();
  const classId = params.classId as string;
  const studentId = params.studentId as string;
  const { toast } = useToast();

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [studentName, setStudentName] = useState("");
  const [studentNo, setStudentNo] = useState("");
  const [records, setRecords] = useState<RecordItem[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [filterStatus, setFilterStatus] = useState("");
  const [loading, setLoading] = useState(true);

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

  const fetchData = useCallback(async () => {
    if (startDate && endDate && new Date(startDate) > new Date(endDate)) {
      toast("开始日期不能晚于结束日期", "error");
      return;
    }
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (startDate) query.set("startDate", startDate);
      if (endDate) query.set("endDate", endDate);
      if (filterStatus) query.set("status", filterStatus);

      const res = await fetch(
        `/api/classes/${classId}/students/${studentId}/report?${query.toString()}`
      );
      if (!res.ok) {
        toast("获取学生统计失败", "error");
        return;
      }
      const data = await res.json();
      setStudentName(data.student.name);
      setStudentNo(data.student.studentNo);
      setRecords(data.records);
      setStats(data.stats);
    } catch {
      toast("获取学生统计失败", "error");
    } finally {
      setLoading(false);
    }
  }, [classId, studentId, startDate, endDate, filterStatus, toast]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      await fetchTeacher();
      await fetchData();
    }
    init();
  }, [fetchTeacher, fetchData]);

  return (
    <div className="min-h-screen bg-gray-50">
      {teacher && <Header teacherName={teacher.displayName} />}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button
          onClick={() => router.push(`/classes/${classId}/students`)}
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 mb-6 transition"
        >
          <ArrowLeft size={16} />
          返回学生列表
        </button>

        <div className="mb-6">
          <h1 className="text-2xl font-bold text-gray-900">
            {studentName} ({studentNo})
          </h1>
          <p className="text-gray-500 text-sm mt-1">作业历史与统计</p>
        </div>

        {stats && (
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-4 mb-6">
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
              <div className="text-xs text-gray-500 mt-1">作业总数</div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-green-700">{stats.correct}</div>
              <div className="text-xs text-gray-500 mt-1">全对</div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-blue-700">{stats.revised}</div>
              <div className="text-xs text-gray-500 mt-1">已订正</div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-red-700">{stats.notRevised}</div>
              <div className="text-xs text-gray-500 mt-1">未订正</div>
            </div>
            <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
              <div className="text-2xl font-bold text-purple-700">{stats.correctRate}%</div>
              <div className="text-xs text-gray-500 mt-1">全对率</div>
            </div>
          </div>
        )}

        <div className="bg-white rounded-xl border border-gray-200 p-6 mb-6">
          <div className="flex flex-wrap items-end gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                开始日期
              </label>
              <input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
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
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                状态筛选
              </label>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm bg-white"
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
              className="px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {loading ? "查询中..." : "查询"}
            </button>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          <table className="min-w-full divide-y divide-gray-200">
            <thead className="bg-gray-50">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  日期
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  作业标题
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  状态
                </th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                  备注
                </th>
              </tr>
            </thead>
            <tbody className="bg-white divide-y divide-gray-100">
              {records.map((record) => {
                const status = statusMap[record.status];
                return (
                  <tr key={record.id} className="hover:bg-gray-50 transition">
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {formatDate(record.assignment.assignedDate)}
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-900">
                      {record.assignment.title}
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={cn(
                          "inline-block px-2 py-0.5 rounded-md text-xs font-medium",
                          status?.bg,
                          status?.color
                        )}
                      >
                        {status?.label || record.status}
                      </span>
                    </td>
                    <td className="px-6 py-4 text-sm text-gray-500">
                      {record.note || "—"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {records.length === 0 && !loading && (
            <div className="text-center py-8">
              <BookOpen size={40} className="mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500 text-sm">无记录</p>
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function StudentReportPage() {
  return (
    <ToastProvider>
      <StudentReportContent />
    </ToastProvider>
  );
}
