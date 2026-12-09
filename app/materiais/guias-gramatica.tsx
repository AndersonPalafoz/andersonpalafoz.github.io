'use client';

import { useState } from "react";
import { Download, FileText, Eye, X, Filter } from "lucide-react";

interface GrammarGuide {
  id: string;
  title: string;
  level: string; // ex: "A2-B1", "B1-B2", "A1-B2", "C1-C2"
  description: string;
  summary: string[];
}

export function GrammarGuidesSection() {
  const [guides] = useState<GrammarGuide[]>([
    {
      id: "g1",
      title: "Guia Definitivo: Tempos Verbais no Passado (Simple Past vs. Past Continuous)",
      level: "A2-B1",
      description: "Explicação detalhada com exemplos práticos, estruturas sintáticas e exercícios comentados.",
      summary: [
        "1. Introdução à Morfologia do Passado Simples",
        "2. Verbos Regulares vs. Irregulares (Tabela de Apoio)",
        "3. Past Continuous: Ações em Andamento",
        "4. Conjunções de Contraste (When vs. While)",
        "5. Gabarito Comentado e Exercícios Práticos"
      ]
    },
    {
      id: "g2",
      title: "Masterclass de Modais: Expressando Habilidade, Possibilidade e Obrigatoriedade",
      level: "B1-B2",
      description: "Guia avançado sobre o uso de can, could, must, should, might e suas nuances no inglês profissional.",
      summary: [
        "1. Fundamentos dos Verbos Modais na Sintaxe Inglesa",
        "2. Habilidade e Permissão (Can, Could, Be able to)",
        "3. Obrigação e Conselho (Must, Have to, Should)",
        "4. Dedução e Probabilidade no Passado e Presente",
        "5. Casos Práticos de Redação Acadêmica"
      ]
    },
    {
      id: "g3",
      title: "Manual de Pronúncia e Fonética: Consoantes Interdentais ('th')",
      level: "A1-B2",
      description: "Instruções visuais e fonéticas para aperfeiçoar a articulação e eliminar o sotaque interferente.",
      summary: [
        "1. Anatomia da Articulação Interdental (Voiced vs. Voiceless)",
        "2. Pares Mínimos para Treino Diário",
        "3. Frases de Fluência e Ritmo de Fraseado",
        "4. Dicas de Gravação e Autoavaliação de Pronúncia"
      ]
    },
    {
      id: "g4",
      title: "Advanced Syntax & Subjunctive Mood in Academic Discourse",
      level: "C1-C2",
      description: "Guia de alta proficiência para estruturação de textos acadêmicos e uso do subjuntivo.",
      summary: [
        "1. O Subjuntivo em Orações Subordinadas Avançadas",
        "2. Inversão Sintática para Ênfase e Formalidade",
        "3. Coesão Textual e Conectores de Nível C2",
        "4. Análise Crítica de Textos Literários"
      ]
    }
  ]);

  const [selectedGuide, setSelectedGuide] = useState<GrammarGuide | null>(null);
  const [activeLevelFilter, setActiveLevelFilter] = useState<string>("all");

  const levels = ["all", "A1", "A2", "B1", "B2", "C1", "C2"];

  const filteredGuides = guides.filter(guide => {
    if (activeLevelFilter === "all") return true;
    return guide.level.includes(activeLevelFilter);
  });

  const downloadUnavailableMessage = "O arquivo PDF deste guia ainda não está disponível.";

  return (
    <section className="py-16 px-4 md:px-8 lg:px-16 bg-white border-t border-border dark:border-border dark:bg-card">
      <div className="max-w-7xl mx-auto space-y-8">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
          <div>
            <span className="bg-primary/10 dark:bg-red-950 text-primary dark:text-red-400 px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider">
              Guias Autorais em PDF
            </span>
            <h2 className="text-3xl font-black text-foreground dark:text-foreground mt-2">Guias de Gramática para Download</h2>
            <p className="text-sm text-muted-foreground dark:text-muted-foreground mt-1">Materiais compilados pelo professor para estudo aprofundado e consulta rápida.</p>
          </div>

          {/* Filtros por Nível de Proficiência (A1-C2) */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-2">
            <span className="text-xs font-bold uppercase text-muted-foreground flex items-center gap-1 mr-1">
              <Filter size={13} /> Nível:
            </span>
            {levels.map((lvl) => (
              <button
                key={lvl}
                type="button"
                onClick={() => setActiveLevelFilter(lvl)}
                className={`px-3 py-1.5 rounded-xl text-xs font-black transition ${
                  activeLevelFilter === lvl
                    ? "bg-primary text-white shadow-sm"
                    : "bg-muted dark:bg-muted text-muted-foreground dark:text-muted-foreground hover:bg-border dark:hover:bg-muted"
                }`}
              >
                {lvl === "all" ? "Todos" : lvl}
              </button>
            ))}
          </div>
        </div>

        {filteredGuides.length === 0 ? (
          <div className="text-center py-16 bg-muted/60 dark:bg-muted/40 rounded-3xl border border-border dark:border-border">
            <p className="text-sm font-bold text-muted-foreground dark:text-muted-foreground">Nenhum guia encontrado para o nível selecionado ({activeLevelFilter}).</p>
            <button
              type="button"
              onClick={() => setActiveLevelFilter("all")}
              className="mt-3 text-xs font-black uppercase text-primary hover:underline"
            >
              Ver todos os guias
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            {filteredGuides.map((guide) => {
              return (
                <div key={guide.id} className="bg-muted/60 dark:bg-muted/60 border border-border dark:border-border p-6 rounded-3xl shadow-xs flex flex-col justify-between space-y-6">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="h-10 w-10 rounded-2xl bg-primary/10 dark:bg-red-950 text-primary dark:text-red-400 flex items-center justify-center font-black">
                        <FileText size={20} />
                      </span>
                      <span className="bg-primary text-white px-2.5 py-1 rounded-full text-[10px] font-black uppercase">
                        Nível {guide.level}
                      </span>
                    </div>
                    <h3 className="text-base font-black text-foreground dark:text-foreground">{guide.title}</h3>
                    <p className="text-xs text-muted-foreground dark:text-muted-foreground leading-relaxed">{guide.description}</p>
                  </div>

                  <div className="flex flex-col gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedGuide(guide)}
                      className="w-full bg-border dark:bg-muted hover:bg-border dark:hover:bg-muted text-foreground dark:text-muted-foreground py-2.5 px-4 rounded-xl text-xs font-black flex items-center justify-center gap-2 transition"
                    >
                      <Eye size={16} /> Pré-visualizar Sumário
                    </button>

                    <button
                      type="button"
                      disabled
                      title={downloadUnavailableMessage}
                      className="w-full cursor-not-allowed rounded-xl bg-border px-4 py-2.5 text-xs font-black text-muted-foreground dark:bg-muted dark:text-muted-foreground"
                    >
                      <span className="inline-flex items-center justify-center gap-2">
                        <Download size={16} /> PDF indisponível
                      </span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Modal de Pré-visualização do Sumário */}
        {selectedGuide && (
          <div className="fixed inset-0 bg-black/50 backdrop-blur-xs z-50 flex items-center justify-center p-4">
            <div className="bg-white dark:bg-card border border-border dark:border-border rounded-3xl p-6 sm:p-8 max-w-lg w-full space-y-6 shadow-2xl relative animate-fade-in">
              <button
                type="button"
                onClick={() => setSelectedGuide(null)}
                className="absolute top-6 right-6 text-muted-foreground hover:text-muted-foreground dark:hover:text-border"
              >
                <X size={20} />
              </button>

              <div className="space-y-2">
                <span className="bg-primary/10 dark:bg-red-950 text-primary dark:text-red-400 px-3 py-1 rounded-full text-[10px] font-black uppercase">
                  Sumário • {selectedGuide.level}
                </span>
                <h3 className="text-xl font-black text-foreground dark:text-foreground">{selectedGuide.title}</h3>
                <p className="text-xs text-muted-foreground dark:text-muted-foreground">{selectedGuide.description}</p>
              </div>

              <div className="space-y-3 bg-muted/60 dark:bg-muted/60 p-4 rounded-2xl border border-border dark:border-border">
                  <p className="text-xs font-black uppercase tracking-wider text-muted-foreground">Tópicos do guia:</p>
                <ul className="space-y-2">
                  {selectedGuide.summary.map((item, idx) => (
                    <li key={idx} className="text-xs font-bold text-muted-foreground dark:text-muted-foreground flex items-center gap-2">
                      <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSelectedGuide(null)}
                  className="flex-1 bg-border dark:bg-muted hover:bg-border dark:hover:bg-muted text-foreground dark:text-muted-foreground py-3 rounded-xl font-bold text-xs transition"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  disabled
                  title={downloadUnavailableMessage}
                  className="flex-1 cursor-not-allowed rounded-xl bg-border py-3 text-xs font-bold text-muted-foreground dark:bg-muted dark:text-muted-foreground"
                >
                  <span className="inline-flex items-center justify-center gap-2">
                    <Download size={16} /> PDF indisponível
                  </span>
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
