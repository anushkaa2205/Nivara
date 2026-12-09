/**
 * Reopening a closed case (Phase C, 9 Dec 2026). Only a staff member who may review the case, only with a written
 * reason. In one transaction: the case goes back to "Being reviewed" (`transitions.ts`), the reason is saved as an
 * encrypted REOPEN case note (staff wording may mention the case, so never in the audit metadata), and the audit
 * log records `case.reopen` with the stages. The `case.updated` event is published after the commit.
 */
import mongoose from "mongoose";
import { record } from "@/core/audit/record";
import { caseEventData } from "@/core/pipeline/score";
import { encrypt } from "@/core/privacy/crypto";
import { ApiError } from "@/lib/problem";
import { queueChannelsFor } from "@/lib/realtime/channels";
import { publish } from "@/lib/realtime/publish";
import { Case, CaseNote, type CaseStatus } from "@/models";
import { checkReopen, REOPEN_TO } from "./transitions";

export async function reopenCase(caseId: string, userId: string, reason: string, now = new Date()): Promise<void> {
  const session = await mongoose.startSession();
  let data: ReturnType<typeof caseEventData> | null = null;
  let channels: string[] = [];
  try {
    await session.withTransaction(async () => {
      const c = await Case.findById(caseId).session(session);
      if (!c) throw new ApiError("NOT_FOUND");
      const check = checkReopen(c.status as CaseStatus);
      if (!check.ok) throw new ApiError(check.code, check.detail);
      c.status = REOPEN_TO;
      c.statusChangedAt = now;
      c.reopenedAt = now;
      c.reopenCount = (c.reopenCount ?? 0) + 1;
      c.waitingSince = now;
      c.lastActivityAt = now;
      await c.save({ session });
      await CaseNote.create([{ caseId: c._id, authorId: userId, kind: "REOPEN", bodyEnc: encrypt(reason) }], { session });
      await record(
        { actorType: "USER", actorId: userId, action: "case.reopen", entityType: "case", entityId: caseId, metadata: { fromStatus: "CLOSED", toStatus: REOPEN_TO, reopenCount: c.reopenCount } },
        session,
      );
      data = caseEventData(c.toObject());
      channels = queueChannelsFor(c.districtId ? String(c.districtId) : null, c.assignedCounsellorId ? String(c.assignedCounsellorId) : null);
    });
  } finally {
    await session.endSession();
  }
  if (data) await publish(channels.map((channel) => ({ channel, event: "case.updated" as const, data: data! })));
}
