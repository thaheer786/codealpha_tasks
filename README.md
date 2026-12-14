# CodeAlpha Full Stack Development Internship Tasks

> **Intern:** Shaik Thaheer  
> **Repository:** [`thaheer786/codealpha_tasks`](https://github.com/thaheer786/codealpha_tasks)  
> **Domain:** Full Stack Web Development (HTML5, CSS3, ES6+ JavaScript, Node.js, Express.js, MongoDB)

This repository contains the completed full-stack web applications developed as part of the **CodeAlpha Full Stack Development Internship**.

---

## Repository Structure

```text
codealpha_tasks/
├── Task1_Ecommerce_Store/
│   ├── frontend/
│   ├── backend/
│   ├── README.md
│   └── .env.example
├── Task2_Social_Media_Platform/
│   ├── frontend/
│   ├── backend/
│   ├── README.md
│   └── .env.example
├── .gitignore
└── README.md
```

---

## Projects Overview

### Task 1 — NovaCart: Simple E-Commerce Store
**Folder:** [`Task1_Ecommerce_Store/`](./Task1_Ecommerce_Store/README.md)

A responsive, full-stack e-commerce web application featuring dynamic product browsing, a persistent shopping cart, JWT-authenticated customer and admin accounts, Cash on Delivery checkout, order history tracking, and an Admin Dashboard.

- **Key Features:**
  - Storefront home page, product catalog with live search, category filtering, and sorting
  - Product details page with stock validation and quantity controls
  - Persistent `localStorage` shopping cart and Cash on Delivery checkout with atomic server-side stock deduction
  - JWT Bearer authentication, `bcryptjs` password hashing, rate limiting, and Helmet security headers
  - Role-based Admin Dashboard for full product CRUD and order status management (`Pending`, `Processing`, `Delivered`)
- **Documentation:** [Task1_Ecommerce_Store/README.md](./Task1_Ecommerce_Store/README.md)

---

### Task 2 — SocialConnect: Social Media Platform
**Folder:** [`Task2_Social_Media_Platform/`](./Task2_Social_Media_Platform/README.md)

A modern, responsive micro-blogging and visual social networking web application inspired by Instagram and Threads, featuring secure cookie-based authentication, rich user profiles, media uploads, social feeds, engagement tracking, and light/dark themes.

- **Key Features:**
  - HTTP-only JWT cookie authentication, double-submit CSRF protection, `bcryptjs` hashing, Helmet, and XSS sanitization
  - User profiles with cover banners, avatar uploads, bio/location/website, and followers/following lists
  - Posts with `#hashtags` and image uploads (Cloudinary in production or local disk storage in development)
  - Home Feed, Explore feed (`Recent` / `Popular`), trending hashtags, search, infinite scroll, likes, comments, bookmarks, and notifications
  - Persistent Light & Dark theme toggle and responsive desktop/tablet/mobile layouts
- **Documentation:** [Task2_Social_Media_Platform/README.md](./Task2_Social_Media_Platform/README.md)

---

## Tech Stack Summary

| Component | Task 1 (`Task1_Ecommerce_Store`) | Task 2 (`Task2_Social_Media_Platform`) |
| :--- | :--- | :--- |
| **Frontend** | HTML5, CSS3, Vanilla JS (ES6+) | HTML5, CSS3, Vanilla JS (ES6+ Modules), Lucide Icons |
| **Backend** | Node.js, Express.js | Node.js, Express.js, Multer, Express Validator |
| **Database** | MongoDB, Mongoose ODM | MongoDB, Mongoose ODM |
| **Auth & Security** | JWT (Bearer), `bcryptjs`, Helmet, CORS, Rate Limit | JWT (HTTP-only Cookies), CSRF Protection, `bcryptjs`, Helmet, XSS Sanitization, Rate Limit |
| **Media Storage** | Custom SVG product illustrations | Cloudinary SDK / Local disk storage (`/uploads`) |
| **Testing** | Node.js Integration Test Suite (`mongodb-memory-server`) | Node.js Test Runner (`node --test`), Supertest, `mongodb-memory-server` |

---

## Quick Start

### Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** (Local MongoDB Community Server, MongoDB Atlas, or the built-in in-memory DB option for local demos)

### Running Task 1 (NovaCart E-Commerce Store)
```bash
cd Task1_Ecommerce_Store/backend
npm install
cp .env.example .env    # Or copy from Task1_Ecommerce_Store/.env.example
npm run seed            # Seeds 12 products, customer & admin accounts
npm start               # Runs on http://localhost:5000
```
- **Demo Customer:** `customer@novacart.com` / `Customer@123`
- **Demo Admin:** `admin@novacart.com` / `Admin@123`

### Running Task 2 (SocialConnect Social Media Platform)
```bash
cd Task2_Social_Media_Platform/backend
npm install
cp .env.example .env    # Or copy from Task2_Social_Media_Platform/.env.example
npm run seed            # Seeds 10 users, 20 posts, comments, likes & notifications
npm start               # Runs on http://localhost:5000
```
- **Demo Account:** `alex_mercer` (`alex.mercer@socialconnect.dev`) / `Demo@1234`

---

## Running Automated Tests

Each project includes an isolated integration test suite powered by `mongodb-memory-server`:

```bash
# Task 1 tests
cd Task1_Ecommerce_Store/backend
npm test

# Task 2 tests
cd Task2_Social_Media_Platform/backend
npm test
```
