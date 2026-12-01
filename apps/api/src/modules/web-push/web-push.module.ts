import { Module } from "@nestjs/common";
import { loadApiEnv } from "@gss-iot/config";

import { PrismaModule } from "../../prisma/prisma.module";
import { AuthModule } from "../auth/auth.module";
import { RbacModule } from "../rbac/rbac.module";
import { WebPushCompanyController } from "./web-push-company.controller";
import { WebPushService } from "./web-push.service";
import {
  WEB_PUSH_PUBLIC_KEY,
  WEB_PUSH_TRANSPORT,
  WebPushLibraryTransport,
} from "./web-push.transport";

@Module({
  controllers: [WebPushCompanyController],
  exports: [WebPushService],
  imports: [PrismaModule, AuthModule, RbacModule],
  providers: [
    WebPushService,
    {
      provide: WEB_PUSH_PUBLIC_KEY,
      useFactory: () => loadApiEnv().WEB_PUSH_VAPID_PUBLIC_KEY ?? null,
    },
    {
      provide: WEB_PUSH_TRANSPORT,
      useFactory: () => {
        const env = loadApiEnv();
        if (
          !env.WEB_PUSH_SUBJECT ||
          !env.WEB_PUSH_VAPID_PUBLIC_KEY ||
          !env.WEB_PUSH_VAPID_PRIVATE_KEY
        ) {
          return null;
        }
        return new WebPushLibraryTransport({
          privateKey: env.WEB_PUSH_VAPID_PRIVATE_KEY,
          publicKey: env.WEB_PUSH_VAPID_PUBLIC_KEY,
          subject: env.WEB_PUSH_SUBJECT,
        });
      },
    },
  ],
})
export class WebPushModule {}
