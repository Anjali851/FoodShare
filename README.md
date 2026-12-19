# FoodShare — Surplus Food Sharing Portal

FoodShare is a MERN-stack application that connects restaurants with NGOs to help redistribute surplus food. Restaurants publish available food, NGOs browse and request it, and administrators manage partner accounts.



## Problem Statement

Restaurants may have surplus food that is still suitable for consumption, while NGOs need a simple way to discover and collect food donations. FoodShare provides a shared platform to coordinate food listings and requests between them.

## Objectives

- Help restaurants publish and manage surplus-food listings.
- Allow NGOs to browse listings and request required quantities.
- Let restaurants approve or reject incoming requests.
- Prevent requests and approvals from exceeding available quantities.
- Give administrators tools to manage Restaurant and NGO accounts.

## Features

### Authentication and access control

- Passwords are hashed with `bcrypt`; login checks email, password, role (`restaurant`, `NGO`, `admin`), and active status before issuing a signed JWT.
- Protected routes verify the `Authorization: Bearer <token>` header via `requireAuth`, with `requireRole` and restaurant ownership checks (`backend/src/middleware/auth.js`).
- The login page displays a Hyderabad food showcase.

### Restaurant

- Create food listings with details, quantity, pickup address, and pickup window.
- Optionally set an expiry date and upload a food photo.
- View, edit, delete, and add quantity to own listings.
- Review NGO requests and approve or reject them.
- Approval checks available quantity and uses a conditional database update to prevent concurrent over-allocation.
- Listings become collected when available quantity reaches zero and expire after their deadline.

### NGO

- Browse available food listings.
- Search by title and filter by category or listing status.
- Request a quantity from an available listing.
- Track pending, approved, and rejected requests.
- Cancel own pending requests.
- Client-side and server-side validation prevent invalid or excessive requests.

### Admin

- View dashboard statistics.
- Create Restaurant and NGO accounts.
- View partner accounts and activate or suspend them.
- View and delete food listings.

### Food photo uploads

- Restaurants can capture or pick a photo (`JPEG`, `PNG`, `WebP`, up to 5 MB) with live preview before posting.
- `multer` (`backend/src/middleware/upload.js`) validates uploads, stores files in `backend/uploads/` (or Cloudinary when configured), and saves `imageUrl` in MongoDB.

## Technology Stack

| Area | Technologies |
|---|---|
| Frontend | React 19, Vite, Axios, Tailwind CSS v4 |
| Backend | Node.js, Express 5, bcrypt, jsonwebtoken, Multer |
| Database | MongoDB, Mongoose |
| Image storage | Local uploads, optional Cloudinary |
| Testing and quality | Node.js `node:test`, Oxlint |

## Application Architecture

```mermaid
flowchart LR
  UI["React Frontend (Vite :5173)"] -->|"Axios + Bearer JWT (/api, /uploads)"| API["Express API (:5000)"]
  API -->|"requireAuth / requireRole"| Routes["Routes: auth, users, foodItems"]
  Routes -->|"Mongoose ODM"| DB[("MongoDB (foodshare)")]
  Routes -->|"multer (JPEG/PNG/WebP <= 5MB)"| Img["backend/uploads or Cloudinary"]
```

- `backend/src/`: `index.js` (startup & DB connection), `app.js` (Express, CORS, `/api/health`, `/uploads`), `models/` (`User.js`, `FoodItem.js`), `routes/` (`auth.js`, `users.js`, `foodItems.js`), `middleware/` (`auth.js`, `upload.js`, `errorHandler.js`), `seed.js`.
- `frontend/src/`: `App.jsx` (session verification & role routing), `services/api.js` (Axios + JWT interceptor), `components/` (`Navbar.jsx`, `FoodCard.jsx`), `pages/` (`LoginPage.jsx`, `FoodBoardPage.jsx`, `AdminPage.jsx`).

## Setup and Run

**Requirements:** Node.js 20+, npm, and a running MongoDB instance.

1. Clone the repository and enter the project folder:

   ```bash
   git clone https://github.com/Anjali851/FoodShare
   cd FoodShare
   ```

2. Install dependencies:

   ```bash
   npm run install:all
   ```

3. Create `backend/.env` from the example file.

   Windows PowerShell:

   ```powershell
   Copy-Item backend/.env.example backend/.env
   ```

   macOS / Linux:

   ```bash
   cp backend/.env.example backend/.env
   ```

4. Configure the environment values in `backend/.env`:

   ```env
   PORT=5000
   NODE_ENV=development
   CLIENT_URL=http://localhost:5173
   MONGO_URI=mongodb://127.0.0.1:27017/foodshare
   JWT_SECRET=replace_with_a_long_random_secret
   JWT_EXPIRES_IN=7d
   ```

   Keep real secrets in `.env` and do not commit them to GitHub. `JWT_SECRET` signs auth tokens; optional `CLOUDINARY_*` variables (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) are only needed if using Cloudinary instead of local `/uploads/`.

5. Seed demo data and start the application:

   ```bash
   npm run seed
   npm run dev
   ```

Open `http://localhost:5173` in your browser. The backend runs at `http://localhost:5000`.

## Demo Accounts

The seed script creates these local demo accounts. Password for all accounts: `test123456`.

| Role | Email |
|---|---|
| Restaurant | `restaurant@test.com` |
| NGO | `ngo@test.com` |
| NGO | `ngo2@test.com` |
| Admin | `admin@test.com` |

These credentials are for local demonstration only.

## API Overview

| Method | Route | Access |
|---|---|---|
| `GET` | `/api/health` | Public (API & MongoDB health) |
| `POST` | `/api/auth/login` | Public (issues JWT) |
| `GET` | `/api/auth/me` | Authenticated user |
| `GET` / `POST` / `PUT` / `PATCH` / `DELETE` | `/api/users` | Admin only |
| `GET` | `/api/food-items` | Public (supports `status`, `category`, `search`) |
| `POST` | `/api/food-items` | Restaurant only (multipart or JSON) |
| `PATCH` | `/api/food-items/:id` | Owning Restaurant |
| `PATCH` | `/api/food-items/:id/quantity` | Owning Restaurant |
| `DELETE` | `/api/food-items/:id` | Admin or Owning Restaurant |
| `POST` | `/api/food-items/:id/request` | NGO only |
| `DELETE` | `/api/food-items/:id/requests/:requestId` | Owning NGO (pending requests) |
| `PATCH` | `/api/food-items/:id/requests/:requestId` | Owning Restaurant (approve/reject) |

## Testing

Run the following commands from the project root:

```bash
npm test
npm run lint
npm run build
```

**Latest results reported for the current project version:**

| Check | Result |
|---|---|
| `npm test` | 12 tests passed |
| `npm run lint` | 0 errors and 0 warnings |
| `npm run build` | Passed |

The backend tests use in-memory Mongoose model stubs so the test suite can run without modifying a live MongoDB database. Persistence and database operations were verified separately against local MongoDB.

## Screenshots

### Login Page (Hyderabad Food Showcase)
![FoodShare login page](screenshots/login.png)

### Mobile Login Page
![FoodShare mobile login page](screenshots/mobile_login.png)

### Restaurant Dashboard (Add Listing with Photo & Expiry)
![Restaurant dashboard](screenshots/restaurant_dashboard.png)

### Restaurant Listings (Edit, Delete & Add Quantity)
![Restaurant listings](screenshots/restaurant_dashboard2.png)

### NGO Dashboard (Search & Filters)
![NGO dashboard](screenshots/ngo_dashboard.png)

### NGO Request Status (Approved & Rejected)
![NGO request status](screenshots/ngo_dashboard2.png)

### NGO Pending Request Cancellation Confirmation
![NGO cancel request confirmation](screenshots/ngo_cancel_request.png)

### Admin Dashboard (Available Food Items & Requests)
![Admin dashboard food items](screenshots/admin_dashboard.png)

### Admin Dashboard (Restaurants & Add Restaurant Form)
![Admin dashboard restaurants](screenshots/admin_dashboard2.png)

### Admin Dashboard (NGOs & Add NGO Form)
![Admin dashboard NGOs](screenshots/admin_dashboard3.png)

## Code0 Usage and AI-Assisted Development

The **Code0 VS Code extension** was used to support application development and code review.

| Activity | Request made to Code0 | Guidance received |
|---|---|---|
| **1. Project architecture** | “Review the project structure and suggest a maintainable separation between Express routes, Mongoose models, middleware, React pages, components, and API services.” | Identified the relevant project boundaries and suggested a structured organization for the frontend and backend. |
| **2. Authentication planning** | “Check the authentication flow and identify missing JWT verification or protected-route requirements.” | Reviewed JWT authentication needs and highlighted the importance of server-side authentication and role checks. |
| **3. Role and ownership checks** | “Review the Admin, Restaurant, and NGO workflows and identify missing authorization or ownership restrictions.” | Helped identify role checks and ownership restrictions for listings and food requests. |
| **4. Quantity and request handling** | “Review quantity validation, request statuses, approval/rejection, cancellation, and possible quantity allocation issues.” | Suggested validation and request-status safeguards and identified the need to avoid over-allocation. |
| **5. Documentation and scope** | “Help organize the README and application scope, including setup, features, screenshots, limitations, and photo-upload planning.” | Assisted with README structure, MVP scope, and documentation planning. |

Code0's suggestions were reviewed against the final project code. The implementation and test results were verified independently.

## Known Limitations

- JWTs are stored in browser `localStorage`, not `HttpOnly` cookies. Refresh-token rotation and a server-side token blocklist are not implemented.
- The backend provides a development fallback JWT secret. Production deployment must configure a strong `JWT_SECRET` in `backend/.env`.
- Public food-listing responses currently expose embedded NGO request details. Sensitive request fields should be filtered or restricted before exposing this API publicly.
- Only Admins can create partner accounts; public registration and password reset are not available.
- There are no email or real-time notifications for request updates.
- Pickup addresses are stored as text; maps and distance-based sorting are not implemented.
- Tests use in-memory model stubs rather than a live MongoDB test database.
- Food listings do not yet support pagination.

## Future Improvements

- Add secure `HttpOnly` cookie-based authentication and a refresh-token strategy.
- Add partner self-registration and password reset.
- Add email or real-time notifications.
- Add maps, geolocation, and distance-based discovery.
- Add pagination and MongoDB integration tests.


