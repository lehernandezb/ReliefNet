# ReliefNet

CPSC 471 Group 38 — a web app for coordinating emergencies, response teams, resources and shelters.
Luis Hernandez · Kayden Le · Nathan Chung · Roman Terzi

## Requirements

- Node.js 20+
- MySQL 8 (running, with a root password set)

## How to Setup

From the repo root:

```bash
npm run install:all
cp server/.env.example server/.env   # Windows: copy server\.env.example server\.env
```

In `server/.env`, set your MySQL password:

```
DB_PASSWORD=your_mysql_password
```

Build the database:

```bash
npm run db:reset
```

## How to run Run

In two terminals, from the repo root:

```bash
npm run server
```

```bash
npm run client
```

Open http://localhost:5173

## Demo logins

| Username     | Password      |
|--------------|---------------|
| `admin`      | `password123` |
| `dispatcher` | `password123` |
| `client`     | `password123` |
