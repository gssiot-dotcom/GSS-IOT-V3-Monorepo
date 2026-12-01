import { Type } from "class-transformer";
import { IsIn, IsOptional, IsString, IsUrl, MaxLength, ValidateNested } from "class-validator";

export class WebPushSubscriptionKeysDto {
  @IsString()
  @MaxLength(256)
  auth!: string;

  @IsString()
  @MaxLength(256)
  p256dh!: string;
}

export class WebPushSubscribeDto {
  @IsUrl({ protocols: ["https"], require_protocol: true, require_tld: true })
  @MaxLength(2048)
  endpoint!: string;

  @ValidateNested()
  @Type(() => WebPushSubscriptionKeysDto)
  keys!: WebPushSubscriptionKeysDto;

  @IsOptional()
  @IsIn(["ko", "en"])
  locale?: "en" | "ko";
}

export class WebPushUnsubscribeDto {
  @IsString()
  @MaxLength(2048)
  endpoint!: string;
}
