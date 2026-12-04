<div align="center">

<img src="frontend/public/logo.svg" alt="SpotMyStuff Logo" width="76" height="76" />

# SpotMyStuff

**A Full-Stack University Lost & Found, Interactive Campus Map & Student Marketplace Platform**

Built with an authentic **Facebook + Instagram** social experience, real-time **Socket.IO** chat & browser push notifications, and **PostgreSQL 18** Advanced Database (ADBMS) architecture.

<p>
  <img src="https://img.shields.io/badge/React-19-61DAFB?style=for-the-badge&logo=react&logoColor=000" alt="React 19" />
  <img src="https://img.shields.io/badge/TypeScript-5-3178C6?style=for-the-badge&logo=typescript&logoColor=fff" alt="TypeScript" />
  <img src="https://img.shields.io/badge/NestJS-11-E0234E?style=for-the-badge&logo=nestjs&logoColor=fff" alt="NestJS 11" />
  <img src="https://img.shields.io/badge/PostgreSQL-18-4169E1?style=for-the-badge&logo=postgresql&logoColor=fff" alt="PostgreSQL 18" />
  <img src="https://img.shields.io/badge/Socket.IO-Realtime-010101?style=for-the-badge&logo=socketdotio&logoColor=fff" alt="Socket.IO" />
  <img src="https://img.shields.io/badge/Leaflet-Campus_Map-199900?style=for-the-badge&logo=leaflet&logoColor=fff" alt="Leaflet" />
</p>

<p>
  <a href="https://github.com/ShahjahanVighio/lostandfoundportal/releases">
    <img src="https://img.shields.io/github/v/release/ShahjahanVighio/lostandfoundportal?include_prereleases&style=flat-square&label=Releases&color=0866FF" alt="GitHub Releases" />
  </a>
  <a href="https://github.com/users/ShahjahanVighio/packages?repo_name=lostandfoundportal">
    <img src="https://img.shields.io/badge/GitHub-Packages-24292F?style=flat-square&logo=github" alt="GitHub Packages" />
  </a>
</p>

<p>
  <a href="#screenshots">Screenshots</a> •
  <a href="#key-features">Key Features</a> •
  <a href="#system-architecture">Architecture</a> •
  <a href="#tech-stack">Tech Stack</a> •
  <a href="#advanced-database-adbms-design">ADBMS Design</a> •
  <a href="#getting-started">Getting Started</a> •
  <a href="https://github.com/ShahjahanVighio/lostandfoundportal/releases">Releases</a> •
  <a href="https://github.com/users/ShahjahanVighio/packages?repo_name=lostandfoundportal">Packages</a>
</p>

</div>

---

## Screenshots

<p align="center">
  <img src="docs/screenshots/feed.png" alt="SpotMyStuff Social Feed" width="100%" />
  <br />
  <em>3-Column Facebook/Instagram Social Feed with Urgent Lost Stories Strip &amp; Live Campus Leaderboard</em>
</p>

<table>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/marketplace.png" alt="Campus Marketplace" width="100%" />
      <br />
      <strong>Campus Marketplace (Buy &amp; Sell)</strong>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/messages.png" alt="Instagram DM Inbox" width="100%" />
      <br />
      <strong>Real-Time DM Inbox (Voice, Files &amp; Typing)</strong>
    </td>
  </tr>
  <tr>
    <td width="50%" align="center">
      <img src="docs/screenshots/profile.png" alt="User Profile" width="100%" />
      <br />
      <strong>Instagram-Style Profile &amp; Activity Grid</strong>
    </td>
    <td width="50%" align="center">
      <img src="docs/screenshots/login.png" alt="Login Page" width="100%" />
      <br />
      <strong>University Auth (<code>@shu.edu.pk</code>)</strong>
    </td>
  </tr>
</table>

---

## Key Features

<table>
  <tr>
    <td width="50%" valign="top">
      <h3>Lost &amp; Found Social Feed</h3>
      <ul>
        <li><strong>3-Column Social Feed:</strong> Left navigation rail, center composer &amp; full-bleed media posts, right Marketplace picks &amp; Top Campus Helpers leaderboard.</li>
        <li><strong>Urgent Lost Stories Strip:</strong> Instagram-style gradient rings for active urgent lost items with instant quick-view modal.</li>
        <li><strong>Smart Matching &amp; OTP Claims:</strong> Automated similarity matching, claim verification via OTP, and pickup slot scheduling.</li>
        <li><strong>One-Click Save &amp; Watchlist:</strong> Bookmark posts directly from the feed or subscribe to keyword/location alerts.</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Campus Marketplace (Buy &amp; Sell)</h3>
      <ul>
        <li><strong>Dual Listing Modes:</strong> Post <em>For Sale</em> items (price, negotiability, condition) or <em>Want to Buy</em> requests with target budgets.</li>
        <li><strong>Photo-First Grid &amp; Filters:</strong> Filter by type, category, status (<code>available</code>, <code>reserved</code>, <code>sold</code>, <code>fulfilled</code>), and PKR price range.</li>
        <li><strong>Make Offer in Chat:</strong> Send formatted price offers directly into DM conversations with one click.</li>
        <li><strong>Campus Trust Ratings:</strong> 1–5 star buyer/seller reviews displayed on listings and public profiles.</li>
      </ul>
    </td>
  </tr>
  <tr>
    <td width="50%" valign="top">
      <h3>Real-Time Chat &amp; Push Notifications</h3>
      <ul>
        <li><strong>Socket.IO WebSocket Gateway:</strong> JWT-authenticated connections joined to private <code>user:&lt;id&gt;</code> rooms.</li>
        <li><strong>Rich Instagram DM Experience:</strong> Send text, images (with lightbox), files, and browser-recorded <strong>voice notes</strong>, plus reactions, replies, unsend, and read receipts.</li>
        <li><strong>Live Presence &amp; Typing:</strong> Green online status dots (<code>presence:update</code>) and real-time <code>Typing...</code> indicators.</li>
        <li><strong>In-App + Browser Push:</strong> Instant toast alerts and background Web Push notifications via Service Worker (<code>/sw.js</code>).</li>
      </ul>
    </td>
    <td width="50%" valign="top">
      <h3>Campus Map, Profiles &amp; Admin</h3>
      <ul>
        <li><strong>Interactive Leaflet Map:</strong> Visualizes reports across 11 campus zones (Library, FBS, Sports Complex, Masjid, Ground, Parking, etc.) with radius geo-filtering.</li>
        <li><strong>Public Profiles (<code>/user/:id</code>):</strong> View badges, resolved counts, ratings, posts, and listings for any campus member.</li>
        <li><strong>Instagram-Style Modals:</strong> Stacked confirmation dialogs replacing native browser alerts on delete, unsend, and logout.</li>
        <li><strong>Admin &amp; KDD Analytics:</strong> Manage users/roles, approve claims, audit logs, restore trash, and run Star-Schema ETL.</li>
      </ul>
    </td>
  </tr>
</table>

---

## System Architecture

```mermaid
flowchart LR
  subgraph Client["Frontend (React 19 + TypeScript + Vite)"]
    UI["Feed / Marketplace / DM Inbox / Map"]
    SC["SocketContext + Service Worker (/sw.js)"]
  end

  subgraph Server["Backend (NestJS 11)"]
    API["REST Controllers + JWT & RBAC Guards"]
    WS["RealtimeGateway (Socket.IO)"]
    ETL["DbBootstrapService & KDD ETL"]
  end

  subgraph DB["PostgreSQL 18"]
    OLTP["OLTP Tables (Users, Lost, Found, Marketplace, Chat)"]
    PART["Range-Partitioned activity_logs + Audit Triggers"]
    DW["Star Schema DW (dw_dim_*, dw_fact_reports) + Materialized Views"]
  end

  UI -->|Axios + JWT| API
  SC <-->|WebSocket + Auth Token| WS
  API --> OLTP
  API --> WS
  OLTP -->|Triggers| PART
  ETL -->|Stored Procedure| DW
```

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite (`React.lazy` code-splitting), React Router v7 |
| **Styling & Icons** | Bootstrap 5, Custom Facebook/Instagram CSS Tokens (Light & Dark Mode), `lucide-react`, `Inter` & `Grand Hotel` fonts |
| **Maps** | Leaflet, React-Leaflet |
| **Real-Time & Media** | `socket.io-client`, Service Worker (`/sw.js`), Web Notifications API, MediaRecorder API |
| **Backend** | NestJS 11, TypeScript, `@nestjs/websockets`, `@nestjs/platform-socket.io`, Passport JWT, `bcrypt`, Multer |
| **Database** | PostgreSQL 18, TypeORM (`pg`), Raw SQL ADBMS Bootstrap |

---

## Advanced Database (ADBMS) Design

Implemented directly in [`backend/src/database/db-bootstrap.service.ts`](backend/src/database/db-bootstrap.service.ts) and [`backend/src/comments/comments.service.ts`](backend/src/comments/comments.service.ts):

| ADBMS Concept | Implementation in SpotMyStuff |
| :--- | :--- |
| **Three-Schema Architecture** | External SQL views `v_public_lost_items`, `v_public_found_items`, and `v_admin_claim_overview` abstracting base tables. |
| **Database-Level RBAC** | PostgreSQL roles `spotmystuff_student` and `spotmystuff_admin` with least-privilege `SELECT` grants on views. |
| **Range Table Partitioning** | `activity_logs` partitioned `BY RANGE ("createdAt")` with monthly partitions (`activity_logs_2026_12`, `activity_logs_2027_01`, `activity_logs_default`). |
| **PL/pgSQL Audit Triggers** | Trigger function `log_table_audit()` bound to `lost_item`, `found_item`, `claims`, and `users` (`AFTER INSERT OR UPDATE OR DELETE`). |
| **Materialized Views** | `mv_campus_analytics` with unique index `idx_mv_campus_analytics_id` for fast dashboard summary queries. |
| **KDD Star-Schema DW** | `dw_dim_category`, `dw_dim_location`, `dw_dim_date`, and `dw_fact_reports` populated via stored procedure ETL. |
| **Recursive CTEs** | `WITH RECURSIVE` query in `CommentsService.findByItem()` to load nested comment/reply threads with depth. |
| **Constraints & Partial Indexes** | `CHECK` constraints (`chk_comments_item_type_v2`, `chk_found_status`, `chk_conversations_distinct_users`) and `idx_claims_unique_pending`. |

---

## Project Structure

```text
University_lost_and_found_application/
├── backend/
│   └── src/
│       ├── auth/           # JWT signup (@shu.edu.pk), login, profile & badges
│       ├── lost/           # Lost items CRUD, matching, geo-queries
│       ├── found/          # Found items CRUD, leaderboard
│       ├── marketplace/    # Buy & Sell listings, filters, 1-5 star ratings, public profiles
│       ├── messages/       # Conversations, file/voice attachments, reactions, replies
│       ├── comments/       # Threaded comments & replies (Recursive CTE)
│       ├── notifications/  # Persistent notifications + real-time dispatch
│       ├── realtime/       # Socket.IO gateway (chat, notifications, typing, presence)
│       ├── database/       # ADBMS bootstrap (partitions, triggers, views, DW) & seed-demo.cjs
│       └── admin/          # Admin moderation, trash restore/purge, KDD ETL
├── frontend/
│   ├── public/             # logo.svg, favicon.svg, sw.js (Push Service Worker)
│   └── src/
│       ├── context/        # AuthContext, SocketContext, ThemeContext, ToastContext, ConfirmContext
│       ├── components/     # Navbar, CampusMap, Comments, UserAvatar, EditItemModal
│       └── pages/          # Home, Marketplace, MarketplaceDetails, Messages, Profile, PublicProfile, AdminDashboard
└── docs/
    └── screenshots/        # Live application screenshots
```

---

## Getting Started

### 1. Clone & Install
```bash
git clone https://github.com/ShahjahanVighio/lostandfoundportal.git
cd lostandfoundportal

cd backend && npm install
cd ../frontend && npm install
```

### 2. Configure `backend/.env`
```env
DB_HOST=localhost
DB_PORT=5432
DB_USERNAME=postgres
DB_PASSWORD=your_postgres_password
DB_NAME=lost_and_found
JWT_SECRET=your_super_secret_key
```

### 3. Run Backend & Frontend
```bash
# Terminal 1 — Backend (http://localhost:3000)
cd backend
npm run start:dev

# Terminal 2 — Frontend (http://localhost:5173)
cd frontend
npm run dev
```

<details>
<summary><strong>Seed Demo Data &amp; Test Accounts</strong></summary>

Run the idempotent seeder to populate realistic Lost &amp; Found posts, Marketplace listings, comments, DM conversations, and ratings:

```bash
node backend/src/database/seed-demo.cjs
```

| Name | Email | Password |
| :--- | :--- | :--- |
| Ayesha Khan | `ayesha.khan@shu.edu.pk` | `Password123!` |
| Bilal Ahmed | `bilal.ahmed@shu.edu.pk` | `Password123!` |
| Zainab Fatima | `zainab.fatima@shu.edu.pk` | `Password123!` |
| Hamza Raza | `hamza.raza@shu.edu.pk` | `Password123!` |

</details>

---

## Releases & Packages

- **Releases:** [GitHub Releases](https://github.com/ShahjahanVighio/lostandfoundportal/releases)
- **Packages:** [GitHub Packages](https://github.com/users/ShahjahanVighio/packages?repo_name=lostandfoundportal)
