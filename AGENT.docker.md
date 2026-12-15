# AGENT.md (เวอร์ชัน Docker / LAN เท่านั้น / ฐานข้อมูล SQLite local)

คู่มือสำหรับ AI agent (และคนที่เข้ามาร่วมพัฒนา) ของโปรเจกต์นี้ — **เวอร์ชันที่รันบน Docker ในเครื่องตัวเอง เล่นใน LAN เท่านั้น ใช้ฐานข้อมูล local แบบฝังในแอป (SQLite) ไม่มี Redis และไม่มีบริการภายนอกใดๆ**
อ่านไฟล์นี้ให้จบก่อนแก้โค้ดทุกครั้ง

> ไฟล์นี้แยกจากเวอร์ชัน Vercel (`AGENT.md`) กติกาเกม ด่าน คะแนน และ protocol เหมือนกันทุกประการ ที่ต่างคือ **การรัน การเก็บข้อมูล และโครงสร้างโปรเจกต์** (ข้อ 2, 3, 5, 8, 11, 14)

---

## 1. โปรเจกต์นี้คืออะไร

เว็บเกมมัลติเพลเยอร์ที่รันบนเบราว์เซอร์ โดยผสมแนวคิดสองอย่างเข้าด้วยกัน:

- **สไตล์ User Inyerface**: หน้าฟอร์ม/UI ที่ตั้งใจออกแบบให้ใช้งานยาก หลอกตา และน่าหงุดหงิด (dark pattern, ปุ่มหลอก, กฎแปลกๆ) ผู้เล่นต้องผ่านด่านต่างๆ ให้ได้
- **เล่นพร้อมกันแบบ Kahoot**: Host สร้างเกม ได้รหัสห้อง (PIN) ผู้เล่นเข้าร่วมด้วย PIN + ชื่อเล่น แล้วเริ่มเล่นพร้อมกัน
- **คะแนน realtime**: ผู้เล่นสะสมคะแนนไปเรื่อยๆ ระหว่างเล่น Host เห็นกระดานคะแนนอัปเดตสดๆ

### กติกาที่ตกลงแล้ว

| เรื่อง | ข้อสรุป |
|--------|---------|
| ผู้เล่นสูงสุด | **50 คนต่อเกม** |
| เกมจบเมื่อ | **ผู้เล่น 5 คนแรกที่ผ่านครบทุกด่านเสร็จ → เกมหยุดทันที** (ดูข้อ 4) ไม่มี time limit รวมของเกม |
| โบนัสเข้าเส้นชัย | คนที่ผ่านครบทุกด่านได้โบนัสตามลำดับ: **ที่ 1 = +5, ที่ 2 = +4, ที่ 3 = +3, ที่ 4 = +2, ที่ 5 = +1** (ดูข้อ 7) |
| ลำดับด่าน | **ผู้เล่นทุกคนเจอด่านลำดับเดียวกัน** (ลำดับและ seed เดียวกันทั้งเกม) |
| จำนวนด่าน | **5 ด่าน (stage)** ตายตัว |
| คะแนนต่อด่าน | **ด่านละ 10 คะแนน** ผ่านด่านได้ 10 เท่ากันทุกด่าน **ไม่มี time bonus และไม่มี wrong penalty** (ตอบผิดไม่หักคะแนน) คะแนนเต็มจากด่าน = 50 + โบนัสเข้าเส้นชัยสูงสุด 5 = 55 |
| ตอบผิด | **ตอบผิดได้ไม่จำกัดครั้ง** ไม่หักคะแนน แต่ **ห้ามกดรัว**: cooldown 1.5 วินาทีต่อการ submit (ดูข้อ 7) |
| ผู้เล่นเห็นอะไร | **เห็นเฉพาะคะแนนของตัวเอง** ไม่เห็นคะแนน/อันดับของคนอื่น ตารางอันดับแสดงที่หน้า Host เท่านั้น |
| ที่รัน | **Docker (docker compose) บนเครื่องของ Host เล่นใน LAN เท่านั้น** ผู้เล่นเข้าผ่าน `http://<IP เครื่อง Host>:3000` ไม่เปิดสู่อินเทอร์เน็ต ไม่ใช้บริการคลาวด์ใดๆ |
| ข้อมูล | **SQLite เป็นไฟล์ local** อยู่ใน Docker volume ในเครื่อง Host ข้อมูลเกม **ถูกลบทิ้งทั้งหมดเมื่อ Host เริ่มเกมใหม่** ไม่มีประวัติเกมเก่า |

### บทบาท

| บทบาท | Authen | ทำอะไร |
|-------|--------|--------|
| **Host** | **ต้อง login** (มีคนเดียว คือเจ้าของโปรเจกต์) | สร้างเกม, ดูรายชื่อผู้เล่น, เริ่ม/จบเกม, ดู leaderboard realtime (ไม่เล่นเอง) |
| **Player** | **ไม่ต้อง login** | เข้าห้องด้วย PIN + ชื่อเล่น, เล่นด่าน, สะสมคะแนน, เห็นคะแนนตัวเอง |

---

## 2. Tech Stack

| ส่วน | เทคโนโลยี |
|------|-----------|
| Framework | **Next.js** (App Router) + TypeScript (`strict`) |
| Server | **custom server** (`server.ts`): process Node เดียวที่รันทั้ง Next.js และ **Socket.IO** บน HTTP server/พอร์ตเดียวกัน (3000) |
| ฐานข้อมูล | **SQLite** แบบฝังในแอปผ่าน **`better-sqlite3`** ไฟล์เดียว (`/data/game.db`) — **ไม่มี Redis, ไม่มี DB container แยก, ไม่มีบริการภายนอก** |
| Styling | **CSS Modules เท่านั้น** (`*.module.css`) ห้ามใช้ Tailwind / styled-components / CSS-in-JS |
| Auth | Host คนเดียว ใช้รหัสผ่านจาก env + cookie session (ข้อ 8) |
| Container | Docker + docker compose (service เดียวคือ `web` + named volume สำหรับไฟล์ DB) |
| Test | Vitest (unit) + Playwright (e2e หลายผู้เล่น) + สคริปต์จำลองผู้เล่น 50 คน |

### ความต่างจากเวอร์ชัน Vercel

| เรื่อง | Vercel | Docker/LAN (ไฟล์นี้) |
|--------|--------|----------------------|
| Socket.IO | Vercel Function | custom server `server.ts` ใน process เดียวกับ Next.js |
| ฐานข้อมูล | Upstash Redis | **SQLite ไฟล์ local** (`better-sqlite3`) |
| Redis adapter | จำเป็น | **ไม่ต้องใช้** (process เดียว) |
| Transport ของ Socket.IO | บังคับ `websocket` + path พิเศษ | ใช้ค่าเริ่มต้นได้ (path `/socket.io`) |
| URL ของ socket | โดเมนคงที่ | ใช้ origin เดียวกับหน้าเว็บ (`io()` ไม่ระบุ URL) เพื่อให้ใช้ได้ทั้ง `localhost` และ IP ใน LAN |
| การเข้าถึง | อินเทอร์เน็ต | **LAN เท่านั้น** |

### หลักที่ต้องรักษา

- **สถานะเกมทั้งหมดอยู่ใน SQLite ไม่เก็บในตัวแปร/`Map` ของ Node** เพื่อให้ `docker compose restart web` กลางเกมแล้วผู้เล่นกลับเข้าเกมได้ด้วย `rejoin` (ข้อยกเว้นที่อนุญาต: ตัวนับ rate limit ชั่วคราวเก็บใน memory ได้ เพราะหายแล้วไม่เสียหาย)
- **รันได้ instance เดียวเท่านั้น**: ห้าม scale `web` เป็นหลาย replica และห้ามหลาย process ชี้ไฟล์ DB เดียวกัน (SQLite เหมาะกับ writer เดียว)
- `better-sqlite3` เป็น API แบบ **synchronous** ทุก query ต้องสั้น (มี index) พอสำหรับ 50 ผู้เล่น และงานหลายขั้นตอนต้องอยู่ใน `db.transaction(...)` เสมอ — ในโปรเจกต์นี้ transaction แบบ synchronous คือกลไกที่ทำให้การนับคนเข้า/ลำดับเข้าเส้นชัย/การจบเกมเป็น **atomic** โดยไม่ต้องใช้ lock หรือ Lua
- **ห้ามใช้ `setInterval`/`setTimeout`** ทำ logic เกม (เกมนี้ไม่มีตัวจับเวลารวมอยู่แล้ว)
- **client ต้อง reconnect อัตโนมัติและกู้สถานะ** (`player:rejoin` / `host:watch`) ทุกครั้งที่ `connect`
- ให้ซ่อนการเข้าถึง DB ไว้หลัง module เดียว (`src/server/db.ts` + ฟังก์ชันใน `game.ts`) ห้ามเขียน SQL กระจายใน handler เพื่อให้เปลี่ยนที่เก็บข้อมูลได้ภายหลังถ้าจำเป็น

---

## 3. โครงสร้างโปรเจกต์

```
/
├─ AGENT.md                      # (หรือ AGENT.docker.md) ไฟล์นี้
├─ Dockerfile
├─ docker-compose.yml            # web + volume ของ DB
├─ docker-compose.dev.yml        # override สำหรับ dev: bind mount + hot reload
├─ .dockerignore                 # node_modules, .next, .env*, .git, *.db, *.db-wal, *.db-shm
├─ .env.example                  # ตัวอย่างตัวแปร (commit ได้) ส่วน .env จริงห้าม commit
├─ server.ts                     # custom server: Next + Socket.IO
├─ middleware.ts                 # ป้องกันหน้า /host/* (ยกเว้น /host/login)
├─ src/
│  ├─ app/
│  │  ├─ page.tsx                # หน้าแรก: Join (Player) / Host login
│  │  ├─ join/page.tsx           # กรอก PIN + ชื่อ
│  │  ├─ play/page.tsx           # หน้าเล่นของ Player
│  │  ├─ host/
│  │  │  ├─ login/page.tsx
│  │  │  ├─ page.tsx             # dashboard: สร้างเกมใหม่
│  │  │  └─ game/page.tsx        # lobby + scoreboard realtime (+ แสดง URL ให้ผู้เล่นเข้า)
│  │  └─ api/host/login/route.ts # POST login / DELETE logout (HTTP เท่านั้น)
│  ├─ components/                # UI ทั่วไป (+ *.module.css ข้างไฟล์)
│  ├─ challenges/
│  │  └─ <challengeId>/
│  │     ├─ index.tsx
│  │     └─ styles.module.css
│  ├─ lib/
│  │  ├─ socket-client.ts        # socket.io-client singleton + auto reconnect
│  │  └─ auth.ts                 # sign/verify host session (jose)
│  ├─ server/                    # โค้ดฝั่ง server เท่านั้น (ห้าม import เข้า client component)
│  │  ├─ db.ts                   # เปิด better-sqlite3, ตั้ง PRAGMA, สร้าง schema/migrate
│  │  ├─ schema.sql              # ตารางทั้งหมด (ข้อ 5)
│  │  ├─ socket-handlers.ts      # ลงทะเบียน event ทั้งหมด
│  │  ├─ game.ts                 # state machine + resetGame() + ฟังก์ชัน transaction ต่างๆ
│  │  ├─ scoring.ts
│  │  ├─ env.ts                  # อ่าน/ตรวจ env ด้วย zod
│  │  └─ validators/<challengeId>.ts
│  └─ shared/
│     ├─ events.ts               # type ของ event + payload (ใช้ร่วมสองฝั่ง)
│     └─ challenges.ts           # metadata ของทุกด่าน + ค่าคงที่เกม
├─ scripts/
│  └─ simulate-players.ts        # ยิง socket.io-client จำลองผู้เล่น (ถึง 50 คน)
└─ tests/
```

กฎ:
- type ของ event และ payload อยู่ใน `src/shared/events.ts` ที่เดียว
- CSS: ไฟล์ `*.module.css` วางข้างคอมโพเนนต์ ใช้ชื่อ class แบบ camelCase; ตัวแปรสี/ฟอนต์ส่วนกลางเก็บเป็น CSS variables ใน `src/app/globals.css`

---

## 4. Flow ของเกม

```
(ไม่มีเกม) → LOBBY → PLAYING → FINISHED → (Host สร้างเกมใหม่ = ลบข้อมูลเก่าทั้งหมด)
```

มี **เกมที่ active ได้ครั้งละหนึ่งเกมเท่านั้น** (Host มีคนเดียว) ตาราง `game` มีได้แถวเดียว

1. Host login แล้วกด "สร้างเกมใหม่" → server **ลบข้อมูลเกมเก่าทั้งหมด** แล้วสร้างเกมใหม่ + PIN 6 หลัก สถานะ `LOBBY`
2. ผู้เล่นกรอก PIN + ชื่อ → ได้ `playerId` + `playerToken` (เก็บใน `localStorage`) ชื่อซ้ำในเกมเดียวกันต้องปฏิเสธ และ **รับได้ไม่เกิน 50 คน** (คนที่ 51 ได้ error `ROOM_FULL`)
3. Host เห็นรายชื่อผู้เล่นเพิ่มขึ้นสดๆ แล้วกด "เริ่มเกม"
4. สถานะเป็น `PLAYING` server กำหนด `startAt` ผู้เล่นทุกคนเริ่มพร้อมกันตาม `startAt`
5. ผู้เล่นทุกคนเล่นด่านตามลำดับเดียวกัน (`challengeOrder` เดียวทั้งเกม) แต่แต่ละคนเดินหน้าด้วยความเร็วของตัวเอง ผ่านด่านแล้วได้คะแนนทันที ไม่ต้องรอคนอื่น ผู้เล่นเห็นคะแนนสะสมของตัวเองเท่านั้น
6. Host ดู leaderboard อัปเดตตลอด
7. **ผู้เล่นที่ผ่านครบทุกด่านจะถูกมาร์กว่า `finished`** และได้ลำดับการเข้าเส้นชัย (`finishRank` = 1, 2, 3, ...) และได้โบนัสตามลำดับ (ที่ 1–5 = +5, +4, +3, +2, +1) ผู้เล่นเห็นหน้า "เสร็จแล้ว" + คะแนนตัวเอง
8. **เกมจบ (`FINISHED`) ทันทีที่มีผู้เล่น finished ครบ 5 คน** (`FINISH_LIMIT = 5`)
   - ถ้าผู้เล่นในเกมน้อยกว่า 5 คน ให้จบเมื่อทุกคน finished (เงื่อนไขจริง: `finishedCount >= min(5, playerCount)`)
   - Host กด "จบเกม" เองได้เสมอ (เผื่อมีคนหลุด/ทิ้งเกม)
   - เมื่อเกมจบ ผู้เล่นที่ยังเล่นไม่เสร็จจะหยุดเล่นทันที (submit หลังจากนั้นได้ `GAME_ENDED`) และเห็นหน้า "เกมจบแล้ว" พร้อมคะแนนตัวเองเท่านั้น
   - Host เห็นอันดับสุดท้าย ข้อมูลยังอยู่จนกว่าจะสร้างเกมใหม่

---

## 5. ข้อมูลใน SQLite (local, ชั่วคราว)

ไฟล์ DB อยู่ที่ `DATABASE_PATH` (ค่าเริ่มต้น `/data/game.db`) บน **Docker named volume** `gamedata` เพื่อให้ข้อมูลเกมรอด `docker compose restart` (ผู้เล่นกลับเข้าเกมได้) แต่ **ข้อมูลเกมถูกลบทิ้งเมื่อ Host เริ่มเกมใหม่** ไม่มีประวัติเกมเก่า ไม่มีตารางผู้ใช้ หากต้องการล้างทั้งหมดด้วยมือ: `docker compose down -v`

### Schema (`src/server/schema.sql`)

```sql
CREATE TABLE IF NOT EXISTS game (
  id          INTEGER PRIMARY KEY CHECK (id = 1),   -- มีได้แถวเดียวเท่านั้น
  pin         TEXT    NOT NULL,
  status      TEXT    NOT NULL CHECK (status IN ('LOBBY','PLAYING','FINISHED')),
  seed        TEXT    NOT NULL,
  created_at  INTEGER NOT NULL,                     -- epoch ms
  start_at    INTEGER
);

CREATE TABLE IF NOT EXISTS player (
  id              TEXT    PRIMARY KEY,              -- playerId (สุ่ม)
  name            TEXT    NOT NULL,
  name_key        TEXT    NOT NULL UNIQUE,          -- ชื่อแบบ lowercase ไว้กันชื่อซ้ำ
  token           TEXT    NOT NULL,                 -- playerToken (สุ่ม)
  joined_at       INTEGER NOT NULL,
  score           INTEGER NOT NULL DEFAULT 0,
  current_index   INTEGER NOT NULL DEFAULT 0,       -- ด่านปัจจุบัน 0–4
  finished        INTEGER NOT NULL DEFAULT 0,       -- 0/1
  finish_rank     INTEGER,                          -- 1, 2, 3, ... (ว่างถ้ายังไม่เสร็จ)
  last_scored_at  INTEGER,                          -- ใช้ tie-break
  last_submit_at  INTEGER                           -- ใช้ cooldown กันกดรัว
);

CREATE TABLE IF NOT EXISTS done (
  player_id     TEXT NOT NULL REFERENCES player(id) ON DELETE CASCADE,
  challenge_id  TEXT NOT NULL,
  PRIMARY KEY (player_id, challenge_id)             -- กันผ่านด่านซ้ำ/ให้คะแนนซ้ำ
);

CREATE INDEX IF NOT EXISTS idx_player_rank ON player (score DESC, last_scored_at ASC);
```

### การเปิดฐานข้อมูล (`src/server/db.ts`)

- `new Database(DATABASE_PATH)` แล้วตั้ง `PRAGMA journal_mode = WAL; PRAGMA synchronous = NORMAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;`
- Migration แบบง่าย: เก็บเวอร์ชันใน `PRAGMA user_version` ถ้าไม่ตรงกับเวอร์ชันของโค้ด ให้ **drop ตารางทั้งหมดแล้วสร้างใหม่** (ข้อมูลเกมทิ้งได้อยู่แล้ว ไม่ต้องเขียน migration ซับซ้อน)
- ใช้ prepared statement (`db.prepare(...)`) และ **parameter binding เท่านั้น** ห้ามต่อสตริง SQL จากข้อมูลผู้ใช้

### การลบข้อมูลเกมเก่า (`resetGame()` ใน `src/server/game.ts`)

ทำใน transaction เดียว:

1. `DELETE FROM done; DELETE FROM player; DELETE FROM game;`
2. `INSERT INTO game (id, pin, status, seed, created_at) VALUES (1, :pin, 'LOBBY', :seed, :now)` (PIN สุ่ม 6 หลัก, seed สุ่ม)
3. หลัง commit ส่ง `game:reset` ให้ socket ที่ยังเชื่อมอยู่ (ผู้เล่นเก่าจะถูกพากลับหน้า Join)

ไม่ต้องมีทะเบียน key หรือ TTL เพราะลบด้วย `DELETE` ตรงๆ ได้ครบ

### Operation ที่ต้องเป็น transaction (atomic)

- **เข้าเกม**: เช็กว่ามีเกม, `SELECT COUNT(*) FROM player` ต้อง < 50 (ไม่งั้น `ROOM_FULL`), `INSERT` ผู้เล่น (ชน `UNIQUE name_key` → `NAME_TAKEN`)
- **submit ที่ถูก**: ดูข้อ 6–7 — เพิ่ม `done`, บวกคะแนน, เลื่อน `current_index`, และถ้าผ่านด่านสุดท้าย → คำนวณ `finish_rank`, ให้โบนัส, ตรวจเงื่อนไขจบเกม
- **จบเกม**: `UPDATE game SET status = 'FINISHED' WHERE id = 1 AND status = 'PLAYING'` แล้วเช็ก `changes === 1` — ถ้าเป็น 1 แปลว่า transaction นี้เป็นคนจบเกม จึงเป็นคนเดียวที่ emit `game:ended` (กันส่งซ้ำ) **emit หลัง commit เท่านั้น**

### Leaderboard

```sql
SELECT id, name, score, current_index AS challengesDone, finished
FROM player
ORDER BY score DESC, last_scored_at ASC;   -- tie-break: ใครได้คะแนนนั้นก่อนชนะ
```

กฎ:
- เวลาเก็บเป็น epoch milliseconds (`INTEGER`) ใช้ `Date.now()` ของ server เสมอ
- ห้ามเขียน/แก้ไฟล์ DB นอกแอป และห้าม commit/ship ไฟล์ `*.db`, `*.db-wal`, `*.db-shm` (อยู่ใน `.gitignore` และ `.dockerignore`)
- ห้ามเก็บคำตอบที่ถูกไว้ใน DB ที่ client เข้าถึงได้ (validator คำนวณจาก seed เท่านั้น)

---

## 6. Realtime Protocol (Socket.IO)

ทุกการกระทำของ Host/Player (ยกเว้น login) วิ่งผ่าน socket โดยใช้ **ack callback** ตอบผลทันที handler ทุกตัวอ่าน/เขียน SQLite ผ่านฟังก์ชันใน `game.ts`

### Client → Server

| Event | Payload | ใช้โดย | หมายเหตุ |
|-------|---------|--------|----------|
| `host:create` | `{}` | Host | ลบเกมเก่า + สร้างใหม่ → ack `{ pin }` |
| `host:watch` | `{}` | Host | เข้า room ของ Host + ขอ snapshot (ใช้ตอน reconnect) |
| `host:start` | `{}` | Host | เริ่มเกม |
| `host:end` | `{}` | Host | จบเกมเอง |
| `player:join` | `{ pin, name }` | Player | ack `{ playerId, playerToken }` หรือ error |
| `player:rejoin` | `{ playerId, playerToken }` | Player | กู้สถานะหลังรีเฟรช/หลุด |
| `player:submit` | `{ challengeId, answer }` | Player | ack `{ correct, pointsAwarded, totalScore, next }` หรือ `{ error: 'TOO_FAST', retryAfterMs }` เมื่อกดถี่เกิน (ข้อ 7) |

### Server → Client

| Event | Payload | ส่งถึง |
|-------|---------|--------|
| `players:update` | `{ players: [{id, name, finished}] }` | Host room |
| `game:started` | `{ startAt, challengeOrder, seed }` | ทั้งเกม |
| `leaderboard:update` | `{ ranking: [{id, name, score, challengesDone, finished}] }` | **Host room เท่านั้น** |
| `game:ended` | `{}` (Host ได้ `finalRanking` เพิ่ม) | ทั้งเกม |
| `game:reset` | `{}` | ทั้งเกม (เกมเก่าถูกลบ) |
| `error:message` | `{ code, message }` | ผู้ส่ง |

กฎ:
- Socket.IO rooms: `game` (ทุกคนในเกมปัจจุบัน) และ `host` (Host เท่านั้น) — **ข้อมูลคะแนนของคนอื่นห้ามส่งเข้า room ที่ Player อยู่เด็ดขาด** (Player ได้คะแนนตัวเองผ่าน ack ของ `player:submit` เท่านั้น)
- เมื่อมีคนได้คะแนน: เขียน DB (transaction) แล้ว emit `leaderboard:update` เข้า `host` (ข้อมูลหลักสิบรายการ ปริมาณต่ำ ไม่ต้อง throttle ฝั่ง server) ฝั่ง Host UI ให้รวมการอัปเดตภาพไม่เกิน ~1 ครั้งต่อ 300 ms
- `player:submit` ต้องตรวจตามลำดับ: (1) ผู้เล่นและ `playerToken` ถูกต้อง (2) สถานะเกมเป็น `PLAYING` ไม่เช่นนั้นตอบ `GAME_ENDED` และไม่บันทึกคะแนน (3) cooldown (ข้อ 7) (4) `challengeId` ต้องตรงกับด่านปัจจุบันของผู้เล่น (`order[current_index]`) (5) validator ตรวจคำตอบ
- เมื่อตอบถูก (ทั้งหมดใน **transaction เดียว**): `INSERT OR IGNORE INTO done` (ถ้า `changes === 0` แปลว่าเคยผ่านแล้ว ไม่ให้คะแนนซ้ำ) → `score += 10`, `current_index += 1`, `last_scored_at = now` → ถ้าเป็นด่านสุดท้าย: `finished = 1`, `finish_rank = (จำนวนคนที่ finished อยู่แล้ว) + 1`, ถ้า `finish_rank` ≤ 5 ให้ `score += FINISH_BONUS[finish_rank - 1]` **ก่อน** ตรวจจบเกม → ถ้า `finishedCount >= min(5, playerCount)` ให้จบเกมด้วย `UPDATE ... WHERE status = 'PLAYING'` (ดูข้อ 5) แล้วหลัง commit จึง emit `leaderboard:update` และ (ถ้าเป็นคนจบเกม) `game:ended`
- `game:ended` ที่ส่งให้ Player มีแค่ `{ myScore }` ของคนนั้น (ไม่แนบอันดับหรือคะแนนคนอื่น) ส่วน Host ได้ `finalRanking` เต็ม
- Event ใหม่ใช้รูปแบบ `scope:action` และต้องอัปเดตตารางนี้ + `src/shared/events.ts`

---

## 7. ระบบคะแนน

**หลักการสำคัญ: server คือผู้ตัดสินคะแนนเสมอ** ห้ามเชื่อคะแนนที่ client ส่งมา

- Client ส่งแค่ "คำตอบ/ผลลัพธ์ของด่าน" แล้ว server ตรวจและคำนวณเอง
- กติกา (แก้ที่ `src/server/scoring.ts` และค่าคงที่ใน `src/shared/challenges.ts` ที่เดียว):

```
ผ่านด่าน (ตอบถูก)  → +10 คะแนน (POINTS_PER_CHALLENGE = 10)
ตอบผิด             → +0 คะแนน (ไม่หัก ไม่มี wrong penalty) ลองใหม่ได้
ไม่มี time bonus   → คะแนนต่อด่านไม่ขึ้นกับเวลาที่ใช้
```

- ความเร็วมีผลต่ออันดับ **ทางอ้อมเท่านั้น** คือใครเข้าเส้นชัยก่อนได้โบนัส และเกมหยุดเมื่อ 5 คนแรกเสร็จ (ไม่มีการจับเวลาต่อด่าน)
- เพราะไม่มี penalty ผู้เล่นจึงสุ่มเดาคำตอบได้ไม่จำกัด → **ฝั่ง server ต้องกันการเดาแบบ brute force**: ใช้ cooldown ต่อการ submit (หัวข้อ "กันกดรัว" ด้านล่าง) และออกแบบคำตอบของแต่ละด่านไม่ให้เดาได้ง่าย (ไม่ใช่ตัวเลือกให้เลือก 2–3 ข้อ) ดูเพิ่มในข้อ 10
- **โบนัสเข้าเส้นชัย**: ผู้เล่นที่ผ่านครบทุกด่านเป็น 5 คนแรกได้โบนัสตามลำดับ ที่ 1 = +5, ที่ 2 = +4, ที่ 3 = +3, ที่ 4 = +2, ที่ 5 = +1 (คนที่ 6 เป็นต้นไปไม่มีเพราะเกมจบไปแล้ว) กำหนดเป็นค่าคงที่เดียว:

```ts
export const STAGE_COUNT = 5;
export const POINTS_PER_CHALLENGE = 10;
export const FINISH_LIMIT = 5;
export const FINISH_BONUS = [5, 4, 3, 2, 1] as const; // index = finishRank - 1
```

- เนื่องจากเกมหยุดเมื่อ 5 คนแรกเสร็จ **ความเร็วในการผ่านด่านมีผลต่ออันดับโดยตรง** ผู้เล่นที่ช้าอาจเล่นไม่ครบด่านก่อนเกมจบ — อันดับตัดสินด้วยคะแนนรวม (รวมโบนัส) ณ ตอนเกมจบ
- สเกลที่ตกลงแล้ว: 5 ด่าน × 10 คะแนน = 50 คะแนนจากด่าน + โบนัสเข้าเส้นชัย 1–5 คะแนน ดังนั้นโบนัสมีน้ำหนักจริงต่อผลแพ้ชนะ (คนที่ 1 ได้เปรียบคนที่ 2 อยู่ 1 คะแนน และเปรียบคนที่ 5 อยู่ 4 คะแนน) อย่าปรับตัวเลขเองโดยพลการ
- ผ่านแต่ละด่านได้คะแนนครั้งเดียว
- Tie-break: คะแนนมากกว่าชนะ → ถ้าเท่ากันดูว่าใครถึงคะแนนนั้นก่อน (`last_scored_at` น้อยกว่าชนะ) — คะแนนเป็นจำนวนเต็มก้อนละ 10 จึงมีโอกาสเสมอกันสูง ต้องมี tie-break เสมอ

### กันกดรัว (anti-spam) — ตอบผิดได้ไม่จำกัด แต่ต้องไม่รัว

```ts
export const SUBMIT_COOLDOWN_MS = 1500;
```

ฝั่ง **server** (บังคับจริง):
- ทุก `player:submit` เทียบ `now - player.last_submit_at` ถ้าน้อยกว่า `SUBMIT_COOLDOWN_MS` → ตอบ `{ error: 'TOO_FAST', retryAfterMs }` **โดยไม่ตรวจคำตอบ และไม่ถือว่าเป็นการตอบผิด** (ไม่อัปเดต `last_submit_at` ในกรณีนี้) ถ้าผ่านให้อัปเดต `last_submit_at = now` ใน transaction เดียวกับการตรวจ
- เสริมด้วย rate limit ภาพรวม (เช่น ไม่เกิน 20 submit ต่อนาทีต่อผู้เล่น) แบบ sliding window ใน memory ของ process ได้ (`Map<playerId, number[]>`) เพราะหายตอน restart ไม่เสียหาย
- การ submit ซ้ำของคำตอบที่ถูกอยู่แล้วต้อง idempotent (`done` มี primary key กัน) ห้ามให้คะแนนซ้ำ

ฝั่ง **client** (เพื่อ UX ไม่ใช่การป้องกันจริง):
- ปุ่มส่งคำตอบ `disabled` ตั้งแต่กดจนได้ ack กลับ (ห้ามมี request ซ้อน)
- หลังได้ผล "ผิด" ให้ปุ่ม disabled ต่ออีก `SUBMIT_COOLDOWN_MS` พร้อมนับถอยหลังให้เห็น ("รอ 1.5 วิ…")
- ถ้าได้ `TOO_FAST` ให้แสดงข้อความสั้นๆ แล้วรอตาม `retryAfterMs` ไม่ retry อัตโนมัติ
- กฎนี้ใช้กับปุ่ม "ส่ง/ถัดไป" ของทุกด่าน ไม่ต้องจำกัดการโต้ตอบอื่นภายในด่าน (เช่น การกดปิดป๊อปอัป) เว้นแต่ด่านนั้นออกแบบไว้เอง

---

## 8. Authentication (Host คนเดียว) และตัวแปร env

ขอบเขตเล็กโดยตั้งใจ: **ไม่มีระบบสมัครสมาชิก ไม่มี OAuth ไม่มีตาราง user**

- รหัสผ่านอยู่ใน env: `HOST_PASSWORD` (ยาวและสุ่ม)
- `POST /api/host/login` (Route Handler ปกติ): เทียบรหัสแบบ constant-time → ออก session cookie เป็น **JWT ด้วย `jose`** เซ็นด้วย `AUTH_SECRET`
  - `httpOnly`, `sameSite=lax`, อายุเช่น 7 วัน
  - **ตั้ง `secure: false` ตลอด** เพราะเกมนี้รันบน HTTP ใน LAN (`http://<IP-LAN>:3000`) ถ้าตั้ง `secure: true` เบราว์เซอร์จะไม่เก็บ cookie และ Host login ไม่ติด (ยกเว้นเข้าผ่าน `localhost`)
- `middleware.ts`: ป้องกันทุก route ใต้ `/host/*` ยกเว้น `/host/login`
- **Socket.IO**: ใน `io.use(...)` ตอน handshake ให้อ่าน cookie แล้ว verify JWT ถ้า valid → `socket.data.isHost = true` **ทุก handler `host:*` ต้องเช็ค flag นี้** (ห้ามเชื่อ payload ที่อ้างว่าเป็น Host) — cookie ส่งมากับ handshake ได้เพราะ socket อยู่ origin เดียวกับเว็บ
- จำกัดจำนวนครั้ง login ผิด (นับใน memory ต่อ IP เช่น 5 ครั้ง/นาที แล้วบล็อกชั่วคราว) — IP ที่เห็นอาจเป็น IP ของ bridge network เมื่ออยู่หลัง Docker ให้ใช้ `socket.handshake.address`/`req.socket.remoteAddress` อย่างระวัง และอย่าเชื่อ `x-forwarded-for` เพราะไม่มี proxy
- Player ไม่ผ่านระบบนี้ ใช้ `playerId` + `playerToken` (สุ่ม) ซึ่ง server ตรวจกับตาราง `player` ทุกครั้งที่ `player:rejoin` และ `player:submit`

ตัวแปร env (`.env.example` ให้ครบทุกตัว ส่วน `.env` จริงห้าม commit):

```
HOST_PASSWORD=             # ยาวและสุ่ม ไม่ซ้ำกับรหัสที่ใช้ที่อื่น
AUTH_SECRET=               # สุ่มอย่างน้อย 32 ตัวอักษร
DATABASE_PATH=/data/game.db
PORT=3000
PUBLIC_URL=http://localhost:3000   # URL ที่แสดงให้ผู้เล่น เช่น http://192.168.1.20:3000
```

`PUBLIC_URL` ใช้แสดงบนหน้า Host ("เข้าเล่นที่…" + PIN) เพราะ Host เปิดเว็บด้วย `localhost` แต่ผู้เล่นต้องใช้ IP ของเครื่อง Host

---

## 9. ดีไซน์ด่านแบบ User Inyerface

หัวใจของเกมคือ **UI ที่ตั้งใจแกล้งผู้เล่น แต่ต้อง "แฟร์" คือมีทางผ่านเสมอ**

กฎการออกแบบด่าน:
1. **ทุกด่านต้องผ่านได้เสมอ** และมีคำตอบที่ server ตรวจแบบ deterministic
2. แต่ละด่านเป็น component อิสระใน `src/challenges/<id>/` + ลงทะเบียน metadata (`id`, `title`, `order`) ใน `src/shared/challenges.ts` — มี **5 ด่านเท่านั้น** และทุกด่านมีค่าเท่ากันที่ `POINTS_PER_CHALLENGE` (ไม่มี `basePoints`/`timeLimitMs` รายด่าน)
3. ตรรกะตรวจคำตอบอยู่ที่ `src/server/validators/<id>.ts`; client มีแค่ UI
4. ความสุ่ม (เช่น ตำแหน่งปุ่ม) ใช้ **seed** จาก server เพื่อให้ผู้เล่นทุกคนได้ความยากเท่ากัน และ validator ต้องคำนวณคำตอบที่ถูกจาก seed + `challengeId` ได้ทุกครั้ง (ไม่พึ่ง state ในหน่วยความจำ)
5. ความหงุดหงิดต้องมาจาก UX ไม่ใช่บั๊ก ห้ามทำให้ด่านค้างจริง
6. แกล้งในเชิงขำขันเท่านั้น ห้ามเก็บข้อมูลส่วนตัวจริง หรือหลอกให้กรอกรหัสผ่าน/บัตรจริง ในด่านใช้ข้อมูลสมมติ
7. คอมโพเนนต์ของด่านเป็น Client Component (`"use client"`) และต้อง **ไม่ทำให้ hydration mismatch** (ค่าสุ่มมาจาก seed ไม่ใช่ `Math.random()` ตอน render)
8. **ทุกด่านต้องเล่นได้บนมือถือ/จอสัมผัส** (ไม่พึ่ง hover, ปุ่มกดได้ขนาดพอ) และใช้คีย์บอร์ดได้ ผู้เล่นส่วนใหญ่น่าจะเล่นบนมือถือ

### รายการ 5 ด่าน (เรียงตามลำดับที่ผู้เล่นเจอ ความยากไล่ระดับโดยประมาณ)

| # | `id` | ชื่อด่าน | กลไกแกล้ง | ผู้เล่นส่งอะไร | server ตรวจอย่างไร |
|---|------|----------|-----------|----------------|--------------------|
| 1 | `popup-maze` | **ปิดป๊อปอัปให้หมด** | คุกกี้แบนเนอร์, แชทบอทปลอมเด้งทักทาย, โฆษณา, ปุ่ม ✕ ปลอมที่เปิดป๊อปอัปใหม่, ปุ่มปิดจริงตัวเล็กสีจาง | ลำดับ action id ที่กด (สูงสุด ~60 รายการ) | server **จำลอง state machine ของป๊อปอัป** จาก seed แล้วรันลำดับ action ถ้าจบที่สถานะ "ปิดครบ" = ถูก (ปุ่มกับดักแค่เปิดป๊อปอัปเพิ่ม ไม่ทำให้ติดตาย) |
| 2 | `reverse-signup` | **สมัครสมาชิกแบบกลับด้าน** | ช่องเรียงสลับ, วันเกิดเป็น ปี→วัน→เดือน และ dropdown เรียงย้อนกลับ, อีเมลแยกเป็น 3 ช่อง, checkbox "ฉันไม่ยอมรับเงื่อนไข" ที่ต้องติ๊ก/ไม่ติ๊กกลับด้าน | ข้อมูลทุกช่องเป็น object | หน้าจอแสดง "ข้อมูลผู้สมัครตัวอย่าง" (ชื่อ, วันเกิด, อีเมลสมมติ) ที่ **สร้างจาก seed** ผู้เล่นต้องกรอกให้ตรง server เทียบกับ persona ที่สร้างจาก seed + ค่า checkbox ที่คาดไว้ |
| 3 | `reverse-captcha` | **พิสูจน์ว่าคุณเป็นมนุษย์** | captcha ล้อเลียน 3 รอบ ตาราง 3×3 คำสั่งกลับด้าน เช่น "เลือกทุกช่องที่ *ไม่ใช่* ผลไม้" และมีกรอบแดงที่ต้องข้าม | ชุดช่องที่เลือกของทั้ง 3 รอบ | server คำนวณชุดคำตอบจาก seed แล้วเทียบ ต้องถูกทั้ง 3 รอบ (3 รอบทำให้เดาไม่ได้: 512³ แบบ) ใช้ไอคอน/อีโมจิ/SVG ที่เราวาดเอง ห้ามใช้รูปมีลิขสิทธิ์ |
| 4 | `password-rules` | **ตั้งรหัสผ่านที่ไม่มีวันถูกใจ** | กฎโผล่ทีละข้อ ขัดแย้งหรือเกินจริง เช่น ต้องมีตัวเลขโรมันที่รวมได้ค่าที่กำหนด, ต้องมีชื่อเมืองหลวงจากรายการที่ seed เลือก, ต้องมีคำที่แสดงเป็นภาพ | สตริงรหัสผ่าน (ความยาวไม่เกิน 100) | validator เป็น pure function ตรวจสตริงกับชุดกฎที่สร้างจาก seed **ทุก seed ต้องมีคำตอบอ้างอิง** (เขียนเทสต์ที่สร้างคำตอบจาก rule set แล้วรัน validator ยืนยัน) |
| 5 | `final-boss` | **ด่านสุดท้าย: ฉันไม่ใช่หุ่นยนต์** | ปุ่มส่งที่หนีเมาส์/สลับตำแหน่ง (หยุดหนีหลังหนีครบ 3 ครั้ง และใช้คีย์บอร์ดกดได้), รหัส 8 ตัวที่ต้องพิมพ์จากขวาไปซ้าย, slider ที่ตัวเลขบนแถบสลับกับค่าจริง, checkbox 3 ช่องที่เงื่อนไขขัดกัน | `{ code, sliderValue, checks }` | server เทียบกับค่าที่คำนวณจาก seed |

กฎเพิ่มเติม:
- id ด่านด้านบนคือค่าจริงใน `src/shared/challenges.ts` (`order` = ลำดับ 1–5)
- ทุก validator เป็น pure function: `validate(seed, challengeId, answer) → boolean` เทสต์ได้โดยไม่ต้องใช้ฐานข้อมูล
- ก่อนลงมือสร้างแต่ละด่าน ให้ทำให้ด่านที่แล้วผ่านเทสต์ (รวมกรณี seed หลายค่า) และ flow เกมทั้งระบบทำงานครบก่อน
- ถ้าผู้ใช้อยากเปลี่ยน/สลับด่าน ให้แก้ตารางนี้ก่อน แล้วค่อยแก้โค้ด

---

## 10. ความปลอดภัยและกัน cheat

- ตรวจ input ทุก event ฝั่ง server (ชื่อ 1–20 ตัวอักษร, PIN เป็นตัวเลข 6 หลัก, `challengeId` มีอยู่จริง) แนะนำใช้ `zod`
- SQL ใช้ prepared statement + parameter binding เท่านั้น
- ห้ามใช้ `dangerouslySetInnerHTML` กับชื่อผู้เล่น
- Rate limit `player:join` และ `player:submit` — **`player:submit` สำคัญเป็นพิเศษ** เพราะตอบผิดไม่โดนหักคะแนน จึงต้องกันการสุ่มเดาคำตอบรัวๆ ด้วย cooldown 1.5 วินาที + rate limit ตามข้อ 7
- ไม่ส่งเฉลย/คำตอบที่ถูกไปให้ client ล่วงหน้า และไม่ส่งคะแนนคนอื่นให้ Player
- ผู้เล่นรีเฟรชหรือ connection หลุดแล้วกลับเข้าเกมได้ด้วย `player:rejoin` คะแนนไม่หายเพราะอยู่ใน SQLite
- Request ของผู้เล่นจากเกมที่ถูกลบแล้วต้องได้ error ชัดเจน (`GAME_NOT_FOUND`) แล้ว client พากลับหน้า Join
- **LAN เท่านั้น**: เปิดพอร์ต 3000 ให้เครือข่ายภายใน ห้าม port-forward/เปิดสู่อินเทอร์เน็ต เพราะรันบน HTTP ไม่มี HTTPS
- **ข้อควรรู้**: บน HTTP รหัสผ่านของ Host และ token ของผู้เล่นวิ่งแบบไม่เข้ารหัสใน LAN คนในเครือข่ายเดียวกันที่ดักแพ็กเก็ตได้อาจเห็น จึงให้ใช้ `HOST_PASSWORD` ที่ไม่ซ้ำกับรหัสที่ใช้ที่อื่น และใช้เครือข่ายที่ไว้ใจได้ (เช่น Wi-Fi ส่วนตัว/hotspot ของตัวเอง ไม่ใช่ Wi-Fi สาธารณะ)
- ไฟล์ DB อยู่ใน Docker volume ที่ไม่ expose ออกนอก container; container รันด้วยผู้ใช้ที่ไม่ใช่ root (`USER node`)
- ห้าม commit `.env`; ห้าม log ค่า secret; ห้าม bake secret ลงใน image (ส่งผ่าน env ตอนรัน)

---

## 11. Docker: การรันและคำสั่งที่ใช้บ่อย

### ไฟล์ที่ต้องมี

`docker-compose.yml` (โครง):

```yaml
services:
  web:
    build: .
    ports:
      - "3000:3000"            # เปิดให้ LAN เข้าได้ (ถ้าให้เฉพาะเครื่องนี้ ใช้ "127.0.0.1:3000:3000")
    environment:
      HOST_PASSWORD: ${HOST_PASSWORD}
      AUTH_SECRET: ${AUTH_SECRET}
      DATABASE_PATH: /data/game.db
      PORT: 3000
      PUBLIC_URL: ${PUBLIC_URL:-http://localhost:3000}
    volumes:
      - gamedata:/data         # ไฟล์ SQLite
    restart: unless-stopped

volumes:
  gamedata:
```

`Dockerfile` (โครง multi-stage — เลือก Node LTS ปัจจุบันที่ Next.js เวอร์ชันที่ใช้รองรับ):

```dockerfile
FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package*.json ./
RUN npm ci
COPY . .
RUN npm run build            # next build + คอมไพล์ server.ts → dist/server.js (เช่นด้วย tsup/esbuild)

FROM node:22-bookworm-slim
WORKDIR /app
ENV NODE_ENV=production
COPY package*.json ./
RUN npm ci --omit=dev
COPY --from=build /app/.next ./.next
COPY --from=build /app/dist ./dist
COPY --from=build /app/public ./public
COPY --from=build /app/src/server/schema.sql ./dist/schema.sql   # ปรับ path ให้ตรงกับที่โค้ดอ่านจริง
# คัดลอก next.config.* และไฟล์ที่ Next ต้องใช้ตอน runtime เพิ่มตามจริง
RUN mkdir -p /data && chown node:node /data
USER node
EXPOSE 3000
CMD ["node", "dist/server.js"]
```

หมายเหตุ:
- ใช้ Debian slim (ไม่ใช่ alpine) เพื่อให้ `better-sqlite3` ใช้ไบนารี prebuilt ได้ราบรื่น ถ้า `npm ci` ต้องคอมไพล์เอง ให้เพิ่ม `python3 make g++` ใน stage `build`/ stage สุดท้ายที่รัน `npm ci`
- ใช้ custom server จึง **ไม่ใช้ `output: 'standalone'`** ของ Next.js
- สร้างโฟลเดอร์ `/data` และ chown ให้ผู้ใช้ `node` ไว้ใน image เพื่อให้ named volume มีสิทธิ์เขียนได้

`docker-compose.dev.yml`: override ให้ `web` ใช้ bind mount ของซอร์สโค้ดและรัน `npm run dev` (hot reload) — **ต้องกัน `node_modules` ของเครื่อง Host ไม่ให้ทับของใน container** (เช่น ใส่ anonymous volume `/app/node_modules`) เพราะ `better-sqlite3` เป็น native module ที่คอมไพล์ตามแพลตฟอร์ม ใช้คู่กับไฟล์หลักด้วย `-f`

### คำสั่ง

```bash
cp .env.example .env                                  # แล้วแก้ค่า
docker compose up --build                             # รันจริง (หน้าจอ log)
docker compose up -d --build                          # รันเบื้องหลัง
docker compose -f docker-compose.yml -f docker-compose.dev.yml up   # โหมด dev + hot reload
docker compose logs -f web                            # ดู log
docker compose cp web:/data/game.db ./game.db         # ดึงไฟล์ DB มาเปิดดูด้วยเครื่องมือ SQLite บนเครื่องเรา (อ่านอย่างเดียว ไม่แก้ไฟล์ตัวจริง)
docker compose down                                   # หยุด (ข้อมูลเกมยังอยู่ใน volume จนกว่า Host เริ่มเกมใหม่)
docker compose down -v                                # หยุด + ลบ volume = ล้างข้อมูลทั้งหมด
npm run test                                          # Vitest
npm run test:e2e                                      # Playwright
npx tsx scripts/simulate-players.ts --pin 123456 --players 50   # จำลองผู้เล่น 50 คน
npm run lint && npm run typecheck
```

### ให้ผู้เล่นเข้าผ่าน LAN

1. หา IP ของเครื่อง Host ในเครือข่าย (เช่น `192.168.1.20`)
2. ตั้ง `PUBLIC_URL=http://192.168.1.20:3000` ใน `.env` แล้ว `docker compose up -d --build` (หน้า Host จะแสดง URL + PIN ให้ผู้เล่น)
3. เปิดพอร์ต 3000 ใน firewall ของเครื่อง Host (ขาเข้า) เฉพาะเครือข่ายส่วนตัว
4. ผู้เล่นต้องอยู่ Wi-Fi/เครือข่ายเดียวกัน (ระวัง Wi-Fi ที่เปิด "AP/client isolation" จะทำให้เข้าเครื่อง Host ไม่ได้)
5. ฝั่ง client ต้องเรียก `io()` แบบไม่ระบุ URL (ใช้ origin เดียวกับหน้าเว็บ) ห้าม hardcode `localhost`

---

## 12. แนวทางเขียนโค้ด

- TypeScript `strict` ห้ามใช้ `any` นอกจากมีเหตุผลและคอมเมนต์กำกับ
- ฟังก์ชันคะแนนและ state machine เป็น pure function ที่เทสต์ง่าย แยกจากการเรียก DB/Socket (ส่วนที่แตะ DB เทสต์ด้วย SQLite แบบ `:memory:` ได้)
- Server Component เป็นค่าเริ่มต้น ใส่ `"use client"` เฉพาะที่ต้องใช้ state/event handler/socket
- socket client สร้างครั้งเดียว (singleton) ตั้ง reconnection ให้ทำงาน และเมื่อ `connect` สำเร็จทุกครั้งให้เรียก `player:rejoin` / `host:watch` เพื่อกู้สถานะ
- อ่านค่า env ผ่านโมดูลเดียว (`src/server/env.ts` ตรวจด้วย `zod`) แล้ว fail เร็วถ้าขาด `HOST_PASSWORD`/`AUTH_SECRET`
- ข้อความ UI ภาษาไทยแยกไว้ในไฟล์ string กลาง
- Commit message: `type: สรุปสั้นๆ` เช่น `feat: add leaderboard update to host room`

---

## 13. สิ่งที่ agent ควรทำ / ไม่ควรทำ

**ควรทำ**
- เริ่มจาก MVP: `docker compose up` ได้ → host login → สร้างเกม → player เข้าห้อง → เริ่มเกม → ด่านจริงจนครบ 5 ด่าน → leaderboard realtime บนหน้า Host (เริ่มจากทำ 1–2 ด่านให้ flow ทั้งระบบทำงานก่อน แล้วค่อยเพิ่มจนครบ 5)
- เขียนเทสต์ให้ logic คะแนน, `resetGame()` (ต้องลบครบจริง), limit 50 คน, เงื่อนไขจบเกม (รวมกรณีหลายคนเข้าเส้นชัยติดกัน), cooldown และ validator ของแต่ละด่าน
- ทดสอบ 50 ผู้เล่นด้วย `scripts/simulate-players.ts` และทดสอบจากมือถือจริงผ่าน LAN อย่างน้อยหนึ่งเครื่อง
- ทดสอบ `docker compose restart web` ระหว่างเกม: ผู้เล่นและ Host ต้อง reconnect + กู้สถานะได้ (ข้อมูลใน volume ต้องยังอยู่)
- ถ้าความต้องการไม่ชัดและตัดสินใจย้อนกลับยาก ให้ถามผู้ใช้สั้นๆ ก่อน

**ไม่ควรทำ**
- ไม่เก็บคะแนนหรือตัดสินผลฝั่ง client
- ไม่เก็บ state เกมในตัวแปรของ Node ไม่ใช้ timer ฝั่ง server ทำ logic เกม
- ไม่ใช้ Redis/Upstash/บริการคลาวด์หรือฐานข้อมูลภายนอก (ผู้ใช้ต้องการ local ล้วน) เว้นแต่ผู้ใช้สั่ง
- ไม่ scale `web` เป็นหลาย instance และไม่ให้หลาย process เขียนไฟล์ DB เดียวกัน
- ไม่ต่อสตริง SQL จากข้อมูลผู้ใช้
- ไม่ commit หรือใส่ไฟล์ `*.db*` / `.env` ลง repo หรือ image
- ไม่ตั้ง `secure` cookie เป็น true (รันบน HTTP ใน LAN)
- ไม่เปิดเกมสู่อินเทอร์เน็ต/port-forward
- ไม่ใช้ `output: 'standalone'` ของ Next.js (ขัดกับ custom server)
- ไม่แสดงคะแนน/อันดับของคนอื่นให้ Player
- ไม่ใช้ CSS framework อื่นนอกจาก CSS Modules
- ไม่เพิ่มระบบ user/สมัครสมาชิก/ประวัติเกม เว้นแต่ผู้ใช้ขอ

---

## 14. Roadmap

1. **Spike**: `server.ts` (Next + Socket.IO) + SQLite ใน Docker (`better-sqlite3` build ผ่านใน image) + หน้า host/player ขั้นต่ำ ยืนยันว่าผู้เล่นจากมือถือใน LAN เข้า `http://<IP>:3000` แล้วต่อ socket ได้ และ Host login ติด (ตรวจ cookie)
2. **MVP**: host login + สร้างเกม/PIN + lobby (limit 50) + ด่านแรก 1–2 ด่านเพื่อพิสูจน์ flow + leaderboard realtime บนหน้า Host + `resetGame()`
3. rejoin/reconnect (รวมกรณี `web` restart), เงื่อนไขจบเกม (5 คนแรก finished) + Host กดจบเอง, หน้าสรุปอันดับบนหน้า Host, cooldown กันกดรัว
4. ทำให้ครบ **5 ด่าน** (จำนวนด่านตายตัว) และปรับความยากให้ไล่ระดับ
5. ทดสอบโหลด 50 ผู้เล่นด้วยสคริปต์จำลอง
6. เสียง/แอนิเมชัน, projector mode สำหรับหน้า Host, QR code ของ `PUBLIC_URL` บนหน้า Host

---

## 15. คำถามที่ยังเปิดอยู่

- ไม่มีคำถามค้างอยู่ ณ ตอนนี้ ขอบเขตคือเล่นใน LAN เท่านั้น ถ้าอนาคตต้องการให้คนนอก LAN เล่นด้วย ให้ถามผู้ใช้ก่อนและต้องเพิ่ม HTTPS (เช่น ผ่าน tunnel) พร้อมทบทวนเรื่อง cookie `secure` ในข้อ 8 และความเสี่ยงในข้อ 10
