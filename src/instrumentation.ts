import type { Instrumentation } from "next";

/**
 * Next.js sunucu başlatma kancası.
 * Her yeni Node.js sunucu örneği ayağa kalkarken tüm ortam değişkenlerini Zod ile doğrular;
 * eksik veya hatalı yapılandırma varsa istek almadan önce erken hata verir.
 */
export async function register(): Promise<void> {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const [{ EnvValidationError, getProductionConfigWarnings, validateStartupEnv }, { logger }] =
    await Promise.all([import("@/server/env"), import("@/server/logger")]);

  try {
    const env = validateStartupEnv();
    const parsedUrl = new URL(env.APP_URL);

    logger.info("server.startup.env_validated", {
      nodeEnv: env.NODE_ENV,
      appProtocol: parsedUrl.protocol.replace(":", ""),
      appHost: parsedUrl.host,
      storageDriver: env.STORAGE_DRIVER,
      aiEnabled: Boolean(env.ANTHROPIC_API_KEY),
      claudeModel: env.CLAUDE_MODEL,
      aiDailyLimitPerUser: env.AI_DAILY_LIMIT_PER_USER,
      mailerConfigured: Boolean(env.RESEND_API_KEY && env.EMAIL_FROM),
      cronEnabled: Boolean(env.CRON_SECRET),
      logLevel: env.LOG_LEVEL,
    });

    const warnings = getProductionConfigWarnings(env);
    for (const warning of warnings) {
      logger.warn("server.startup.config_warning", { message: warning });
    }
  } catch (error) {
    if (error instanceof EnvValidationError) {
      logger.error("server.startup.env_invalid", {
        invalidVariables: error.issues.map((issue) => ({
          variable: issue.variable,
          message: issue.message,
        })),
      });
    } else {
      logger.error("server.startup.failed", { error });
    }
    throw error;
  }
}

/**
 * Yakalanmamış sunucu istek hatalarını hassas veri (başlık, çerez, token, sorgu dizesi)
 * olmadan yapılandırılmış üretim logu olarak kaydeder.
 */
export const onRequestError: Instrumentation.onRequestError = async (
  error,
  request,
  context
) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") {
    return;
  }

  const { logger, sanitizeUrlPath } = await import("@/server/logger");

  logger.error("server.request.unhandled_error", {
    method: request.method,
    path: sanitizeUrlPath(request.path),
    routerKind: context.routerKind,
    routePath: context.routePath,
    routeType: context.routeType,
    error,
  });
};
