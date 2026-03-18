import { Router, type IRouter } from "express";
import healthRouter from "./health";
import authRouter from "./auth";
import financeRouter from "./finance";
import openaiRouter from "./openai";
import groupsRouter from "./groups";

const router: IRouter = Router();

router.use(healthRouter);
router.use(authRouter);
router.use("/finance", financeRouter);
router.use("/openai", openaiRouter);
router.use(groupsRouter);

export default router;
