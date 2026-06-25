import { Router, type IRouter } from "express";
import healthRouter from "./health";
import statusRouter from "./status";

const router: IRouter = Router();

router.use(healthRouter);
router.use(statusRouter);

router.get("/ping", (req, res) => {
  res.status(200).json({ status: "ok", uptime: process.uptime() });
});

export default router;
