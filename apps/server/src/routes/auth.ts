import type { FastifyInstance } from "fastify";
import { z } from "zod";
import type { AuthService } from "../auth/authService.js";

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6).max(100),
  name: z.string().trim().min(1).max(80),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
});

export function registerAuthRoutes(fastify: FastifyInstance, authService: AuthService): void {
  fastify.post("/auth/register", async (request, reply) => {
    const parsed = RegisterSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Thông tin đăng ký không hợp lệ" });
    }
    try {
      const result = await authService.register(
        parsed.data.email,
        parsed.data.password,
        parsed.data.name,
      );
      return await reply.code(201).send(result);
    } catch (error) {
      return reply
        .code(409)
        .send({ error: error instanceof Error ? error.message : "Đăng ký thất bại" });
    }
  });

  fastify.post("/auth/login", async (request, reply) => {
    const parsed = LoginSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.code(400).send({ error: "Email hoặc mật khẩu không hợp lệ" });
    }
    try {
      const result = await authService.login(parsed.data.email, parsed.data.password);
      return await reply.code(200).send(result);
    } catch (error) {
      return reply
        .code(401)
        .send({ error: error instanceof Error ? error.message : "Đăng nhập thất bại" });
    }
  });

  fastify.get("/auth/me", (request, reply) => {
    const header = request.headers.authorization;
    const token = header?.startsWith("Bearer ") ? header.slice(7) : "";
    const user = token ? authService.verifyToken(token) : null;
    if (!user) {
      return reply.code(401).send({ error: "Chưa đăng nhập hoặc phiên đã hết hạn" });
    }
    return { user };
  });
}
