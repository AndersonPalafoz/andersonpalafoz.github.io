import type { NewsCandidate } from "@/lib/apis/news";

/**
 * Lista de REVISÃO (área do professor): manchete candidata nunca vai
 * direto ao aluno. Anderson aprova fonte/tema antes de virar leitura.
 */
export function NewsReviewList({ items }: { items: NewsCandidate[] }) {
  if (items.length === 0) {
    return <p style={{ fontSize: 16 }}>Nenhuma manchete candidata agora.</p>;
  }
  return (
    <section aria-label="Manchetes aguardando revisão">
      <p style={{ fontSize: 16 }}>
        Aguardando sua revisão — nada aqui foi publicado para alunos.
      </p>
      <ul style={{ display: "grid", gap: 12, padding: 0, listStyle: "none" }}>
        {items.map((item) => (
          <li key={item.url} style={{ border: "1px solid #0B1F3A",
            borderRadius: 12, padding: 16 }}>
            <a href={item.url} target="_blank" rel="noopener noreferrer"
              style={{ fontSize: 18, minHeight: 44, display: "inline-flex",
                alignItems: "center", color: "#0B1F3A" }}>
              {item.title}
            </a>
            <p style={{ fontSize: 16, margin: "4px 0" }}>
              Fonte: {item.source}
              {item.publishedAt ? ` · ${item.publishedAt}` : ""} · via {item.provider}
            </p>
            <p style={{ fontSize: 16, margin: 0 }}>{item.credit}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}
