import {
  Body,
  Controller,
  Delete,
  Get,
  Headers,
  Inject,
  Post,
  ValidationPipe,
} from "@nestjs/common";

import type { AuthenticatedRequest } from "../../common/auth.types";
import { CompanyEndpoint } from "../../common/decorators/company-endpoint.decorator";
import { CurrentPrincipal } from "../../common/decorators/current-principal.decorator";
import { RequirePermissions } from "../../common/decorators/require-permissions.decorator";
import { WebPushSubscribeDto, WebPushUnsubscribeDto } from "./dto/web-push.dto";
import { WebPushService } from "./web-push.service";

/** Device-level opt-in for phone alarm notifications; recipients still come from policies. */
@CompanyEndpoint()
@Controller("company/notifications/web-push")
export class WebPushCompanyController {
  constructor(@Inject(WebPushService) private readonly webPush: WebPushService) {}

  @RequirePermissions("notifications.view")
  @Get()
  config() {
    return this.webPush.config();
  }

  @RequirePermissions("notifications.view")
  @Post("subscriptions")
  subscribe(
    @CurrentPrincipal() auth: AuthenticatedRequest["auth"],
    @Body(new ValidationPipe({ expectedType: WebPushSubscribeDto, transform: true }))
    dto: WebPushSubscribeDto,
    @Headers("user-agent") userAgent: string | undefined,
  ) {
    return this.webPush.subscribe(auth!.principal.sub, dto, userAgent);
  }

  @RequirePermissions("notifications.view")
  @Post("test")
  sendTest(@CurrentPrincipal() auth: AuthenticatedRequest["auth"]) {
    return this.webPush.sendTest(auth!.principal.sub);
  }

  @RequirePermissions("notifications.view")
  @Delete("subscriptions")
  unsubscribe(
    @CurrentPrincipal() auth: AuthenticatedRequest["auth"],
    @Body(new ValidationPipe({ expectedType: WebPushUnsubscribeDto, transform: true }))
    dto: WebPushUnsubscribeDto,
  ) {
    return this.webPush.unsubscribe(auth!.principal.sub, dto.endpoint);
  }
}
