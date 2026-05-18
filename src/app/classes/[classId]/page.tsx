"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter, useParams } from "next/navigation";
import { Users, BookOpen, BarChart3, ArrowLeft, ChevronRight } from "lucide-react";
import { ToastProvider } from "@/components/toast";
import Header from "@/components/header";
import { formatDate } from "@/lib/utils";

interface Teacher {
  id: number;
  username: string;
  displayName: string;
}

interface ClassDetail {
  id: number;
  name: string;
  description: string | null;
  createdAt: string;
  studentsCount: number;
  assignmentsCount: number;
}

interface Assignment {
  id: number;
  title: string;
  assignedDate: string;
  dueDate: string | null;
  _count: {
    records: number;
  };
}

function ClassDetailContent() {
  const router = useRouter();
  const params = useParams();
  const classId = params.classId as string;

  const [teacher, setTeacher] = useState<Teacher | null>(null);
  const [classDetail, setClassDetail] = useState<ClassDetail | null>(null);
  const [assignments, setAssignments] = useState<Assignment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchTeacher = useCallback(async () => {
    try {
      const res = await fetch("/api/auth/me");
      console.log("[ClassDetail] fetchTeacher status:", res.status);
      if (!res.ok) {
        setError("登录状态已过期，请重新登录");
        return false;
      }
      const data = await res.json();
      setTeacher(data);
      return true;
    } catch (err) {
      console.error("[ClassDetail] fetchTeacher error:", err);
      setError("验证登录状态失败");
      return false;
    }
  }, []);

  const fetchClassDetail = useCallback(async () => {
    try {
      console.log("[ClassDetail] fetching class:", classId);
      const res = await fetch(`/api/classes/${classId}`);
      console.log("[ClassDetail] fetchClassDetail status:", res.status);
      if (res.status === 404) {
        setError("班级不存在或无权访问");
        return false;
      }
      if (res.status === 401) {
        setError("登录状态已过期，请重新登录");
        return false;
      }
      if (!res.ok) {
        const text = await res.text();
        console.error("[ClassDetail] fetchClassDetail error body:", text);
        setError("获取班级信息失败");
        return false;
      }
      const data = await res.json();
      console.log("[ClassDetail] class data:", data);
      setClassDetail(data);
      return true;
    } catch (err) {
      console.error("[ClassDetail] fetchClassDetail error:", err);
      setError("获取班级信息失败");
      return false;
    }
  }, [classId]);

  const fetchAssignments = useCallback(async () => {
    try {
      const res = await fetch(`/api/classes/${classId}/assignments`);
      console.log("[ClassDetail] fetchAssignments status:", res.status);
      if (!res.ok) {
        return false;
      }
      const data = await res.json();
      setAssignments(data.slice(0, 5));
      return true;
    } catch (err) {
      console.error("[ClassDetail] fetchAssignments error:", err);
      return false;
    }
  }, [classId]);

  useEffect(() => {
    async function init() {
      setLoading(true);
      setError(null);
      const teacherOk = await fetchTeacher();
      if (!teacherOk) {
        setLoading(false);
        return;
      }
      await fetchClassDetail();
      await fetchAssignments();
      setLoading(false);
    }
    init();
  }, [fetchTeacher, fetchClassDetail, fetchAssignments]);

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex items-center justify-center h-64">
            <div className="text-gray-500">加载中...</div>
          </div>
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="min-h-screen bg-gray-50">
        {teacher && <Header teacherName={teacher.displayName} />}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="text-red-500 mb-4">{error}</div>
            <button
              onClick={() => router.push("/dashboard")}
              className="text-blue-600 hover:text-blue-800 underline"
            >
              返回班级列表
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!classDetail) {
    return (
      <div className="min-h-screen bg-gray-50">
        {teacher && <Header teacherName={teacher.displayName} />}
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
          <div className="flex flex-col items-center justify-center h-64 text-center">
            <div className="text-gray-500 mb-4">无法加载班级信息</div>
            <button
              onClick={() => window.location.reload()}
              className="text-blue-600 hover:text-blue-800 underline mr-4"
            >
              刷新页面
            </button>
            <button
              onClick={() => router.push("/dashboard")}
              className="text-blue-600 hover:text-blue-800 underline"
            >
              返回班级列表
            </button>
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
          onClick={() => router.push("/dashboard")}
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900 mb-6 transition"
        >
          <ArrowLeft size={16} />
          返回班级列表
        </button>

        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 mb-2">{classDetail.name}</h1>
            {classDetail.description && (
              <p className="text-gray-600 text-sm">{classDetail.description}</p>
            )}
          </div>
          <button
            onClick={() => router.push(`/classes/${classId}/students`)}
            className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition"
          >
            <Users size={16} />
            导入学生名单
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-10">
          <div
            onClick={() => router.push(`/classes/${classId}/students`)}
            className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-blue-50 rounded-lg group-hover:bg-blue-100 transition">
                <Users size={20} className="text-blue-600" />
              </div>
              <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600 transition" />
            </div>
            <div className="text-2xl font-bold text-gray-900">{classDetail.studentsCount}</div>
            <div className="text-sm text-gray-500 mt-1">学生名单</div>
          </div>

          <div
            onClick={() => router.push(`/classes/${classId}/assignments`)}
            className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-green-50 rounded-lg group-hover:bg-green-100 transition">
                <BookOpen size={20} className="text-green-600" />
              </div>
              <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600 transition" />
            </div>
            <div className="text-2xl font-bold text-gray-900">{classDetail.assignmentsCount}</div>
            <div className="text-sm text-gray-500 mt-1">作业任务</div>
          </div>

          <div
            onClick={() => router.push(`/classes/${classId}/reports/range`)}
            className="bg-white rounded-xl border border-gray-200 p-6 hover:shadow-md transition cursor-pointer group"
          >
            <div className="flex items-center justify-between mb-4">
              <div className="p-2 bg-purple-50 rounded-lg group-hover:bg-purple-100 transition">
                <BarChart3 size={20} className="text-purple-600" />
              </div>
              <ChevronRight size={16} className="text-gray-400 group-hover:text-gray-600 transition" />
            </div>
            <div className="text-lg font-semibold text-gray-900">查看</div>
            <div className="text-sm text-gray-500 mt-1">统计报表</div>
          </div>
        </div>

        <div>
          <h2 className="text-lg font-semibold text-gray-900 mb-4">最近作业</h2>
          {assignments.length === 0 ? (
            <div className="bg-white rounded-xl border border-gray-200 p-8 text-center">
              <BookOpen size={40} className="mx-auto text-gray-300 mb-4" />
              <p className="text-gray-500 text-sm">暂无作业</p>
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-gray-200 divide-y divide-gray-100">
              {assignments.map((assignment) => (
                <div
                  key={assignment.id}
                  onClick={() => router.push(`/classes/${classId}/assignments/${assignment.id}`)}
                  className="p-4 flex items-center justify-between hover:bg-gray-50 transition cursor-pointer"
                >
                  <div>
                    <div className="font-medium text-gray-900">{assignment.title}</div>
                    <div className="text-sm text-gray-500 mt-1">
                      布置日期：{formatDate(assignment.assignedDate)}
                      {assignment.dueDate && (
                        <span className="ml-4">截止日期：{formatDate(assignment.dueDate)}</span>
                      )}
                    </div>
                  </div>
                  <ChevronRight size={16} className="text-gray-400" />
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default function ClassDetailPage() {
  return (
    <ToastProvider>
      <ClassDetailContent />
    </ToastProvider>
  );
}
