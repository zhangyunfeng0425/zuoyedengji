"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, Download, BarChart3 } from "lucide-react";
import { ToastProvider, useToast } from "@/components/toast";
import Header from "@/components/header";
import { statusMap, formatDate, cn } from "@/lib/utils";

interface Teacher {
  id: number;
  username: string;
  displayName: string;
}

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

function RangeReportContent() {
  const router = useRouter();
  const params = useParams();
  const classId = params.classId as string;
  const { toast } = useToast();

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [assignments, setAssignments] = useState<AssignmentItem[]>([]);
  const [matrix, setMatrix] = useState<MatrixRow[]>([]);
  const [loading, setLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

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

  useEffect(() => {
    fetchTeacher();
  }, [fetchTeacher]);

  async function handleSearch(e: React.FormEvent) {
    e.preventDefault();
    if (!startDate || !endDate) {
      toast("请选择开始日期和结束日期", "error");
      return;
    }

    if (new Date(startDate) > new Date(endDate)) {
      toast("开始日期不能晚于结束日期", "error");
      return;
    }

    setLoading(true);
    setHasSearched(true);
    try {
      const res = await fetch(
        `/api/classes/${classId}/reports/range?startDate=${startDate}&endDate=${endDate}`
      );
      if (!res.ok) {
        toast("查询失败", "error");
        return;
      }
      const data = await res.json();
      setAssignments(data.assignments);
      setMatrix(data.matrix);
    } catch {
      toast("查询失败", "error");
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
        return statusMap[status]?.label || status || "—";
      }),
    ]);

    const csv = [headers, ...rows]
      .map((row) =>
        row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(",")
      )
      .join("\n");

    const blob = new Blob(["﻿" + csv], {
      type: "text/csv;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `作业统计_${startDate}_${endDate}.csv`;
    a.click();
    URL.revokeObjectURL(url);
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

        <h1 className="text-2xl font-bold text-gray-900 mb-6">时间段统计</h1>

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
                required
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loading}
              className="px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 disabled:opacity-50 transition"
            >
              {loading ? "查询中..." : "查询"}
            </button>
            {hasSearched && assignments.length > 0 && (
              <button
                type="button"
                onClick={exportCSV}
                className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-green-600 rounded-lg hover:bg-green-700 transition"
              >
                <Download size={16} />
                导出 CSV
              </button>
            )}
          </div>
        </form>

        {hasSearched && assignments.length === 0 && (
          <div className="bg-white rounded-xl border border-gray-200 p-12 text-center">
            <BarChart3 size={40} className="mx-auto text-gray-300 mb-4" />
            <p className="text-gray-500 text-sm">该时间段内无作业记录</p>
          </div>
        )}

        {hasSearched && assignments.length > 0 && (
          <div className="bg-white rounded-xl border border-gray-200 overflow-x-auto">
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider sticky left-0 bg-gray-50 z-10">
                    学号
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider sticky left-0 bg-gray-50 z-10">
                    姓名
                  </th>
                  {assignments.map((a) => (
                    <th
                      key={a.id}
                      className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider min-w-[120px]"
                    >
                      <div>{a.title}</div>
                      <div className="text-gray-400 font-normal">
                        {formatDate(a.assignedDate)}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {matrix.map((row) => (
                  <tr key={row.student.id} className="hover:bg-gray-50 transition">
                    <td className="px-4 py-3 text-sm text-gray-900 sticky left-0 bg-white z-10">
                      {row.student.studentNo}
                    </td>
                    <td className="px-4 py-3 text-sm text-gray-900 sticky left-0 bg-white z-10">
                      {row.student.name}
                    </td>
                    {assignments.map((a) => {
                      const status = row.statuses[`a_${a.id}`];
                      const style = statusMap[status];
                      return (
                        <td key={a.id} className="px-4 py-3">
                          <span
                            className={cn(
                              "inline-block px-2 py-0.5 rounded-md text-xs font-medium",
                              style?.bg,
                              style?.color
                            )}
                          >
                            {style?.label || status || "—"}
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

export default function RangeReportPage() {
  return (
    <ToastProvider>
      <RangeReportContent />
    </ToastProvider>
  );
}
