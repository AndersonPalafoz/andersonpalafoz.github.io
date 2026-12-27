# Backup cifrado fora de Neon/Supabase — runbook (lote 5, 26/12/2026)

Estado honesto: **backup real ainda não existe**. Falta Anderson definir
(1) a senha de cifra, (2) o destino fora dos prestadores e (3) a credencial
somente-leitura de dump. Nada aqui roda sozinho nem gera backup real sem
essas três decisões. A política de privacidade já diz isso sem prometer
prazo de sobrescrita.

O que já existe e foi testado só com dado sintético:
`scripts/backup-encrypted.mjs` (AES-256-GCM, chave por scrypt a partir da
senha, SHA-256 do conteúdo conferido na restauração).

```bash
node scripts/backup-encrypted.mjs synthetic-test
```

## Procedimento quando Anderson definir senha/destino/credencial

1. Dump somente-leitura do Neon (credencial separada, nunca a de produção
   da aplicação):

   ```bash
   pg_dump "$BACKUP_DATABASE_URL" --no-owner --format=custom \
     --file="backup-neon-$(date +%F).dump"
   ```

2. Cópia dos buckets do Supabase (`profile-avatars`, `educational-images`,
   `learning-audio`, `certificates`, `signed-certificates`, `course-media`,
   `certificate-templates`) com a CLI oficial, para uma pasta local
   temporária, e `tar` dela junto do dump.

3. Cifrar o pacote (a senha vem do ambiente, nunca da linha de comando):

   ```bash
   BACKUP_PASSPHRASE=... node scripts/backup-encrypted.mjs encrypt \
     pacote-backup.tar "backup-$(date +%F).tar.enc"
   ```

4. Enviar **só o `.enc`** ao destino definido por Anderson e apagar o
   pacote em claro e a pasta temporária (inclusive da lixeira).

5. Retenção do backup: manter o número de cópias que Anderson definir;
   quando existir, atualizar a seção 12 da política com o prazo real de
   sobrescrita (hoje ela declara a pendência).

## Restauração testada (obrigatória antes de confiar)

1. Baixar o `.enc` mais recente do destino.
2. Decifrar para pasta temporária — o script recusa senha errada e confere
   o SHA-256 interno:

   ```bash
   BACKUP_PASSPHRASE=... node scripts/backup-encrypted.mjs decrypt \
     backup-AAAA-MM-DD.tar.enc pacote-restaurado.tar
   ```

3. Restaurar o dump **num branch/projeto descartável** (nunca direto em
   produção) e conferir contagens de tabelas-chave (`users`,
   `certificates`, `course_purchases`) e um arquivo de cada bucket.
4. Registrar data, quem testou e resultado; apagar a pasta temporária.

Sem esse teste, backup é hipótese, não backup.
