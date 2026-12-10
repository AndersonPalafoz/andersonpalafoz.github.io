"use client";

import { useState } from "react";
import { Image as ImageIcon, Check, Save, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";
import { BRAND_LOGO_OPTIONS, BRAND_ASSETS } from "@/lib/brand-assets";

const AVAILABLE_LOGOS = BRAND_LOGO_OPTIONS;


export function BrandEditor() {
  const [selectedLogo, setSelectedLogo] = useState<string>(BRAND_ASSETS.horizontal);
  const [customUrl, setCustomUrl] = useState("");
  const [saving, setSaving] = useState(false);

  const handleSaveLogo = async () => {
    const finalUrl = customUrl.trim() || selectedLogo;
    try {
      setSaving(true);
      const res = await fetch("/api/admin/cms", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          pageKey: "brand",
          sectionKey: "site_logo_url",
          title: "Logotipo Principal do Site",
          content: finalUrl,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Erro ao salvar logo.");
      toast.success("Logotipo atualizado com sucesso em todo o site!");
      window.dispatchEvent(new Event("brand:logo-updated"));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao atualizar logotipo.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="bg-white rounded-2xl border border-border p-6 shadow-sm space-y-6">
      <div className="border-b border-border pb-4">
        <h2 className="text-lg font-black text-foreground flex items-center gap-2">
          <ImageIcon className="text-primary" size={20} /> Seletor Visual de Logotipo
        </h2>
          <p className="text-xs text-muted-foreground mt-1">
          Selecione uma das variações oficiais abaixo para definir a logo principal do site. A plataforma preserva proporções, cores e arquivos originais.
          </p>
      </div>

      <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
        {AVAILABLE_LOGOS.map((logo) => {
          const isSelected = selectedLogo === logo.url && !customUrl;
          return (
            <button
              key={logo.url}
              type="button"
              onClick={() => { setSelectedLogo(logo.url); setCustomUrl(""); }}
              className={`relative flex flex-col items-center justify-between p-4 rounded-full border-2 transition-all text-left ${isSelected ? "border-primary bg-primary/5 shadow-md ring-2 ring-brand-100" : "border-border hover:border-border bg-muted/50"}`}
            >
              {isSelected && (
                <span className="absolute top-2 right-2 h-5 w-5 rounded-full bg-primary text-white flex items-center justify-center">
                  <Check size={12} />
                </span>
              )}
              <div className="h-16 w-full flex items-center justify-center bg-white rounded-lg p-2 border border-border mb-3 shadow-inner">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo.previewUrl} alt={logo.name} className="max-h-12 max-w-full object-contain" />
              </div>
              <span className="text-xs font-bold text-foreground text-center">{logo.name}</span>
            </button>
          );
        })}
      </div>

      <div className="space-y-3 pt-4 border-t border-border">
        <label className="block text-xs font-bold text-foreground uppercase">Ou insira a URL de uma imagem personalizada</label>
        <div className="flex gap-3">
          <Input
            placeholder="https://exemplo.com/sua-logo.png"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            className="bg-muted/60 border-border rounded-xl text-xs font-semibold"
          />
          <Button onClick={handleSaveLogo} disabled={saving} className="bg-primary hover:bg-primary/90 text-white font-black text-xs px-6 rounded-full shrink-0 gap-2">
            {saving ? <Loader2 className="animate-spin" size={15} /> : <Save size={15} />}
            Aplicar Logo
          </Button>
        </div>
      </div>
    </div>
  );
}
