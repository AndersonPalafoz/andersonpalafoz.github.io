"use client";

import { useState } from "react";
import { Bold, Italic, List, ListOrdered, Heading1, Heading2, Quote, Link as LinkIcon } from "lucide-react";

interface RichTextEditorProps {
  value: string;
  onChange: (val: string) => void;
  placeholder?: string;
  label?: string;
}

export function RichTextEditor({ value, onChange, placeholder, label }: RichTextEditorProps) {
  const [activeTab, setActiveTab] = useState<"write" | "preview">("write");

  const insertTag = (tagStart: string, tagEnd: string = "") => {
    const textarea = document.getElementById("rich-textarea") as HTMLTextAreaElement | null;
    if (!textarea) return;
    const start = textarea.selectionStart;
    const end = textarea.selectionEnd;
    const selectedText = value.substring(start, end);
    const replacement = `${tagStart}${selectedText || "texto"}${tagEnd}`;
    const newVal = value.substring(0, start) + replacement + value.substring(end);
    onChange(newVal);
    setTimeout(() => {
      textarea.focus();
      textarea.setSelectionRange(start + tagStart.length, start + tagStart.length + (selectedText.length || 5));
    }, 50);
  };

  return (
    <div className="space-y-2">
      {label && <label className="block text-xs font-bold text-foreground dark:text-muted-foreground">{label}</label>}
      <div className="rounded-2xl border border-border dark:border-border bg-white dark:bg-card overflow-hidden shadow-xs">
        {/* Barra de Ferramentas */}
        <div className="flex items-center justify-between border-b border-border dark:border-border bg-muted/60 dark:bg-muted/60 px-3 py-2">
          <div className="flex items-center gap-1 flex-wrap">
            <button
              type="button"
              onClick={() => insertTag("**", "**")}
              className="p-1.5 rounded-full text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted transition"
              title="Negrito"
            >
              <Bold size={15} />
            </button>
            <button
              type="button"
              onClick={() => insertTag("*", "*")}
              className="p-1.5 rounded-full text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted transition"
              title="Itálico"
            >
              <Italic size={15} />
            </button>
            <span className="h-4 w-px bg-muted dark:bg-muted mx-1" />
            <button
              type="button"
              onClick={() => insertTag("# ")}
              className="p-1.5 rounded-full text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted transition"
              title="Título 1"
            >
              <Heading1 size={15} />
            </button>
            <button
              type="button"
              onClick={() => insertTag("## ")}
              className="p-1.5 rounded-full text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted transition"
              title="Título 2"
            >
              <Heading2 size={15} />
            </button>
            <span className="h-4 w-px bg-muted dark:bg-muted mx-1" />
            <button
              type="button"
              onClick={() => insertTag("- ")}
              className="p-1.5 rounded-full text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted transition"
              title="Lista com marcadores"
            >
              <List size={15} />
            </button>
            <button
              type="button"
              onClick={() => insertTag("1. ")}
              className="p-1.5 rounded-full text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted transition"
              title="Lista numerada"
            >
              <ListOrdered size={15} />
            </button>
            <span className="h-4 w-px bg-muted dark:bg-muted mx-1" />
            <button
              type="button"
              onClick={() => insertTag("> ")}
              className="p-1.5 rounded-full text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted transition"
              title="Citação"
            >
              <Quote size={15} />
            </button>
            <button
              type="button"
              onClick={() => insertTag("[", "](https://)")}
              className="p-1.5 rounded-full text-muted-foreground dark:text-muted-foreground hover:bg-muted dark:hover:bg-muted transition"
              title="Link"
            >
              <LinkIcon size={15} />
            </button>
          </div>
          <div className="flex items-center gap-1 bg-muted dark:bg-muted p-1 rounded-xl">
            <button
              type="button"
              onClick={() => setActiveTab("write")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${activeTab === "write" ? "bg-white dark:bg-card text-foreground dark:text-foreground shadow-xs" : "text-muted-foreground dark:text-muted-foreground"}`}
            >
              Editar
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("preview")}
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition ${activeTab === "preview" ? "bg-white dark:bg-card text-foreground dark:text-foreground shadow-xs" : "text-muted-foreground dark:text-muted-foreground"}`}
            >
              Pré-visualizar
            </button>
          </div>
        </div>

        {activeTab === "write" ? (
          <textarea
            id="rich-textarea"
            rows={5}
            value={value}
            onChange={(e) => onChange(e.target.value)}
            placeholder={placeholder || "Digite o conteúdo formatado..."}
            className="w-full bg-transparent p-4 text-xs font-medium text-foreground dark:text-foreground focus:outline-none resize-y"
          />
        ) : (
          <div className="p-4 min-h-[120px] text-xs prose dark:prose-invert max-w-none text-foreground dark:text-muted-foreground whitespace-pre-wrap">
            {value || <span className="text-muted-foreground italic">Nenhum conteúdo para pré-visualizar.</span>}
          </div>
        )}
      </div>
    </div>
  );
}
