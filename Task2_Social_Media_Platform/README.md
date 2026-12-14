# SocialConnect — CodeAlpha Social Media Platform

A modern, responsive, full-stack mini social media platform built for **CodeAlpha Full Stack Development Internship — Task 2**.

**Repository:** [`thaheer786/codealpha_tasks`](https://github.com/thaheer786/codealpha_tasks) (`Task2_Social_Media_Platform`)

---

## Table of Contents

1. [Project Overview](#project-overview)
2. [Problem Statement](#problem-statement)
3. [Features](#features)
4. [Technology Stack](#technology-stack)
5. [System Architecture](#system-architecture)
6. [Database Schema](#database-schema)
7. [Folder Structure](#folder-structure)
8. [API Documentation](#api-documentation)
9. [Installation & Local Setup](#installation--local-setup)
10. [Environment Variables](#environment-variables)
11. [Database Seed & Demo Login](#database-seed--demo-login)
12. [Testing Instructions](#testing-instructions)
13. [Deployment Guide (Render, MongoDB Atlas, Cloudinary)](#deployment-guide)
14. [Screenshots](#screenshots)
15. [Future Enhancements](#future-enhancements)

---

## Project Overview

**SocialConnect** is a production-styled micro-blogging and visual social networking web application inspired by Instagram and Threads. Built with **vanilla HTML5, CSS3, and ES6+ JavaScript** on the frontend and a **modular Node.js / Express.js + MongoDB (Mongoose)** REST backend, it delivers secure session management, dynamic social feeds, media uploads, real-time-style in-app notifications, private bookmarks, and responsive light/dark themes across desktop, tablet, and mobile viewports.

## Problem Statement

Modern social platforms require cohesive integration between clean, accessible user interfaces and secure, relationship-driven backend data models. SocialConnect solves this by implementing:
- Strict resource ownership and authentication boundaries via HTTP-only JWT cookies and CSRF protection.
- Relational engagement tracking in MongoDB (follows, likes, comments, bookmarks, notifications) using compound unique indexes to prevent duplicate interactions.
- A responsive three-column desktop shell that adapts cleanly into a mobile-first experience with bottom navigation and floating actions.

## Features

- **Authentication & Security:** Registration with unique email/username validation and password strength feedback, login via email or username, HTTP-only JWT cookies, double-submit CSRF token validation, bcrypt password hashing, Helmet security headers, rate limiting, and XSS sanitization.
- **User Profiles:** Cover banner, profile avatar upload, bio, location, website link, joined date, dynamic post/follower/following counts, interactive followers/following modals, and owner-only profile editing.
- **Posts & Media Uploads:** Create, edit, and delete posts with text, `#hashtags`, and image uploads (Cloudinary in production or local disk storage in development) with live image previews and magic-byte file verification.
- **Dynamic Feeds & Explore:** Chronological Home Feed (posts from self and followed users), Explore feed with Popular/Recent sorting, debounced user & post search, and trending hashtag filters with skeleton loading and infinite scroll.
- **Likes & Comments:** Like/unlike posts without page reloads, view who liked a post, and add/edit/delete comments dynamically with length validation.
- **Follow System:** Follow/unfollow users, prevent self-follow or duplicate follows, and browse suggested users.
- **Notifications & Bookmarks:** Unread notification badges and page for likes, comments, and follows (excluding self-interactions) with mark-read controls, plus private post bookmarks.
- **Light & Dark Mode:** Persistent theme switching with CSS custom properties.

## Technology Stack

- **Frontend:** HTML5, CSS3, Vanilla JavaScript (ES6+ Modules), Lucide Icons, Fetch API
- **Backend:** Node.js, Express.js, Multer, Express Validator, Helmet, Express Rate Limit, CORS
- **Database:** MongoDB Atlas, Mongoose ODM
- **Authentication & Media:** JSON Web Tokens (HTTP-only cookies), `bcryptjs`, Cloudinary SDK (with local disk fallback)
- **Testing:** Node.js built-in Test Runner (`node --test`), Supertest, `mongodb-memory-server`

## System Architecture

```text
+------------------------------------------------------------------+
|                  Browser Client (Vanilla ES6+)                   |
|  HTML5 Pages  |  CSS3 Design System  |  Fetch API + CSRF Header  |
+----------------------------------+-------------------------------+
                                   | HTTPS / HTTP (Cookies)
                                   v
+------------------------------------------------------------------+
|               Express.js Server (backend/server.js)              |
|  Helmet + CORS + Rate Limiter + Cookie Parser + CSRF Middleware  |
|  Routes -> Validators -> Controllers -> Services -> Models       |
+-------------------+------------------------------+---------------+
                    |                              |
                    v                              v
      +---------------------------+    +-----------------------+
      |   MongoDB Atlas / Local   |    | Cloudinary / /uploads |
      |   (7 Mongoose Models)     |    |   (Image Storage)     |
      +---------------------------+    +-----------------------+
```

## Database Schema

| Collection | Key Fields | Indexes & Integrity |
|---|---|---|
| `users` | `fullName`, `username`, `email`, `password`, `bio`, `profilePicture`, `coverImage`, `location`, `website`, timestamps | Unique `username`, unique `email`, text search index |
| `posts` | `authorId` (ref User), `content`, `image`, `hashtags[]`, timestamps | `{ createdAt: -1 }`, `{ authorId: 1, createdAt: -1 }`, `{ hashtags: 1 }` |
| `comments` | `postId` (ref Post), `userId` (ref User), `content`, timestamps | `{ postId: 1, createdAt: 1 }` |
| `likes` | `postId` (ref Post), `userId` (ref User), `createdAt` | Compound unique `{ postId: 1, userId: 1 }` |
| `followers` | `followerId` (ref User), `followingId` (ref User), `createdAt` | Compound unique `{ followerId: 1, followingId: 1 }` |
| `notifications` | `recipientId`, `senderId`, `type` (`like`/`comment`/`follow`), `postId`, `isRead`, `createdAt` | `{ recipientId: 1, isRead: 1, createdAt: -1 }` |
| `bookmarks` | `userId` (ref User), `postId` (ref Post), `createdAt` | Compound unique `{ userId: 1, postId: 1 }` |

## Folder Structure

```text
Task2_Social_Media_Platform/
├── frontend/
│   ├── index.html
│   ├── login.html
│   ├── register.html
│   ├── profile.html
│   ├── explore.html
│   ├── notifications.html
│   ├── bookmarks.html
│   ├── settings.html
│   ├── css/
│   │   ├── style.css
│   │   ├── responsive.css
│   │   └── auth.css
│   ├── js/
│   │   ├── api.js
│   │   ├── auth.js
│   │   ├── feed.js
│   │   ├── profile.js
│   │   ├── posts.js
│   │   ├── comments.js
│   │   ├── notifications.js
│   │   └── theme.js
│   └── assets/
├── backend/
│   ├── config/
│   ├── controllers/
│   ├── models/
│   ├── routes/
│   ├── middleware/
│   ├── services/
│   ├── utils/
│   ├── scripts/
│   ├── tests/
│   ├── uploads/
│   ├── app.js
│   ├── server.js
│   ├── package.json
│   └── .env.example
├── .env.example
└── README.md
```

## API Documentation

### Authentication (`/api/auth`)
- `POST /api/auth/register` — Register a new user and issue HTTP-only JWT cookie.
- `POST /api/auth/login` — Authenticate via email or username and password.
- `POST /api/auth/logout` — Clear authentication and CSRF cookies.
- `GET /api/auth/me` — Get current authenticated user profile.

### Users (`/api/users`)
- `GET /api/users/search?q=&page=&limit=` — Search users by name or username.
- `GET /api/users/suggestions?limit=` — Get suggested users to follow.
- `GET /api/users/:username` — Fetch public user profile and counts.
- `PATCH /api/users/profile` — Update authenticated user's profile and upload avatar/cover.
- `GET /api/users/:id/followers` — List user's followers.
- `GET /api/users/:id/following` — List accounts user follows.
- `POST /api/users/:id/follow` — Follow a user.
- `DELETE /api/users/:id/follow` — Unfollow a user.

### Posts, Likes & Comments (`/api/posts`, `/api/comments`)
- `POST /api/posts` — Create a post (text and/or image).
- `GET /api/posts/feed` — Get chronological feed of self + followed users.
- `GET /api/posts/explore` — Discover public posts (`q`, `hashtag`, `sort=recent|popular`).
- `GET /api/posts/trending-hashtags` — Retrieve top trending hashtags.
- `GET /api/posts/user/:userId` — List posts created by a specific user.
- `GET /api/posts/:id` — Fetch a single post.
- `PATCH /api/posts/:id` — Edit own post.
- `DELETE /api/posts/:id` — Delete own post and cascade-clean engagement records.
- `POST /api/posts/:id/like` / `DELETE /api/posts/:id/like` / `GET /api/posts/:id/likes`
- `POST /api/posts/:id/comments` / `GET /api/posts/:id/comments`
- `PATCH /api/comments/:id` / `DELETE /api/comments/:id`

### Notifications & Bookmarks
- `GET /api/notifications` — List notifications and unread count.
- `PATCH /api/notifications/read-all` — Mark all notifications as read.
- `PATCH /api/notifications/:id/read` — Mark a single notification as read.
- `GET /api/bookmarks` — List private saved posts.
- `POST /api/posts/:id/bookmark` / `DELETE /api/posts/:id/bookmark`

## Installation & Local Setup

1. Clone the repository:
   ```bash
   git clone https://github.com/thaheer786/codealpha_tasks.git
   cd codealpha_tasks/Task2_Social_Media_Platform/backend
   ```
2. Install backend dependencies:
   ```bash
   npm install
   ```
3. Create `backend/.env` from `.env.example`:
   ```bash
   cp .env.example .env
   ```
4. Update `MONGODB_URI` with your MongoDB Atlas connection string (or set `USE_IN_MEMORY_DB=true` for an ephemeral local preview without MongoDB installed) and set a strong `JWT_SECRET`.
5. Start the application:
   ```bash
   npm start
   ```
6. Open `http://localhost:5000` in your browser.

## Environment Variables

| Variable | Description | Example |
|---|---|---|
| `PORT` | Express HTTP port | `5000` |
| `NODE_ENV` | Runtime environment (`development` / `production`) | `development` |
| `MONGODB_URI` | MongoDB Atlas connection URI | `mongodb+srv://...` |
| `USE_IN_MEMORY_DB` | Optional local-only fallback when `true` | `false` |
| `JWT_SECRET` | Cryptographic secret for signing JWTs | `32+ char random string` |
| `JWT_EXPIRES_IN` | JWT cookie expiration | `7d` |
| `CLIENT_URL` | Allowed origin(s) for CORS/CSRF checks | `http://localhost:5000` |
| `CLOUDINARY_CLOUD_NAME` | Optional Cloudinary cloud name | `your-cloud-name` |
| `CLOUDINARY_API_KEY` | Optional Cloudinary API key | `your-api-key` |
| `CLOUDINARY_API_SECRET` | Optional Cloudinary API secret | `your-api-secret` |

## Database Seed & Demo Login

Populate MongoDB with **10 sample users, 20 posts, comments, likes, follower relationships, bookmarks, and notifications**:

```bash
cd backend
npm run seed
```

**Development-only Demo Credentials:**
- **Username:** `alex_mercer` (or email `alex.mercer@socialconnect.dev`)
- **Password:** `Demo@1234`

> Note: Change or remove demo credentials before deploying to a live production environment.

## Testing Instructions

Run the automated backend integration test suite (`node --test` + `supertest` + `mongodb-memory-server`):

```bash
cd backend
npm test
```

## Deployment Guide

### 1. MongoDB Atlas
1. Create a free M0 cluster on [MongoDB Atlas](https://www.mongodb.com/atlas).
2. Create a database user and allow network access (`0.0.0.0/0` or Render outbound IPs).
3. Copy the connection string into `MONGODB_URI`.

### 2. Cloudinary
1. Create a [Cloudinary](https://cloudinary.com/) account.
2. Copy `Cloud Name`, `API Key`, and `API Secret` into your Render environment variables (`CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`) for persistent cloud image hosting.

### 3. Render (Express + Static Frontend)
1. Push `codealpha_tasks` to GitHub.
2. Create a new **Web Service** on [Render](https://render.com/) connected to your repository.
3. Set **Root Directory** to `Task2_Social_Media_Platform/backend`.
4. Set **Build Command** to `npm install`.
5. Set **Start Command** to `npm start`.
6. Add production environment variables:
   - `NODE_ENV=production`
   - `MONGODB_URI=<your-atlas-uri>`
   - `USE_IN_MEMORY_DB=false`
   - `JWT_SECRET=<generated-strong-secret>`
   - `JWT_EXPIRES_IN=7d`
   - `CLIENT_URL=https://<your-render-app>.onrender.com`
   - `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET`

## Screenshots

- *Add screenshots of Desktop Home Feed, Dark Mode, Profile Page, Explore Page, and Mobile Responsive View here after deployment.*

## Future Enhancements

- Real-time WebSocket updates via Socket.IO for live notifications and direct messaging.
- Post media carousels and short video clips.
- Two-factor authentication and password reset via email.
- Mentions (`@username`) notifications and rich link previews.
