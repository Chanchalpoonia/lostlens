# LostLens – Smart Lost & Found Matching Platform

LostLens is an AI-powered, location-aware mobile application (React Native / Expo) and Node.js/Express backend designed to replace fragmented campus lost-and-found channels (WhatsApp groups, notice boards, security desks) with a centralized, intelligent matching ecosystem.

---

## Project Structure

- `backend/` — Node.js + Express REST API, JSON-persisted store, weighted AI matching & reverse-matching engine, masked chat, verification/handover workflow, gamification, and admin analytics.
- `mobile/` — React Native (Expo) TypeScript mobile application with screens for Auth, Home Feed, Lost/Found Reporting (Camera/Gallery + GPS), AI Match Breakdown, Interactive Campus Map, Masked Chat & Verification, Rewards/Leaderboard, and Admin Dashboard.

---

## Core Features Implemented (A–K)

### A. User Authentication
- Student and faculty/staff registration (`POST /api/auth/register`) restricted to verified college/university email domains (`@college.edu`, `@university.edu`, `@ac.in`, etc.).
- Email verification (`POST /api/auth/verify-email`), `scrypt` password hashing, HMAC-SHA256 token login (`POST /api/auth/login`), and user profiles (`GET /api/auth/me`).

### B. Lost Item Reporting
- Camera or gallery photo upload (`expo-image-picker`), item title, description, category, color, brand, distinguishing features, timestamp, and GPS or campus landmark tagging (`POST /api/reports`).

### C. Found Item Reporting
- Upload found item images, category, description, location, and time, plus **`privateDetails`** (hidden from public/lost-owner API responses) used later for ownership verification.

### D. AI-Powered Intelligent Matching (Core USP)
Implemented in `backend/src/matching/matchingEngine.js` using a weighted multi-signal model:
$$\text{Overall Score} = 0.35 \cdot S_{\text{image}} + 0.35 \cdot S_{\text{text}} + 0.15 \cdot S_{\text{location}} + 0.15 \cdot S_{\text{time}}$$

1. **Image Similarity (`35%`)**: Extracts a 16-dimensional normalized visual embedding from uploaded image bytes/visual attributes and computes cosine similarity.
2. **Text Similarity (`35%`)**: Normalizes text, expands semantic synonyms (e.g., `black` ↔ `dark`, `wallet` ↔ `purse`, `canteen` ↔ `cafeteria`), and computes weighted cosine similarity across title, description, color, brand, and category.
3. **Location Similarity (`15%`)**: Uses Haversine distance decay ($\exp(-d / 250\text{m})$) plus campus zone matching.
4. **Time Similarity (`15%`)**: Exponential decay over the time gap between lost and found timestamps.

#### Illustrative Example: Black Leather Wallet vs. Dark Leather Wallet
- **Lost Report**: *"Black Leather Wallet"* near **College Canteen**, 6 hours ago.
- **Found Report**: *"Dark Leather Wallet"* near **College Canteen**, 4 hours ago.
- **Sample Breakdown**:
  - Image Similarity (35%): ~95%
  - Text Similarity (35%): ~92%
  - Location Similarity (15%): ~99% (same campus zone, <20m apart)
  - Time Similarity (15%): ~96% (2-hour gap)
  - **Overall Match Confidence**: **~95%**
- **Important Disclaimer**: Every match explicitly states: *"Similarity score only — not guaranteed ownership. Complete verification before handover."*

### E. Reverse Matching
Whenever a **new Lost report** is submitted, `findMatchesForReport()` automatically scans all active **previously submitted Found reports** (and vice versa), flagging `isReverseMatch: true` and notifying both users immediately.

### F. Smart Notifications
Automatic notifications (`GET /api/notifications`) for potential matches, reverse matches, new masked chat messages, ownership verification requests/answers, and report status changes.

### G. Interactive Campus Map
`CampusMapScreen.tsx` + `GET /api/map/reports` plots lost zones (with privacy-preserving area indicator) and found items across campus landmarks with type filtering.

### H. In-App Communication
Masked chat (`GET/POST /api/chats/:matchId/messages`) identifies participants only as `Owner` or `Finder`, protecting personal phone numbers and emails.

### I. Ownership Verification & Secure Handover
1. Finder sets a verification question based on `privateDetails`.
2. Owner submits an answer (`POST /api/matches/:id/verify-answer`).
3. Owner receives a 6-digit `handoverCode` and shares it in person; Finder confirms it (`POST /api/matches/:id/confirm-handover`) to mark the item `recovered`.

### J. Rewards & Gamification
Finders earn **+50 Good Samaritan points** per confirmed handover, unlock digital badges (`First Return`, `Sharp Eye`, `Good Samaritan`, `Campus Hero`), and appear on the Campus Leaderboard (`GET /api/leaderboard`).

### K. Admin Dashboard
Campus staff/admins (`GET /api/admin/overview`) can monitor recovery rates, inspect top lost categories and campus hotspot locations, moderate suspicious listings (`flag`/`restore`/`close`), and resolve ownership disputes.

---

## Running Locally

### 1. Start the Backend API
```bash
cd backend
npm install
npm start
```
The API runs on `http://localhost:4000` with pre-seeded demo accounts:
- **Student (Owner)**: `aarav.sharma@college.edu` / `password123`
- **Student (Finder)**: `priya.nair@college.edu` / `password123`
- **Campus Admin**: `rohan.verma@college.edu` / `admin123`

### 2. Run Backend Tests
```bash
cd backend
npm test
```

### 3. Start the Mobile App (Expo)
```bash
cd mobile
npm install
npx expo start
```
