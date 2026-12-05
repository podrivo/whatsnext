import { NextRequest, NextResponse } from "next/server";
import {
  getPlan,
  getTodo,
  listOpenTodos,
  upsertPlan,
  updateTodo,
} from "@/lib/db";
import { computeAndStore, loadTodayPlan } from "@/lib/plan";
import { todayKey } from "@/lib/day";
import { jsonError } from "@/lib/errors";

export async function GET() {
  try {
    const { plan, todo, day } = await loadTodayPlan();
    return NextResponse.json({ plan, todo, day });
  } catch (e) {
    return jsonError(e);
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json().catch(() => ({}));
    const action = body.action as string | undefined;

    if (action === "done") {
      const day = todayKey();
      const plan = await getPlan(day);
      if (plan?.recommended_todo_id) {
        const todo = await getTodo(plan.recommended_todo_id);
        if (todo && !todo.is_done) {
          await updateTodo(todo.id, { is_done: true });
        }
      }
      const open = await listOpenTodos();
      const next = open[0] ?? null;
      const updated = await upsertPlan({
        day,
        recommended_todo_id: next?.id ?? null,
        headline: next?.title ?? "Inbox zero",
        rationale: "",
        context_summary: plan?.context_summary ?? "",
        email_id: plan?.email_id ?? null,
      });
      return NextResponse.json({
        plan: updated,
        todo: next,
        day,
      });
    }

    const force = action === "refresh" || body.force === true;
    const plan = await computeAndStore(force);
    const todo = plan.recommended_todo_id
      ? await getTodo(plan.recommended_todo_id)
      : null;
    return NextResponse.json({ plan, todo, day: plan.day });
  } catch (e) {
    return jsonError(e);
  }
}
