import { Router } from "express";
import { DeliveryLogsController } from "@/controllers/delivery-log-controller";
import { ensureAuthenticated } from "@/middlewares/ensure-authenticated";
import { verifyUserAuthorization } from "@/middlewares/verifyUserAuthorization";

const deliveryLogsRoutes = Router();
const deliveryLogsController = new DeliveryLogsController();

deliveryLogsRoutes.post(
  "/",
  ensureAuthenticated,
  verifyUserAuthorization(["sale"]),
  deliveryLogsController.create,
);

deliveryLogsRoutes.get(
  "/:delivery_id/show",
   ensureAuthenticated, 
   verifyUserAuthorization(["sale", "costumer"]), 
   deliveryLogsController.show
  );

export { deliveryLogsRoutes };
