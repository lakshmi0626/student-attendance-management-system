# Windows development setup (PowerShell)

## Prerequisites
Install Node.js 20 or newer, MySQL 8 or newer, and Git. Open PowerShell in the repository root.

## Database
Start the MySQL service, then import the schema:

```powershell
mysql -u root -p < database/schema.sql
mysql -u root -p < database/seed.sql
```

The seed file is optional and intended only for local/demo use.

## Backend
```powershell
cd backend
Copy-Item .env.example .env
notepad .env
npm install
npm run check
npm test
npm run dev
```

Set database credentials and a unique JWT secret in `.env`. Do not commit this file. The API defaults to port 5000.

## Frontend
Open a second PowerShell window:

```powershell
cd frontend
Copy-Item .env.example .env
npm install
npm run build
npm run dev
```

The Vite development server defaults to port 5173. Configure `VITE_API_URL` when the API is hosted somewhere other than the local default.

## Common issues
- If `mysql` is not recognized, add the MySQL `bin` directory to PATH or use its full executable path.
- If a port is already in use, identify the owning process before stopping it; do not terminate unrelated services.
- If the API cannot connect to MySQL, verify the service is running and compare every `DB_*` value with the local database.
- If the browser reports a CORS error, set the backend origin configuration to the exact frontend origin.
- If frontend dependencies are missing, run `npm install` from the frontend directory, not the repository root.

Run the backend tests and frontend production build before opening a pull request.