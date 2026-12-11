import {
  getLatestPlan,
  getPlan,
  getTodo,
  listOpenTodos,
  upsertPlan,
} from "@/lib/db";
import { recommendNext } from "@/lib/ai";
import { todayKey } from "@/lib/day";
import type { DailyPlan, Todo } from "@/lib/types";

/**
 * Today's plan. Without force: reuse today's row, else carry forward the last
 * recommendation while that todo is still open (until a reply / refresh).
 */
export async function computeAndStore(force: boolean): Promise<DailyPlan> {
  const day = todayKey();
  if (!force) {
    const existing = await getPlan(day);
    if (existing) {
      if (!existing.recommended_todo_id) return existing;
      const current = await getTodo(existing.recommended_todo_id);
      if (current && !current.is_done) return existing;
      // Recommended todo was done/deleted without a plan advance — pick next.
    } else {
      const latest = await getLatestPlan();
      if (latest?.recommended_todo_id) {
        const sticky = await getTodo(latest.recommended_todo_id);
        if (sticky && !sticky.is_done) {
          return upsertPlan({
            day,
            recommended_todo_id: sticky.id,
            headline: latest.headline || sticky.title,
            rationale: latest.rationale,
            context_summary: latest.context_summary,
            email_id: null,
          });
        }
      }
    }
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
  plan: DailyPlan | null;
  todo: Todo | null;
  day: string;
}> {
  const day = todayKey();
  const plan = await getPlan(day);
  const todo = plan?.recommended_todo_id
    ? await getTodo(plan.recommended_todo_id)
    : null;
  return { plan, todo, day };
}
