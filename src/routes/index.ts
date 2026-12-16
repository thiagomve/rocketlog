import { Router } from "express";
import { usersRoutes } from "./user-routes";
import { sessionRoutes } from "./sessions-router";
import { deliveriesRoutes } from "./deliveries-routes";

const routes = Router()
routes.use("/users", usersRoutes)
routes.use("/sessions", sessionRoutes)
routes.use("/deliveries", deliveriesRoutes)

export { routes }