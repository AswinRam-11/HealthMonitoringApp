# Health Sync 🌿

A comprehensive chronic disease management platform that empowers patients and clinicians with daily health tracking, intelligent reminders, and progress monitoring.

## 🎯 Key Features

- **Patient Dashboard**: Daily health tracking for Diabetes, Hypertension, Asthma, Arthritis, and COPD
- **Smart Reminders**: Browser-based notifications with countdown timers
- **Streak System**: Gamified motivation with daily streak tracking
- **Clinician Portal**: Monitor patient progress and pair with patients
- **Condition-Specific Forms**: Tailored input fields for each condition (e.g., systolic/diastolic for blood pressure)
- **Data Persistence**: CSV-based storage with no external database required

## 🚀 Tech Stack

- **Backend**: Node.js + Express
- **Frontend**: Vanilla JavaScript, HTML5, CSS3
- **Data Storage**: CSV files with csv-parser
- **Development**: Nodemon for auto-restarts

## 📊 Supported Conditions

- Diabetes (blood sugar tracking)
- Hypertension (systolic/diastolic BP)
- Asthma (peak flow, symptoms)
- Arthritis (pain/stiffness levels)
- COPD (oxygen saturation, breathlessness)

## 🔒 Security

- JWT-free session management
- Local storage for user sessions
- CSV-based data persistence (expandable to database)

## 🏃‍♂️ Getting Started

1. Clone the repository
2. Navigate to the app folder: `cd app`
3. Install dependencies: `npm install`
4. Start the server: `npx nodemon server.js`
5. Visit `http://localhost:3000`

## 🗂️ Project Structure
