import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  UnauthorizedException,
} from "@nestjs/common";
import type { Request } from "express";

type UserRole = "owner" | "admin" | "staff" | "customer";

type AuthenticatedRequest = Request & {
  user?: { id: number; role: string };
};

@Injectable()
export class DevelopmentAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext) {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();

    if (!request.user) {
      const mockAuthEnabled =
        process.env.MOCK_AUTH_ENABLED === "true" &&
        process.env.NODE_ENV !== "production";

      if (!mockAuthEnabled) {
        throw new UnauthorizedException("Требуется авторизация.");
      }

      request.user = { id: 1, role: "owner" };
    }

    const allowedRoles: UserRole[] = ["owner", "admin", "staff", "customer"];
    if (!allowedRoles.includes(request.user.role as UserRole)) {
      throw new ForbiddenException("Недостаточно прав для просмотра расписания.");
    }

    return true;
  }
}
