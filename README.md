# 🚀 MaintainIQ Backend

## Enterprise SaaS Backend for AI-Powered QR Asset Maintenance & Lifecycle Management

MaintainIQ Backend is a scalable **Node.js + Express.js REST API** powering an enterprise-grade asset maintenance platform. It provides secure authentication, multi-organization support, AI-powered maintenance intelligence, QR-based issue reporting, notifications, analytics, and complete asset lifecycle management.

---

# 🌐 Live API

> https://maintainiq-saas-backend.onrender.com/

```text
https://your-backend-url.com
```

---

# ✨ Features

## 🏢 Multi-Organization SaaS

- Organization Isolation
- Organization Management
- Organization Activation/Suspension
- Organization-specific Data
- Organization Join Code

---

## 🔐 Authentication

- JWT Authentication
- Secure Login
- Password Reset
- Forgot Password
- Protected Routes
- Role-Based Authorization

---

## 👥 User Roles

### 👑 Super Admin

- Manage Organizations
- Suspend / Activate Organizations
- Platform Analytics
- View All Organizations

---

### 🏢 Organization Admin

- Manage Assets
- Manage Users
- Assign Technicians
- View Dashboard
- Generate QR Labels

---

### 👨‍🔧 Technician

- Join Organization
- View Assigned Issues
- Update Maintenance
- Upload Evidence
- Resolve Issues

---

### 👤 Employee / Public User

No login required.

- Scan QR
- Report Issue
- Upload Evidence

---

# 🤖 AI Features

## AI Issue Triage

Automatically generates

- Professional Issue Title
- Category
- Priority
- Possible Causes
- Initial Diagnostic Checks

---

## AI Asset Health

- Health Score (0–100)
- Failure Probability
- Remaining Useful Life
- Recurring Issue Detection
- Repair vs Replace Recommendation

---

## AI Asset Chat

Chat with an asset using its complete maintenance history.

---

## AI Maintenance Summary

Generate AI-powered maintenance summaries.

---

# 📊 Dashboard Analytics

- Admin Dashboard
- Technician Dashboard
- Maintenance Analytics
- Issue Statistics
- Performance Metrics

---

# 📱 QR Maintenance System

Each asset receives

- Unique QR Code
- Public Asset Page
- Public Issue Reporting
- Printable QR Labels

---

# 📜 Asset Timeline

Tracks every maintenance event

- Asset Created
- Issue Reported
- Assigned
- Inspection
- Maintenance
- Resolved
- Reopened
- Retired

---

# 🔔 Notifications

- In-App Notifications
- Read / Unread Status
- Unread Counter

---

# 🛠 Tech Stack

- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT
- Cloudinary
- Multer
- Google Gemini AI
- Socket.IO
- bcrypt
- Nodemailer

---

# 📂 Project Structure

```
src/

├── config/
├── controllers/
├── middleware/
├── models/
├── routes/
├── services/
├── utils/
├── validations/
├── app.js
└── server.js
```

---

# 🔐 API Endpoints

## Authentication

Base URL

```
/api/auth
```

| Method | Endpoint | Access |
|---------|----------|--------|
| POST | /login | Public |
| POST | /signup | Public |
| POST | /bootstrap-super-admin | Public |
| POST | /forgot-password | Public |
| POST | /reset-password | Public |
| POST | /logout | Public |
| GET | /profile | Logged-in User |

---

## Organizations

Base URL

```
/api/organizations
```

| Method | Endpoint | Access |
|---------|----------|--------|
| GET | / | Super Admin |
| POST | / | Super Admin |
| GET | /:id | Super Admin |
| PATCH | /:id/suspend | Super Admin |
| PATCH | /:id/activate | Super Admin |
| DELETE | /:id | Super Admin |

---

## Users

Base URL

```
/api/users
```

| Method | Endpoint | Access |
|---------|----------|--------|
| GET | / | Organization Admin |
| POST | / | Organization Admin |

---

## Assets

Base URL

```
/api/assets
```

| Method | Endpoint | Access |
|---------|----------|--------|
| POST | / | Organization Admin |
| GET | / | Logged-in User |
| GET | /:id | Logged-in User |
| PATCH | /:id | Organization Admin |
| DELETE | /:id | Organization Admin |

---

## Maintenance

Base URL

```
/api/maintenance
```

| Method | Endpoint | Access |
|---------|----------|--------|
| POST | / | Logged-in User |
| GET | /:issueId | Logged-in User |
| PATCH | /:id | Logged-in User |

---

## History

Base URL

```
/api/history
```

| Method | Endpoint | Access |
|---------|----------|--------|
| GET | /:assetId | Logged-in User |

---

## Issues

Base URL

```
/api/issue
```

| Method | Endpoint | Access |
|---------|----------|--------|
| GET | / | Logged-in User |
| PATCH | /:id/assign | Logged-in User |
| PATCH | /:id/status | Logged-in User |
| GET | /technician/me | Logged-in User |
| GET | /:id | Logged-in User |

---

## Dashboard

Base URL

```
/api/dashboard
```

| Method | Endpoint | Access |
|---------|----------|--------|
| GET | /admin/summary | Organization Admin |
| GET | /admin/analytics | Organization Admin |
| GET | /technician/summary | Technician |
| GET | /issues | Admin / Technician |

---

## AI

Base URL

```
/api/ai
```

| Method | Endpoint | Access |
|---------|----------|--------|
| POST | /triage | Public |
| POST | /maintenance-summary | Logged-in User |
| GET | /asset-health/:assetId | Logged-in User |
| POST | /asset-chat/:assetId | Logged-in User |

---

## Notifications

Base URL

```
/api/notifications
```

| Method | Endpoint | Access |
|---------|----------|--------|
| GET | / | Logged-in User |
| GET | /unread-count | Logged-in User |
| PATCH | /read-all | Logged-in User |
| PATCH | /:id/read | Logged-in User |

---

## Public APIs

Base URL

```
/api/public
```

| Method | Endpoint | Access |
|---------|----------|--------|
| GET | /assets/:assetCode | Public |
| POST | /assets/:assetCode/report | Public |

---

# ⚙ Environment Variables

Create a `.env` file.

```env
PORT=5000

MONGO_URI=

JWT_SECRET=

JWT_EXPIRES_IN=

CLOUDINARY_CLOUD_NAME=

CLOUDINARY_API_KEY=

CLOUDINARY_API_SECRET=

GEMINI_API_KEY=

EMAIL_USER=

EMAIL_PASS=

FRONTEND_URL=
```

---

# 🚀 Installation

Clone repository

```bash
git clone https://github.com/dayyanfahad2010/maintainiq-backend.git
```

Install dependencies

```bash
npm install
```

Run development server

```bash
npm run dev
```

Run production

```bash
npm start
```

---

# 🔑 Demo Credentials

## 👑 Super Admin

**Email**

```text
dayyanfahad20@gmail.com
```

**Password**

```text
12345678
```

---

# 👨‍💻 Developer

**Dayyan Fahad**

GitHub

https://github.com/dayyanfahad2010

LinkedIn

https://www.linkedin.com/in/dayyan-fahad/

---

# ⭐ Support

If you like this project, consider giving this repository a ⭐ on GitHub.
