const express = require('express');
const fs = require('fs');
const path = require('path');
const csv = require('csv-parser');
const createCsvWriter = require('csv-writer').createObjectCsvWriter;

const app = express();
const PORT = 3000;

// Middleware
app.use(express.json());
app.use(express.static('.'));

app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));  // Login page
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));  // Login page
});

app.get('/signup', (req, res) => {
    res.sendFile(path.join(__dirname, 'signup.html')); // Signup page
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'dashboard.html')); // Dashboard
});


// Data file paths
const USERS_FILE = path.join(__dirname, 'data', 'users.csv');
const HEALTH_DATA_FILE = path.join(__dirname, 'data', 'health_data.csv');
const CLINICIAN_PATIENTS_FILE = path.join(__dirname, 'data', 'clinician_patients.csv');

// Ensure data directory and files exist
function initializeDataFiles() {
    const dataDir = path.join(__dirname, 'data');
    if (!fs.existsSync(dataDir)) {
        fs.mkdirSync(dataDir);
    }

    if (!fs.existsSync(USERS_FILE)) {
        const usersHeader = 'email,password,name,role,age,condition,detectedDate,currentStage,createdAt\n';
        fs.writeFileSync(USERS_FILE, usersHeader);
    }

    if (!fs.existsSync(HEALTH_DATA_FILE)) {
        const healthHeader = 'patientEmail,date,metricType,value,notes,loggedAt\n';
        fs.writeFileSync(HEALTH_DATA_FILE, healthHeader);
    }

    if (!fs.existsSync(CLINICIAN_PATIENTS_FILE)) {
        const clinicianHeader = 'clinicianEmail,patientEmail,pairedDate\n';
        fs.writeFileSync(CLINICIAN_PATIENTS_FILE, clinicianHeader);
    }
}

// Helper function to read CSV file
function readCSV(filePath) {
    return new Promise((resolve, reject) => {
        const results = [];
        fs.createReadStream(filePath)
            .pipe(csv())
            .on('data', (data) => results.push(data))
            .on('end', () => resolve(results))
            .on('error', reject);
    });
}

// Helper function to append to CSV file
function appendToCSV(filePath, data) {
    return new Promise((resolve, reject) => {
        const csvLine = Object.values(data).map(field => `"${field}"`).join(',') + '\n';
        fs.appendFile(filePath, csvLine, (err) => {
            if (err) reject(err);
            else resolve();
        });
    });
}

// Helper function to write entire CSV file
function writeCSV(filePath, data) {
    return new Promise((resolve, reject) => {
        const headers = Object.keys(data[0] || {});
        const csvContent = [
            headers.join(','),
            ...data.map(row => headers.map(header => `"${row[header]}"`).join(','))
        ].join('\n') + '\n';
        
        fs.writeFile(filePath, csvContent, (err) => {
            if (err) reject(err);
            else resolve();
        });
    });
}

// Calculate streak for a patient
function calculateStreak(healthData, patientEmail) {
    const patientData = healthData.filter(entry => entry.patientEmail === patientEmail);
    if (patientData.length === 0) return 0;

    // Sort by date descending
    patientData.sort((a, b) => new Date(b.date) - new Date(a.date));
    
    const today = new Date().toISOString().split('T')[0];
    let streak = 0;
    let currentDate = new Date(today);
    
    // Check consecutive days from today backwards
    for (let i = 0; i < 365; i++) {
        const checkDate = currentDate.toISOString().split('T')[0];
        const hasEntry = patientData.some(entry => entry.date === checkDate);
        
        if (hasEntry) {
            streak++;
            currentDate.setDate(currentDate.getDate() - 1);
        } else {
            break;
        }
    }
    
    return streak;
}

// Get today's entry status for a patient
function getTodaysEntryStatus(healthData, patientEmail) {
    const today = new Date().toISOString().split('T')[0];
    const todaysEntries = healthData.filter(entry => 
        entry.patientEmail === patientEmail && entry.date === today
    );
    
    return {
        hasEntry: todaysEntries.length > 0,
        entries: todaysEntries,
        entryCount: todaysEntries.length
    };
}

// Routes

// User Registration
app.post('/register', async (req, res) => {
    try {
        const { email, password, name, role, age, condition, detectedDate, currentStage } = req.body;
        
        if (!email || !password || !name || !role) {
            return res.status(400).json({ error: 'Missing required fields' });
        }
        
        const users = await readCSV(USERS_FILE);
        const existingUser = users.find(user => user.email === email);
        if (existingUser) {
            return res.status(400).json({ error: 'User already exists' });
        }
        
        const newUser = {
            email,
            password,
            name,
            role,
            age: age || '',
            condition: condition || '',
            detectedDate: detectedDate || '',
            currentStage: currentStage || '',
            createdAt: new Date().toISOString().split('T')[0]
        };
        
        await appendToCSV(USERS_FILE, newUser);
        res.json({ success: true, message: 'User registered successfully' });
        
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// User Login
app.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        const users = await readCSV(USERS_FILE);
        const user = users.find(u => u.email === email && u.password === password);
        
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }
        
        const { password: _, ...userWithoutPassword } = user;
        res.json({ success: true, user: userWithoutPassword });
        
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Save Health Data
app.post('/health-data', async (req, res) => {
    try {
        const { patientEmail, date, metricType, value, value2, notes } = req.body;
        
        const today = new Date().toISOString().split('T')[0];
        const entryDate = date || today;
        
        // Check if entry already exists for this date and metric type
        const healthData = await readCSV(HEALTH_DATA_FILE);
        const existingEntry = healthData.find(entry => 
            entry.patientEmail === patientEmail && 
            entry.date === entryDate && 
            entry.metricType === metricType
        );
        
        if (existingEntry) {
            return res.status(400).json({ error: 'Entry already exists for today' });
        }
        
        // Handle blood pressure separately (two values)
        let storedValue = value;
        if (metricType === 'Blood Pressure' && value2) {
            storedValue = `${value}/${value2}`; // Store as "120/80"
        }
        
        const newEntry = {
            patientEmail,
            date: entryDate,
            metricType,
            value: storedValue,
            notes: notes || '',
            loggedAt: new Date().toISOString()
        };
        
        await appendToCSV(HEALTH_DATA_FILE, newEntry);
        
        // Calculate new streak
        const updatedHealthData = await readCSV(HEALTH_DATA_FILE);
        const streak = calculateStreak(updatedHealthData, patientEmail);
        
        res.json({ 
            success: true, 
            message: 'Health data saved successfully',
            streak: streak
        });
        
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get Patient Health Data
app.get('/health-data/:patientEmail', async (req, res) => {
    try {
        const { patientEmail } = req.params;
        const { days } = req.query;
        
        const healthData = await readCSV(HEALTH_DATA_FILE);
        let patientData = healthData.filter(entry => entry.patientEmail === patientEmail);
        
        // Sort by date descending
        patientData.sort((a, b) => new Date(b.date) - new Date(a.date));
        
        // Limit to last X days if specified
        if (days) {
            const cutoffDate = new Date();
            cutoffDate.setDate(cutoffDate.getDate() - parseInt(days));
            patientData = patientData.filter(entry => new Date(entry.date) >= cutoffDate);
        }
        
        res.json(patientData);
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get Patient Streak
app.get('/streak/:patientEmail', async (req, res) => {
    try {
        const { patientEmail } = req.params;
        const healthData = await readCSV(HEALTH_DATA_FILE);
        
        const streak = calculateStreak(healthData, patientEmail);
        const todayStatus = getTodaysEntryStatus(healthData, patientEmail);
        
        res.json({
            streak: streak,
            todayStatus: todayStatus,
            totalEntries: healthData.filter(entry => entry.patientEmail === patientEmail).length
        });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get Dashboard Summary
app.get('/dashboard/:patientEmail', async (req, res) => {
    try {
        const { patientEmail } = req.params;
        const healthData = await readCSV(HEALTH_DATA_FILE);
        const users = await readCSV(USERS_FILE);
        
        const patient = users.find(user => user.email === patientEmail && user.role === 'patient');
        if (!patient) {
            return res.status(404).json({ error: 'Patient not found' });
        }
        
        const streakInfo = {
            streak: calculateStreak(healthData, patientEmail),
            todayStatus: getTodaysEntryStatus(healthData, patientEmail)
        };
        
        // Get last 7 days of data
        const recentData = healthData
            .filter(entry => entry.patientEmail === patientEmail)
            .sort((a, b) => new Date(b.date) - new Date(a.date))
            .slice(0, 20);
        
        res.json({
            patient: patient,
            streakInfo: streakInfo,
            recentData: recentData,
            condition: patient.condition
        });
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Pair Clinician with Patient
app.post('/pair-patient', async (req, res) => {
    try {
        const { clinicianEmail, patientEmail } = req.body;
        
        const pairs = await readCSV(CLINICIAN_PATIENTS_FILE);
        const existingPair = pairs.find(pair => 
            pair.clinicianEmail === clinicianEmail && pair.patientEmail === patientEmail
        );
        
        if (existingPair) {
            return res.status(400).json({ error: 'Patient already paired' });
        }
        
        const newPair = {
            clinicianEmail,
            patientEmail,
            pairedDate: new Date().toISOString().split('T')[0]
        };
        
        await appendToCSV(CLINICIAN_PATIENTS_FILE, newPair);
        res.json({ success: true, message: 'Patient paired successfully' });
        
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get Clinician's Patients
app.get('/clinician-patients/:clinicianEmail', async (req, res) => {
    try {
        const { clinicianEmail } = req.params;
        const pairs = await readCSV(CLINICIAN_PATIENTS_FILE);
        const patients = await readCSV(USERS_FILE);
        const healthData = await readCSV(HEALTH_DATA_FILE);
        
        const patientEmails = pairs
            .filter(pair => pair.clinicianEmail === clinicianEmail)
            .map(pair => pair.patientEmail);
        
        const clinicianPatients = patients
            .filter(patient => patientEmails.includes(patient.email) && patient.role === 'patient')
            .map(patient => ({
                ...patient,
                streak: calculateStreak(healthData, patient.email),
                lastEntry: healthData
                    .filter(entry => entry.patientEmail === patient.email)
                    .sort((a, b) => new Date(b.date) - new Date(a.date))[0] || null
            }));
        
        res.json(clinicianPatients);
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Get All Patients (for clinician to pair with)
app.get('/all-patients', async (req, res) => {
    try {
        const patients = await readCSV(USERS_FILE);
        const allPatients = patients.filter(user => user.role === 'patient');
        res.json(allPatients);
    } catch (error) {
        res.status(500).json({ error: 'Internal server error' });
    }
});

// Initialize and start server
initializeDataFiles();

app.listen(PORT, () => {
    console.log(`Server running on http://localhost:${PORT}`);
    console.log('Data files initialized in ./data/ directory');
});