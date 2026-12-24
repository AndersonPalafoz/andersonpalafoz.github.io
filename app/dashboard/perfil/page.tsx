import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { getUserByEmail } from "@/lib/db";
import Link from "next/link";
import { User, Mail, ShieldCheck, Award } from "lucide-react";
import { ProfileForm } from "@/components/profile-form";
import { ProfileBillingSection } from "@/components/profile-billing-section";
import { ProfileNotesSection } from "@/components/profile-notes-section";
import { ProfileInactivitySettings } from "@/components/profile-inactivity-settings";
import { ProfileMedalsGallery } from "@/components/profile-medals-gallery";
import { ProfileLearningHistoryAndCertificates } from "@/components/profile-learning-history-and-certificates";

import { getEffectiveRole, roleLabel } from "@/lib/role-capabilities";
import { ProfilePrivacySection } from "@/components/profile-privacy-section";

export const metadata = { title: "Meu Perfil | Anderson Palafoz" };

export default async function PerfilPage() {
  const session = await getServerSession(authOptions);
  const dbUser = session?.user?.email ? await getUserByEmail(session.user.email) : null;

  return (
    <main className="space-y-6 bg-muted/60 text-foreground dark:bg-background dark:text-foreground">
      <header className="border-b border-border pb-6 dark:border-border">
        <span className="section-kicker">Minha conta</span>
        <h1 className="mt-3 mb-2 text-3xl font-black tracking-tight text-foreground dark:text-foreground">Meu Perfil</h1>
        <p className="text-muted-foreground dark:text-muted-foreground">Gerencie suas informações pessoais e visualize suas conquistas</p>
      </header>

      <Link href="#medals-title" className="surface-card flex min-h-12 items-center justify-between gap-3 border border-border bg-muted px-4 py-3 text-base font-black text-primary transition hover:border-primary/25 hover:bg-muted dark:border-border dark:hover:bg-muted dark:bg-card dark:text-brand-300 md:hidden">
        <span className="inline-flex min-w-0 items-center gap-2"><Award size={18} aria-hidden="true" className="shrink-0" /> <span>Ver minhas medalhas e emblemas</span></span>
        <span aria-hidden="true">→</span>
      </Link>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Avatar e Info Principal */}
        <div className="md:col-span-1 space-y-6">
          <div className="p-6 rounded-lg border border-border dark:border-border bg-white dark:bg-card space-y-4 text-center">
            {dbUser?.avatarUrl ?? session?.user?.image ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={(dbUser?.avatarUrl ?? session?.user?.image) as string}
                alt={session?.user?.name ?? "Foto de perfil"}
                className="w-24 h-24 rounded-full mx-auto object-cover"
              />
            ) : (
              <div className="w-24 h-24 rounded-full bg-primary/10 flex items-center justify-center mx-auto">
                <User className="text-primary" size={40} aria-hidden="true" />
              </div>
            )}
            <div>
              <h2 className="break-words font-bold text-foreground dark:text-foreground text-lg">
                {dbUser?.name ?? session?.user?.name ?? "Aluno"}
              </h2>
              <p className="text-base text-muted-foreground dark:text-muted-foreground">
                {roleLabel(getEffectiveRole({ email: dbUser?.email ?? session?.user?.email, role: (dbUser?.role ?? session?.user?.role) as never }))}
              </p>
            </div>
            {dbUser?.location && (
              <p className="break-words text-base text-muted-foreground dark:text-muted-foreground">{dbUser.location}</p>
            )}
          </div>

          <div className="p-6 rounded-lg border border-border dark:border-border bg-white dark:bg-card space-y-4">
            <h3 className="font-bold text-foreground dark:text-foreground text-base">Conta</h3>
            <div className="flex items-center gap-3">
              <Mail size={16} aria-hidden="true" className="text-primary flex-shrink-0" />
              <p className="min-w-0 break-all text-base text-foreground dark:text-muted-foreground">{session?.user?.email}</p>
            </div>
            <div className="flex items-center gap-3">
              <ShieldCheck size={16} aria-hidden="true" className="text-primary flex-shrink-0" />
              <p className="text-base text-foreground dark:text-muted-foreground">{session?.user?.provider === "google" ? "Conectado via Google" : "Conectado por e-mail"}</p>
            </div>
          </div>

          <ProfileInactivitySettings />
        </div>

        {/* Formulário de Edição e Faturamento */}
        <div className="md:col-span-2 space-y-6">
          <div className="p-6 rounded-lg border border-border dark:border-border bg-white dark:bg-card">
            <h3 className="font-bold text-foreground dark:text-foreground mb-6">Editar Informações</h3>
            <ProfileForm
              initialName={dbUser?.name ?? session?.user?.name ?? ""}
              initialSocialName={dbUser?.socialName ?? ""}
              initialCpf={dbUser?.cpf ?? ""}
              initialPhone={dbUser?.phone ?? ""}
              initialLocation={dbUser?.location ?? ""}
              initialBio={dbUser?.bio ?? ""}
              initialAvatarUrl={dbUser?.avatarUrl ?? session?.user?.image ?? ""}
            />
          </div>
          <ProfileMedalsGallery />
          <ProfileLearningHistoryAndCertificates />
          <ProfileNotesSection />
          <ProfileBillingSection />
          <ProfilePrivacySection />
        </div>
      </div>
    </main>
  );
}
