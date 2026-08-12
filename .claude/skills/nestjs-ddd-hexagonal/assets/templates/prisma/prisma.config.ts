// prisma.config.ts — Prisma 7: URL do datasource sai do schema e vem para cá.
import { defineConfig, env } from 'prisma/config';

export default defineConfig({
  schema: 'prisma/schema.prisma',
  datasource: {
    // sqlserver://HOST:1433;database=DB;user=USER;password=PWD;encrypt=true
    // Credencial com : \ = ; / [ ] { } precisa ir entre chaves:
    //   password={P@ss;word}
    url: env('DATABASE_URL'),
  },
});
