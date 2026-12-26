"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import Link from "next/link";
import { CheckCircle2, ChevronDown, Loader2, PlayCircle, CreditCard } from "lucide-react";
import { toast } from "sonner";
import { enrollInCourse, startCourseCheckout } from "@/lib/course-offer-client";
import { CourseOfferApiError } from "@/lib/course-offer-types";
import { isCourseOffersEnabled } from "@/lib/course-offer-feature";
import { isCourseFree } from "@/lib/course-pricing";
import { CERTIFICATE_DISCLAIMER, formatBrlFromCents } from "@/lib/consent-guardrails";
import { AddToCartButton } from "@/components/add-to-cart-button";

type CourseOfferOption = {
  id: number;
  offerName: string;
  academicTerm: string;
  institution?: string | null;
  modality?: string | null;
  classDays?: string | null;
  classTime?: string | null;
  status?: string | null;
  deletedAt?: string | Date | null;
};

type EnrollmentRecord = {
  courseId?: number | null;
  offerId?: number | null;
  courseOfferId?: number | null;
  offerIds?: number[];
  status?: string | null;
  course?: { id?: number | null } | null;
};

export function EnrollButton({
  courseId,
  isFree = true,
  price = 0,
  resumeLessonId = null,
  offers = [],
  offerId: initialOfferId = null,
  requireOfferSelection = offers.length > 0,
  courseTitle = "Curso de inglês",
}: {
  courseId: number;
  isFree?: boolean;
  price?: number | string | null;
  resumeLessonId?: number | null;
  /** Ofertas/coortes ativas já carregadas pelo Server Component pai. */
  offers?: CourseOfferOption[];
  /** Oferta pré-selecionada pelo contexto da página ou por query string. */
  offerId?: number | null;
  /** Quando há ofertas, impede matrícula sem uma oferta escolhida. */
  requireOfferSelection?: boolean;
  courseTitle?: string;
}) {
  // Critério único (lib/course-pricing): preço > 0 é pago mesmo se isFree vier true.
  const courseFree = isCourseFree({ isFree, price });
  const { status } = useSession();
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);
  const [isEnrolled, setIsEnrolled] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [selectedOfferId, setSelectedOfferId] = useState<number | null>(initialOfferId);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [adultOrGuardianDeclaration, setAdultOrGuardianDeclaration] = useState(false);
  const priceCents = Math.round(Number(price) * 100);
  const checkoutDeclarationsOk = acceptedTerms && adultOrGuardianDeclaration;

  const offersEnabled = isCourseOffersEnabled({ hasOffers: offers.length > 0 });
  const availableOffers = useMemo(
    () => offersEnabled
      ? offers.filter((offer) => !offer.deletedAt && !["archived", "closed", "cancelled"].includes(String(offer.status ?? "").toLowerCase()))
      : [],
    [offers, offersEnabled]
  );
  const effectiveSelectedOfferId = initialOfferId && availableOffers.some((offer) => offer.id === initialOfferId)
    ? initialOfferId
    : availableOffers.some((offer) => offer.id === selectedOfferId) ? selectedOfferId : null;
  const selectedOffer = availableOffers.find((offer) => offer.id === effectiveSelectedOfferId) ?? null;
  const hasOfferContext = availableOffers.length > 0;

  useEffect(() => {
    async function checkEnrollment() {
      if (status !== "authenticated") {
        setChecking(false);
        return;
      }
      try {
        const res = await fetch("/api/enrollments", { cache: "no-store" });
        if (res.ok) {
          const data = await res.json();
          const list: EnrollmentRecord[] = Array.isArray(data) ? data : data.enrollments || [];
          const found = list.some((item) => {
            const sameCourse = item.courseId === courseId || item.course?.id === courseId;
            if (!sameCourse) return false;
            if (!effectiveSelectedOfferId) return true;
            return item.offerId === effectiveSelectedOfferId || item.courseOfferId === effectiveSelectedOfferId || item.offerIds?.includes(effectiveSelectedOfferId) === true;
          });
          setIsEnrolled(Boolean(found));
        }
      } catch (err) {
        console.error("Erro ao verificar matrículas:", err);
      } finally {
        setChecking(false);
      }
    }
    void checkEnrollment();
  }, [status, courseId, effectiveSelectedOfferId]);

  const handleEnroll = async () => {
    if (status === "unauthenticated") {
      router.push("/login");
      return;
    }
    if (status !== "authenticated") return;
    if (requireOfferSelection && hasOfferContext && !effectiveSelectedOfferId) {
      setMessage("Selecione uma oferta/coorte antes de continuar.");
      toast.error("Selecione uma oferta antes de continuar.");
      return;
    }

    if (!courseFree && !checkoutDeclarationsOk) {
      setMessage("Confirme o aceite dos termos e a declaração de maioridade ou de responsável legal antes de pagar.");
      return;
    }
    const enrollmentPayload = {
      courseId,
      ...(effectiveSelectedOfferId ? { offerId: effectiveSelectedOfferId } : {}),
      ...(!courseFree
        ? { acceptedTerms, adultOrGuardianDeclaration, expectedPriceCents: priceCents }
        : {}),
    };

    try {
      setLoading(true);
      setMessage(null);
      if (!courseFree) {
        const data = await startCourseCheckout(enrollmentPayload);
        if (data.enrolled) {
          setIsEnrolled(true);
          toast.info("Você já tem acesso a este curso.");
          return;
        }
        if (data.checkoutUrl) {
          toast.success("Abrindo checkout seguro do Stripe...");
          window.open(data.checkoutUrl, "_blank", "noopener,noreferrer");
        }
        return;
      }

      await enrollInCourse(enrollmentPayload);
      setIsEnrolled(true);
      toast.success(selectedOffer ? "Matrícula realizada na oferta com sucesso!" : "Inscrição realizada com sucesso!");
      router.refresh();
    } catch (err) {
      if (err instanceof CourseOfferApiError && err.status === 409) {
        setIsEnrolled(true);
        toast.info(courseFree ? "Você já está matriculado nesta oferta." : "Você já tem acesso a este curso.");
        return;
      }
      toast.error(err instanceof Error ? err.message : "Erro ao se inscrever");
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return <div className="h-12 w-40 animate-pulse rounded-xl bg-muted" aria-label="Verificando matrícula" />;
  }

  if (isEnrolled) {
    return (
      <div className="flex flex-col items-center gap-3 sm:flex-row">
        <div className="inline-flex items-center gap-2 rounded-xl border border-success-200 bg-success-50 px-6 py-3 text-sm font-bold text-success-700">
          <CheckCircle2 size={18} />
          <span>{selectedOffer ? "Matrícula Ativa nesta Oferta" : "Matrícula Ativa neste Curso"}</span>
        </div>
        <Link
          href={resumeLessonId ? `/cursos/${courseId}/aulas/${resumeLessonId}${effectiveSelectedOfferId ? `?offerId=${effectiveSelectedOfferId}` : ""}` : `/cursos/${courseId}${effectiveSelectedOfferId ? `?offerId=${effectiveSelectedOfferId}` : ""}`}
          className="inline-flex items-center gap-2 rounded-full bg-primary px-6 py-3 text-sm font-bold text-white shadow-md shadow-primary/20 transition hover:bg-primary/90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
          aria-label={resumeLessonId ? "Continuar na próxima aula pendente" : "Abrir o curso"}
        >
          <PlayCircle size={18} /> Continuar Assistindo
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-3">
      {hasOfferContext && (
        <div className="space-y-2">
          <label htmlFor={`course-offer-${courseId}`} className="text-xs font-black uppercase tracking-wide text-muted-foreground">
            Escolha a oferta ou turma
          </label>
          <div className="relative">
            <select
              id={`course-offer-${courseId}`}
              value={effectiveSelectedOfferId ?? ""}
              onChange={(event) => setSelectedOfferId(event.target.value ? Number(event.target.value) : null)}
              disabled={loading}
              className="min-h-12 w-full appearance-none rounded-xl border border-border bg-white px-4 pr-11 text-sm font-semibold text-foreground outline-none transition focus:border-brand-500 focus:ring-2 focus:ring-brand-500/20"
              aria-describedby={message ? `course-offer-message-${courseId}` : undefined}
            >
              <option value="">Selecione uma oferta</option>
              {availableOffers.map((offer) => (
                <option key={offer.id} value={offer.id}>
                  {offer.offerName} · {offer.academicTerm}
                </option>
              ))}
            </select>
            <ChevronDown className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-muted-foreground" size={18} aria-hidden="true" />
          </div>
          {selectedOffer && (
            <p className="text-xs leading-5 text-muted-foreground">
              {[selectedOffer.institution, selectedOffer.modality, selectedOffer.classDays, selectedOffer.classTime].filter(Boolean).join(" · ")}
            </p>
          )}
        </div>
      )}
      {!courseFree && (
        <section aria-label="Resumo da compra" className="max-w-xl space-y-3 rounded-2xl border border-border bg-card p-4 text-left text-base leading-6 text-foreground">
          <h3 className="font-black">Resumo da compra</h3>
          <dl className="space-y-1">
            <div className="flex justify-between gap-4"><dt>Curso{selectedOffer ? ` · ${selectedOffer.offerName}` : ""}</dt><dd className="font-bold">{formatBrlFromCents(priceCents)}</dd></div>
            <div className="flex justify-between gap-4"><dt>Taxas adicionais do site</dt><dd className="font-bold">{formatBrlFromCents(0)}</dd></div>
            <div className="flex justify-between gap-4 border-t border-border pt-2"><dt className="font-black">Total antes de cupom</dt><dd className="font-black">{formatBrlFromCents(priceCents)}</dd></div>
          </dl>
          <p className="text-sm leading-6 text-muted-foreground">
            Pagamento único no Stripe (Pix ou cartão, conforme as opções da página de pagamento). Se você tiver cupom, o desconto é aplicado e o total final aparece no Stripe antes de confirmar. O acesso é liberado após a confirmação do pagamento. Você pode desistir em até 7 dias corridos da contratação, com estorno integral, conforme os termos (direito de arrependimento).
          </p>
          <p className="text-sm leading-6 text-muted-foreground">{CERTIFICATE_DISCLAIMER}</p>
          <label className="flex min-h-11 items-start gap-3 font-semibold">
            <input type="checkbox" checked={acceptedTerms} onChange={(event) => setAcceptedTerms(event.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
            <span>Li e aceito os <Link href="/termos" target="_blank" className="font-bold text-primary underline underline-offset-4">Termos e Condições</Link> e a <Link href="/politica-privacidade" target="_blank" className="font-bold text-primary underline underline-offset-4">Política de Privacidade</Link>.</span>
          </label>
          <label className="flex min-h-11 items-start gap-3 font-semibold">
            <input type="checkbox" checked={adultOrGuardianDeclaration} onChange={(event) => setAdultOrGuardianDeclaration(event.target.checked)} className="mt-1 h-5 w-5 shrink-0" />
            <span>Declaro que tenho 18 anos ou mais, ou que sou o responsável legal do aluno menor (ou tenho autorização dele) para contratar e pagar.</span>
          </label>
        </section>
      )}
      <button
        type="button"
        onClick={handleEnroll}
        disabled={loading || status === "loading" || (!courseFree && status === "authenticated" && !checkoutDeclarationsOk)}
        className="inline-flex min-h-12 items-center gap-2 rounded-lg bg-primary px-8 py-3.5 font-bold text-white shadow-md shadow-primary/20 transition hover:bg-primary/90 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {loading && <Loader2 size={18} className="animate-spin" aria-hidden="true" />}
        {!loading && !courseFree && <CreditCard size={18} aria-hidden="true" />}
        {courseFree ? <span>Inscrever-se no Curso Gratuitamente</span> : <span>Comprar agora {Number(price) > 0 ? `• R$ ${Number(price).toFixed(2).replace(".", ",")}` : ""}</span>}
      </button>
      {!courseFree && <AddToCartButton item={{kind:"course",id:courseId,offerId:effectiveSelectedOfferId,title:courseTitle,priceCents:Math.round(Number(price||0)*100),detail:selectedOffer?selectedOffer.offerName:undefined}} />}
      {requireOfferSelection && hasOfferContext && !effectiveSelectedOfferId && !message && (
        <p className="text-sm text-muted-foreground">Escolha uma oferta acima para continuar.</p>
      )}
      {message && <p id={`course-offer-message-${courseId}`} className="text-sm font-medium text-primary" role="alert">{message}</p>}
    </div>
  );
}
