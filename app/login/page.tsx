"use client";

import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";
import styles from "./login.module.css";

export default function LoginPage() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [wrong, setWrong] = useState(false);
  const [busy, setBusy] = useState(false);

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setWrong(false);
    try {
      const res = await fetch("/api/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      if (!res.ok) {
        setWrong(true);
        return;
      }
      router.replace("/");
      router.refresh();
    } catch {
      setWrong(true);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className={styles.gate}>
      <form
        className={`${styles.field} ${wrong ? styles.wrong : ""}`}
        onSubmit={onSubmit}
        onAnimationEnd={() => setWrong(false)}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
          <rect
            x="5"
            y="11"
            width="14"
            height="10"
            rx="2"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
          />
          <path
            d="M8 11V7a4 4 0 0 1 8 0v4"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
          />
        </svg>
        <input
          type="password"
          aria-label="Password"
          autoFocus
          autoComplete="current-password"
          value={password}
          readOnly={busy}
          onChange={(e) => setPassword(e.target.value)}
        />
      </form>
    </main>
  );
}
