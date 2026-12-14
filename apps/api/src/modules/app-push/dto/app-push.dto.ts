import { IsIn, IsOptional, IsString, Matches, MaxLength } from "class-validator";

/** Expo push tokens look like `ExponentPushToken[xxxx]` (older) or `ExpoPushToken[xxxx]`. */
export const EXPO_PUSH_TOKEN_PATTERN = /^Expo(nent)?PushToken\[[^\]\s]+\]$/;

export class AppPushRegisterDto {
  @IsString()
  @MaxLength(256)
  @Matches(EXPO_PUSH_TOKEN_PATTERN)
  token!: string;

  @IsIn(["android", "ios"])
  platform!: "android" | "ios";

  @IsOptional()
  @IsIn(["ko", "en"])
  locale?: "en" | "ko";

  @IsOptional()
  @IsString()
  @MaxLength(32)
  appVersion?: string;
}

export class AppPushUnregisterDto {
  @IsString()
  @MaxLength(256)
  token!: string;
}
