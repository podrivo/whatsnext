"use client";

import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import styles from "./page.module.css";
import type { DailyPlan, Todo } from "@/lib/types";

export default function HomePage() {
  const router = useRouter();
  const [todos, setTodos] = useState<Todo[]>([]);
  const [plan, setPlan] = useState<DailyPlan | null>(null);
  const [planTodo, setPlanTodo] = useState<Todo | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/bootstrap");
      if (res.status === 401) {
        router.replace("/login");
        return;
      }
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiError(data, "Load failed"));
      setTodos(data.todos ?? []);
      setPlan(data.plan ?? null);
      setPlanTodo(data.todo ?? null);
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Load failed");
    } finally {
      setLoading(false);
    }
  }, [router]);

  useEffect(() => {
    void load();
  }, [load]);

  const roots = useMemo(
    () =>
      todos
        .filter((t) => !t.parent_id)
        .sort((a, b) => Number(a.is_done) - Number(b.is_done)),
    [todos],
  );
  const childrenOf = useCallback(
    (id: string) =>
      todos
        .filter((t) => t.parent_id === id)
        .sort((a, b) => Number(a.is_done) - Number(b.is_done)),
    [todos],
  );

  async function addTodos(e: FormEvent) {
    e.preventDefault();
    const lines = draft
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length === 0) return;
    setBusy(true);
    try {
      const res = await fetch("/api/todos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ lines }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiError(data, "Add failed"));
      setTodos(data.todos ?? []);
      setDraft("");
      toast.success(
        lines.length === 1 ? "Todo added" : `${lines.length} todos added`,
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Add failed");
    } finally {
      setBusy(false);
    }
  }

  async function toggleDone(todo: Todo) {
    setBusy(true);
    try {
      const res = await fetch("/api/todos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: todo.id, is_done: !todo.is_done }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiError(data, "Update failed"));
      setTodos(data.todos ?? []);
      toast.success(todo.is_done ? "Marked not done" : "Marked done");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Update failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeTodo(id: string) {
    setBusy(true);
    try {
      const res = await fetch(`/api/todos?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiError(data, "Delete failed"));
      setTodos(data.todos ?? []);
      toast.success("Todo deleted");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function renameTodo(id: string, title: string) {
    setBusy(true);
    try {
      const res = await fetch("/api/todos", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, title }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiError(data, "Rename failed"));
      setTodos(data.todos ?? []);
      toast.success("Todo updated");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Rename failed");
      throw err;
    } finally {
      setBusy(false);
    }
  }

  async function planAction(action: "done" | "refresh") {
    setBusy(true);
    try {
      const res = await fetch("/api/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(formatApiError(data, "Plan failed"));
      setPlan(data.plan ?? null);
      setPlanTodo(data.todo ?? null);
      if (action === "done") {
        const todosRes = await fetch("/api/todos");
        const todosData = await todosRes.json();
        if (todosRes.ok) setTodos(todosData.todos ?? []);
        toast.success("Marked done — next plan ready");
      } else {
        toast.success("Plan refreshed");
      }
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Plan failed");
    } finally {
      setBusy(false);
    }
  }

  async function logout() {
    await fetch("/api/login", { method: "DELETE" });
    router.replace("/login");
  }

  return (
    <main className={styles.main}>
      <header className={styles.topBar}>
        <p className={styles.eyebrow}>What's next?</p>
        <div className={styles.topBarActions}>
          <button
            type="button"
            className={styles.linkBtn}
            disabled={busy || loading}
            onClick={() => planAction("refresh")}
          >
            Refresh plan
          </button>
          <button type="button" className={styles.linkBtn} onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <section className={styles.card}>
        {loading ? (
          <p className={styles.empty}>Loading…</p>
        ) : plan ? (
          <>
            <h2 className={styles.headline}>{plan.headline}</h2>
            {planTodo?.estimate_minutes != null && (
              <p className={styles.meta}>~{planTodo.estimate_minutes} min</p>
            )}
            <div className={styles.row}>
              <button
                type="button"
                className={`${styles.primary} ${styles.withIcon}`}
                disabled={busy || !planTodo}
                onClick={() => planAction("done")}
              >
                Mark as done
                <CheckIcon />
              </button>
            </div>
          </>
        ) : (
          <p className={styles.empty}>
            No plan yet. Add todos, then refresh — or wait for the morning
            email.
          </p>
        )}
      </section>

      <form className={styles.form} onSubmit={addTodos}>
        <label className={styles.label}>
          One item per line:
          <textarea
            className={styles.textarea}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) {
                e.preventDefault();
                e.currentTarget.form?.requestSubmit();
              }
            }}
            placeholder="Type here"
            disabled={busy}
          />
        </label>
        <button className={styles.primary} type="submit" disabled={busy}>
          Add <span className={styles.shortcut}>⌘↵</span>
        </button>
      </form>

      <ul className={styles.list}>
        {roots.length === 0 && (
          <li className={styles.empty}>No todos yet.</li>
        )}
        {roots.map((todo) => (
          <TodoBranch
            key={todo.id}
            todo={todo}
            childTodos={childrenOf(todo.id)}
            busy={busy}
            onToggle={toggleDone}
            onRemove={removeTodo}
            onRename={renameTodo}
          />
        ))}
      </ul>
    </main>
  );
}

function formatApiError(
  data: { error?: string; detail?: string; code?: string },
  fallback: string,
): string {
  const parts = [data.error || fallback];
  if (data.code) parts.push(`(${data.code})`);
  if (data.detail) parts.push(data.detail);
  return parts.join(" — ");
}

function CheckIcon() {
  return (
    <svg
      className={styles.icon}
      width="14"
      height="14"
      viewBox="0 0 16 16"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M3.5 8.5 6.5 11.5 12.5 4.5"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function TodoBranch({
  todo,
  childTodos,
  busy,
  onToggle,
  onRemove,
  onRename,
}: {
  todo: Todo;
  childTodos: Todo[];
  busy: boolean;
  onToggle: (t: Todo) => void;
  onRemove: (id: string) => void;
  onRename: (id: string, title: string) => Promise<void>;
}) {
  return (
    <>
      <TodoRow
        todo={todo}
        busy={busy}
        onToggle={onToggle}
        onRemove={onRemove}
        onRename={onRename}
      />
      {childTodos.map((child) => (
        <TodoRow
          key={child.id}
          todo={child}
          busy={busy}
          className={styles.child}
          onToggle={onToggle}
          onRemove={onRemove}
          onRename={onRename}
        />
      ))}
    </>
  );
}

function TodoRow({
  todo,
  busy,
  className,
  onToggle,
  onRemove,
  onRename,
}: {
  todo: Todo;
  busy: boolean;
  className?: string;
  onToggle: (t: Todo) => void;
  onRemove: (id: string) => void;
  onRename: (id: string, title: string) => Promise<void>;
}) {
  const [editing, setEditing] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [titleDraft, setTitleDraft] = useState(todo.title);

  useEffect(() => {
    if (!editing) setTitleDraft(todo.title);
  }, [todo.title, editing]);

  async function save() {
    const next = titleDraft.trim();
    if (!next) {
      setTitleDraft(todo.title);
      setEditing(false);
      return;
    }
    if (next === todo.title) {
      setEditing(false);
      return;
    }
    try {
      await onRename(todo.id, next);
      setEditing(false);
    } catch {
      // keep editing; error shown by parent
    }
  }

  function cancel() {
    setTitleDraft(todo.title);
    setEditing(false);
  }

  return (
    <li
      className={`${styles.item} ${todo.is_done && !editing ? styles.itemDone : ""} ${className ?? ""}`}
    >
      <div className={styles.itemBody}>
        {editing ? (
          <input
            className={styles.itemTitleInput}
            value={titleDraft}
            autoFocus
            disabled={busy}
            onChange={(e) => setTitleDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                void save();
              }
              if (e.key === "Escape") cancel();
            }}
          />
        ) : (
          <div className={styles.itemTitle}>{todo.title}</div>
        )}
        {!editing && todo.estimate_minutes != null && (
          <div className={styles.itemMeta}>~{todo.estimate_minutes} min</div>
        )}
      </div>
      {editing ? (
        <div className={styles.itemActions}>
          <button
            type="button"
            className={styles.edit}
            disabled={busy}
            onClick={() => void save()}
          >
            Save
          </button>
          <button
            type="button"
            className={styles.edit}
            disabled={busy}
            onClick={cancel}
          >
            Cancel
          </button>
        </div>
      ) : confirmingDelete ? (
        <div className={styles.itemActions}>
          <button
            type="button"
            className={styles.danger}
            disabled={busy}
            onClick={() => onRemove(todo.id)}
          >
            Confirm
          </button>
          <button
            type="button"
            className={styles.edit}
            disabled={busy}
            onClick={() => setConfirmingDelete(false)}
          >
            Cancel
          </button>
        </div>
      ) : (
        <div className={styles.itemActions}>
          <button
            type="button"
            className={
              todo.is_done
                ? styles.edit
                : `${styles.primary} ${styles.withIcon}`
            }
            disabled={busy}
            onClick={() => onToggle(todo)}
          >
            {todo.is_done ? "Undo" : "Done"}
            {!todo.is_done && <CheckIcon />}
          </button>
          {!todo.is_done && (
            <button
              type="button"
              className={styles.edit}
              disabled={busy}
              onClick={() => setEditing(true)}
            >
              Edit
            </button>
          )}
          <button
            type="button"
            className={styles.danger}
            disabled={busy}
            onClick={() => setConfirmingDelete(true)}
          >
            Delete
          </button>
        </div>
      )}
    </li>
  );
}
