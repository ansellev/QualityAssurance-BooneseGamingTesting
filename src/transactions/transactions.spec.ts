
import { INestApplication } from '@nestjs/common';
import { Test, TestingModule } from '@nestjs/testing';
import request from 'supertest';
import { AppModule } from '../app.module';
import { SqliteService } from '../database/sqlite.service';

describe('Boonese Gaming - Purchase Testing', () => {
  let app: INestApplication;
  let database: SqliteService;

  const testGameId = 999;
  const testUserId = 2;
  const testKeyCode = 'TEST-GAME-KEY-0001';

  beforeAll(async () => {
    const moduleFixture: TestingModule =
      await Test.createTestingModule({
        imports: [AppModule],
      }).compile();

    app = moduleFixture.createNestApplication();
    await app.init();

    database = app.get(SqliteService);
  });

  beforeEach(async () => {
    // Remove previous test data
    await database.run(
      'DELETE FROM transactions WHERE game_id = ?',
      [testGameId],
    );

    await database.run(
      'DELETE FROM game_keys WHERE game_id = ?',
      [testGameId],
    );

    await database.run(
      'DELETE FROM games WHERE id = ?',
      [testGameId],
    );

    // Create test game
    await database.run(
      `INSERT INTO games (id, name, description, price)
       VALUES (?, ?, ?, ?)`,
      [
        testGameId,
        'Test Game',
        'Game for automated testing',
        100000,
      ],
    );
  });

  afterAll(async () => {
    await database.run(
      'DELETE FROM transactions WHERE game_id = ?',
      [testGameId],
    );

    await database.run(
      'DELETE FROM game_keys WHERE game_id = ?',
      [testGameId],
    );

    await database.run(
      'DELETE FROM games WHERE id = ?',
      [testGameId],
    );

    await app.close();
  });

  // TEST 1: Successful Purchase
  it('should successfully purchase a game', async () => {
    await database.run(
      `INSERT INTO game_keys (game_id, key_code, status)
       VALUES (?, ?, ?)`,
      [testGameId, testKeyCode, 'AVAILABLE'],
    );

    const response = await request(app.getHttpServer())
      .post('/transactions/purchase')
      .send({
        userId: testUserId,
        gameId: testGameId,
      });

    expect(response.status).toBe(201);

    expect(response.body.transactionId).toBeDefined();
    expect(response.body.key).toBe(testKeyCode);

    const soldKey = await database.get<any>(
      `SELECT status FROM game_keys
       WHERE key_code = ?`,
      [testKeyCode],
    );

    expect(soldKey.status).toBe('SOLD');
  });

  // TEST 2: Out of Stock
  it('should reject purchase when no keys are available', async () => {
    const transactionBefore = await database.get<any>(
      'SELECT COUNT(*) AS total FROM transactions WHERE game_id = ?',
      [testGameId],
    );

    const response = await request(app.getHttpServer())
      .post('/transactions/purchase')
      .send({
        userId: testUserId,
        gameId: testGameId,
      });

    expect(response.status).toBe(400);

    const transactionAfter = await database.get<any>(
      'SELECT COUNT(*) AS total FROM transactions WHERE game_id = ?',
      [testGameId],
    );

    expect(transactionAfter.total).toBe(transactionBefore.total);
  });

  // TEST 3: Game Not Found
  it('should return 404 when game does not exist', async () => {
    const response = await request(app.getHttpServer())
      .get('/games/999999');

    expect(response.status).toBe(404);
  });
});
