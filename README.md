# SpotMyStuff — University Lost & Found, Campus Map & Marketplace

**SpotMyStuff** is a full-stack campus community platform built for university students (`@shu.edu.pk`) to report and recover lost belongings, browse an interactive campus map, buy and sell items in a campus marketplace, and communicate in real time via Socket.IO direct messaging and browser push notifications.

Designed with an authentic **Facebook + Instagram** social experience (Inter typography, light/dark themes, full-bleed media posts, Urgent Lost Stories strip, and a full-height DM inbox), the backend pairs **NestJS 11** and **TypeORM** with **PostgreSQL 18** advanced database (ADBMS) features including table partitioning, audit triggers, materialized views, recursive CTEs, and a KDD star-schema data warehouse.

---

## Screenshots

### Social Feed & Urgent Lost Stories
![Campus Feed](docs/screenshots/feed.png)

### Campus Marketplace (Buy & Sell)
![Campus Marketplace](docs/screenshots/marketplace.png)

### Real-Time Direct Messages (Instagram DM Layout)
![Direct Messages](docs/screenshots/messages.png)

### User Profile & Activity Grid
![User Profile](docs/screenshots/profile.png)

### Authentication
![Login Page](docs/screenshots/login.png)

---

## Complete Functionality

### 1. Lost & Found Social Feed
- **3-Column Social Feed**: Facebook-style left navigation rail, center composer + post feed, and right rail featuring **Campus Marketplace** picks and the **Top Campus Helpers** leaderboard.
- **Urgent Lost Stories Strip**: Horizontal scrollable ring bar highlighting open high-priority lost items with a quick-view Story modal.
- **Multi-Image Reporting & Editing**: Post Lost or Found items with up to 4 photos, category tags, urgency flag, and campus coordinates (`POST /lost`, `POST /found`).
- **One-Click Bookmarks & Watchlist Alerts**: Save items directly from feed cards (`POST /bookmarks/toggle`) or subscribe to keyword/category/location watchlist alerts (`/watchlist`).
- **Smart Matching & Claims**: Automatic similarity matching between lost and found items, claim submission with OTP verification, and pickup slot scheduling.

### 2. Interactive Campus Map & Geo-Zone Filtering
- **Leaflet Campus Map (`CampusMap.tsx`)**: Plots Lost and Found reports across university zones (`Library`, `Cafeteria`, `CS Block`, `FBS`, `Sports Complex`, `Masjid`, `Ground`, `Hostel`, `Parking`, `Main Gate`, `Admin Block`).
- **Radius Geo-Filtering**: Filter feed items within a configurable meter radius around any campus landmark (`lat`, `lng`, `radiusMeters`).

### 3. Campus Marketplace (Buy & Sell)
- **Dual Listing Types**: Post **For Sale (`sell`)** items with price, negotiability, and condition (`new`, `like_new`, `good`, `fair`), or post **Want to Buy (`buy`)** requests with target budgets.
- **Photo-First Grid & Filters**: Filter by listing type, category, status (`available`, `reserved`, `sold`, `fulfilled`), PKR price range, and keyword search (`GET /marketplace`).
- **Make Offer & Trust Ratings**: Buyers can send a structured price offer directly into DM chat and leave 1–5 star campus trust ratings (`POST /marketplace/:id/rate`) on completed listings.

### 4. Real-Time Socket.IO Chat, Comments & Push Notifications
- **WebSocket Gateway (`RealtimeGateway`)**: Authenticates Socket.IO connections via JWT handshake (`auth: { token }`) and joins each user to a private `user:<id>` room.
- **Instagram-Style Direct Messaging (`Messages.tsx`)**:
  - Text messages, image attachments with lightbox, file attachments, and browser-recorded **voice notes** (`MediaRecorder` `.webm`).
  - Message **reactions**, **replies**, **unsend** (with confirmation modal), **read receipts**, live **online presence** dots (`presence:update`), and real-time **typing indicators** (`chat:typing` / `chat:stop_typing`).
- **In-App + Browser Push Notifications**: Instant toast notifications via `SocketContext` plus background Web Push notifications via Service Worker (`/sw.js` + `Notification` API).
- **Threaded Comments & Replies (`Comments.tsx`)**: Real-time nested comments and replies on Lost, Found, and Marketplace listings (`comment:update`).

### 5. Public Profiles, Confirmation Modals & Admin Panel
- **Public User Profiles (`/user/:id`)**: View any student's badges, resolved count, marketplace star rating, active reports, and listings, or start a DM directly.
- **Instagram-Style Confirmation Modals (`ConfirmContext`)**: Clean stacked action dialogs replacing native browser `window.confirm` prompts across delete, unsend, role change, status update, and logout actions.
- **Admin Dashboard (`/admin`)**: Manage users & roles, approve/reject claims, inspect audit logs, restore/purge soft-deleted trash items, and trigger KDD Star-Schema ETL refreshes.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite (with `React.lazy` route code-splitting), React Router v7 |
| **UI & Styling** | Bootstrap 5, Custom Facebook/Instagram CSS Design Tokens (Light & Dark Mode), `lucide-react`, Google Fonts (`Inter`, `Grand Hotel`) |
| **Maps** | Leaflet & React-Leaflet |
| **Real-Time & Push** | `socket.io-client`, Service Worker (`/sw.js`), Web Notifications API, MediaRecorder API |
| **Backend** | NestJS 11, TypeScript, `@nestjs/websockets`, `@nestjs/platform-socket.io`, Multer (uploads) |
| **Auth & Security** | JWT (`@nestjs/jwt`, Passport), `bcrypt` password hashing, `@shu.edu.pk` domain validation, RBAC Guards |
| **Database** | PostgreSQL 18, TypeORM (`pg`), Raw SQL ADBMS Bootstrap (`DbBootstrapService`) |

---

## Database & Advanced Database (ADBMS) Architecture

The database layer in [`backend/src/database/db-bootstrap.service.ts`](backend/src/database/db-bootstrap.service.ts) and [`backend/src/comments/comments.service.ts`](backend/src/comments/comments.service.ts) implements core and advanced relational database concepts:

1. **Three-Schema Architecture & External Views**:
   - Exposes role-scoped views `v_public_lost_items`, `v_public_found_items`, and `v_admin_claim_overview` so students and admins query abstracted projections rather than raw internal columns.
2. **PostgreSQL Database-Level RBAC**:
   - Provisions database roles `spotmystuff_student` and `spotmystuff_admin` with least-privilege `SELECT` grants on public vs. administrative views.
3. **Range Table Partitioning**:
   - `activity_logs` is defined with `PARTITION BY RANGE ("createdAt")` and monthly child partitions (`activity_logs_2026_12`, `activity_logs_2027_01`, `activity_logs_default`) for scalable log retention and fast time-range scans.
4. **PL/pgSQL Audit Triggers**:
   - Trigger function `log_table_audit()` attached via `trg_audit_lost_item`, `trg_audit_found_item`, `trg_audit_claims`, and `trg_audit_users` (`AFTER INSERT OR UPDATE OR DELETE`) to capture automated row-level audit trails.
5. **Materialized Views**:
   - `mv_campus_analytics` (indexed by `idx_mv_campus_analytics_id`) pre-computes campus-wide lost, found, and resolution counts for fast dashboard reads.
6. **KDD Star-Schema Data Warehouse & ETL**:
   - Dimension tables `dw_dim_category`, `dw_dim_location`, `dw_dim_date` and fact table `dw_fact_reports` populated by an ETL stored procedure for analytical reporting.
7. **Recursive CTEs (`WITH RECURSIVE`)**:
   - `CommentsService.findByItem()` uses a PostgreSQL recursive Common Table Expression to fetch arbitrarily nested comment/reply threads with computed `depth`.
8. **Integrity Constraints & Partial Unique Indexes**:
   - `CHECK` constraints (`chk_comments_item_type_v2`, `chk_found_status`, `chk_claims_item_type`, `chk_conversations_distinct_users`) and unique partial indexes (`idx_claims_unique_pending WHERE status = 'pending'`) enforce business rules at the storage engine level.

---

## Setup & Running Locally

### 1. Clone & Install Dependencies
```bash
git clone https://github.com/ShahjahanVighio/lostandfoundportal.git
cd lostandfoundportal

cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure Environment (`backend/.env`)
Create `backend/.env` with your PostgreSQL and JWT settings:
```env
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=lost_and_found
JWT_SECRET=your_super_secret_key
```

### 3. Start Backend & Seed Demo Data
```bash
# Terminal 1: Start NestJS backend (port 3000)
cd backend
npm run start:dev

# Optional: Seed realistic demo users, lost/found posts, marketplace listings, comments & messages
node src/database/seed-demo.cjs
```
Demo student accounts created by `seed-demo.cjs` use password `Password123!` (e.g., `ayesha.khan@shu.edu.pk`, `bilal.ahmed@shu.edu.pk`).

### 4. Start Frontend
```bash
# Terminal 2: Start Vite frontend (port 5173)
cd frontend
npm run dev
```
Open **http://localhost:5173** in your browser.
