"use client";

import { useEffect, useState } from "react";
import { authFetch } from "@/lib/auth";

type Status = { linked: boolean; botUsername: string };
type Code = { code: string; deepLink: string };

// Modul 11: kod olish -> botga /start KOD -> chat_id saqlanadi
export default function TelegramLink() {
  const [status, setStatus] = useState<Status | null>(null);
  const [code, setCode] = useState<Code | null>(null);
  const [msg, setMsg] = useState("");

  const refresh = () => authFetch<Status>("/api/telegram/status").then(setStatus, () => {});
  useEffect(() => { refresh(); }, []);

  const run = (p: Promise<unknown>) => p.catch((e: Error) => setMsg(e.message));

  if (!status) return null;
  return (
    <section className="flex flex-col gap-2 rounded border p-3 text-sm">
      <h2 className="font-semibold">Telegram bildirishnomalar</h2>
      {status.linked ? (
        <>
          <p>✅ Ulangan</p>
          <div className="flex gap-2">
            <button className="rounded border px-3 py-1" onClick={() => run(authFetch<{ message: string }>("/api/telegram/test", { method: "POST" }).then((r) => setMsg(r.message)))}>
              Test xabar
            </button>
            <button className="rounded border px-3 py-1" onClick={() => run(authFetch("/api/telegram/link", { method: "DELETE" }).then(() => { setCode(null); refresh(); }))}>
              Uzish
            </button>
          </div>
        </>
      ) : code ? (
        <>
          <p>Botga yuboring (15 daqiqa amal qiladi):</p>
          <code className="rounded bg-black/5 px-2 py-1">/start {code.code}</code>
          <a className="underline" href={code.deepLink} target="_blank" rel="noreferrer">@{status.botUsername} ni ochish</a>
          <button className="rounded border px-3 py-1" onClick={refresh}>Uladim, tekshirish</button>
        </>
      ) : (
        <button className="rounded border px-3 py-1" onClick={() => run(authFetch<Code>("/api/telegram/link-code", { method: "POST" }).then(setCode))}>
          Telegram&apos;ni ulash
        </button>
      )}
      {msg && <p>{msg}</p>}
    </section>
  );
}
