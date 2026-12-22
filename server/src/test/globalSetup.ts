import 'dotenv/config';
import { execSync } from 'node:child_process';

export default function globalSetup() {
  const testDatabaseUrl =
    process.env.TEST_DATABASE_URL ??
    'postgresql://postgres:postgres@localhost:5432/secret_santa_test';

  execSync('npx prisma migrate deploy', {
    stdio: 'inherit',
    env: {
      ...process.env,
      DATABASE_URL: testDatabaseUrl,
    },
  });
}
