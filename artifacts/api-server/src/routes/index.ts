import { Router, type IRouter } from "express";
import healthRouter from "./health";
import sightingsRouter from "./sightings";
import geocodeRouter from "./geocode";

const router: IRouter = Router();

router.use(healthRouter);
router.use(sightingsRouter);
router.use(geocodeRouter);

export default router;
