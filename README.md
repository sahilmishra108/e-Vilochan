# e-Vilochan

A comprehensive telemedicine platform for real-time patient vital signs monitoring using advanced OCR technology and AI-powered analysis.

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
| Database | MySQL |
| AI & OCR | Qwen2.5-VL (Hugging Face), Gemini, Groq, Tesseract.js |

## 🚀 Getting Started

Requires Node.js 18+ and MySQL.

```bash
git clone https://github.com/sahilmishra108/e-Vilochan.git
cd e-Vilochan
npm install
cd server && npm install && cd ..
```

Create the database from [`server/schema.sql`](server/schema.sql), then add `server/.env`:

```env
PORT=4000
DB_HOST=localhost
DB_PORT=3306
DB_USER=...
DB_PASSWORD=...
DB_NAME=...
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
