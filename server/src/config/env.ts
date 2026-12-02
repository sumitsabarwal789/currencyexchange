const isProd = process.env.NODE_ENV === "production";

export const env = {
  isProd,
  port: Number(process.env.PORT) || 5000,
  mongoUri: process.env.MONGO_URI ?? "mongodb://localhost:27017/mern_app",
  /** Send the session cookie over HTTPS only. Defaults to on in production. */
  cookieSecure: process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === "true" : isProd,
  /** Where verification codes are sent from. Without SMTP_HOST, codes are printed to the log in development. */
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: Number(process.env.SMTP_PORT) || 587,
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
  },
  mailFrom: process.env.MAIL_FROM || process.env.SMTP_USER || "Velox <no-reply@localhost>",
};
