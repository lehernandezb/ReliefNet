# ReliefNet

CPSC 471 Group 38 — A web app for coordinating emergencies, response teams, resources and shelters.
Luis Hernandez · Kayden Le · Nathan Chung · Roman Terzi

Oftentimes, during a relief effort for a natural disaster, coordination is typically handled through the means of calls, spreadsheets, and a multitude of different agencies. This often makes coordination difficult, which can hinder the effectiveness of a response. In a real-life scenario, this can ultimately lead to the loss of property, infrastructure, or worse, the loss of life. ReliefNet is a web app that pools all of these data sources into one database for swift and seamless emergency coordination.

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
