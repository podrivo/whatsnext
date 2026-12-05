import { NextResponse } from "next/server";
import { listTodos } from "@/lib/db";
import { loadTodayPlan } from "@/lib/plan";
import { jsonError } from "@/lib/errors";

export async function GET() {
  try {
    const [todos, { plan, todo, day }] = await Promise.all([
      listTodos(),
      loadTodayPlan(),
    ]);
    return NextResponse.json({ todos, plan, todo, day });
  } catch (e) {
    return jsonError(e);
  }
}
