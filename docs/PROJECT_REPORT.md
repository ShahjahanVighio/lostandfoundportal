# Project Report: SpotMyStuff — University Lost & Found, Campus Map & Student Marketplace Portal

**Repository:** [https://github.com/ShahjahanVighio/lostandfoundportal](https://github.com/ShahjahanVighio/lostandfoundportal)  
**Releases:** [GitHub Releases](https://github.com/ShahjahanVighio/lostandfoundportal/releases)  
**Packages:** [GitHub Packages](https://github.com/users/ShahjahanVighio/packages?repo_name=lostandfoundportal)  

---

## 1. Abstract / Executive Summary

**SpotMyStuff** is a full-stack, real-time university community platform engineered to solve the everyday problem of misplaced belongings on campus while also providing a safe, student-verified **Buy & Sell Marketplace**. Access is scoped to verified university email addresses (`@shu.edu.pk`), ensuring campus-only trust.

The application combines a **Facebook + Instagram-inspired social interface** (React 19, TypeScript, Vite, Bootstrap 5, `lucide-react`) with a modular **NestJS 11** backend, **Socket.IO** real-time WebSocket communication, **Service Worker Web Push notifications**, **Leaflet** interactive campus mapping, and **PostgreSQL 18** incorporating **Advanced Database Management System (ADBMS)** concepts such as range partitioning, PL/pgSQL audit triggers, materialized views, recursive CTEs, database-level RBAC roles, and a KDD star-schema data warehouse.

---

## 2. Problem Statement & Objectives

### 2.1 Problem Statement
University students frequently lose valuable items (ID cards, laptops, AirPods, calculators, wallets, keys) across large campuses. Existing informal methods—such as WhatsApp groups or physical notice boards—suffer from:
- Unstructured posts that get buried quickly in chat history.
- No spatial context (exact campus building or zone where an item was lost or found).
- Lack of secure ownership verification when claiming found items.
- No real-time alert mechanism for matching lost and found reports or direct negotiation.
- No dedicated, trusted campus-only platform for students to buy and sell textbooks, electronics, or hostel supplies.

### 2.2 Project Objectives
1. **Centralized Lost & Found Portal:** Structured reporting with multi-image uploads, categories, urgency flags, and status tracking (`lost`, `found`, `resolved`).
2. **Spatial Campus Discovery:** Interactive Leaflet campus map with 11 mapped campus zones and radius-based geo-filtering.
3. **Real-Time Communication:** Socket.IO WebSocket gateway supporting direct messaging (text, images, files, voice notes), live typing indicators, online presence, and both in-app + browser push notifications.
4. **Campus Marketplace:** Dual-sided **For Sale** and **Want to Buy** listings with PKR price filtering, in-chat **Make Offer**, and 1–5 star trader trust ratings.
5. **Enterprise-Grade Database Design:** Practical implementation of ADBMS concepts (Three-Schema Architecture, RBAC roles, Partitioning, Triggers, Materialized Views, Recursive CTEs, and Star-Schema Data Warehousing).

---

## 3. System Architecture

SpotMyStuff follows a **3-tier modular client-server architecture** augmented with an **event-driven WebSocket layer** and an **analytical Data Warehouse layer**:

```mermaid
flowchart LR
  subgraph Client["Presentation Tier (React 19 + TypeScript + Vite)"]
    UI["Social Feed / Marketplace / Campus Map / DM Inbox / Admin"]
    CTX["Auth, Theme, Toast, Confirm & Socket Contexts"]
    SW["Service Worker (/sw.js) & Web Notifications"]
  end

  subgraph Server["Application Tier (NestJS 11)"]
    REST["REST Controllers + JWT & RBAC Guards"]
    GW["RealtimeGateway (Socket.IO)"]
    ADBMS["DbBootstrapService & KDD ETL"]
  end

  subgraph Data["Data Tier (PostgreSQL 18)"]
    OLTP["OLTP Entities (Users, Lost, Found, Marketplace, Chat, Comments)"]
    PART["Range-Partitioned activity_logs + Audit Triggers"]
    DW["Star Schema DW (dw_dim_*, dw_fact_reports) + Materialized Views"]
  end

  UI --> CTX
  CTX -->|Axios + JWT| REST
  CTX <-->|WebSocket + JWT Handshake| GW
  GW --> SW
  REST --> OLTP
  REST --> GW
  OLTP -->|AFTER INSERT/UPDATE/DELETE Triggers| PART
  ADBMS -->|ETL Stored Procedure| DW
```

### Architectural Patterns Used
- **Modular Monolith (NestJS):** Domain-isolated modules (`AuthModule`, `LostModule`, `FoundModule`, `MarketplaceModule`, `ClaimsModule`, `CommentsModule`, `MessagesModule`, `NotificationsModule`, `BookmarksModule`, `WatchlistModule`, `PickupSlotsModule`, `FlagsModule`, `AdminModule`, `DatabaseModule`, `RealtimeModule`).
- **Context Provider Pattern (React):** Global state separated cleanly into `ThemeProvider`, `ToastProvider`, `ConfirmProvider`, `AuthProvider`, and `SocketProvider`.
- **Route-Level Code Splitting:** `React.lazy` and `Suspense` in `App.tsx` split secondary pages (`AdminDashboard`, `Messages`, `Marketplace`, `MarketplaceDetails`, `PublicProfile`, `ItemDetails`, `Profile`) into on-demand JS chunks.

---

## 4. Technology Stack

| Category | Technology | Purpose |
| :--- | :--- | :--- |
| **Frontend Framework** | React 19, TypeScript, Vite | Component UI, static type safety, fast HMR & code-split production bundles |
| **Routing** | React Router v7 | Protected routes, role-gated `/admin` route, dynamic `/user/:id`, `/marketplace/:id`, `/:type/:id` |
| **UI & Styling** | Bootstrap 5, Custom CSS Variables, `lucide-react` | Responsive grid, Facebook/Instagram light & dark themes, crisp SVG icons |
| **Typography** | Google Fonts (`Inter`, `Grand Hotel`) | Clean social UI typography and classic wordmark styling |
| **Mapping** | Leaflet, React-Leaflet | Interactive campus map with custom markers and geo-zone overlays |
| **Real-Time Client** | `socket.io-client`, Service Worker API, Notifications API, `MediaRecorder` API | WebSocket events, background push notifications, and browser voice-note recording |
| **Backend Framework** | NestJS 11, TypeScript | Dependency injection, Guards, Interceptors, Pipes, and WebSocket Gateway |
| **Real-Time Server** | `@nestjs/websockets`, `@nestjs/platform-socket.io`, `socket.io` | Authenticated `user:<id>` rooms, chat events, typing, and presence tracking |
| **Security & Uploads** | Passport JWT, `bcrypt`, Multer | Token authentication, password hashing, and multi-file/voice upload handling |
| **Database** | PostgreSQL 18, TypeORM (`pg`) | Relational OLTP persistence + raw SQL ADBMS features |
| **DevOps & CI/CD** | Docker, GitHub Actions, GHCR | Containerized builds, automated GitHub Packages & GitHub Releases (`v*` tags) |

---

## 5. Complete Functional Modules

### 5.1 Authentication & Role-Based Access Control (RBAC)
- **Domain Restriction:** Signup enforces `@shu.edu.pk` email validation on both frontend and backend (`AuthService.signup`).
- **JWT Authentication:** Login issues a signed JWT (`access_token`) stored in `localStorage` and attached via Axios interceptors (`Authorization: Bearer <token>`).
- **Roles:** Supports `user` and `admin` roles enforced by `JwtAuthGuard` and `RolesGuard`.

### 5.2 Lost & Found Social Feed & Stories
- **3-Column Feed (`Home.tsx`):**
  - *Left Rail:* User shortcut, feed filters (`All`, `Lost`, `Found`, `Campus Map`, `Marketplace`), and quick-create links.
  - *Center Feed:* Facebook-style composer box, **Urgent Lost on Campus** Instagram-style Stories strip with quick-view modal, filter pills (`All`, `Lost`, `Found`, `Open`, `Resolved`), collapsible advanced filter panel, and full-bleed media post cards.
  - *Right Rail:* Live **Campus Marketplace** picks and **Top Campus Helpers** leaderboard (`/found/leaderboard`).
- **Reporting (`PostLost.tsx`, `PostFound.tsx`):** Supports up to 4 images, category selection, urgency flag, campus location, and coordinates.

### 5.3 Interactive Campus Map & Geo-Filtering
- Maps 11 campus landmarks (`Library`, `Cafeteria`, `CS Block`, `FBS`, `Sports Complex`, `Masjid`, `Ground`, `Hostel`, `Parking`, `Main Gate`, `Admin Block`).
- Supports radius-based geo-queries (`lat`, `lng`, `radiusMeters`) to find lost/found items near a specific campus zone.

### 5.4 Claims, OTP Verification, Pickup Slots & Smart Matching
- **Smart Matching:** Automatically surfaces potential matches between lost and found items.
- **Claims & OTP:** Users can submit claims on found items; admins/owners verify handovers with OTP codes and schedule pickup slots (`PickupSlotsModule`) at campus security desks.
- **Bookmarks & Watchlist Alerts:** One-click bookmarking directly from feed cards (`POST /bookmarks/toggle`) and keyword/category/location watchlist subscriptions (`WatchlistModule`).

### 5.5 Campus Marketplace (Buy & Sell)
- **Dual Listing Types:** Users can post **For Sale (`sell`)** items (price, negotiability, condition: `new`, `like_new`, `good`, `fair`) or **Want to Buy (`buy`)** requests with target budgets.
- **Photo-First Grid (`Marketplace.tsx`):** Left filter sidebar (search, PKR min/max price, status, listing type, categories) paired with a `1:1` square photo grid.
- **In-Chat Offers & Trust Ratings (`MarketplaceDetails.tsx`):**
  - **Make Offer** modal sends a formatted price offer directly into a DM conversation with the seller/buyer.
  - **1–5 Star Rating System (`MarketplaceRating`):** Buyers/sellers can rate completed (`sold`/`fulfilled`) transactions, updating the user's average trust score.

### 5.6 Real-Time Direct Messaging & Push Notifications
- **Instagram DM Inbox (`Messages.tsx`):**
  - Full-height split view with mobile back-navigation.
  - Supports text, image attachments (with lightbox), file downloads, and browser-recorded `.webm` **voice notes**.
  - Supports emoji **reactions**, **replies**, **unsend** (with confirmation modal), and **Seen** read receipts.
- **Live Presence & Typing (`RealtimeGateway` + `SocketContext`):**
  - Tracks active sockets in `onlineUsers` (`Map<number, Set<string>>`) and broadcasts `presence:update` so green online dots appear on active users.
  - Relays `chat:typing` and `chat:stop_typing` events for live `"Typing..."` indicators.
- **Notifications (In-App + Browser Push):**
  - `notification:new` triggers instant in-app toasts (`ToastContext`), updates the navbar notification bell, and dispatches native browser push notifications via `/sw.js` when permission is granted.

### 5.7 Threaded Comments & Public Profiles
- **Comments (`Comments.tsx`):** Supports nested replies, real-time `comment:update` refreshes over Socket.IO, and automatic notifications to post owners and parent comment authors across `lost`, `found`, and `marketplace` items.
- **Public Profiles (`/user/:id` — `PublicProfile.tsx`):** Displays a student's campus helper badges, resolved item count, marketplace star rating, active reports, listings, and a direct **Message** button.

### 5.8 Admin Dashboard & Confirmation Modals
- **Admin Panel (`AdminDashboard.tsx`):** Manage users and roles, approve/reject claims, inspect audit logs, restore or permanently purge soft-deleted items from trash, and execute KDD Star-Schema ETL jobs.
- **Confirmation Modals (`ConfirmContext.tsx`):** Replaces all native `window.confirm()` dialogs with an Instagram-style stacked action modal across delete, unsend, role change, status update, and logout flows.

---

## 6. Database & Advanced Database (ADBMS) Design

The relational and analytical database layer is bootstrapped automatically by [`DbBootstrapService`](file:///d:/Studies/University/7th%20Semester/Spotmystuff/University_lost_and_found_application/backend/src/database/db-bootstrap.service.ts) alongside TypeORM entities.

### 6.1 Core OLTP Entities
- `users`, `lost_item`, `found_item`, `item_images`, `marketplace_items`, `marketplace_ratings`, `comments`, `claims`, `pickup_slots`, `conversations`, `direct_messages`, `notifications`, `bookmarks`, `watchlist_alerts`, `flags`, `archived_items`, `audit_logs`.

### 6.2 Advanced Database Concepts Implemented
1. **Three-Schema Architecture (External Views):**
   - `v_public_lost_items`, `v_public_found_items`, and `v_admin_claim_overview` expose controlled projections while hiding sensitive internal columns.
2. **Database-Level Role-Based Access Control (RBAC):**
   - Creates PostgreSQL roles `spotmystuff_student` and `spotmystuff_admin` and grants least-privilege `SELECT` permissions on the respective views.
3. **Range Table Partitioning:**
   - `activity_logs` is partitioned `BY RANGE ("createdAt")` into monthly partitions (`activity_logs_2026_12`, `activity_logs_2027_01`, `activity_logs_default`) for scalable log management and partition pruning.
4. **PL/pgSQL Audit Triggers:**
   - Function `log_table_audit()` is bound via `AFTER INSERT OR UPDATE OR DELETE` triggers (`trg_audit_lost_item`, `trg_audit_found_item`, `trg_audit_claims`, `trg_audit_users`) to automatically record data mutations.
5. **Materialized Views:**
   - `mv_campus_analytics` (with unique index `idx_mv_campus_analytics_id`) caches aggregated lost, found, and resolved counts for fast analytics reads.
6. **KDD Star-Schema Data Warehouse & ETL:**
   - Dimension tables `dw_dim_category`, `dw_dim_location`, `dw_dim_date` and fact table `dw_fact_reports` are populated via stored-procedure ETL triggered from the Admin Dashboard.
7. **Recursive Common Table Expressions (CTEs):**
   - `CommentsService.findByItem()` executes a `WITH RECURSIVE` SQL query to assemble hierarchical comment/reply trees with computed nesting `depth`.
8. **Storage-Level Integrity Constraints & Partial Indexes:**
   - `CHECK` constraints (`chk_comments_item_type_v2`, `chk_found_status`, `chk_claims_item_type`, `chk_conversations_distinct_users`) and unique partial indexes (`idx_claims_unique_pending WHERE status = 'pending'`) enforce business invariants directly inside PostgreSQL.

---

## 7. Security & Privacy

- **Password Hashing:** All user passwords are salted and hashed using `bcrypt` before persistence.
- **JWT Verification on HTTP & WebSockets:** Both REST endpoints (`JwtAuthGuard`) and Socket.IO connections (`RealtimeGateway.handleConnection`) verify signed JWT tokens before granting access.
- **Institutional Access Control:** Registration is restricted to `@shu.edu.pk` email addresses.
- **Ownership & Admin Checks:** Mutations (editing, deleting, status updates, unsending messages, purging trash) verify resource ownership or `admin` role on the backend.
- **Environment Isolation:** Secrets (`DB_PASSWORD`, `JWT_SECRET`) are stored in `backend/.env` and excluded from version control.

---

## 8. Testing, Verification & CI/CD

### 8.1 Build & End-to-End Verification
- **Backend Build:** `nest build` verified with `0` TypeScript errors.
- **Frontend Build:** `tsc -b && vite build` verified with `0` errors and route-level code-split chunks.
- **Automated E2E Verification Scripts (executed against live `http://localhost:3000`):**
  - *Socket.IO E2E:* Verified unauthenticated socket rejection, authenticated `user:<id>` connection, real-time `chat:event`, `notification:new`, and `comment:update` delivery.
  - *Marketplace E2E:* Verified `sell` and `buy` creation, `GET /marketplace` filtering, comments + nested replies with real-time Socket.IO events, DM chat initiation, and status update to `sold`.
  - *Upgrades E2E:* Verified `presence:update` online user IDs, `chat:typing` / `chat:stop_typing` relay, 5-star `POST /marketplace/:id/rate`, and `GET /marketplace/user/:userId/public` stats.

### 8.2 Containerization & GitHub Actions CI/CD
- **Dockerfiles:** Multi-stage production builds in `backend/Dockerfile` (Node 22 Alpine) and `frontend/Dockerfile` (Node 22 Alpine + Nginx SPA server).
- **GitHub Actions (`.github/workflows/release-and-packages.yml`):** On every `v*` tag push (e.g., `v1.0.0`), builds backend & frontend, publishes Docker images to **GitHub Container Registry (`ghcr.io` / GitHub Packages)**, and generates a **GitHub Release** with release notes.

---

## 9. Conclusion & Future Scope

**SpotMyStuff** demonstrates how modern real-time web engineering (NestJS, React, Socket.IO, Web Push) and advanced relational database engineering (PostgreSQL partitioning, triggers, materialized views, recursive CTEs, and star-schema warehousing) can be unified into a practical, user-friendly university platform.

### Potential Future Enhancements
1. **AI Image Similarity Search:** Use vector embeddings (`pgvector`) to visually match uploaded lost and found item photos.
2. **Email / SMS OTP Fallback:** Send email notifications via university SMTP for offline users.
3. **Mobile App Wrapper:** Package the responsive PWA using Capacitor for native Android/iOS distribution.
