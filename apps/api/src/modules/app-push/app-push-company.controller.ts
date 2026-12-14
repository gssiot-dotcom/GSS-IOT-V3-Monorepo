import { Body, Controller, Delete, Get, Inject, Post, ValidationPipe } from "@nestjs/common";

import type { AuthenticatedRequest } from "../../common/auth.types";
import { CompanyEndpoint } from "../../common/decorators/company-endpoint.decorator";
import { CurrentPrincipal } from "../../common/decorators/current-principal.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { AppPushRegisterDto, AppPushUnregisterDto } from "./dto/app-push.dto";
import { AppPushService } from "./app-push.service";

/** Installed-app opt-in for native alarm notifications; recipients still come from policies. */
@CompanyEndpoint()
@Controller("company/notifications/app-push")
export class AppPushCompanyController {
  constructor(@Inject(AppPushService) private readonly appPush: AppPushService) {}

  @RequirePermissions("notifications.view")
  @Get()
  config() {
    return this.appPush.config();
  }

  @RequirePermissions("notifications.view")
  @Post("devices")
  register(
    @CurrentPrincipal() auth: AuthenticatedRequest["auth"],
    @Body(new ValidationPipe({ expectedType: AppPushRegisterDto, transform: true }))
    dto: AppPushRegisterDto,
  ) {
    return this.appPush.register(auth!.principal.sub, dto);
  }

  @RequirePermissions("notifications.view")
  @Post("test")
  sendTest(@CurrentPrincipal() auth: AuthenticatedRequest["auth"]) {
    return this.appPush.sendTest(auth!.principal.sub);
  }

  @RequirePermissions("notifications.view")
  @Delete("devices")
  unregister(
    @CurrentPrincipal() auth: AuthenticatedRequest["auth"],
    @Body(new ValidationPipe({ expectedType: AppPushUnregisterDto, transform: true }))
    dto: AppPushUnregisterDto,
  ) {
    return this.appPush.unregister(auth!.principal.sub, dto.token);
  }
}
