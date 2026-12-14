import { Module } from "@nestjs/common";
import { loadApiEnv } from "@gss-iot/config";

import { PrismaModule } from "../../prisma/prisma.module";
import { AuthModule } from "../auth/auth.module";
import { RbacModule } from "../rbac/rbac.module";
import { AppPushCompanyController } from "./app-push-company.controller";
import { AppPushService } from "./app-push.service";
import { APP_PUSH_TRANSPORT, ExpoPushHttpTransport } from "./app-push.transport";

@Module({
  controllers: [AppPushCompanyController],
  exports: [AppPushService],
  imports: [PrismaModule, AuthModule, RbacModule],
  providers: [
    AppPushService,
    {
      provide: APP_PUSH_TRANSPORT,
      useFactory: () => (loadApiEnv().APP_PUSH_ENABLED ? new ExpoPushHttpTransport() : null),
    },
  ],
})
export class AppPushModule {}
