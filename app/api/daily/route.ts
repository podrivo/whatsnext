import { NextRequest, NextResponse } from "next/server";
import { checkCronAuth } from "@/lib/auth";
import { deleteStaleDoneTodos, getTodo, upsertPlan } from "@/lib/db";
import { computeAndStore } from "@/lib/plan";
import { sendDailyEmail } from "@/lib/mail";
import { jsonError } from "@/lib/errors";

export async function POST(req: NextRequest) {
  if (!checkCronAuth(req.headers.get("authorization"))) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const force =
      req.nextUrl.searchParams.get("force") === "1" ||
      (await req
        .clone()
        .json()
        .then((b: { force?: boolean }) => b?.force === true)
        .catch(() => false));

    await deleteStaleDoneTodos();

    // Sticky: same open recommendation until reply / refresh / done
    let plan = await computeAndStore(false);

    const todo = plan.recommended_todo_id
      ? await getTodo(plan.recommended_todo_id)
      : null;

    const result = await sendDailyEmail({ plan, todo, force });
    if ("error" in result) {
      return NextResponse.json(
        { error: result.error, detail: "Resend send failed" },
        { status: 502 },
      );
    }

    plan = await upsertPlan({
      ...plan,
      email_id: result.id,
    });

    return NextResponse.json({ ok: true, emailId: result.id, plan });
  } catch (e) {
    return jsonError(e);
  }
}
