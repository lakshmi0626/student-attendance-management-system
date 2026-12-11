# Windows development setup (PowerShell)

## Prerequisites
- Node.js 20 or later and npm.
- MySQL 8 or later, running locally or on an approved development host.
- Git for Windows.

Verify tools:

```powershell
node --version
npm --version
mysql --version
git --version
```

## Database
From the repository root, initialize a disposable development database:

```powershell
Get-Content .\database\schema.sql | mysql -u root -p
```

Optionally load the sample data:

```powershell
Get-Content .\database\seed.sql | mysql -u root -p
```

## Backend
```powershell
Set-Location .\backend
Copy-Item .env.example .env
npm install
npm run check
npm test
npm run dev
```

Edit `.env` with local database credentials and a unique development JWT secret. Do not commit the file.

## Frontend
Open a second PowerShell terminal:

```powershell
Set-Location .\frontend
npm install
npm run dev
```

Open the Vite URL printed in the terminal. Stop development servers with Ctrl+C.

## Troubleshooting
- If MySQL connection fails, verify the service, host, port, database name and credentials.
- If the browser cannot call the API, check `CORS_ORIGIN` and `VITE_API_URL`.
- After changing a `VITE_` variable, restart Vite.
- Never paste secrets or real student data into public issue reports.