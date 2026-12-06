import type { FastifyInstance } from "fastify";
import { z } from "zod";
import { resolveToolApproval } from "../tools/approvalGate.js";

const RespondSchema = z.object({
  approved: z.boolean(),
  extraTokens: z.number().int().min(1000).max(2_000_000).optional(),
});

export function registerApprovalRoutes(fastify: FastifyInstance): void {
  fastify.post("/approvals/:id/respond", async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = RespondSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Dữ liệu phản hồi không hợp lệ" });
    }

    const found = resolveToolApproval(id, parsed.data.approved, parsed.data.extraTokens);
    if (!found) {
      return reply.code(404).send({ error: "Yêu cầu phê duyệt không tồn tại hoặc đã hết hạn" });
    }

    return {
      ok: true,
      approvalId: id,
      approved: parsed.data.approved,
      extraTokens: parsed.data.extraTokens,
    };
  });
}
