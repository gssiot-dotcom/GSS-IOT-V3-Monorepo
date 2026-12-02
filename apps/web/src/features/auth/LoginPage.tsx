import type { AuthContext } from "@gss-iot/contracts";
import {
  Box,
  Button,
  Center,
  Loader,
  Paper,
  PasswordInput,
  SegmentedControl,
  Stack,
  TextInput,
  Title,
} from "@mantine/core";
import { useState, type FormEvent } from "react";
import { Navigate, useNavigate } from "react-router-dom";

import { t } from "../../app/i18n";
import { readLastLoginContext, useAuth } from "../../shared/auth/auth-context";
import { InAppBrowserNotice } from "../../shared/push/InAppBrowserNotice";

function portalHome(context: AuthContext): string {
  return context === "gss-admin" ? "/admin/dashboard" : "/company/dashboard";
}

export function LoginPage() {
  const { login, session, status } = useAuth();
  const navigate = useNavigate();
  const [context, setContext] = useState<AuthContext>(() => readLastLoginContext() ?? "gss-admin");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [hasError, setHasError] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  // A session restored from the persistent refresh cookie skips the form (auto login).
  if (session && status === "authenticated" && !submitting) {
    return <Navigate replace to={portalHome(session.context)} />;
  }
  if (status === "loading" && !submitting) {
    return (
      <Center mih="100vh" p="md">
        <Loader aria-label={t("common.loading")} />
      </Center>
    );
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setHasError(false);
    setSubmitting(true);
    try {
      const nextSession = await login(context, email, password);
      void navigate(portalHome(nextSession.context));
    } catch {
      setHasError(true);
      setSubmitting(false);
    }
  }

  return (
    <Center mih="100vh" p="md">
      <Box maw={400} w="100%">
        <InAppBrowserNotice />
        <Paper p="xl" withBorder>
          <form onSubmit={handleSubmit}>
            <Stack gap="md">
              <Title order={1}>{t("app.name")}</Title>
              <SegmentedControl
                data={[
                  { label: t("auth.gss"), value: "gss-admin" },
                  { label: t("auth.company"), value: "company-user" },
                ]}
                onChange={(value) => setContext(value as AuthContext)}
                value={context}
              />
              <TextInput
                autoComplete="email"
                label={t("auth.email")}
                onChange={(event) => setEmail(event.currentTarget.value)}
                required
                type="email"
                value={email}
              />
              <PasswordInput
                autoComplete="current-password"
                label={t("auth.password")}
                onChange={(event) => setPassword(event.currentTarget.value)}
                required
                value={password}
              />
              {hasError ? <div role="alert">{t("auth.loginError")}</div> : null}
              <Button loading={status === "loading"} type="submit">
                {t("auth.login")}
              </Button>
            </Stack>
          </form>
        </Paper>
      </Box>
    </Center>
  );
}
