import { Resend } from "resend";
import type { DailyPlan, Todo } from "./types";

export async function sendDailyEmail(opts: {
  plan: DailyPlan;
  todo: Todo | null;
  /** When set, bypasses the once-per-day idempotency key (for manual tests). */
  force?: boolean;
}): Promise<{ id: string } | { error: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.RESEND_FROM || "WhatsNext <onboarding@resend.dev>";
  const to = process.env.WHATSNEXT_TO_EMAIL;
  if (!apiKey) return { error: "RESEND_API_KEY missing" };
  if (!to) return { error: "WHATSNEXT_TO_EMAIL missing" };

  const appUrl = process.env.APP_URL?.replace(/\/$/, "") || "";
  const title = opts.todo?.title ?? opts.plan.headline;
  const estimate = opts.todo?.estimate_minutes
    ? `~${opts.todo.estimate_minutes} min`
    : "";
  const link = appUrl
    ? `<p><a href="${appUrl}">Open WhatsNext</a></p>`
    : "";

  const html = `
    <div style="font-family: system-ui, sans-serif; line-height: 1.5; color: #111;">
      <h1 style="font-size: 24px; margin: 0 0 16px;">${escapeHtml(title)}${estimate ? ` · ${escapeHtml(estimate)}` : ""}</h1>
      <p style="font-size: 12px; color: #888; margin: 0 0 4px;"><em>not today</em> → keep this task, send another for today</p>
      <p style="font-size: 12px; color: #888; margin: 0 0 4px;"><em>skip</em> / <em>too easy</em> / anything → new task</p>
      <p style="font-size: 12px; color: #888; margin: 0 0 16px;"><em>done</em> → marks current done, then new task</p>
      ${link}
    </div>
  `.trim();

  const resend = new Resend(apiKey);
  const { data, error } = await resend.emails.send(
    {
      from,
      to: [to],
      subject: `Next: ${opts.plan.headline}`,
      html,
    },
    {
      idempotencyKey: opts.force
        ? `whatsnext-daily/${opts.plan.day}/test-${Date.now()}`
        : `whatsnext-daily/${opts.plan.day}`,
    },
  );

  if (error) return { error: error.message };
  if (!data?.id) return { error: "No email id returned" };
  return { id: data.id };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
