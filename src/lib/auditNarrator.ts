import type { AuditLogEntry } from "@/engine/diffEngine";
import { useCopilotStore } from "@/store/useCopilotStore";
import { useModelStore } from "@/store/useModelStore";
import { requestNarration } from "./copilotClient";

/**
 * Background queue that asks the co-pilot to explain each new audit entry in plain English.
 * At most 2 requests run at once and at most 3 wait; older waiting entries are skipped so a
 * burst of edits doesn't fan out into a burst of API calls. Entries with no financial impact
 * (e.g. renames) are not narrated. Stops calling once the server reports no API key.
 */

const MAX_CONCURRENT = 2;
const MAX_QUEUED = 3;

const queue: AuditLogEntry[] = [];
let active = 0;
let controller: AbortController | null = null;

const status = () => useCopilotStore.getState();

function pump(): void {
  while (active < MAX_CONCURRENT && queue.length > 0) {
    const entry = queue.shift()!;
    if (status().aiAvailable === false) {
      status().setNoteStatus(entry.id, null);
      continue;
    }
    active++;
    status().setNoteStatus(entry.id, "pending");
    const signal = controller?.signal;
    requestNarration(entry, signal)
      .then((res) => {
        if (signal?.aborted) {
          status().setNoteStatus(entry.id, null); // narrator stopped (e.g. unmount): not a failure
        } else if (res.ok) {
          useModelStore.getState().attachAuditNote(entry.id, res.data);
          status().setAvailable(true);
          status().setNoteStatus(entry.id, null);
        } else if (res.code === "missing_api_key") {
          status().setAvailable(false);
          status().setNoteStatus(entry.id, null);
          for (const waiting of queue.splice(0)) status().setNoteStatus(waiting.id, null);
        } else {
          status().setNoteStatus(entry.id, "error");
        }
      })
      .finally(() => {
        active--;
        pump();
      });
  }
}

/** Queue one entry (also used by the "Retry" link on a failed note). */
export function narrateEntry(entry: AuditLogEntry): void {
  if (entry.impacts.length === 0 || entry.note) return;
  queue.push(entry);
  while (queue.length > MAX_QUEUED) status().setNoteStatus(queue.shift()!.id, "skipped");
  pump();
}

/** Start narrating every audit entry created from now on. Returns a stop function. */
export function startAuditNarrator(): () => void {
  controller = new AbortController();
  const seen = new Set(useModelStore.getState().auditLog.map((e) => e.id));
  const unsubscribe = useModelStore.subscribe((s, prev) => {
    if (s.auditLog === prev.auditLog) return;
    const fresh = s.auditLog.filter((e) => !seen.has(e.id));
    for (const e of fresh) seen.add(e.id);
    for (const e of fresh.reverse()) narrateEntry(e); // oldest first
  });
  return () => {
    unsubscribe();
    controller?.abort();
    controller = null;
    queue.length = 0;
  };
}
