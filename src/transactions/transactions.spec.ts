import { Test } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import * as fs from 'fs';
import * as os from 'os';
import * as path from 'path';
import { AppModule } from '../app.module';
import { SqliteService } from '../database/sqlite.service';

describe('Boonese Gaming API', () => {
  let app: INestApplication;
  let db: SqliteService;
  let originalCwd: string;
  let tempDir: string;

  beforeAll(async () => {
    originalCwd = process.cwd();
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'boonese-test-'));
    process.chdir(tempDir);

    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleRef.createNestApplication();
    await app.init();
    db = app.get(SqliteService);
  });

  afterAll(async () => {
    await app.close();
    process.chdir(originalCwd);
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('POST /transactions/purchase', () => {
    // 1a. Successful Purchase Workflow
    it('should complete a purchase, return 201, and mark the key as SOLD', async () => {
      const res = await request(app.getHttpServer())
        .post('/transactions/purchase')
        .send({ userId: 2, gameId: 1 });

      expect(res.status).toBe(201);
      expect(res.body.key).toBeDefined();
      expect(res.body.key).not.toBe('');

      const key = await db.get<{ status: string }>(
        'SELECT status FROM game_keys WHERE key_code = ?',
        [res.body.key],
      );
      expect(key).toBeDefined();
      expect(key!.status).toBe('SOLD');
    });

    // 1b. Out of Stock Validation
    it('should reject with 400 when the game has no available keys', async () => {
      const created = await db.run(
        'INSERT INTO games (name, description, price) VALUES (?, ?, ?)',
        ['Out Of Stock Game', 'No keys available', 100000],
      );

      const before = await db.get<{ count: number }>(
        'SELECT COUNT(*) as count FROM transactions',
      );

      const res = await request(app.getHttpServer())
        .post('/transactions/purchase')
        .send({ userId: 2, gameId: created.lastID });

      const after = await db.get<{ count: number }>(
        'SELECT COUNT(*) as count FROM transactions',
      );

      expect(res.status).toBe(400);
      expect(after!.count).toBe(before!.count);
    });

    // 1c. Not Found Game
    it('should return 404 when the game does not exist', async () => {
      const res = await request(app.getHttpServer())
        .post('/transactions/purchase')
        .send({ userId: 2, gameId: 99999 });

      expect(res.status).toBe(404);
    });
  });
});