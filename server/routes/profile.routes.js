import { Router } from "express";
import { validateRequest } from "../middleware/validate.js";
import { profileSchema } from "../schemas/requests.js";
import * as profile from "../controllers/profile.controller.js";

const router = Router();

router.get("/", profile.show);
router.put("/", validateRequest(profileSchema, "body"), profile.update);

export default router;
