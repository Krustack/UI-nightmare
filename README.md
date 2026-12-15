# UI Nightmare Challenge

เกมปาร์ตี้สอน UX/UI สำหรับเล่นในวง LAN ผู้เล่นเข้าร่วมด้วย PIN เล่นด่านตามลำดับ และเห็นเฉพาะคะแนนของตัวเอง ส่วน host ดูอันดับสดผ่านแดชบอร์ด ด่านออกแบบตามแนว anti-pattern ของ User Inyerface แต่ต้องผ่านได้จริงและยุติธรรม

## Stack

- Next.js (App Router) + custom Node server (`server.ts`) พร้อม Socket.IO บนพอร์ตเดียวกัน
- SQLite (`better-sqlite3`) เก็บใน Docker volume
- Host auth: JWT ใน HttpOnly cookie (`secure: false` เพราะใช้ HTTP ใน LAN)
- Runtime ใน Docker ใช้ Node 22 (`node:22-bookworm-slim`, multi-stage build)

## ด่าน

| ลำดับ | id | ชื่อ |
| --- | --- | --- |
| 1 | `popup-maze` | Close Every Popup |
| 2 | `reverse-signup` | Reverse Signup |
| 3 | `reverse-captcha` | Reverse Captcha |
| 4 | `password-rules` | Impossible Password |
| 5 | `final-boss` | Final Boss |

เซิร์ฟเวอร์เป็นผู้ตัดสินคะแนนเพียงฝ่ายเดียว (validator ใน `src/server/validators/`) และ puzzle สุ่มแบบ deterministic จาก seed ของแต่ละเกม

## รันด้วย Docker (แนะนำ)

ต้องมี Docker Desktop (หรือ Docker Engine + Compose)

```powershell
docker compose up -d --build
```

เปิด http://localhost:3000

คำสั่งที่ใช้บ่อย:

```powershell
docker compose ps                 # ดูสถานะ
docker compose logs -f web        # ดู log
docker compose down               # หยุดและลบ container (ข้อมูลใน volume ยังอยู่)
docker compose down -v            # หยุดและลบข้อมูลเกมทั้งหมดด้วย
```

หลังแก้โค้ด ให้รัน `docker compose up -d --build` อีกครั้ง

### Environment variables

ตั้งค่าผ่าน environment ของ shell หรือไฟล์ `.env` ข้าง `docker-compose.yml` (ถ้าไม่ตั้งจะใช้ค่าเริ่มต้น)

| ตัวแปร | ค่าเริ่มต้นใน compose | คำอธิบาย |
| --- | --- | --- |
| `HOST_PASSWORD` | `lan-host-2026-change-me` | รหัสผ่าน host อย่างน้อย 8 ตัวอักษร |
| `AUTH_SECRET` | ค่าตัวอย่างใน compose | ความลับสำหรับเซ็น JWT อย่างน้อย 32 ตัวอักษร |
| `DATABASE_PATH` | `/data/game.db` | ที่เก็บ SQLite ใน container (mount ที่ volume `gamedata`) |
| `PORT` | `3000` | พอร์ตของแอพ |
| `PUBLIC_URL` | `http://localhost:3000` | URL ที่ใช้สร้างลิงก์ join |

ก่อนใช้งานจริง ควรเปลี่ยน `HOST_PASSWORD` และ `AUTH_SECRET` ตัวอย่าง PowerShell:

```powershell
$env:HOST_PASSWORD = "รหัสผ่านของคุณ"
$env:AUTH_SECRET = "สตริงสุ่มยาวอย่างน้อย 32 ตัวอักษร"
$env:PUBLIC_URL = "http://192.168.1.50:3000"
docker compose up -d --build
```

ตั้ง `PUBLIC_URL` เป็น IP ของเครื่อง host ในวง LAN เพื่อให้ผู้เล่นเครื่องอื่นเข้าลิงก์ join ได้ และอาจต้องเปิดพอร์ต 3000 ใน Windows Firewall

## หน้าต่างๆ

| เส้นทาง | ผู้ใช้ | หน้าที่ |
| --- | --- | --- |
| `/` | ทุกคน | หน้าแรก |
| `/join` | ผู้เล่น | กรอก PIN และชื่อเพื่อเข้าร่วม |
| `/play` | ผู้เล่น | เล่นด่าน |
| `/host/login` | host | เข้าสู่ระบบด้วย `HOST_PASSWORD` |
| `/host/game` | host | ควบคุมเกมและดูอันดับสด |

## โหมดพัฒนา (hot reload ใน Docker)

```powershell
docker compose -f docker-compose.yml -f docker-compose.dev.yml up --build
```

ไฟล์ dev จะ mount โค้ดทั้งโฟลเดอร์เข้า `/app` และรัน `npm run dev` (`tsx watch server.ts`)

## รันนอก Docker

ต้องใช้ Node 20 ขึ้นไป (`better-sqlite3` ถูกตรึงที่ 11.x ให้เข้ากับ Node 20)

```powershell
npm ci
$env:HOST_PASSWORD = "lan-host-2026-change-me"
$env:AUTH_SECRET = "1c2f7c4a9b6e0d3f5a8c1e4b7d9f2a6c"
$env:DATABASE_PATH = "./game.db"
npm run dev
```

## สคริปต์

| คำสั่ง | หน้าที่ |
| --- | --- |
| `npm run dev` | รันเซิร์ฟเวอร์โหมดพัฒนา |
| `npm run build` | build Next.js และรวม `server.ts` เป็น `dist/server.js` ด้วย tsup |
| `npm start` | รัน `dist/server.js` |
| `npm run lint` | ESLint |
| `npm run typecheck` | ตรวจ TypeScript |
| `npm test` | Vitest (unit test ของ validator) |
| `npm run test:e2e` | Playwright |
| `npm run simulate:players` | จำลองผู้เล่นหลายคน |

ลำดับตรวจก่อน deploy:

```powershell
npm run lint; npm run typecheck; npm run test
docker compose up -d --build
```

## โครงสร้างโปรเจกต์

```
server.ts               custom server (Next.js + Socket.IO)
src/app/                หน้าเว็บ (App Router) และ API host login
src/challenges/         component ของแต่ละด่าน
src/server/             db, env, game, scoring, socket handlers, validators
src/shared/             รายการด่าน, puzzle spec, events ที่ใช้ร่วมกัน
tests/                  unit test และ e2e
```
