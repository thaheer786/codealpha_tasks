# NovaCart — Simple E-Commerce Store (CodeAlpha Full Stack Internship Task 1)

> **Internship:** CodeAlpha Full Stack Development Internship  
> **Intern:** Shaik Thaheer  
> **Task:** Task 1 — Simple E-Commerce Store (`Task1_Ecommerce_Store`)

NovaCart is a complete, full-stack e-commerce web application built with **HTML5, CSS3, ES6+ JavaScript, Node.js, Express.js, MongoDB, and Mongoose**. It delivers a clean, responsive online shopping experience with dynamic product browsing, persistent shopping cart, JWT-authenticated user accounts, Cash on Delivery checkout, customer order tracking, and a role-protected Admin Dashboard.

---

## Key Features

### Storefront & Shopping Experience
- **Home Page (`index.html`)**: Modern navigation bar with global search, hero shopping banner, dynamic category cards, featured product showcase, and contact footer.
- **Product Catalog (`products.html`)**: Responsive product grid with live keyword search, category filtering pills, price/rating sorting, loading skeletons, and stock indicators.
- **Product Details (`product-details.html`)**: Complete product view with stock availability, quantity selector bounded by available inventory, Add to Cart, Buy Now, and related products.
- **Shopping Cart (`cart.html`)**: Persistent `localStorage` cart with item counter badge, quantity increment/decrement, item removal, clear cart, and automatic subtotal/total calculations.

### Authentication & Security
- **User Registration & Login (`register.html`, `login.html`)**: Client-side and server-side form validation, loading states, and inline error feedback.
- **Password Security**: Passwords hashed using `bcryptjs` before storage; never returned in API responses.
- **JWT Authorization**: Stateless Bearer token authentication protecting user profile, checkout, order history, and admin APIs.
- **Role-Based Access Control (RBAC)**: Admin-only endpoints (`POST/PUT/DELETE /api/products`, `GET /api/orders`, `PUT /api/orders/:id/status`) strictly restricted to `role: 'admin'`.
- **Hardened Express App**: Configured with `helmet`, `cors`, rate limiting on auth routes, server-side price & stock verification, and atomic stock deduction on order creation.

### Order Processing & Admin Dashboard
- **Cash on Delivery Checkout (`checkout.html`)**: Collects full delivery address and contact phone number, verifies live database stock and prices server-side, generates a unique `orderId` (e.g., `ORD-20261205-A1B2C3`), and displays an instant order confirmation.
- **Order History (`orders.html`)**: Lists all orders placed by the logged-in customer with status badges (`Pending`, `Processing`, `Delivered`) and a detailed order modal.
- **Admin Dashboard (`admin.html`)**: Protected management interface with store KPIs, full product CRUD (Add, Edit, Delete), and customer order management with status updates.

---

## Technologies Used

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | HTML5, CSS3 (Custom Properties, Grid, Flexbox), Vanilla JavaScript (ES6+) |
| **Backend** | Node.js, Express.js, Helmet, CORS, Express Rate Limit |
| **Database** | MongoDB, Mongoose ODM |
| **Authentication** | JSON Web Tokens (`jsonwebtoken`), Password Hashing (`bcryptjs`) |
| **Configuration** | `dotenv` |

---

## Project Folder Structure

```text
Task1_Ecommerce_Store/
├── frontend/
│   ├── index.html              # Home page (hero, categories, featured products)
│   ├── products.html           # Product catalog with search, filter, sort
│   ├── product-details.html    # Single product view & quantity selection
│   ├── cart.html               # Shopping cart page
│   ├── login.html              # User sign-in page
│   ├── register.html           # User registration page
│   ├── checkout.html           # Protected Cash on Delivery checkout
│   ├── orders.html             # Customer order history & details modal
│   ├── admin.html              # Role-protected Admin Dashboard
│   ├── css/
│   │   └── styles.css          # Responsive design system & components
│   ├── js/
│   │   ├── api.js              # Fetch API wrapper & auth session helpers
│   │   ├── cart.js             # localStorage cart state & totals
│   │   ├── ui.js               # Shared navbar, footer, cards, toasts, skeletons
│   │   ├── home.js             # Home page loader
│   │   ├── products.js         # Catalog search/filter/sort logic
│   │   ├── product-details.js  # Single product & related items logic
│   │   ├── cart-page.js        # Cart page rendering & quantity controls
│   │   ├── auth.js             # Login & registration form handlers
│   │   ├── checkout.js         # Checkout validation & order confirmation
│   │   ├── orders.js           # Order history & details modal logic
│   │   └── admin.js            # Admin product CRUD & order status updates
│   └── assets/
│       └── images/             # Hero banner & custom product SVG illustrations
├── backend/
│   ├── config/
│   │   └── db.js               # MongoDB / Mongoose connection helper
│   ├── controllers/
│   │   ├── authController.js   # Register, login, profile handlers
│   │   ├── productController.js# Product listing, filtering, admin CRUD
│   │   └── orderController.js  # COD checkout, stock deduction, order status
│   ├── data/
│   │   └── seedData.js         # 12 sample products across 5 categories
│   ├── middleware/
│   │   ├── authMiddleware.js   # JWT verification & role authorization
│   │   └── errorMiddleware.js  # 404 & centralized Mongoose error handler
│   ├── models/
│   │   ├── User.js             # User schema with bcrypt pre-save hashing
│   │   ├── Product.js          # Product schema
│   │   └── Order.js            # Order schema with unique orderId generator
│   ├── routes/
│   │   ├── authRoutes.js       # /api/auth routes
│   │   ├── productRoutes.js    # /api/products routes
│   │   └── orderRoutes.js      # /api/orders routes
│   ├── tests/
│   │   └── api.test.js         # End-to-end API & DB integration test suite
│   ├── utils/
│   │   └── generateToken.js    # JWT signing helper
│   ├── app.js                  # Express app configuration & static hosting
│   ├── server.js               # Server entry point
│   ├── seed.js                 # Database seeder script
│   ├── .env.example            # Backend environment variable template
│   └── package.json
├── .env.example                # Environment variable template
└── README.md
```

---

## Installation & Setup

### 1. Prerequisites
- **Node.js** (v18+ recommended) and **npm**
- **MongoDB** (Local MongoDB Community Server or a free MongoDB Atlas cluster)

### 2. Install Backend Dependencies
```bash
cd Task1_Ecommerce_Store/backend
npm install
```

### 3. Environment Variable Setup
Create a `.env` file inside `Task1_Ecommerce_Store/backend/` by copying `.env.example`:

```bash
cp .env.example .env
```

Edit `backend/.env` with your configuration:
```env
PORT=5000
NODE_ENV=development
MONGO_URI=mongodb://127.0.0.1:27017/codealpha_ecommerce
USE_MEMORY_DB=false
JWT_SECRET=your_long_random_jwt_secret_key
JWT_EXPIRES_IN=7d
CLIENT_URL=http://localhost:5000,http://127.0.0.1:5500,http://localhost:5500
```

### 4. MongoDB Connection Instructions
- **Option A — Local MongoDB**:
  1. Ensure the MongoDB service (`mongod`) is running on `127.0.0.1:27017`.
  2. Set `MONGO_URI=mongodb://127.0.0.1:27017/codealpha_ecommerce` and `USE_MEMORY_DB=false` in `backend/.env`.
- **Option B — MongoDB Atlas**:
  1. Create a free cluster on [MongoDB Atlas](https://www.mongodb.com/atlas) and whitelist your IP address.
  2. Replace `MONGO_URI` in `backend/.env` with your Atlas SRV connection string.
- **Option C — Zero-Setup Local Demo (`USE_MEMORY_DB=true`)**:
  - Set `USE_MEMORY_DB=true` in `backend/.env` to automatically boot an ephemeral in-memory MongoDB instance with pre-seeded products and accounts (useful for quick local testing without installing MongoDB).

### 5. Seed Sample Data
Populate the database with 12 sample products, a demo customer, and an admin account:
```bash
cd Task1_Ecommerce_Store/backend
npm run seed
```
*(Use `node seed.js --reset` to clear existing products and re-seed fresh sample data.)*

**Default Seeded Accounts:**
- **Customer:** `customer@novacart.com` / `Customer@123`
- **Admin:** `admin@novacart.com` / `Admin@123`

---

## Running Frontend and Backend

### Recommended: Unified Express Server
The Express server serves both the `/api` endpoints and the `frontend/` static files on port `5000`:
```bash
cd Task1_Ecommerce_Store/backend
npm start
# Or for development with auto-reload:
npm run dev
```
Open your browser and visit: **`http://localhost:5000`**

### Alternative: Separate Frontend Static Server
If you prefer serving `frontend/` with VS Code Live Server (e.g. port `5500`) or `npx serve`:
1. Start the backend API server on port `5000` (`npm start` inside `backend/`).
2. Open `frontend/index.html` via Live Server (`http://127.0.0.1:5500`). `frontend/js/api.js` automatically targets `http://localhost:5000/api`.

### Running Automated Tests
```bash
cd Task1_Ecommerce_Store/backend
npm test
```

---

## API Documentation

Base URL: `http://localhost:5000/api`

### Authentication Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Public | Register a new customer (`name`, `email`, `password`) |
| `POST` | `/api/auth/login` | Public | Authenticate user and receive JWT token |
| `GET` | `/api/auth/profile` | Private | Get currently authenticated user's profile |

### Product Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `GET` | `/api/products` | Public | List products (`?category=`, `?search=`, `?featured=true`, `?sort=`, `?page=`, `?limit=`) |
| `GET` | `/api/products/:id` | Public | Get single product details by ID |
| `POST` | `/api/products` | Admin | Create a new product |
| `PUT` | `/api/products/:id` | Admin | Update an existing product |
| `DELETE` | `/api/products/:id` | Admin | Delete a product |

### Order Endpoints
| Method | Endpoint | Access | Description |
| :--- | :--- | :--- | :--- |
| `POST` | `/api/orders` | Private | Place a Cash on Delivery order (`products`, `shippingAddress`, `phone`) |
| `GET` | `/api/orders/my-orders` | Private | Fetch logged-in customer's order history |
| `GET` | `/api/orders/:id` | Private (Owner/Admin) | Fetch single order details by `_id` or `orderId` |
| `GET` | `/api/orders` | Admin | Fetch all customer orders (optional `?status=`) |
| `PUT` | `/api/orders/:id/status` | Admin | Update order status (`Pending`, `Processing`, `Delivered`) |

---

## Screenshots

> Add screenshots of your running storefront after launching locally:
> - **Home Page**: Hero banner, categories, and featured products (`http://localhost:5000/index.html`)
> - **Product Catalog & Details**: Search, category filtering, and product view (`http://localhost:5000/products.html`)
> - **Shopping Cart & Checkout**: Persistent cart and Cash on Delivery confirmation (`http://localhost:5000/cart.html`)
> - **Order History & Admin Dashboard**: Order tracking (`http://localhost:5000/orders.html`) and Admin management (`http://localhost:5000/admin.html`)
