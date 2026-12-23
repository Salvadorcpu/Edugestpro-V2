# EduGestPro

School management platform built for schools in the Central African Republic. One installation can serve several schools, each with its own branding and login page. The interface is in French.

## Features

- **Admissions:** public application form, entrance tests, and conversion of accepted applicants into students
- **Students and classes:** student records, documents, class assignment and end-of-year promotion
- **Teaching:** timetable, attendance, evaluations, grades and report cards
- **Finance:** fee schedules, invoices, payments and staff payroll
- **Communication:** announcements for the school community
- **Administration:** inventory, audit log, school branding and account management
- **Platform dashboard:** separate area for managing the schools on the platform
- **Installable app:** works as a progressive web app

The dashboard adapts to three school roles: administrator, teacher and parent.

## Tech stack

| Part | Tools |
| --- | --- |
| Frontend | React 19, Vite, React Router, Tailwind CSS 4 |
| Backend | Node.js, Express 5, JSON Web Tokens |
| Database | PostgreSQL on Supabase |
| Hosting setup | Vercel |

## Project structure

```text
backend/    REST API, validation, access control and SQL schema
frontend/   React application
```

## Getting started

You need Node.js and a Supabase project.

**1. Set up the database**

In the Supabase SQL editor, run `backend/db/schema.sql` first, then the other files in `backend/db`. Run files ending in `_v2` or `_v3` after the file they extend.

**2. Start the API**

```bash
git clone https://github.com/Salvadorcpu/Edugestpro-V2.git
cd Edugestpro-V2/backend
npm install
cp .env.example .env
npm run dev
```

Fill in `.env` with your own Supabase details and a long random `JWT_SECRET` before starting. The API runs on port 5000 by default.

**3. Start the frontend**

In the `frontend` folder, create a file named `.env.local` containing:

```env
VITE_API_URL=http://localhost:5000/api
```

Then, in a second terminal, from the project folder:

```bash
cd frontend
npm install
npm run dev
```

## Optional services

Email, SMS and Orange Money payments each need their own provider account and settings. Without credentials, Orange Money reports that it is unavailable and SMS messages are written to the server log instead of being sent.
