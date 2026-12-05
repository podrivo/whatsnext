import {
  getPlan,
  getTodo,
  listOpenTodos,
  upsertPlan,
} from "@/lib/db";
import { recommendNext } from "@/lib/ai";
import { todayKey } from "@/lib/day";
import type { DailyPlan, Todo } from "@/lib/types";

export async function computeAndStore(force: boolean): Promise<DailyPlan> {
  const day = todayKey();
  if (!force) {
    const existing = await getPlan(day);
    if (existing) return existing;
  }
  const open = await listOpenTodos();
  const rec = await recommendNext(open);
  return upsertPlan({
    day,
    recommended_todo_id: rec.todoId,
    headline: rec.headline,
    rationale: rec.rationale,
    context_summary: rec.contextSummary,
    email_id: null,
  });
}

export async function loadTodayPlan(): Promise<{
  plan: DailyPlan;
  todo: Todo | null;
  day: string;
}> {
  const day = todayKey();
  let plan = await getPlan(day);
  if (!plan) {
    plan = await computeAndStore(false);
  }
  const todo = plan.recommended_todo_id
    ? await getTodo(plan.recommended_todo_id)
    : null;
  return { plan, todo, day };
}
