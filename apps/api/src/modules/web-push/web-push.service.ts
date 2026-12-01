import { Inject, Injectable, Logger } from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service";
import {
  buildAlarmPushMessage,
  buildTestPushMessage,
  normalizeWebPushLocale,
} from "./web-push-message";
import type { AlarmPushInput, WebPushLocale, WebPushMessage } from "./web-push-message";
import { pushErrorStatusCode, WEB_PUSH_PUBLIC_KEY, WEB_PUSH_TRANSPORT } from "./web-push.transport";
import type { WebPushTransport } from "./web-push.transport";
import type { WebPushSubscribeDto } from "./dto/web-push.dto";

export interface WebPushDeliverySummary {
  configured: boolean;
  delivered: number;
  devices: number;
  failed: number;
  removed: number;
}

/** Push services answer 404/410 when a browser subscription no longer exists. */
const GONE_STATUS_CODES = new Set([404, 410]);

@Injectable()
export class WebPushService {
  private readonly logger = new Logger(WebPushService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(WEB_PUSH_TRANSPORT) private readonly transport: WebPushTransport | null,
    @Inject(WEB_PUSH_PUBLIC_KEY) private readonly publicKey: string | null,
  ) {}

  isConfigured(): boolean {
    return this.transport !== null && this.publicKey !== null;
  }

  config(): { enabled: boolean; publicKey: string | null } {
    return { enabled: this.isConfigured(), publicKey: this.isConfigured() ? this.publicKey : null };
  }

  /**
   * Registers this device for the authenticated Company user. A browser endpoint identifies one
   * device, so subscribing again under another login moves the endpoint to the current user.
   */
  async subscribe(companyUserId: string, dto: WebPushSubscribeDto, userAgent?: string) {
    const data = {
      auth: dto.keys.auth,
      companyUserId,
      failureCount: 0,
      lastFailureAt: null,
      locale: normalizeWebPushLocale(dto.locale),
      p256dh: dto.keys.p256dh,
      userAgent: userAgent?.slice(0, 512) ?? null,
    };
    await this.prisma.webPushSubscription.upsert({
      create: { ...data, endpoint: dto.endpoint },
      update: data,
      where: { endpoint: dto.endpoint },
    });
    return { subscribed: true };
  }

  async unsubscribe(companyUserId: string, endpoint: string) {
    const result = await this.prisma.webPushSubscription.deleteMany({
      where: { companyUserId, endpoint },
    });
    return { removed: result.count };
  }

  /** Sends one alarm notification to every device the recipient enabled; never throws. */
  async sendAlarm(companyUserId: string, input: AlarmPushInput): Promise<WebPushDeliverySummary> {
    return this.sendToUser(companyUserId, (locale) => buildAlarmPushMessage(input, locale));
  }

  /** Lets an operator confirm a phone is reachable without raising a real alarm. */
  async sendTest(companyUserId: string): Promise<WebPushDeliverySummary> {
    return this.sendToUser(companyUserId, buildTestPushMessage);
  }

  private async sendToUser(
    companyUserId: string,
    render: (locale: WebPushLocale) => WebPushMessage,
  ): Promise<WebPushDeliverySummary> {
    const subscriptions = await this.prisma.webPushSubscription.findMany({
      select: { auth: true, endpoint: true, id: true, locale: true, p256dh: true },
      where: { companyUserId },
    });
    const summary: WebPushDeliverySummary = {
      configured: this.isConfigured(),
      delivered: 0,
      devices: subscriptions.length,
      failed: 0,
      removed: 0,
    };
    if (!this.transport || subscriptions.length === 0) {
      return summary;
    }

    const transport = this.transport;
    await Promise.all(
      subscriptions.map(async (subscription) => {
        const message = render(normalizeWebPushLocale(subscription.locale));
        try {
          await transport.send(
            {
              endpoint: subscription.endpoint,
              keys: { auth: subscription.auth, p256dh: subscription.p256dh },
            },
            JSON.stringify(message),
          );
          summary.delivered += 1;
          await this.prisma.webPushSubscription.updateMany({
            data: { failureCount: 0, lastSuccessAt: new Date() },
            where: { id: subscription.id },
          });
        } catch (error) {
          const statusCode = pushErrorStatusCode(error);
          if (statusCode !== null && GONE_STATUS_CODES.has(statusCode)) {
            summary.removed += 1;
            await this.prisma.webPushSubscription.deleteMany({ where: { id: subscription.id } });
            return;
          }
          summary.failed += 1;
          await this.prisma.webPushSubscription.updateMany({
            data: { failureCount: { increment: 1 }, lastFailureAt: new Date() },
            where: { id: subscription.id },
          });
          this.logger.warn(
            `Web Push delivery failed subscription=${subscription.id} status=${statusCode ?? "network"}`,
          );
        }
      }),
    );
    return summary;
  }
}
