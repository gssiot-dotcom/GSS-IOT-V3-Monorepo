import { Inject, Injectable, Logger } from "@nestjs/common";

import { PrismaService } from "../../prisma/prisma.service";
import {
  buildAlarmPushMessage,
  buildTestPushMessage,
  normalizeWebPushLocale,
} from "../web-push/web-push-message";
import type { AlarmPushInput, WebPushLocale, WebPushMessage } from "../web-push/web-push-message";
import { APP_PUSH_ALARM_CHANNEL_ID, APP_PUSH_TRANSPORT } from "./app-push.transport";
import type { AppPushTransport, ExpoPushMessage, ExpoPushTicket } from "./app-push.transport";
import type { AppPushRegisterDto } from "./dto/app-push.dto";

export interface AppPushDeliverySummary {
  configured: boolean;
  delivered: number;
  devices: number;
  failed: number;
  removed: number;
}

/** The Expo push API accepts at most 100 messages per request. */
const EXPO_PUSH_CHUNK_SIZE = 100;
/** Alarm pushes older than an hour are no longer useful on a phone. */
const APP_PUSH_TTL_SECONDS = 60 * 60;

type DeviceRow = { id: string; locale: string; token: string };

@Injectable()
export class AppPushService {
  private readonly logger = new Logger(AppPushService.name);

  constructor(
    @Inject(PrismaService) private readonly prisma: PrismaService,
    @Inject(APP_PUSH_TRANSPORT) private readonly transport: AppPushTransport | null,
  ) {}

  isConfigured(): boolean {
    return this.transport !== null;
  }

  config(): { enabled: boolean } {
    return { enabled: this.isConfigured() };
  }

  /**
   * Registers the installed app for the authenticated Company user. A push token identifies one
   * app installation, so registering again under another login moves the token to that user.
   */
  async register(companyUserId: string, dto: AppPushRegisterDto) {
    const data = {
      appVersion: dto.appVersion ?? null,
      companyUserId,
      failureCount: 0,
      lastFailureAt: null,
      locale: normalizeWebPushLocale(dto.locale),
      platform: dto.platform,
    };
    await this.prisma.appPushDevice.upsert({
      create: { ...data, token: dto.token },
      update: data,
      where: { token: dto.token },
    });
    return { registered: true };
  }

  async unregister(companyUserId: string, token: string) {
    const result = await this.prisma.appPushDevice.deleteMany({ where: { companyUserId, token } });
    return { removed: result.count };
  }

  /** Sends one alarm notification to every app installation of the recipient; never throws. */
  async sendAlarm(companyUserId: string, input: AlarmPushInput): Promise<AppPushDeliverySummary> {
    return this.sendToUser(companyUserId, (locale) => buildAlarmPushMessage(input, locale));
  }

  /** Lets an installer confirm the phone receives app notifications without a real alarm. */
  async sendTest(companyUserId: string): Promise<AppPushDeliverySummary> {
    return this.sendToUser(companyUserId, buildTestPushMessage);
  }

  private async sendToUser(
    companyUserId: string,
    render: (locale: WebPushLocale) => WebPushMessage,
  ): Promise<AppPushDeliverySummary> {
    const devices: DeviceRow[] = await this.prisma.appPushDevice.findMany({
      select: { id: true, locale: true, token: true },
      where: { companyUserId },
    });
    const summary: AppPushDeliverySummary = {
      configured: this.isConfigured(),
      delivered: 0,
      devices: devices.length,
      failed: 0,
      removed: 0,
    };
    if (!this.transport || devices.length === 0) {
      return summary;
    }

    for (let start = 0; start < devices.length; start += EXPO_PUSH_CHUNK_SIZE) {
      const chunk = devices.slice(start, start + EXPO_PUSH_CHUNK_SIZE);
      const messages = chunk.map((device) =>
        toExpoMessage(device.token, render(normalizeWebPushLocale(device.locale))),
      );
      let tickets: ExpoPushTicket[];
      try {
        tickets = await this.transport.send(messages);
      } catch (error) {
        summary.failed += chunk.length;
        await this.markFailed(chunk.map((device) => device.id));
        this.logger.warn(
          `App push request failed devices=${chunk.length} error=${error instanceof Error ? error.message : String(error)}`,
        );
        continue;
      }
      await Promise.all(
        chunk.map((device, index) => this.applyTicket(device, tickets[index], summary)),
      );
    }
    return summary;
  }

  private async applyTicket(
    device: DeviceRow,
    ticket: ExpoPushTicket | undefined,
    summary: AppPushDeliverySummary,
  ): Promise<void> {
    if (ticket?.status === "ok") {
      summary.delivered += 1;
      await this.prisma.appPushDevice.updateMany({
        data: { failureCount: 0, lastSuccessAt: new Date() },
        where: { id: device.id },
      });
      return;
    }
    const errorCode = ticket?.status === "error" ? ticket.details?.error : undefined;
    if (errorCode === "DeviceNotRegistered") {
      summary.removed += 1;
      await this.prisma.appPushDevice.deleteMany({ where: { id: device.id } });
      return;
    }
    summary.failed += 1;
    await this.markFailed([device.id]);
    this.logger.warn(
      `App push delivery failed device=${device.id} error=${errorCode ?? "unknown"}`,
    );
  }

  private async markFailed(ids: string[]): Promise<void> {
    await this.prisma.appPushDevice.updateMany({
      data: { failureCount: { increment: 1 }, lastFailureAt: new Date() },
      where: { id: { in: ids } },
    });
  }
}

function toExpoMessage(token: string, message: WebPushMessage): ExpoPushMessage {
  return {
    body: message.body,
    channelId: APP_PUSH_ALARM_CHANNEL_ID,
    data: { tag: message.tag, url: message.url },
    priority: "high",
    sound: "default",
    title: message.title,
    to: token,
    ttl: APP_PUSH_TTL_SECONDS,
  };
}
