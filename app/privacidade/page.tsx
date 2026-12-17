import { redirect } from "next/navigation";

// Rota antiga: a política única (incluindo cookies) vive em
// /politica-privacidade. Manter o redirect para links já compartilhados.
export default function PrivacidadeRedirectPage() {
  redirect("/politica-privacidade");
}
