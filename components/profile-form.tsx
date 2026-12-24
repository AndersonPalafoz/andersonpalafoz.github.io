"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, CheckCircle2, ImagePlus, LoaderCircle } from "lucide-react";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024;
const AVATAR_TYPES = ["image/jpeg", "image/png", "image/webp"];

interface ProfileFormProps {
  initialName: string;
  initialSocialName?: string;
  initialCpf?: string;
  initialPhone: string;
  initialLocation: string;
  initialBio: string;
  initialAvatarUrl?: string;
}

const formatCpf = (value: string) => {
  const digits = (value || "").replace(/\D/g, "").slice(0, 11);
  return digits
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d)/, "$1.$2")
    .replace(/(\d{3})(\d{1,2})/, "$1-$2");
};

const isValidCpf = (cpfStr: string) => {
  const clean = (cpfStr || "").replace(/\D/g, "");
  if (clean.length !== 11 || /^(\d)\1+$/.test(clean)) return false;
  let sum = 0;
  for (let i = 0; i < 9; i++) sum += parseInt(clean.charAt(i), 10) * (10 - i);
  let rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(9), 10)) return false;
  sum = 0;
  for (let i = 0; i < 10; i++) sum += parseInt(clean.charAt(i), 10) * (11 - i);
  rev = 11 - (sum % 11);
  if (rev === 10 || rev === 11) rev = 0;
  if (rev !== parseInt(clean.charAt(10), 10)) return false;
  return true;
};

const formatPhone = (value: string) => {
  const digits = (value || "").replace(/\D/g, "").slice(0, 11);
  if (digits.length > 10) {
    return digits.replace(/(\d{2})(\d{5})(\d{4})/, "($1) $2-$3");
  } else if (digits.length > 6) {
    return digits.replace(/(\d{2})(\d{4})(\d{0,4})/, "($1) $2-$3");
  } else if (digits.length > 2) {
    return digits.replace(/(\d{2})(\d{0,5})/, "($1) $2");
  }
  return digits;
};

export function ProfileForm({
  initialName,
  initialSocialName = "",
  initialCpf = "",
  initialPhone,
  initialLocation,
  initialBio,
  initialAvatarUrl = "",
}: ProfileFormProps) {
  const router = useRouter();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const previewObjectUrl = useRef<string | null>(null);
  const [name, setName] = useState(initialName);
  const [socialName, setSocialName] = useState(initialSocialName);
  const [cpf, setCpf] = useState(formatCpf(initialCpf));
  const [cpfRevealed, setCpfRevealed] = useState(!initialCpf);
  const [cpfTouched, setCpfTouched] = useState(false);
  const cpfDigits = cpf.replace(/\D/g, "");
  const maskedCpf = cpfDigits.length === 11 ? `***.***.***-${cpfDigits.slice(9)}` : cpf;
  const [phone, setPhone] = useState(formatPhone(initialPhone));
  const [location, setLocation] = useState(initialLocation);
  const [bio, setBio] = useState(initialBio);
  const [avatarUrl, setAvatarUrl] = useState(initialAvatarUrl);
  const [avatarPreview, setAvatarPreview] = useState(initialAvatarUrl);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingAvatar, setUploadingAvatar] = useState(false);
  const [avatarError, setAvatarError] = useState<string | null>(null);
  const [cpfError, setCpfError] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
    };
  }, []);

  // CPF revelado volta a mascarar sozinho.
  useEffect(() => {
    if (!cpfRevealed || !cpf) return;
    const timer = window.setTimeout(() => setCpfRevealed(false), 30000);
    return () => window.clearTimeout(timer);
  }, [cpfRevealed, cpf]);

  const dirty = name !== initialName || socialName !== initialSocialName ||
    phone !== formatPhone(initialPhone) || location !== initialLocation || bio !== initialBio || cpfTouched;

  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => event.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  const resetForm = () => {
    setName(initialName); setSocialName(initialSocialName); setCpf(formatCpf(initialCpf));
    setCpfTouched(false); setCpfRevealed(!initialCpf); setPhone(formatPhone(initialPhone));
    setLocation(initialLocation); setBio(initialBio); setFeedback(null); setCpfError(null);
  };

  const handleAvatarSelect = (file: File | undefined) => {
    setAvatarError(null);
    setFeedback(null);

    if (!file) return;
    if (!AVATAR_TYPES.includes(file.type)) {
      setAvatarError("Escolha uma imagem JPG, PNG ou WebP.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }
    if (file.size > MAX_AVATAR_BYTES) {
      setAvatarError("A foto deve ter no máximo 2 MB.");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    if (previewObjectUrl.current) URL.revokeObjectURL(previewObjectUrl.current);
    previewObjectUrl.current = URL.createObjectURL(file);
    setAvatarFile(file);
    setAvatarPreview(previewObjectUrl.current);
  };

  const handleAvatarUpload = async () => {
    if (!avatarFile) return;

    setUploadingAvatar(true);
    setAvatarError(null);
    setFeedback(null);

    try {
      const formData = new FormData();
      formData.append("file", avatarFile);
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        body: formData,
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.error || "Não foi possível atualizar a foto.");

      const nextAvatarUrl = data.user?.avatarUrl || avatarPreview;
      setAvatarUrl(nextAvatarUrl);
      setAvatarPreview(nextAvatarUrl);
      setAvatarFile(null);
      if (fileInputRef.current) fileInputRef.current.value = "";
      setFeedback({ type: "success", text: "Foto de perfil atualizada com sucesso." });
      router.refresh();
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Erro ao enviar a foto.");
    } finally {
      setUploadingAvatar(false);
    }
  };

  const handleRemoveAvatar = async () => {
    if (!window.confirm("Remover sua foto de perfil?")) return;
    setAvatarError(null);
    setFeedback(null);
    try {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: null }),
      });
      if (!response.ok) throw new Error("Não foi possível remover a foto.");
      setAvatarUrl("");
      setAvatarPreview("");
      setAvatarFile(null);
      setFeedback({ type: "success", text: "Foto de perfil removida." });
      router.refresh();
    } catch (err) {
      setAvatarError(err instanceof Error ? err.message : "Erro ao remover a foto.");
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanCpf = cpf.replace(/\D/g, "");
    if (cpfTouched && cleanCpf.length > 0 && !isValidCpf(cleanCpf)) {
      setCpfError("CPF inválido. Por favor, verifique os números digitados.");
      document.getElementById("profile-cpf")?.focus();
      return;
    }
    setCpfError(null);

    setSaving(true);
    try {
      const response = await fetch("/api/user/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cpfTouched ? { name, socialName, cpf, phone, location, bio } : { name, socialName, phone, location, bio }),
      });
      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.error || "Falha ao salvar");
      }
      setCpfTouched(false); setCpfRevealed(false); setFeedback({ type: "success", text: "Perfil atualizado com sucesso." });
      router.refresh();
    } catch (err) {
      setFeedback({
        type: "error",
        text: err instanceof Error ? err.message : "Erro ao salvar perfil",
      });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-8">
      <section className="rounded-2xl border border-border dark:border-border bg-muted/60 dark:bg-card/40 p-5 sm:p-6" aria-labelledby="avatar-title">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center">
          <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-2xl bg-primary/10 ring-4 ring-white shadow-sm">
            {avatarPreview || avatarUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={avatarPreview || avatarUrl} alt="Prévia da foto de perfil" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center text-primary">
                <ImagePlus size={32} aria-hidden="true" />
              </div>
            )}
            <span className="absolute bottom-1 right-1 flex h-7 w-7 items-center justify-center rounded-full bg-primary text-white shadow" aria-hidden="true">
              <Camera size={14} />
            </span>
          </div>

          <div className="min-w-0 flex-1">
            <h4 id="avatar-title" className="text-base font-semibold text-foreground dark:text-foreground">Foto de perfil</h4>
            <p className="mt-1 text-base leading-6 text-muted-foreground dark:text-muted-foreground">Use uma imagem clara para identificar sua conta. JPG, PNG ou WebP de até 2 MB.</p>
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <label htmlFor="avatar-file" className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border bg-white px-4 py-2.5 text-base font-semibold dark:border-border dark:bg-muted text-foreground transition dark:text-foreground hover:border-primary/25 hover:text-primary dark:hover:border-brand-700 dark:hover:text-brand-300 focus-within:ring-2 focus-within:ring-primary/30">
                <Camera size={16} aria-hidden="true" />
                Escolher foto
              </label>
              <input
                ref={fileInputRef}
                id="avatar-file"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                onChange={(event) => handleAvatarSelect(event.target.files?.[0])}
              />
              {avatarUrl && !avatarFile && (
                <button type="button" onClick={() => void handleRemoveAvatar()} className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-border px-4 py-2.5 text-base font-semibold text-foreground transition hover:border-[#B5121B] hover:text-[#B5121B]">
                  Remover foto
                </button>
              )}
              {avatarFile && (
                <button type="button" onClick={() => { setAvatarFile(null); setAvatarPreview(avatarUrl); if (fileInputRef.current) fileInputRef.current.value = ""; }} className="inline-flex min-h-11 items-center rounded-xl border border-border px-4 py-2.5 text-base font-semibold text-foreground">Cancelar foto</button>
              )}
              {avatarFile && (
                <button
                  type="button"
                  onClick={handleAvatarUpload}
                  disabled={uploadingAvatar}
                  className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 py-2.5 text-base font-semibold text-white transition hover:bg-primary/90 disabled:cursor-wait disabled:opacity-60"
                >
                  {uploadingAvatar ? <LoaderCircle size={16} className="animate-spin" aria-hidden="true" /> : <CheckCircle2 size={16} aria-hidden="true" />}
                  {uploadingAvatar ? "Enviando foto..." : "Salvar foto"}
                </button>
              )}
            </div>
            {avatarError && <p className="mt-3 text-base font-medium text-primary dark:text-brand-300" role="alert">{avatarError}</p>}
          </div>
        </div>
      </section>

      <form onSubmit={handleSubmit} className="space-y-5">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="profile-name" className="mb-1.5 block text-base font-medium text-foreground dark:text-muted-foreground">Nome Completo</label>
            <input id="profile-name" type="text" autoComplete="name" value={name} onChange={(e) => setName(e.target.value)} className="min-h-11 w-full rounded-xl border border-border px-3 py-2.5 text-base dark:border-border dark:bg-card dark:text-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" required />
          </div>
          <div>
            <label htmlFor="profile-socialName" className="mb-1.5 block text-base font-medium text-foreground dark:text-muted-foreground">Nome Social (Opcional)</label>
            <input id="profile-socialName" type="text" value={socialName} onChange={(e) => setSocialName(e.target.value)} placeholder="Como prefere ser chamado" className="min-h-11 w-full rounded-xl border border-border px-3 py-2.5 text-base dark:border-border dark:bg-card dark:text-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="profile-cpf" className="mb-1.5 block text-base font-medium text-foreground dark:text-muted-foreground">CPF (opcional)</label>
            <div className="flex gap-2">
              <input id="profile-cpf" type="text" inputMode="numeric" autoComplete="off" aria-invalid={Boolean(cpfError)} aria-describedby={cpfError ? "profile-cpf-error" : "profile-cpf-help"} value={cpfRevealed ? cpf : maskedCpf} readOnly={!cpfRevealed} onChange={(e) => { setCpf(formatCpf(e.target.value)); setCpfTouched(true); setCpfError(null); }} placeholder="000.000.000-00" maxLength={14} className="min-h-11 w-full min-w-0 flex-1 rounded-xl border border-border px-3 py-2.5 text-base font-mono aria-[invalid=true]:border-[#B5121B] dark:border-border dark:bg-card dark:text-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
              {cpf && <button type="button" onClick={() => setCpfRevealed((current) => !current)} aria-pressed={cpfRevealed} className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-xl border border-border px-4 text-base font-bold text-foreground transition hover:border-primary/25 hover:text-primary">{cpfRevealed ? "Ocultar" : "Mostrar"}</button>}
            </div>
            <p id="profile-cpf-help" className="mt-1.5 text-base leading-6 text-muted-foreground">Campo opcional: você pode deixar em branco ou apagar o valor. Nesta tela ele fica mascarado até você tocar em Mostrar.</p>
            {cpfError && <p id="profile-cpf-error" role="alert" className="mt-1.5 text-base font-semibold text-primary dark:text-brand-300">{cpfError}</p>}
          </div>
          <div>
            <label htmlFor="profile-phone" className="mb-1.5 block text-base font-medium text-foreground dark:text-muted-foreground">Celular / WhatsApp (opcional)</label>
            <input id="profile-phone" type="tel" autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(formatPhone(e.target.value))} placeholder="(11) 99999-9999" maxLength={15} className="min-h-11 w-full rounded-xl border border-border px-3 py-2.5 text-base font-mono dark:border-border dark:bg-card dark:text-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div>
            <label htmlFor="profile-location" className="mb-1.5 block text-base font-medium text-foreground dark:text-muted-foreground">Localização (opcional)</label>
            <input id="profile-location" type="text" autoComplete="address-level2" value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Cidade, Estado" className="min-h-11 w-full rounded-xl border border-border px-3 py-2.5 text-base dark:border-border dark:bg-card dark:text-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
          </div>
        </div>

        <div>
          <label htmlFor="profile-bio" className="mb-1.5 block text-base font-medium text-foreground dark:text-muted-foreground">Bio (opcional)</label>
          <textarea id="profile-bio" value={bio} onChange={(e) => setBio(e.target.value)} rows={3} placeholder="Conte um pouco sobre você" className="min-h-11 w-full rounded-xl border border-border px-3 py-2.5 text-base dark:border-border dark:bg-card dark:text-foreground dark:placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20" />
        </div>

        {feedback && <p className={feedback.type === "success" ? "text-base font-medium text-success-700 dark:text-success-300" : "text-base font-medium text-primary dark:text-brand-300"} role={feedback.type === "success" ? "status" : "alert"}>{feedback.text}</p>}

        <div className="sticky bottom-3 z-20 flex flex-col gap-3 rounded-2xl border border-border bg-card/95 p-3 shadow-lg backdrop-blur sm:flex-row sm:items-center">
          <p aria-live="polite" className="min-w-0 flex-1 text-base font-semibold text-muted-foreground">{dirty ? "Você tem alterações não salvas." : "Nenhuma alteração pendente."}</p>
          {dirty && <button type="button" onClick={resetForm} className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-5 py-2.5 text-base font-bold text-foreground">Desfazer</button>}
          <button type="submit" disabled={saving || !dirty} className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-[#B5121B] px-6 py-2.5 text-base font-black text-white transition hover:bg-[#8F0E15] disabled:cursor-not-allowed disabled:opacity-50">
            {saving && <LoaderCircle size={17} className="animate-spin" aria-hidden="true" />}
            {saving ? "Salvando..." : "Salvar alterações"}
          </button>
        </div>
      </form>
    </div>
  );
}
