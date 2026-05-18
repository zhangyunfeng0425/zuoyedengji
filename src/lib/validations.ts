import { z } from "zod";

export const registerSchema = z.object({
  username: z
    .string()
    .min(3, "用户名至少 3 个字符")
    .max(50, "用户名最多 50 个字符"),
  password: z
    .string()
    .min(6, "密码至少 6 个字符")
    .max(100, "密码最多 100 个字符"),
  displayName: z
    .string()
    .min(1, "显示名不能为空")
    .max(50, "显示名最多 50 个字符"),
});

export const loginSchema = z.object({
  username: z.string().min(1, "用户名不能为空"),
  password: z.string().min(1, "密码不能为空"),
});

export const classSchema = z.object({
  name: z.string().min(1, "班级名称不能为空").max(100, "班级名称最多 100 个字符"),
  description: z.string().max(500, "班级描述最多 500 个字符").optional(),
});

export const studentSchema = z.object({
  studentNo: z
    .string()
    .min(1, "学号不能为空")
    .max(50, "学号最多 50 个字符"),
  name: z.string().min(1, "姓名不能为空").max(50, "姓名最多 50 个字符"),
});

export const assignmentSchema = z.object({
  title: z.string().min(1, "作业标题不能为空").max(200, "作业标题最多 200 个字符"),
  description: z.string().max(1000, "作业说明最多 1000 个字符").optional(),
  assignedDate: z.string().min(1, "布置日期不能为空"),
  dueDate: z.string().optional(),
});

export const recordUpdateSchema = z.object({
  status: z.enum(["correct", "revised", "not_revised"]),
  note: z.string().max(500, "备注最多 500 个字符").optional(),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type ClassInput = z.infer<typeof classSchema>;
export type StudentInput = z.infer<typeof studentSchema>;
export type AssignmentInput = z.infer<typeof assignmentSchema>;
export type RecordUpdateInput = z.infer<typeof recordUpdateSchema>;
