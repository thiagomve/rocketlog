import { Router } from "express";
import { usersRoutes } from "./user-routes";
import { sessionRoutes } from "./sessions-router";

const routes = Router()
routes.use("/users", usersRoutes)
routes.use("/sessions", sessionRoutes)

export { routes }