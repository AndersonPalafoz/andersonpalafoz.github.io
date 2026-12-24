import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import { getUserByEmail } from "@/lib/db";
import { Mail, MapPin, ShieldCheck, User } from "lucide-react";
import { ProfileForm } from "@/components/profile-form";
import { ProfileBillingSection } from "@/components/profile-billing-section";
import { ProfileNotesSection } from "@/components/profile-notes-section";
import { ProfileMedalsGallery } from "@/components/profile-medals-gallery";
import { ProfileLearningHistoryAndCertificates } from "@/components/profile-learning-history-and-certificates";
import { getEffectiveRole, roleLabel } from "@/lib/role-capabilities";
import { ProfilePrivacySection } from "@/components/profile-privacy-section";
import { ProfileSecuritySection } from "@/components/profile-security-section";
import { ProfileTabs } from "@/components/profile-tabs";

export const metadata = { title: "Meu Perfil | Anderson Palafoz" };

export default async function PerfilPage() {
  const session = await getServerSession(authOptions);
  const dbUser = session?.user?.email ? await getUserByEmail(session.user.email) : null;
  const name = dbUser?.socialName || dbUser?.name || session?.user?.name || "Aluno";
  const avatar = dbUser?.avatarUrl || session?.user?.image;
  const role = roleLabel(getEffectiveRole({ email: dbUser?.email ?? session?.user?.email, role: (dbUser?.role ?? session?.user?.role) as never }));

  return (
    <main className="min-w-0 space-y-5 pb-24 text-foreground">
      <header className="overflow-hidden rounded-2xl bg-[#0B1F3A] text-white shadow-sm">
        <div className="h-2 bg-[#B5121B]" aria-hidden="true" />
        <div className="flex flex-col gap-5 p-5 sm:flex-row sm:items-center sm:p-8">
          {avatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={avatar} alt={`Foto de ${name}`} className="h-24 w-24 shrink-0 rounded-2xl object-cover ring-4 ring-white/25" />
          ) : (
            <div className="flex h-24 w-24 shrink-0 items-center justify-center rounded-2xl bg-white/10 ring-4 ring-white/20"><User size={42} aria-hidden="true" /></div>
          )}
          <div className="min-w-0 flex-1">
            <p className="text-base font-black uppercase tracking-wide text-white/75">Minha conta</p>
            <h1 className="mt-1 break-words text-3xl font-black tracking-tight sm:text-4xl">{name}</h1>
            <div className="mt-3 flex flex-wrap gap-2 text-base font-bold">
              <span className="rounded-full bg-[#B5121B] px-3 py-1">{role}</span>
              {session?.user?.email && <span className="inline-flex max-w-full items-center gap-1.5 rounded-full bg-white/10 px-3 py-1"><Mail size={16} aria-hidden="true" /><span className="break-all">{session.user.email}</span></span>}
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1"><ShieldCheck size={16} aria-hidden="true" />{session?.user?.provider === "google" ? "Google" : "E-mail e senha"}</span>
              {dbUser?.location && <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1"><MapPin size={16} aria-hidden="true" />{dbUser.location}</span>}
              <a href="#medals-title" className="inline-flex min-h-11 items-center rounded-full bg-white px-4 font-black text-[#0B1F3A] transition hover:bg-white/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white">Ver minhas medalhas e emblemas</a>
            </div>
          </div>
        </div>
      </header>

      <ProfileTabs tabs={[
        { id: "dados", label: "Meus dados", panel: (
          <section className="surface-card p-5 sm:p-8" aria-labelledby="profile-data-title">
            <h2 id="profile-data-title" className="text-xl font-black">Foto e informações pessoais</h2>
            <p className="mb-6 mt-2 text-base leading-7 text-muted-foreground">Atualize só o que quiser. CPF, celular, localização e bio são opcionais.</p>
            <ProfileForm initialName={dbUser?.name ?? session?.user?.name ?? ""} initialSocialName={dbUser?.socialName ?? ""} initialCpf={dbUser?.cpf ?? ""} initialPhone={dbUser?.phone ?? ""} initialLocation={dbUser?.location ?? ""} initialBio={dbUser?.bio ?? ""} initialAvatarUrl={avatar ?? ""} />
          </section>
        ) },
        { id: "conquistas", label: "Conquistas", panel: <ProfileMedalsGallery /> },
        { id: "historico", label: "Histórico e certificados", panel: <ProfileLearningHistoryAndCertificates /> },
        { id: "anotacoes", label: "Anotações", panel: <ProfileNotesSection /> },
        { id: "compras", label: "Compras e recibos", panel: <ProfileBillingSection /> },
        { id: "seguranca", label: "Segurança e privacidade", panel: (
          <div className="space-y-5">
            <ProfileSecuritySection provider={session?.user?.provider} lastSignedIn={dbUser?.lastSignedIn ? new Date(dbUser.lastSignedIn).toISOString() : null} />
            <ProfilePrivacySection />
          </div>
        ) },
      ]} />
    </main>
  );
}
