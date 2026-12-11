# e-Vilochan

A comprehensive telemedicine platform for real-time patient vital signs monitoring using advanced OCR technology and AI-powered analysis.

**Live:** https://e-vilochan.vercel.app · **API:** https://e-vilochan-api.onrender.com ([health](https://e-vilochan-api.onrender.com/api/health))

##  Features

- **Patient Records System**: Manage patient admissions, bed assignments, and medical history.
- **Real-Time Camera Monitoring**: Live camera feed with automatic vital signs extraction every 30 seconds.
- **AI-Powered OCR**: Utilizes **Hugging Face (Qwen2.5-VL-7B-Instruct)** for high-accuracy vital sign extraction, with **Tesseract.js** as a robust fallback.
- **Video Processing**: Upload and analyze video files to extract vital signs data.
- **Comprehensive Dashboard**: View historical data, trends, and analytics with interactive charts.
- **Real-Time Notifications**: Get alerts for abnormal vital signs readings via Socket.io.
- **Data Export**: Export monitoring data to CSV for further analysis.
- **Responsive Design**: Works seamlessly across desktop and mobile devices.

## 🛠️ Tech Stack

| Layer | Technology |
| --- | --- |
| Frontend | React (Vite), TypeScript, Tailwind CSS, shadcn/ui |
| Backend | Node.js, Express, Socket.io |
| Database | MySQL (TiDB Cloud in production) |
| Hosting | Vercel (frontend), Render (API) |
| AI & OCR | Qwen2.5-VL (Hugging Face), Gemini, Groq, Tesseract.js |

## 🚀 Getting Started

Requires Node.js 18+ and MySQL.

```bash
git clone https://github.com/sahilmishra108/e-Vilochan.git
cd e-Vilochan
npm install
cd server && npm install && cd ..
```

Create an empty MySQL database, then add `server/.env`. The server creates any missing tables from [`server/schema.sql`](server/schema.sql) when it starts.

```env
PORT=4000
DB_HOST=localhost
DB_PORT=3306
DB_USER=...
DB_PASSWORD=...
DB_NAME=...
DB_SSL=false          # true for hosted MySQL such as TiDB Cloud
JWT_SECRET=...
HF_ACCESS_TOKEN=...
GEMINI_API_KEY=...
GROQ_API_KEY=...
EMAIL_USER=...
EMAIL_PASS=...
DOCTOR_EMAIL=...
```

and a `.env` in the project root:

```env
VITE_API_BASE_URL=http://localhost:4000
```

Start the frontend (port 8080) and backend (port 4000) together:

```bash
npm run dev
```

## ☁️ Deployment

| Part | Host | Config |
| --- | --- | --- |
| Frontend (Vite) | Vercel | [`vercel.json`](vercel.json): serves the single-page app |
| API (Express + Socket.io) | Render, free plan, Singapore | [`render.yaml`](render.yaml): `server/` folder, `npm start` |
| Database | TiDB Cloud Starter (MySQL-compatible), Singapore | TLS required (`DB_SSL=true`) |

The API runs on Render rather than Vercel because it is a long-running server with Socket.io connections.

**Frontend (Vercel):** import the repo, keep the Vite preset and root `./`, and set `VITE_API_BASE_URL` to the API URL. Every push to `main` redeploys.

**API (Render):** create a Blueprint from this repo. Render reads `render.yaml` and asks for the database and API keys. `JWT_SECRET` is generated automatically. If Render isn't connected to GitHub, start a deploy after each push from **Manual Deploy → Deploy latest commit**.

**Database:** point `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD` and `DB_NAME` at your MySQL instance. Tables and migrations run on startup. `GET /api/health` reports whether the database is reachable.

> The free Render instance sleeps after 15 minutes of inactivity, so the first request after a pause can take about 50 seconds.

## 📁 Project Structure

| Path | Purpose |
| --- | --- |
| `src/` | React frontend: dashboards, monitoring and patient records |
| `server/` | Express API, Socket.io events, OCR and AI analysis |
| `server/schema.sql` | MySQL schema |
| `scripts/` | Development helpers |

##  Security & Privacy

- **Data Isolation**: Patient data is strictly segregated in the database.
- **Secure Communication**: API calls and real-time events are handled securely.
- **Environment Variables**: Sensitive keys (DB credentials, API keys) are never committed to version control.

##  Contributing

1.  Fork the repository
2.  Create a feature branch
3.  Make your changes
4.  Submit a pull request

##  License

This project is licensed under the [MIT License](LICENSE).
