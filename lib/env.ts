import { z } from "zod";

const envSchema = z.object({
  DATABASE_URL: z.string().regex(/^postgres(ql)?:\/\//, "must be a postgres:// connection string"),
  SESSION_SECRET: z.string().min(32, "must be at least 32 characters"),
  SMTP_HOST: z.string().min(1, "is required"),
  SMTP_PORT: z.coerce.number().int().min(1).max(65535),
  SMTP_SECURE: z.enum(["true", "false"]).transform((v) => v === "true"),
  SMTP_USER: z.string().min(1, "is required"),
  SMTP_PASS: z.string().min(1, "is required"),
  MAIL_FROM: z.string().min(1, "is required"),
  COMPANY_EMAIL: z.email("must be a valid email address"),
  CRON_SECRET: z.string().min(1, "is required"),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: Record<string, string | undefined>): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const lines = result.error.issues.map((issue) => {
      const name = String(issue.path[0]);
      const message = source[name] === undefined ? "is missing" : issue.message;
      return `  - ${name} ${message}`;
    });
    throw new Error(`Invalid environment variables (see .env.example):\n${lines.join("\n")}`);
  }
  return result.data;
}

export const env = parseEnv(process.env);
