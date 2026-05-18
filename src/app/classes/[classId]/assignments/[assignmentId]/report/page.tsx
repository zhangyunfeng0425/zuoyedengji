"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { ArrowLeft, BookOpen } from "lucide-react";
import { ToastProvider, useToast } from "@/components/toast";
import Header from "@/components/header";
import { statusMap, cn } from "@/lib/utils";

interface Teacher {
  id: number;
  username: string;
  displayName: string;
}

interface ReportRecord {
  id: number;
  status: string;
  student: {
    studentNo: string;
    name: string;
  };
}

interface Stats {
  total: number;
  correct: number;
  revised: number;
  notRevised: number;
}

function AssignmentReportContent() {
  const router = useRouter();
  const params = useParams();
  const classId = params.classId as string;
  const assignmentId = params.assignmentId as string;
  const { toast } = useToast();

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [records, setRecords] = useState<ReportRecord[]>([]);
  const [stats, setStats] = useState<Stats>({
    total: 0,
    correct: 0,
    revised: 0,
    notRevised: 0,
  });
  const [filter, setFilter] = useState("");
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

  const fetchReport = useCallback(async () => {
    setLoading(true);
    try {
      const url = new URL(
        `/api/classes/${classId}/assignments/${assignmentId}/report`,
        window.location.origin
      );
      if (filter) {
        url.searchParams.set("status", filter);
      }
      const res = await fetch(url.toString());
      if (!res.ok) {
        toast("获取作业统计失败", "error");
        return;
      }
      const data = await res.json();
      setRecords(data.records);
      setStats(data.stats);
    } catch {
      toast("获取作业统计失败", "error");
    } finally {
      setLoading(false);
    }
  }, [classId, assignmentId, filter, toast]);

  useEffect(() => {
    async function init() {
      await fetchTeacher();
      await fetchReport();
    }
    init();
  }, [fetchTeacher, fetchReport]);

  return (
    <div className="min-h-screen bg-gray-50">
      {teacher && <Header teacherName={teacher.displayName} />}
      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <button
          onClick={() =>
            router.push(`/classes/${classId}/assignments/${assignmentId}`)
          }
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 mb-6 transition"
        >
          <ArrowLeft size={16} />
          返回作业详情
        </button>

        <h1 className="text-2xl font-bold text-gray-900 mb-6">
          作业完成情况统计
        </h1>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-6">
          <div className="bg-white rounded-xl border border-gray-200 p-4 text-center">
            <div className="text-2xl font-bold text-gray-900">{stats.total}</div>
            <div className="text-xs text-gray-500 mt-1">总人数</div>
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
        </div>

        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-gray-900">学生列表</h2>
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
          >
            <option value="">全部</option>
            <option value="correct">全对</option>
            <option value="revised">已订正</option>
            <option value="not_revised">未订正</option>
          </select>
        </div>

        <div className="bg-white rounded-xl border border-gray-200 overflow-hidden">
          {loading ? (
            <div className="p-12 text-center text-gray-500">加载中...</div>
          ) : records.length === 0 ? (
            <div className="p-12 text-center">
              <BookOpen size={40} className="mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500 text-sm">无记录</p>
            </div>
          ) : (
            <table className="min-w-full divide-y divide-gray-200">
              <thead className="bg-gray-50">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    学号
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    姓名
                  </th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                    状态
                  </th>
                </tr>
              </thead>
              <tbody className="bg-white divide-y divide-gray-100">
                {records.map((record) => {
                  const status = statusMap[record.status];
                  return (
                    <tr key={record.id} className="hover:bg-gray-50 transition">
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {record.student.studentNo}
                      </td>
                      <td className="px-6 py-4 text-sm text-gray-900">
                        {record.student.name}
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

export default function AssignmentReportPage() {
  return (
    <ToastProvider>
      <AssignmentReportContent />
    </ToastProvider>
  );
}
