const BASE58 = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;

export const isSolanaAddress = (value) =>
  typeof value === "string" && BASE58.test(value.trim());

export const validate = (schema, data) => {
  const result = schema.safeParse(data);
  if (!result.success) {
    return {
      success: false,
      issues: result.error.issues.map((issue) => ({
        path: issue.path.join(".") || "(root)",
        message: issue.message,
      })),
    };
  }
  return { success: true, data: result.data };
};
