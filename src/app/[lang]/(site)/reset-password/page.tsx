import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthCard } from "@/components/auth/auth-card";
import { ResetPasswordForm } from "@/components/auth/password-reset-forms";
import { texts } from "@/lib/i18n/server";

export async function generateMetadata(): Promise<Metadata> {
  const { site } = await texts();
  return { title: site.auth.resetTitle, robots: { index: false } };
}

export default async function ResetPasswordPage() {
  const { site } = await texts();
  return (
    <section className="container-site py-12 md:py-20">
      <AuthCard title={site.auth.resetTitle}>
        <Suspense>
          <ResetPasswordForm />
        </Suspense>
      </AuthCard>
    </section>
  );
}
