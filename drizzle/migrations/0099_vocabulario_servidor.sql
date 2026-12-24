-- Vocabulário pessoal no servidor (palavra clicável + flashcards).
-- PREPARADA, NÃO APLICADA: aplicar com restore point/PITR no Neon.
-- O cliente mantém a lista no aparelho como reserva até a tabela existir
-- (a API responde 503 vocabulary_table_missing e nada quebra na tela).
CREATE TABLE IF NOT EXISTS "user_vocabulary" (
  "id" serial PRIMARY KEY,
  "userId" integer NOT NULL REFERENCES "users"("id") ON DELETE CASCADE,
  "word" varchar(80) NOT NULL,
  "translation_pt" varchar(200),
  "definition" text,
  "sentence" varchar(240),
  "saved_at" timestamp NOT NULL DEFAULT now(),
  "due_at" timestamp NOT NULL DEFAULT now(),
  "reviews" integer NOT NULL DEFAULT 0,
  "createdAt" timestamp NOT NULL DEFAULT now(),
  "updatedAt" timestamp NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS "user_vocabulary_user_word_idx"
  ON "user_vocabulary" ("userId", "word");
