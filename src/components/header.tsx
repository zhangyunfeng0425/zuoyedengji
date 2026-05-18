"use client";

import { useRouter } from "next/navigation";
import { LogOut, User } from "lucide-react";

interface HeaderProps {
  teacherName: string;
}

export default function Header({ teacherName }: HeaderProps) {
  const router = useRouter();

  async function handleLogout() {
    try {
      await fetch("/api/auth/logout", { method: "POST", credentials: "include" });
      router.push("/login");
    } catch {
      // ignore
    }
  }

  return (
    <header className="bg-white border-b border-gray-200 sticky top-0 z-40">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h1
            className="text-xl font-bold text-gray-900 cursor-pointer"
            onClick={() => router.push("/dashboard")}
          >
            教师作业管理系统
          </h1>
        </div>
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5 text-sm text-gray-600">
            <User size={16} />
            <span>{teacherName}</span>
          </div>
          <button
            onClick={handleLogout}
            className="flex items-center gap-1.5 text-sm text-gray-600 hover:text-red-600 transition"
          >
            <LogOut size={16} />
            退出
          </button>
        </div>
      </div>
    </header>
  );
}
