import { asyncHandler } from "../utils/httpError.js";
import { sendData } from "../utils/response.js";
import { getProfile, upsertProfile } from "../services/supabase.service.js";

export const show = asyncHandler(async (req, res) => {
  const profile = await getProfile(req.workspaceKey);
  return sendData(res, req, profile);
});

export const update = asyncHandler(async (req, res) => {
  const profile = await upsertProfile(req.body, req.workspaceKey);
  return sendData(res, req, profile);
});
