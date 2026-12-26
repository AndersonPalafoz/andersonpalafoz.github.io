"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Trash2, Edit2, Plus, Download, ArrowLeft, Loader2, FileText } from "lucide-react";
import Link from "next/link";
import { toast } from "sonner";
import { describeHttpError, type HttpErrorDescription } from "@/lib/error-codes";
import { useModalA11y } from "@/components/use-modal-a11y";
import { getCourseOffers } from "@/lib/course-offer-client";
import type { CourseOffer } from "@/lib/course-offer-types";
import { ConfirmDialog } from "@/components/confirm-dialog";
import { MATERIAIS_VITRINE, TOTAL_MATERIAIS_VITRINE } from "@/lib/materiais-vitrine-catalogo";
import { SuperAdminMaterialPreviewButton } from "@/components/superadmin-material-preview-button";

interface Material {
  id: number;
  title: string;
  category: string;
  level: string;
  fileUrl: string | null;
  description?: string | null;
  isPublic?: boolean;
  /** Preço avulso em reais ("19.90"); nulo ou "0" = sem venda avulsa. */
  price?: string | null;
  audience?: string | null;
  kind?: string | null;
  phase?: string | null;
  printInClass?: boolean;
  downloadable?: boolean;
  altText?: string | null;
  createdAt: string;
  deletedAt?: string | null;
}

export function MaterialsManager({ audience }: { audience: "admin" | "professor" }) {
  const isProfessor = audience === "professor";
  const [materials, setMaterials] = useState<Material[]>([]);
  const [offers, setOffers] = useState<CourseOffer[]>([]);
  const [offerFilter, setOfferFilter] = useState("all");
  const [trashMaterials, setTrashMaterials] = useState<Material[]>([]);
  const [activeTab, setActiveTab] = useState<"materials" | "trash">("materials");
  const [loading, setLoading] = useState(true);
  const [loadingTrash, setLoadingTrash] = useState(true);
  const [selectedTrashIds, setSelectedTrashIds] = useState<number[]>([]);
  const [batchLoading, setBatchLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [trashError, setTrashError] = useState<string | null>(null);
  const [offersError, setOffersError] = useState(false);
  // Já carregou uma vez? Sem isto, erro numa recarga apagava a lista boa
  // da tela e o contador virava "—" como se nunca tivesse carregado.
  const [materialsLoadedFilter, setMaterialsLoadedFilter] = useState<string | null>(null);
  const [trashLoaded, setTrashLoaded] = useState(false);
  // Lista boa só vale para o filtro em que ela carregou: trocar de oferta
  // e falhar não pode mostrar o contador/lista do filtro anterior.
  const materialsLoaded = materialsLoadedFilter === offerFilter;
  const [errorDetails, setErrorDetails] = useState<HttpErrorDescription | null>(null);
  const materialsRequestRef = useRef(0);
  const trashRequestRef = useRef(0);
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formData, setFormData] = useState({
    title: "",
    category: "Worksheets",
    level: "A1",
    fileUrl: "",
    description: "",
    isPublic: true,
    price: "",
    audience: "aluno",
    kind: "",
    phase: "",
    printInClass: false,
    downloadable: true,
    altText: "",
  });
  const [saving, setSaving] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [materialToDelete, setMaterialToDelete] = useState<Material | null>(null);
  const [trashMaterialToPermanentDelete, setTrashMaterialToPermanentDelete] = useState<Material | null>(null);
  const deletePanelRef = useModalA11y(Boolean(materialToDelete), () => setMaterialToDelete(null));
  const [deletingPermanent, setDeletingPermanent] = useState(false);
  const permDeletePanelRef = useModalA11y(Boolean(trashMaterialToPermanentDelete), () => { if (!deletingPermanent) setTrashMaterialToPermanentDelete(null); });

  const loadOffers = useCallback(() => {
    void getCourseOffers()
      .then((loaded) => { setOffers(loaded); setOffersError(false); })
      .catch(() => setOffersError(true));
  }, []);

  useEffect(() => { loadOffers(); }, [loadOffers]);

  const fetchMaterials = useCallback(async () => {
    const requestId = ++materialsRequestRef.current;
    try {
      setLoading(true);
      const query = offerFilter !== "all" ? `?offerId=${encodeURIComponent(offerFilter)}` : "";
      const res = await fetch(`/api/admin/materials${query}`, { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const details = describeHttpError(res.status, data.error);
        setErrorDetails(details);
        throw new Error(details.message);
      }
      const loaded = Array.isArray(data) ? data : data.materials;
      if (!Array.isArray(loaded)) throw new Error("A resposta dos materiais veio incompleta. Tente novamente.");
      if (requestId !== materialsRequestRef.current) return;
      setMaterials(loaded);
      setMaterialsLoadedFilter(offerFilter);
      setError(null);
      setErrorDetails(null);
    } catch (err) {
      if (requestId === materialsRequestRef.current) setError(err instanceof Error ? err.message : "Erro desconhecido");
    } finally {
      if (requestId === materialsRequestRef.current) setLoading(false);
    }
  }, [offerFilter]);

  const fetchTrash = useCallback(async () => {
    const requestId = ++trashRequestRef.current;
    try {
      setLoadingTrash(true);
      const res = await fetch("/api/admin/materials?mode=trash", { cache: "no-store" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        const details = describeHttpError(res.status, data.error);
        throw new Error(details.message);
      }
      const loaded = Array.isArray(data) ? data : data.materials;
      if (!Array.isArray(loaded)) throw new Error("A resposta da lixeira veio incompleta. Tente novamente.");
      if (requestId !== trashRequestRef.current) return;
      setTrashMaterials(loaded);
      setTrashLoaded(true);
      setTrashError(null);
    } catch (err) {
      if (requestId === trashRequestRef.current) setTrashError(err instanceof Error ? err.message : "Não foi possível carregar a lixeira de materiais.");
    } finally {
      if (requestId === trashRequestRef.current) setLoadingTrash(false);
    }
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchMaterials();
      void fetchTrash();
    }, 0);

    return () => window.clearTimeout(timer);
  }, [fetchMaterials, fetchTrash]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.title || !formData.category) {
      toast.error("Preencha título e categoria do material.");
      return;
    }

    try {
      setSaving(true);
      const method = editingId ? "PUT" : "POST";
      const url = "/api/admin/materials";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...(editingId ? { id: editingId } : {}),
          ...formData,
          kind: formData.kind || null,
          phase: formData.phase || null,
          isPublic: formData.audience === "professor" ? false : formData.isPublic,
        }),
      });

      const responseData = await res.json().catch(() => ({}));
      if (!res.ok) {
        const details = describeHttpError(res.status, responseData.error);
        setErrorDetails(details);
        throw new Error(details.message);
      }

      setErrorDetails(null);
      await fetchMaterials();
      await fetchTrash();
      setFormData({ title: "", category: "Worksheets", level: "A1", fileUrl: "", description: "", isPublic: true, price: "", audience: "aluno", kind: "", phase: "", printInClass: false, downloadable: true, altText: "" });
      setEditingId(null);
      setShowForm(false);
      toast.success("Material salvo com sucesso.");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao salvar material.");
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (material: any) => {
    setFormData({
      title: material.title,
      category: material.category || "Worksheets",
      level: material.level || "A1",
      fileUrl: material.fileUrl || "",
      description: material.description || "",
      isPublic: material.isPublic ?? true,
      price: material.price && Number(material.price) > 0 ? String(material.price) : "",
      audience: material.audience || "aluno",
      kind: material.kind || "",
      phase: material.phase || "",
      printInClass: Boolean(material.printInClass),
      downloadable: material.downloadable ?? true,
      altText: material.altText || "",
    });
    setEditingId(material.id);
    setShowForm(true);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleFileUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) return;
    const payload = new FormData();
    payload.append("file", file);
    payload.append("context", "material");
    try {
      setUploadingFile(true);
      const response = await fetch("/api/upload", { method: "POST", body: payload });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || "Falha ao enviar arquivo");
      setFormData((current) => ({ ...current, fileUrl: data.url }));
      toast.success("Arquivo enviado e vinculado ao material.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Não foi possível enviar o arquivo.");
    } finally {
      setUploadingFile(false);
    }
  };

  const handleDelete = (material: Material) => setMaterialToDelete(material);

  const [deleteImpact, setDeleteImpact] = useState<string | null>(null);
  const confirmDelete = async (confirmImpact = false) => {
    if (!materialToDelete) return;
    try {
      const res = await fetch(`/api/admin/materials?id=${materialToDelete.id}${confirmImpact ? "&confirmImpact=true" : ""}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (data.code === "MATERIAL_TRASH_CONFIRM_IMPACT") {
          // Cortesia ativa: mostra o impacto e espera o "mover mesmo assim".
          setDeleteImpact(data.error || "Este material tem cortesia de acesso ativa.");
          return;
        }
        const details = describeHttpError(res.status, data.error);
        setErrorDetails(details);
        throw new Error(details.message);
      }
      setErrorDetails(null);
      setDeleteImpact(null);
      setMaterials((current) => current.filter((m) => m.id !== materialToDelete.id));
      toast.success("Material movido para a lixeira com sucesso.");
      setMaterialToDelete(null);
      fetchMaterials();
      fetchTrash();
    } catch (error) {
      // Erro mantém o modal aberto para tentar de novo (antes o finally
      // fechava e o erro sumia).
      toast.error(errMessage(error));
    }
  };

  const handleRestore = async (id: number) => {
    try {
      const res = await fetch(`/api/admin/materials?id=${id}&restore=true`, { method: "DELETE" });
      if (!res.ok) throw new Error("Falha ao restaurar material.");
      toast.success("Material restaurado com sucesso!");
      fetchMaterials();
      fetchTrash();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao restaurar.");
    }
  };

  const handlePermanentDelete = async (id: number) => {
    try {
      setDeletingPermanent(true);
      const res = await fetch(`/api/admin/materials?id=${id}&permanent=true`, { method: "DELETE" });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "Falha ao excluir permanentemente.");
      }
      toast.success("Material excluído permanentemente do sistema.");
      setTrashMaterialToPermanentDelete(null);
      fetchTrash();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao excluir.");
    } finally {
      setDeletingPermanent(false);
    }
  };

  const [pendingBatchAction, setPendingBatchAction] = useState<"restore" | "permanent_delete" | null>(null);
  const handleBatchAction = async (action: "restore" | "permanent_delete") => {
    if (selectedTrashIds.length === 0) return;
    try {
      setBatchLoading(true);
      const res = await fetch("/api/admin/materials/batch", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, ids: selectedTrashIds }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Falha na operação em lote.");
      toast.success(selectedTrashIds.length === 1 ? "Operação em lote realizada com sucesso em 1 material!" : `Operação em lote realizada com sucesso em ${selectedTrashIds.length} materiais!`);
      setSelectedTrashIds([]);
      fetchMaterials();
      fetchTrash();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro na operação em lote.");
    } finally {
      setBatchLoading(false);
    }
  };

  function errMessage(error: unknown) {
    return error instanceof Error ? error.message : "Erro ao processar solicitação.";
  }

  return (
    <div className="min-h-screen bg-background py-12 px-4 md:px-8 lg:px-12">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card text-card-foreground p-5 sm:p-8 rounded-lg shadow-sm border border-border">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Link href={isProfessor ? "/professor" : "/admin"} className="text-base font-semibold text-primary hover:underline flex items-center gap-1">
                <ArrowLeft size={16} /> {isProfessor ? "Voltar ao painel do professor" : "Voltar ao Painel Admin"}
              </Link>
            </div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <FileText className="text-brand-600" size={32} />
              Materiais
            </h1>
            <p className="text-muted-foreground mt-1">
              {isProfessor ? "Seus materiais: crie, edite e organize apenas os materiais de sua autoria. Preço e exclusão definitiva são da administração." : "Eu crio, edito e organizo os materiais aqui — e gerencio a lixeira deles."}
            </p>
          </div>
          <button
            onClick={() => {
              setShowForm(!showForm);
              setEditingId(null);
              setFormData({ title: "", category: "Worksheets", level: "A1", fileUrl: "", description: "", isPublic: true, price: "", audience: "aluno", kind: "", phase: "", printInClass: false, downloadable: true, altText: "" });
            }}
            className="flex items-center justify-center gap-2 bg-brand-600 hover:bg-brand-700 text-white px-6 py-3 rounded-full font-bold transition-all shadow-md shadow-brand-600/25"
          >
            <Plus size={18} /> Novo Material
          </button>
        </div>

        {/* Vitrine pública x biblioteca: fonte única (tabela materials).
            Item já importado pelo seed aparece editável na biblioteca
            abaixo e a vitrine lê a linha do banco; item ainda sem linha
            continua publicado pelo catálogo do site (fallback) e o painel
            diz isso item a item, em vez de professor/admin verem 0 sem
            explicação enquanto o público vê 10. */}
        <section aria-labelledby="vitrine-publica-titulo" className="bg-card text-card-foreground p-5 sm:p-8 rounded-lg shadow-sm border border-border">
          <h2 id="vitrine-publica-titulo" className="text-xl font-bold text-foreground">
            Vitrine pública de materiais ({TOTAL_MATERIAIS_VITRINE} itens)
          </h2>
          <p className="mt-2 text-base leading-7 text-muted-foreground">
            Guias de gramática, workbooks e guias práticos publicados em{" "}
            <Link href="/materiais" className="inline-flex min-h-11 items-center font-bold text-primary underline underline-offset-4">
              Materiais
            </Link>
            . A vitrine e a biblioteca abaixo leem a mesma tabela: item marcado como “no banco” é editável na biblioteca e a vitrine segue a linha do banco (despublicar ou mover para a lixeira tira o item da vitrine). Item “só no catálogo” ainda não foi importado pelo seed e continua publicado como está, com o mesmo preço.
          </p>
          <ul className="mt-4 divide-y divide-border">
            {MATERIAIS_VITRINE.map((item) => (
              <li key={item.slug} className="flex flex-col gap-2 py-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="break-words text-base font-bold text-foreground">{item.titulo}</p>
                  <p className="text-base text-muted-foreground">
                    {item.categoria} · {item.nivel} · {item.paginas} páginas · PDF · {item.preco ?? "Gratuito"}
                  </p>
                  <p className="text-base font-semibold text-muted-foreground">
                    {materials.some((mat) => mat.title === item.titulo)
                      ? "No banco — editável na biblioteca abaixo; a vitrine lê esta linha."
                      : "Só no catálogo do site — seed ainda não importou; continua publicado."}
                  </p>
                </div>
                <div className="flex shrink-0 flex-col gap-2 sm:items-end">
                  <Link
                    href={`/materiais/vitrine/${item.slug}`}
                    className="inline-flex min-h-11 items-center justify-center rounded-lg border border-border px-4 py-2 text-base font-bold text-foreground transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
                  >
                    Ver na vitrine
                  </Link>
                  {item.preco ? <SuperAdminMaterialPreviewButton slug={item.slug} /> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>

        {error && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-primary/5 border border-primary/25 text-primary text-sm font-bold"><span>Não foi possível carregar os materiais: {error} {materialsLoaded ? "A lista abaixo é a última que carregou e pode estar desatualizada." : "Isso não quer dizer que não haja material cadastrado."}</span><button type="button" onClick={() => void fetchMaterials()} className="inline-flex min-h-11 items-center rounded-lg bg-white px-4 py-2 font-bold text-primary">Tentar novamente</button></div>}
        {trashError && trashLoaded && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-primary/5 border border-primary/25 text-primary text-sm font-bold"><span>Não foi possível atualizar a lixeira: {trashError} A lista da lixeira é a última que carregou e pode estar desatualizada.</span><button type="button" onClick={() => void fetchTrash()} className="inline-flex min-h-11 items-center rounded-lg bg-white px-4 py-2 font-bold text-primary">Tentar novamente</button></div>}
        {offersError && <div role="alert" className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-primary/5 border border-primary/25 text-primary text-sm font-bold"><span>Não foi possível carregar as ofertas para o filtro. A lista de materiais continua disponível sem esse filtro.</span><button type="button" onClick={loadOffers} className="inline-flex min-h-11 items-center rounded-lg bg-white px-4 py-2 font-bold text-primary">Tentar novamente</button></div>}

        {showForm && (
          <div className="bg-card text-card-foreground p-5 sm:p-8 rounded-lg border border-border shadow-sm">
            <h2 className="text-xl font-bold mb-3">{editingId ? "Editar Material" : "Cadastrar Novo Material"}</h2>
            <div className="mb-6 grid grid-cols-1 gap-2 rounded-2xl border border-border bg-muted/30 p-3 sm:grid-cols-3">
              <div className="rounded-xl bg-card px-3 py-2 text-xs font-black text-foreground shadow-sm"><span className="mr-2 text-brand-600">01</span>Identificação</div>
              <div className="rounded-xl px-3 py-2 text-xs font-bold text-muted-foreground"><span className="mr-2">02</span>Arquivo e acesso</div>
              <div className="rounded-xl px-3 py-2 text-xs font-bold text-muted-foreground"><span className="mr-2">03</span>Resumo e publicação</div>
            </div>
            <form onSubmit={handleSave} className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Título do Material</label>
                  <input
                    required
                    value={formData.title}
                    onChange={(e) => setFormData({ ...formData, title: e.target.value })}
                    placeholder="Ex: Guia Prático de Verbos Modais"
                    className="w-full h-12 rounded-xl border border-border bg-background px-4 text-sm text-foreground focus:ring-2 focus:ring-brand-600 outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Categoria</label>
                  <select
                    value={formData.category}
                    onChange={(e) => setFormData({ ...formData, category: e.target.value })}
                    className="w-full h-12 rounded-xl border border-border bg-background px-4 text-sm text-foreground font-semibold focus:ring-2 focus:ring-brand-600 outline-none"
                  >
                    {!["Worksheets", "Slides", "Áudios", "Artigos", "Infográficos"].includes(formData.category) && <option value={formData.category}>{formData.category} (atual)</option>}
                    <option value="Worksheets">Worksheets</option>
                    <option value="Slides">Slides</option>
                    <option value="Áudios">Áudios & Podcasts</option>
                    <option value="Artigos">Artigos & Leituras</option>
                    <option value="Infográficos">Infográficos</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Nível CEFR</label>
                  <select
                    value={formData.level}
                    onChange={(e) => setFormData({ ...formData, level: e.target.value })}
                    className="w-full h-12 rounded-xl border border-border bg-background px-4 text-sm text-foreground font-semibold focus:ring-2 focus:ring-brand-600 outline-none"
                  >
                    {!["A1", "A2", "B1", "B2", "C1", "C2"].includes(formData.level) && <option value={formData.level}>{formData.level} (atual)</option>}
                    <option value="A1">Básico · A1</option>
                    <option value="A2">Básico · A2</option>
                    <option value="B1">Intermediário · B1</option>
                    <option value="B2">Intermediário · B2</option>
                    <option value="C1">Avançado · C1</option>
                    <option value="C2">Avançado · C2</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Visibilidade</label>
                  <select
                    value={formData.isPublic ? "true" : "false"}
                    onChange={(e) => setFormData({ ...formData, isPublic: e.target.value === "true" })}
                    className="w-full h-12 rounded-xl border border-border bg-background px-4 text-sm text-foreground font-semibold focus:ring-2 focus:ring-brand-600 outline-none"
                  >
                    <option value="true">Público (Visível para visitantes)</option>
                    <option value="false">Exclusivo para Alunos Matriculados</option>
                  </select>
                </div>
                {!isProfessor && (<div>
                  <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Preço avulso (R$)</label>
                  <input
                    value={formData.price}
                    onChange={(e) => setFormData({ ...formData, price: e.target.value })}
                    inputMode="decimal"
                    placeholder="Ex: 19.90"
                    className="w-full h-12 rounded-xl border border-border bg-background px-4 text-sm text-foreground focus:ring-2 focus:ring-brand-600 outline-none"
                  />
                  <p className="mt-1 text-base text-muted-foreground">Deixe em branco para não vender avulso — o material continua incluído no curso.</p>
                </div>)}
              </div>

              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Link Direto ou Arquivo do Google Drive / S3</label>
                <div className="flex flex-col gap-3 sm:flex-row">
                  <input
                    value={formData.fileUrl}
                    onChange={(e) => setFormData({ ...formData, fileUrl: e.target.value })}
                    placeholder="https://... ou use upload abaixo"
                    className="flex-1 h-12 rounded-xl border border-border bg-background px-4 text-sm text-foreground focus:ring-2 focus:ring-brand-600 outline-none"
                  />
                  <label className="cursor-pointer flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-muted hover:bg-muted/80 text-foreground font-bold text-xs transition">
                    {uploadingFile ? <Loader2 className="animate-spin" size={16} /> : <Download size={16} />}
                    <span>Enviar Arquivo</span>
                    <input type="file" className="hidden" onChange={handleFileUpload} />
                  </label>
                </div>
                <div className="mt-3 rounded-2xl border border-border/70 bg-muted/30 p-3">
                  <div className="flex items-center justify-between gap-3"><div className="flex min-w-0 items-center gap-2"><FileText size={16} className="shrink-0 text-brand-600" /><span className="truncate text-xs font-bold text-foreground">{formData.fileUrl ? "Arquivo vinculado ao material" : "Nenhum arquivo vinculado ainda"}</span></div><span className={`rounded-full px-2 py-1 text-[10px] font-black ${formData.fileUrl ? "bg-success-100 text-success-700" : "bg-warn-100 text-warn-700"}`}>{formData.fileUrl ? "Pronto" : "Pendente"}</span></div>
                  <p className="mt-1 truncate text-[11px] text-muted-foreground">{formData.fileUrl || "Cole um link ou use o botão Enviar Arquivo acima."}</p>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-muted-foreground uppercase tracking-wider mb-2">Descrição / Resumo</label>
                <textarea
                  rows={3}
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  placeholder="Instruções pedagógicas, objetivos e ementa do material..."
                  className="w-full rounded-xl border border-border bg-background p-4 text-sm text-foreground focus:ring-2 focus:ring-brand-600 outline-none"
                />
              </div>

              <fieldset className="rounded-lg border border-border p-4">
                <legend className="px-2 text-base font-black">Camada na trilha aula a aula</legend>
                <p className="text-base leading-6 text-muted-foreground">
                  Gabarito, rubrica e slides do professor são sempre do professor — nunca aparecem
                  para o aluno, nem se a visibilidade estiver pública.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div>
                    <label htmlFor="material-audience" className="block text-base font-bold mb-2">Quem vê</label>
                    <select id="material-audience" value={formData.audience} onChange={(e) => setFormData({ ...formData, audience: e.target.value })} className="w-full min-h-11 rounded-lg border border-border bg-background px-4 text-base font-semibold outline-none focus:ring-2 focus:ring-brand-600">
                      <option value="aluno">Aluno</option>
                      <option value="professor">Só professor</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="material-kind" className="block text-base font-bold mb-2">Tipo do material</label>
                    <select id="material-kind" value={formData.kind} onChange={(e) => setFormData({ ...formData, kind: e.target.value, audience: ["gabarito", "rubrica", "slides_professor"].includes(e.target.value) ? "professor" : formData.audience })} className="w-full min-h-11 rounded-lg border border-border bg-background px-4 text-base font-semibold outline-none focus:ring-2 focus:ring-brand-600">
                      <option value="">Sem tipo definido</option>
                      <option value="worksheet">Worksheet</option>
                      <option value="slides_aluno">Slides do aluno</option>
                      <option value="slides_professor">Slides do professor</option>
                      <option value="audio">Áudio</option>
                      <option value="video">Vídeo</option>
                      <option value="leitura">Leitura</option>
                      <option value="referencia">Referência</option>
                      <option value="gabarito">Gabarito (só professor)</option>
                      <option value="rubrica">Rubrica (só professor)</option>
                      <option value="extra">Extra</option>
                      <option value="outro">Outro</option>
                    </select>
                  </div>
                  <div>
                    <label htmlFor="material-phase" className="block text-base font-bold mb-2">Fase da sessão</label>
                    <select id="material-phase" value={formData.phase} onChange={(e) => setFormData({ ...formData, phase: e.target.value })} className="w-full min-h-11 rounded-lg border border-border bg-background px-4 text-base font-semibold outline-none focus:ring-2 focus:ring-brand-600">
                      <option value="">Sem fase</option>
                      <option value="antes">Antes da sessão</option>
                      <option value="durante">Durante a sessão</option>
                      <option value="depois">Depois da sessão</option>
                      <option value="fechamento">Fechamento</option>
                      <option value="referencia">Referência do curso</option>
                    </select>
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-5">
                  <label className="flex min-h-11 items-center gap-2 text-base font-semibold">
                    <input type="checkbox" checked={formData.printInClass} onChange={(e) => setFormData({ ...formData, printInClass: e.target.checked })} className="h-5 w-5 accent-brand-600" />
                    Imprimir em sala
                  </label>
                  <label className="flex min-h-11 items-center gap-2 text-base font-semibold">
                    <input type="checkbox" checked={formData.downloadable} onChange={(e) => setFormData({ ...formData, downloadable: e.target.checked })} className="h-5 w-5 accent-brand-600" />
                    Aluno pode baixar
                  </label>
                </div>
                <div className="mt-4">
                  <label htmlFor="material-alt-text" className="block text-base font-bold mb-2">Texto alternativo (imagem/áudio)</label>
                  <input id="material-alt-text" value={formData.altText} onChange={(e) => setFormData({ ...formData, altText: e.target.value })} className="w-full min-h-11 rounded-lg border border-border bg-background px-4 text-base outline-none focus:ring-2 focus:ring-brand-600" />
                </div>
              </fieldset>

              <div className="flex justify-end gap-3 pt-4 border-t border-border">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  className="px-6 py-3 rounded-full border border-border text-foreground font-semibold hover:bg-background transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-6 py-3 rounded-lg bg-brand-600 hover:bg-brand-700 text-white font-bold transition flex items-center gap-2 shadow-md shadow-brand-600/20 disabled:opacity-50"
                >
                  {saving && <Loader2 className="animate-spin" size={18} />}
                  {editingId ? "Salvar Alterações" : "Cadastrar Material"}
                </button>
              </div>
            </form>
          </div>
        )}

        {/* Listagem de Materiais */}
        <div className="bg-card text-card-foreground rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border flex items-center justify-between flex-wrap gap-4">
            <div>
              <h2 className="text-xl font-bold text-foreground">{activeTab === "materials" ? "Biblioteca de Materiais" : "Lixeira de Materiais"}</h2>
              <p className="text-xs text-muted-foreground mt-1">{activeTab === "materials" ? "Biblioteca do banco: gerencie os recursos de apoio para os alunos. Os itens da vitrine importados pelo seed aparecem aqui e alimentam o painel acima." : isProfessor ? "Seus materiais arquivados podem ser restaurados. Exclusão definitiva é apenas da administração." : "Materiais arquivados que podem ser restaurados ou excluídos permanentemente."}</p>
            </div>
            <label className="flex items-center gap-2 text-xs font-bold text-muted-foreground" htmlFor="materials-offer-filter">Oferta / Coorte
              <select id="materials-offer-filter" value={offerFilter} onChange={(event) => setOfferFilter(event.target.value)} disabled={offersError} className="min-h-11 w-full max-w-full rounded-xl border border-border bg-background px-3 text-base font-bold text-foreground disabled:opacity-60 sm:w-auto">
                <option value="all">{offersError ? "Ofertas indisponíveis" : "Todos os contextos"}</option>
                {offers.filter((offer) => !offer.deletedAt).map((offer) => <option key={offer.id} value={offer.id}>{offer.offerName} · {offer.academicTerm}</option>)}
              </select>
            </label>
            <div className="flex items-center gap-3">
              <div className="flex rounded-xl bg-muted p-1 border border-border">
                <button
                  onClick={() => setActiveTab("materials")}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${activeTab === "materials" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Ativos ({(loading || error) && !materialsLoaded ? "—" : materials.length})
                </button>
                <button
                  onClick={() => { setActiveTab("trash"); fetchTrash(); }}
                  className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition ${activeTab === "trash" ? "bg-card text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground"}`}
                >
                  Lixeira ({(loadingTrash || trashError) && !trashLoaded ? "—" : trashMaterials.length})
                </button>
              </div>
            </div>
          </div>

          {activeTab === "materials" ? (
            loading && !materialsLoaded ? (
              <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
                <Loader2 className="animate-spin text-brand-600" size={32} />
                <p className="text-muted-foreground font-medium">Carregando materiais...</p>
              </div>
            ) : error && !materialsLoaded ? (
              <div role="alert" className="p-12 text-center text-primary font-medium"><p>Não foi possível carregar os materiais. Isso não quer dizer que a biblioteca esteja vazia.</p><button type="button" onClick={() => void fetchMaterials()} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#B5121B] px-5 py-2 font-bold text-white">Tentar novamente</button></div>
            ) : materials.length === 0 && error ? (
              <div role="alert" className="p-12 text-center text-primary font-medium"><p>A última carga que funcionou estava vazia, mas a atualização falhou — isso não confirma que não haja material. Use “Tentar novamente” no aviso acima.</p></div>
            ) : materials.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <FileText size={48} className="mx-auto text-muted-foreground" />
                <p className="text-muted-foreground font-medium">{offerFilter !== "all" ? "Nenhum material neste contexto. Troque o filtro de oferta para ver os demais." : `Nenhum material cadastrado ainda na biblioteca do banco. Os ${TOTAL_MATERIAIS_VITRINE} itens da vitrine pública acima continuam publicados em Materiais pelo catálogo do site até o seed importá-los para esta biblioteca.`}</p>
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {materials.map((mat) => (
                  <div key={mat.id} className="p-6 hover:bg-background transition flex flex-col md:flex-row md:items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex items-center gap-3">
                        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-brand-50 text-brand-700 dark:bg-stone-900/40 dark:text-brand-200">
                          {mat.category}
                        </span>
                        <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-muted text-foreground">
                          {mat.level}
                        </span>
                        <span className={`px-3 py-1 rounded-full text-xs font-bold uppercase ${mat.isPublic !== false ? "bg-success-50 text-success-700 dark:bg-success-950/40 dark:text-success-300" : "bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300"}`}>
                          {mat.isPublic !== false ? "Público" : "Privado (Alunos)"}
                        </span>
                      </div>
                      <h3 className="text-lg font-bold text-foreground">{mat.title}</h3>
                      {mat.description && <p className="text-sm text-muted-foreground line-clamp-2">{mat.description}</p>}
                    </div>

                    <div className="flex items-center gap-3">
                      {mat.fileUrl && (/^https:\/\//i.test(mat.fileUrl) || mat.fileUrl.startsWith("/")) && (
                        <a
                          href={mat.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="px-4 py-2 rounded-full bg-brand-50 hover:bg-brand-50 text-brand-700 dark:bg-stone-900/40 dark:text-brand-200 font-semibold text-xs transition flex items-center gap-1.5"
                        >
                          <Download size={14} /> Arquivo
                        </a>
                      )}
                      <button
                        onClick={() => handleEdit(mat)}
                        className="px-4 py-2 rounded-full bg-muted hover:bg-muted text-foreground font-semibold text-xs transition flex items-center gap-1.5"
                      >
                        <Edit2 size={14} /> Editar
                      </button>
                      <button
                        onClick={() => handleDelete(mat)}
                        className="px-4 py-2 rounded-full bg-primary/5 hover:bg-primary/10 text-primary font-semibold text-xs transition flex items-center gap-1.5"
                      >
                        <Trash2 size={14} /> Excluir
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : (
            loadingTrash && !trashLoaded ? (
              <div className="p-12 text-center flex flex-col items-center justify-center gap-3">
                <Loader2 className="animate-spin text-brand-600" size={32} />
                <p className="text-muted-foreground font-medium">Carregando lixeira...</p>
              </div>
            ) : trashError && !trashLoaded ? (
              <div role="alert" className="p-12 text-center text-primary font-medium"><p>Não foi possível carregar a lixeira: {trashError} Isso não quer dizer que ela esteja vazia.</p><button type="button" onClick={() => void fetchTrash()} className="mt-4 inline-flex min-h-11 items-center rounded-lg bg-[#B5121B] px-5 py-2 font-bold text-white">Tentar novamente</button></div>
            ) : trashMaterials.length === 0 && trashError ? (
              <div role="alert" className="p-12 text-center text-primary font-medium"><p>A última carga que funcionou estava vazia, mas a atualização falhou — isso não confirma que a lixeira esteja vazia. Use “Tentar novamente” no aviso acima.</p></div>
            ) : trashMaterials.length === 0 ? (
              <div className="p-12 text-center space-y-3">
                <FileText size={48} className="mx-auto text-muted-foreground" />
                <p className="text-muted-foreground font-medium">A lixeira de materiais está vazia.</p>
              </div>
            ) : (
              <div>
                <div className="p-4 bg-muted/60 border-b border-border flex items-center justify-between flex-wrap gap-3">
                  <div className="flex items-center gap-3 flex-wrap">
                    <input
                      type="checkbox"
                      aria-label="Selecionar todos os materiais"
                      checked={selectedTrashIds.length === trashMaterials.length && trashMaterials.length > 0}
                      onChange={(e) => {
                        if (e.target.checked) setSelectedTrashIds(trashMaterials.map((m) => m.id));
                        else setSelectedTrashIds([]);
                      }}
                      className="h-6 w-6 shrink-0 rounded border-border text-brand-600 focus:ring-brand-600"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (selectedTrashIds.length === trashMaterials.length) setSelectedTrashIds([]);
                        else setSelectedTrashIds(trashMaterials.map((m) => m.id));
                      }}
                      className="px-3 py-1.5 rounded-lg border border-border bg-background text-base font-bold text-foreground hover:bg-muted transition"
                    >
                      {selectedTrashIds.length === trashMaterials.length ? "Desmarcar Todos" : "Selecionar Todos"}
                    </button>
                    <span className="px-3 py-1 rounded-full bg-brand-50 dark:bg-stone-900/60 text-brand-700 dark:text-brand-200 text-xs font-black">
                      {selectedTrashIds.length} {selectedTrashIds.length === 1 ? "item selecionado" : "itens selecionados"}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      disabled={selectedTrashIds.length === 0 || batchLoading}
                      onClick={() => setPendingBatchAction("restore")}
                      className="px-3.5 py-2 rounded-lg bg-success-600 hover:bg-success-700 text-white font-bold text-xs transition disabled:opacity-50 shadow-sm"
                    >
                      Restaurar Selecionados
                    </button>
                    {!isProfessor && (<button
                      disabled={selectedTrashIds.length === 0 || batchLoading}
                      onClick={() => setPendingBatchAction("permanent_delete")}
                      className="px-3.5 py-2 rounded-lg bg-primary hover:bg-[#8F0E15] text-white font-bold text-xs transition disabled:opacity-50 shadow-sm"
                    >
                      Excluir Selecionados (Definitivo)
                    </button>)}
                  </div>
                </div>

                <div className="divide-y divide-border/70">
                  {trashMaterials.map((mat) => {
                    const isSelected = selectedTrashIds.includes(mat.id);
                    return (
                      <div key={mat.id} className={`p-6 transition flex flex-col md:flex-row md:items-center justify-between gap-4 ${isSelected ? "bg-brand-50/40 dark:bg-stone-900/20" : "hover:bg-background"}`}>
                        <div className="flex items-start gap-3">
                          <input
                            type="checkbox"
                            aria-label={`Selecionar material ${mat.title}`}
                            checked={isSelected}
                            onChange={(e) => {
                              if (e.target.checked) setSelectedTrashIds([...selectedTrashIds, mat.id]);
                              else setSelectedTrashIds(selectedTrashIds.filter((id) => id !== mat.id));
                            }}
                            className="mt-1 h-6 w-6 shrink-0 rounded border-border text-brand-600 focus:ring-brand-600"
                          />
                          <div className="space-y-1">
                            <div className="flex items-center gap-3">
                              <span className="px-3 py-1 rounded-full text-xs font-bold uppercase bg-warn-50 text-warn-700 dark:bg-warn-950/40 dark:text-warn-300">
                                Na Lixeira
                              </span>
                              <span className="text-xs text-muted-foreground font-semibold">{mat.category} · Nível {mat.level}</span>
                            </div>
                            <h3 className="text-lg font-bold text-foreground">{mat.title}</h3>
                            {mat.description && <p className="text-sm text-muted-foreground line-clamp-2">{mat.description}</p>}
                          </div>
                        </div>

                        <div className="flex items-center gap-3 pl-7 md:pl-0">
                          <button
                            onClick={() => handleRestore(mat.id)}
                            className="px-4 py-2 rounded-full bg-success-50 hover:bg-success-100 text-success-700 dark:bg-success-950/40 dark:text-success-300 font-bold text-xs transition"
                          >
                            Restaurar
                          </button>
                          {!isProfessor && (<button
                            onClick={() => setTrashMaterialToPermanentDelete(mat)}
                            className="px-4 py-2 rounded-lg bg-primary hover:bg-[#8F0E15] text-white font-bold text-xs transition shadow-sm"
                          >
                            Excluir Permanentemente
                          </button>)}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )
          )}
        </div>
      </div>

      {materialToDelete && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMaterialToDelete(null); }}>
          <div ref={deletePanelRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="delete-material-title" aria-describedby="delete-material-description" className="modal-panel outline-none w-full max-w-md rounded-2xl bg-card text-card-foreground p-6 shadow-2xl">
            <h2 id="delete-material-title" className="text-xl font-black text-foreground">Mover material para a lixeira?</h2>
            <p id="delete-material-description" className="mt-2 text-base leading-6 text-muted-foreground">O material <strong>{materialToDelete.title}</strong> será arquivado e poderá ser restaurado posteriormente na aba da lixeira.</p>
            {deleteImpact && <p role="alert" className="mt-3 rounded-lg border border-primary/25 bg-primary/5 p-3 text-base font-bold text-primary">{deleteImpact}</p>}
            <div className="mt-6 flex flex-wrap justify-end gap-3"><button type="button" onClick={() => { setDeleteImpact(null); setMaterialToDelete(null); }} className="min-h-11 rounded-lg border-2 border-[#0B1F3A] px-4 py-2 text-base font-bold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Cancelar</button><button type="button" onClick={() => void confirmDelete(Boolean(deleteImpact))} className="min-h-11 rounded-lg bg-[#B5121B] px-4 py-2 text-base font-bold text-white transition hover:bg-[#8F0E15]">{deleteImpact ? "Mover mesmo assim" : "Mover para lixeira"}</button></div>
          </div>
        </div>
      )}

      {trashMaterialToPermanentDelete && (
        <div className="modal-overlay" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !deletingPermanent) setTrashMaterialToPermanentDelete(null); }}>
          <div ref={permDeletePanelRef} tabIndex={-1} role="alertdialog" aria-modal="true" aria-labelledby="perm-delete-material-title" aria-describedby="perm-delete-material-description" className="modal-panel outline-none w-full max-w-lg rounded-2xl bg-card text-card-foreground p-6 shadow-2xl space-y-4">
            <h2 id="perm-delete-material-title" className="text-xl font-black text-primary">Excluir permanentemente do sistema?</h2>
            <div className="p-4 rounded-lg bg-muted/60 border border-border text-base space-y-2">
              <p><strong>Título:</strong> {trashMaterialToPermanentDelete.title}</p>
              <p><strong>Categoria:</strong> {trashMaterialToPermanentDelete.category} · <strong>Nível:</strong> {trashMaterialToPermanentDelete.level}</p>
              <p className="text-muted-foreground">{trashMaterialToPermanentDelete.description || "Sem descrição."}</p>
            </div>
            <p id="perm-delete-material-description" className="text-base text-muted-foreground">Esta ação é irreversível e removerá permanentemente o material e seus vínculos de progresso.</p>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setTrashMaterialToPermanentDelete(null)} disabled={deletingPermanent} className="min-h-11 rounded-lg border-2 border-[#0B1F3A] px-4 py-2 text-base font-bold text-[#0B1F3A] transition hover:bg-[#0B1F3A] hover:text-white disabled:opacity-60 dark:border-[#9DB8DD] dark:text-[#9DB8DD] dark:hover:bg-[#9DB8DD] dark:hover:text-[#0B1F3A]">Cancelar</button>
              <button type="button" disabled={deletingPermanent} onClick={() => void handlePermanentDelete(trashMaterialToPermanentDelete.id)} aria-busy={deletingPermanent} className="inline-flex min-h-11 items-center rounded-lg bg-[#B5121B] hover:bg-[#8F0E15] text-white px-4 py-2 text-base font-bold transition disabled:opacity-60">
                {deletingPermanent && <Loader2 className="animate-spin inline mr-1.5" size={14} />} Excluir Definitivamente
              </button>
            </div>
          </div>
        </div>
      )}
      <ConfirmDialog open={pendingBatchAction !== null} title={pendingBatchAction === "restore" ? "Restaurar materiais?" : "Excluir materiais permanentemente?"} description={pendingBatchAction ? `Tem certeza que deseja ${pendingBatchAction === "restore" ? "restaurar" : "excluir permanentemente"} ${selectedTrashIds.length} ${selectedTrashIds.length === 1 ? "material selecionado" : "materiais selecionados"}?${pendingBatchAction === "permanent_delete" ? " Essa ação não pode ser desfeita." : ""}` : ""} confirmLabel={pendingBatchAction === "restore" ? "Restaurar materiais" : "Excluir permanentemente"} busyLabel="Processando…" busy={batchLoading} onCancel={() => setPendingBatchAction(null)} onConfirm={() => { const action = pendingBatchAction; setPendingBatchAction(null); if (action) void handleBatchAction(action); }} />
    </div>
  );
}
