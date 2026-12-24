"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Clock, Mail, MessageSquare, Reply, Search, Trash2, User, Loader2, Filter, X } from "lucide-react";
import { toast } from "sonner";
import { ListPagination, useListPagination } from "@/components/list-pagination";

interface ContactMessageItem {
  id: number;
  name: string;
  email: string;
  subject: string;
  message: string;
  isRead: boolean;
  repliedAt: string | null;
  repliedBy?: string | null;
  adminReply?: string | null;
  createdAt: string;
}

export default function AdminMessagesPage() {
  const [messages, setMessages] = useState<ContactMessageItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [selectedMessage, setSelectedMessage] = useState<ContactMessageItem | null>(null);
  const [replyText, setReplyText] = useState("");
  const [replying, setReplying] = useState(false);
  const [filterStatus, setFilterStatus] = useState<"all" | "unread" | "read">("all");
  const [searchQuery, setSearchQuery] = useState("");

  const fetchMessages = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/admin/messages");
      if (!res.ok) {
        throw new Error("Falha ao carregar mensagens");
      }
      const data = await res.json();
      setMessages(data.messages || []);
      setLoadError(null);
    } catch (err) {
      console.error(err);
      setLoadError("Não foi possível carregar as mensagens de contato.");
      toast.error("Erro ao carregar mensagens de contato.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void fetchMessages();
    }, 0);

    return () => window.clearTimeout(timer);
  }, []);

  const handleToggleRead = async (id: number, currentRead: boolean) => {
    try {
      const res = await fetch("/api/admin/messages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, isRead: !currentRead }),
      });
      if (res.ok) {
        setMessages((currentMessages) => currentMessages.map((m) => m.id === id ? { ...m, isRead: !currentRead, readAt: !currentRead ? new Date().toISOString() : null } : m));
        if (selectedMessage?.id === id) {
          setSelectedMessage(prev => prev ? { ...prev, isRead: !currentRead, readAt: !currentRead ? new Date().toISOString() : null } : null);
        }
        toast.success(!currentRead ? "Mensagem marcada como lida." : "Mensagem marcada como não lida.");
      } else {
        toast.error("Erro ao atualizar status da mensagem.");
      }
    } catch {
      toast.error("Erro de conexão ao atualizar mensagem.");
    }
  };

  const handleSendReply = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMessage || !replyText.trim()) {
      toast.error("Escreva uma resposta para enviar.");
      return;
    }

    try {
      setReplying(true);
      const res = await fetch("/api/admin/messages", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: selectedMessage.id,
          replyText,
          subject: `Re: ${selectedMessage.subject}`,
        }),
      });

      const data = await res.json();
      if (res.ok) {
          toast.success("Resposta registrada.");
        setMessages(messages.map(m => m.id === selectedMessage.id ? { ...m, isRead: true, readAt: new Date().toISOString() } : m));
        setReplyText("");
        setSelectedMessage(null);
      } else {
        toast.error(data.error || "Erro ao enviar resposta.");
      }
    } catch {
      toast.error("Erro ao enviar resposta.");
    } finally {
      setReplying(false);
    }
  };

  const filteredMessages = messages.filter(m => {
    const matchesSearch = m.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          m.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          m.subject.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          m.message.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesStatus = filterStatus === "all" ? true : filterStatus === "read" ? m.isRead : !m.isRead;
    return matchesSearch && matchesStatus;
  });

  const unreadCount = messages.filter(m => !m.isRead).length;
  const messagesPagination = useListPagination(filteredMessages, 20, [searchQuery, filterStatus]);

  return (
    <div className="min-h-screen bg-background py-12 px-4 md:px-8 lg:px-12">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Header */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-card text-card-foreground p-8 rounded-lg shadow-sm border border-border">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <Link href="/admin" className="inline-flex min-h-11 items-center gap-1 text-base font-semibold text-primary hover:underline">
                <ArrowLeft size={16} /> Voltar ao Painel Admin
              </Link>
            </div>
            <h1 className="text-3xl font-bold text-foreground flex items-center gap-3">
              <MessageSquare className="text-primary" size={32} />
              Mensagens de contato
            </h1>
            <p className="text-muted-foreground mt-1">
              Eu vejo, organizo e respondo aqui as mensagens que chegam pela página <Link href="/contato" className="text-primary underline font-medium">/contato</Link>.
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-2 rounded-lg bg-primary/10 dark:bg-brand-950/50 px-4 py-2 text-base font-bold text-primary dark:text-brand-300">
              <Mail size={16} /> {unreadCount} {unreadCount === 1 ? "não lida" : "não lidas"}
            </span>
          </div>
        </div>

        {/* Filters and Search */}
        <div className="flex flex-col md:flex-row gap-4 items-center justify-between">
          <div className="relative w-full md:max-w-md">
            <Search size={18} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
            <input
              type="search"
              aria-label="Buscar mensagens por nome, e-mail, assunto ou termo"
              placeholder="Buscar por nome, email, assunto ou termo..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full h-11 pl-10 pr-4 rounded-lg border border-border bg-card text-card-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 text-base"
            />
          </div>
          <div className="flex items-center gap-2 w-full md:w-auto">
            <Filter size={16} className="text-muted-foreground" />
            <button
              aria-pressed={filterStatus === "all"} onClick={() => setFilterStatus("all")}
              className={`inline-flex min-h-11 items-center px-4 py-2 rounded-lg text-base font-bold transition ${filterStatus === "all" ? "bg-primary text-white" : "bg-card border border-border text-foreground hover:bg-muted"}`}
            >
              Todas ({messages.length})
            </button>
            <button
              aria-pressed={filterStatus === "unread"} onClick={() => setFilterStatus("unread")}
              className={`inline-flex min-h-11 items-center px-4 py-2 rounded-lg text-base font-bold transition ${filterStatus === "unread" ? "bg-primary text-white" : "bg-card border border-border text-foreground hover:bg-muted"}`}
            >
              Não lidas ({unreadCount})
            </button>
            <button
              aria-pressed={filterStatus === "read"} onClick={() => setFilterStatus("read")}
              className={`inline-flex min-h-11 items-center px-4 py-2 rounded-lg text-base font-bold transition ${filterStatus === "read" ? "bg-primary text-white" : "bg-card border border-border text-foreground hover:bg-muted"}`}
            >
              Lidas ({messages.length - unreadCount})
            </button>
          </div>
        </div>

        {/* Content Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          {/* List */}
          <div className="lg:col-span-5 bg-card border border-border rounded-lg shadow-sm overflow-hidden">
            <div className="p-4 border-b border-border bg-muted/40 font-bold text-base text-foreground flex items-center justify-between">
              <span>Mensagens Recebidas</span>
              <span className="text-base text-muted-foreground">{filteredMessages.length} {filteredMessages.length === 1 ? "mensagem exibida" : "mensagens exibidas"}</span>
            </div>
            {loading ? (
              <div className="p-12 text-center text-muted-foreground flex flex-col items-center gap-2">
                <Loader2 className="animate-spin text-primary" size={24} />
                <span>Carregando mensagens...</span>
              </div>
            ) : loadError && messages.length === 0 ? (
              <div role="alert" className="p-8 text-center">
                <p className="font-bold text-primary">{loadError}</p>
                <p className="mt-1 text-base text-muted-foreground">Isso não quer dizer que não haja mensagens.</p>
                <button type="button" onClick={() => void fetchMessages()} className="mt-4 inline-flex min-h-11 items-center rounded-lg border border-primary/40 px-4 py-2 font-bold text-primary hover:bg-primary/5">Tentar de novo</button>
              </div>
            ) : filteredMessages.length === 0 ? (
              <div className="empty-state p-12">
                <p>Nenhuma mensagem encontrada.</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {messagesPagination.pageItems.map((msg) => (
                  <button
                    type="button"
                    key={msg.id}
                    aria-pressed={selectedMessage?.id === msg.id}
                    onClick={() => {
                      setSelectedMessage(msg);
                      if (!msg.isRead) handleToggleRead(msg.id, false);
                    }}
                    className={`block w-full p-4 text-left transition hover:bg-muted/50 ${selectedMessage?.id === msg.id ? "bg-primary/5 dark:bg-brand-950/30 border-l-4 border-primary" : ""} ${!msg.isRead ? "font-semibold bg-accent/20" : ""}`}
                  >
                    <div className="flex items-center justify-between mb-1">
                      <span className="min-w-0 truncate text-base text-foreground">{msg.name}</span>
                      <span className="text-base text-muted-foreground">
                        {new Date(msg.createdAt).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" })}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-foreground truncate mb-1">{msg.subject}</h4>
                    <p className="text-base text-muted-foreground line-clamp-1">{msg.message}</p>
                    <div className="flex items-center gap-2 mt-2">
                      <span className={`text-base px-2 py-0.5 rounded-lg font-bold ${msg.isRead ? "bg-success-100 text-success-800 dark:bg-success-950/60 dark:text-success-300" : "bg-primary/10 text-brand-800 dark:bg-brand-950/60 dark:text-brand-300"}`}>
                        {msg.isRead ? "Lida" : "Nova"}
                      </span>
                      <span className="min-w-0 truncate text-base text-muted-foreground">{msg.email}</span>
                    </div>
                  </button>
                ))}
                <div className="px-4 pb-4"><ListPagination {...messagesPagination} onPageChange={messagesPagination.setPage} itemLabel="mensagens" /></div>
              </div>
            )}
          </div>

          {/* Detail / Reply Panel */}
          <div className="lg:col-span-7 bg-card border border-border rounded-lg shadow-sm p-6 md:p-8">
            {selectedMessage ? (
              <div className="space-y-6">
                <div className="flex flex-col gap-4 border-b border-border pb-6 sm:flex-row sm:items-start sm:justify-between">
                  <div className="min-w-0">
                    <span className="text-base font-semibold uppercase tracking-wider text-primary">Detalhes da Mensagem</span>
                    <h2 className="mt-1 break-words text-2xl font-bold text-foreground">{selectedMessage.subject}</h2>
                    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-base text-muted-foreground">
                      <span className="flex items-center gap-1.5 font-medium text-foreground"><User size={16} className="text-primary" /> {selectedMessage.name}</span>
                      <span className="flex items-center gap-1.5"><Mail size={16} className="text-primary" /> <a href={`mailto:${selectedMessage.email}`} className="break-all text-primary hover:underline">{selectedMessage.email}</a></span>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => handleToggleRead(selectedMessage.id, selectedMessage.isRead)}
                      className="inline-flex min-h-11 items-center px-3 py-1.5 rounded-lg border border-border text-base font-bold text-foreground hover:bg-muted transition"
                    >
                      {selectedMessage.isRead ? "Marcar como não lida" : "Marcar como lida"}
                    </button>
                    <button
                      onClick={() => setSelectedMessage(null)}
                      aria-label="Fechar mensagem selecionada" className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-lg px-2 py-1 text-base font-bold text-muted-foreground hover:bg-muted hover:text-foreground"
                    >
                      <X size={16} aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="bg-muted/40 p-6 rounded-lg border border-border/60 space-y-3">
                  <span className="text-base font-semibold text-muted-foreground block">Mensagem enviada em {new Date(selectedMessage.createdAt).toLocaleString("pt-BR")}:</span>
                  <p className="whitespace-pre-wrap break-words text-base leading-relaxed text-foreground">{selectedMessage.message}</p>
                </div>
                {selectedMessage.adminReply && (
                  <div className="rounded-lg border border-success-200 bg-success-50 p-6 dark:border-success-900/60 dark:bg-success-950/20">
                    <span className="text-base font-semibold text-success-800 dark:text-success-300 block">Resposta interna registrada{selectedMessage.repliedAt ? ` em ${new Date(selectedMessage.repliedAt).toLocaleString("pt-BR")}` : ""}:</span>
                    <p className="mt-2 whitespace-pre-wrap break-words text-base leading-relaxed text-success-950 dark:text-success-100">{selectedMessage.adminReply}</p>
                  </div>
                )}

                {/* Reply Form */}
                <form onSubmit={handleSendReply} className="space-y-4 pt-4 border-t border-border">
                    <h3 className="text-lg font-bold text-foreground flex items-center gap-2">
                    <Reply size={18} className="text-primary" /> Registrar resposta interna
                  </h3>
                  <div>
                    <label htmlFor="reply-text" className="block text-base font-semibold text-muted-foreground mb-1">
                      Resposta para a mensagem de {selectedMessage.name} (visível no painel)
                    </label>
                    <textarea
                      id="reply-text"
                      rows={5}
                      value={replyText}
                      onChange={(e) => setReplyText(e.target.value)}
                      placeholder="Escreva sua resposta profissional..."
                      required
                      className="w-full rounded-lg border border-border bg-background p-4 text-base text-foreground outline-none focus:border-primary focus:ring-2 focus:ring-primary/15 resize-y"
                    />
                  </div>
                  <div className="flex justify-end gap-3">
                    <button
                      type="button"
                      onClick={() => setReplyText("")}
                      className="inline-flex min-h-11 items-center px-5 py-2.5 rounded-lg border border-border text-base font-bold text-foreground hover:bg-muted transition"
                    >
                      Limpar
                    </button>
                    <button
                      type="submit"
                      disabled={replying || !replyText.trim()}
                      className="inline-flex min-h-11 items-center gap-2 bg-primary hover:bg-[#8F0E15] text-white px-6 py-2.5 rounded-lg text-base font-bold transition shadow-sm disabled:opacity-50"
                    >
                      {replying ? <><Loader2 size={16} className="animate-spin" /> Registrando resposta...</> : <><Reply size={16} /> Registrar resposta</>}
                    </button>
                  </div>
                </form>
              </div>
            ) : (
              <div className="py-20 text-center text-muted-foreground space-y-3">
                <MessageSquare size={48} className="mx-auto text-muted-foreground/40" />
                <h3 className="text-lg font-bold text-foreground">Nenhuma mensagem selecionada</h3>
                <p className="text-base max-w-sm mx-auto">Selecione uma mensagem na lista ao lado para ver o conteúdo completo e registrar uma resposta interna.</p>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
