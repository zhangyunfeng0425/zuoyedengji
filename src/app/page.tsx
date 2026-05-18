import { redirect } from "next/navigation";
import { getSessionTeacherId } from "@/lib/auth";

export default async function Home() {
  const teacherId = await getSessionTeacherId();
  if (teacherId) {
    redirect("/dashboard");
  } else {
    redirect("/login");
  }
}
