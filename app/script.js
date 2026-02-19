// API Base URL
const API_BASE = 'http://localhost:3000';

// Global variables
let currentUser = null;
let reminderInterval = null;
let healthData = [];

// Initialize app
document.addEventListener('DOMContentLoaded', function() {
    initializeApp();
});

function initializeApp() {
    // Debug
    document.getElementById('debug-status').textContent = '';
    console.log('Dashboard script loaded');
    
    // Check if we're on dashboard page
    if (document.getElementById('logout-btn')) {
        setupDashboard();
    }
}

// Dashboard Setup
function setupDashboard() {
    // Load user data
    loadUserProfile();
    
    // Setup event listeners
    document.getElementById('logout-btn').addEventListener('click', handleLogout);
    
    // Initialize dashboard based on user role
    setTimeout(() => {
        if (currentUser) {
            if (currentUser.role === 'patient') {
                initializePatientDashboard();
            } else if (currentUser.role === 'clinician') {
                initializeClinicianDashboard();
            }
        }
    }, 100);
}

function initializePatientDashboard() {
    console.log('Initializing patient dashboard');
    
    // Show patient dashboard, hide clinician dashboard
    document.getElementById('patient-dashboard').style.display = 'block';
    document.getElementById('clinician-dashboard').style.display = 'none';
    
    // Load patient data
    loadPatientData();
    
    // Setup reminder system
    setupDailyReminder();
    
    // Setup health form
    setupHealthForm();
}

function initializeClinicianDashboard() {
    console.log('Initializing clinician dashboard');
    
    // Show clinician dashboard, hide patient dashboard
    document.getElementById('patient-dashboard').style.display = 'none';
    document.getElementById('clinician-dashboard').style.display = 'block';
    
    // Load clinician data
    loadClinicianData();
}

// Patient Data Loading
async function loadPatientData() {
    try {
        // Load dashboard summary
        const response = await fetch(`${API_BASE}/dashboard/${currentUser.email}`);
        const data = await response.json();
        
        if (response.ok) {
            updatePatientDashboard(data);
        } else {
            showNotification('Error loading dashboard data', 'error');
        }
    } catch (error) {
        console.error('Error loading patient data:', error);
        showNotification('Network error loading data', 'error');
    }
}

function updatePatientDashboard(data) {
    // Update streak information
    document.getElementById('streak-days').textContent = data.streakInfo.streak;
    
    // Update streak message
    const streakMessage = document.getElementById('streak-message');
    if (data.streakInfo.streak === 0) {
        streakMessage.textContent = 'Start your streak today!';
    } else if (data.streakInfo.streak < 7) {
        streakMessage.textContent = `Keep going! ${7 - data.streakInfo.streak} days until 1 week!`;
    } else {
        streakMessage.textContent = `Amazing! ${data.streakInfo.streak} day streak!`;
    }
    
    // Update today's status
    updateTodaysStatus(data.streakInfo.todayStatus);
    
    // Update recent entries
    updateRecentEntries(data.recentData);
    
    // Update stats
    updateStats(data);
    
    // Setup condition-specific form
    setupConditionForm(data.condition);
}

function updateTodaysStatus(todayStatus) {
    const readingStatus = document.getElementById('reading-status');
    
    if (todayStatus.hasEntry) {
        readingStatus.textContent = 'Completed';
        readingStatus.className = 'status-badge completed';
        document.getElementById('health-data-form').style.display = 'none';
        document.getElementById('today-completed').style.display = 'block';
    } else {
        readingStatus.textContent = 'Pending';
        readingStatus.className = 'status-badge pending';
        document.getElementById('health-data-form').style.display = 'block';
        document.getElementById('today-completed').style.display = 'none';
    }
}

function updateRecentEntries(entries) {
    const entriesContainer = document.getElementById('recent-entries');
    
    if (entries.length === 0) {
        entriesContainer.innerHTML = '<p>No entries yet. Log your first reading!</p>';
        return;
    }
    
    // Group entries by date
    const entriesByDate = {};
    entries.forEach(entry => {
        if (!entriesByDate[entry.date]) {
            entriesByDate[entry.date] = [];
        }
        entriesByDate[entry.date].push(entry);
    });
    
    // Create HTML for entries
    let html = '';
    Object.keys(entriesByDate).slice(0, 7).forEach(date => {
        html += `<div class="entry-item">
            <div class="entry-date">${formatDate(date)}</div>
            <div class="entry-metrics">`;
        
        entriesByDate[date].forEach(entry => {
            html += `<span class="entry-metric">${entry.metricType}: ${entry.value}</span>`;
        });
        
        html += `</div></div>`;
    });
    
    entriesContainer.innerHTML = html;
}

function updateStats(data) {
    document.getElementById('total-entries').textContent = data.streakInfo.totalEntries;
    
    // Calculate weekly goal (5/7 days)
    const weeklyGoal = Math.min(100, Math.round((data.streakInfo.streak / 7) * 100));
    document.getElementById('weekly-goal').textContent = `${weeklyGoal}%`;
    
    // Calculate average reading (simplified)
    if (data.recentData.length > 0) {
        const readings = data.recentData.filter(entry => entry.metricType.includes('Blood'));
        if (readings.length > 0) {
            const avg = readings.reduce((sum, entry) => sum + parseInt(entry.value), 0) / readings.length;
            document.getElementById('avg-reading').textContent = Math.round(avg);
        }
    }
}

// Health Form Management
function setupHealthForm() {
    const form = document.getElementById('health-data-form');
    form.addEventListener('submit', handleHealthDataSubmit);
}

// Enhanced function to setup condition-specific forms
function setupConditionForm(condition) {
    const container = document.getElementById('condition-fields');
    const selector = document.getElementById('reading-type-selector');
    
    let html = '';
    let selectorHtml = '';
    
    // Create reading type selector based on condition
    switch(condition) {
        case 'Diabetes':
            selectorHtml = `
                <button type="button" class="reading-type-btn active" data-type="Fasting Blood Sugar">
                    Fasting Sugar
                    <div class="btn-description">Morning reading</div>
                </button>
                <button type="button" class="reading-type-btn" data-type="Post-Meal Blood Sugar">
                    Post-Meal Sugar
                    <div class="btn-description">2 hours after meal</div>
                </button>
            `;
            html = `<div class="form-group">
                <label id="metric-label" for="health-value">Blood Sugar (mg/dL)</label>
                <input type="number" id="health-value" min="50" max="400" placeholder="e.g., 120" required>
                <small>Normal range: 70-130 mg/dL (fasting)</small>
            </div>`;
            break;
            
        case 'Hypertension':
            selectorHtml = `
                <button type="button" class="reading-type-btn active" data-type="Blood Pressure">
                    Blood Pressure
                    <div class="btn-description">Systolic/Diastolic</div>
                </button>
                <button type="button" class="reading-type-btn" data-type="Heart Rate">
                    Heart Rate
                    <div class="btn-description">Pulse measurement</div>
                </button>
            `;
            // BP fields are handled separately
            html = `<div class="form-group" style="display: none;">
                <label id="metric-label" for="health-value">Reading Value</label>
                <input type="number" id="health-value" placeholder="Enter your reading">
            </div>`;
            break;
            
        case 'Asthma':
            selectorHtml = `
                <button type="button" class="reading-type-btn active" data-type="Peak Flow">
                    Peak Flow
                    <div class="btn-description">Lung function</div>
                </button>
                <button type="button" class="reading-type-btn" data-type="Symptom Score">
                    Symptoms
                    <div class="btn-description">1-10 scale</div>
                </button>
            `;
            html = `<div class="form-group">
                <label id="metric-label" for="health-value">Peak Flow (L/min)</label>
                <input type="number" id="health-value" min="100" max="800" placeholder="e.g., 450" required>
                <small>Your personal best: </small>
            </div>`;
            break;
            
        case 'Arthritis':
            selectorHtml = `
                <button type="button" class="reading-type-btn active" data-type="Pain Level">
                    Pain Level
                    <div class="btn-description">1-10 scale</div>
                </button>
                <button type="button" class="reading-type-btn" data-type="Stiffness Level">
                    Stiffness
                    <div class="btn-description">1-10 scale</div>
                </button>
            `;
            html = `<div class="form-group">
                <label id="metric-label" for="health-value">Pain Level (1-10)</label>
                <input type="number" id="health-value" min="1" max="10" placeholder="e.g., 3" required>
                <small>1 = No pain, 10 = Worst pain</small>
            </div>`;
            break;
            
        case 'COPD':
            selectorHtml = `
                <button type="button" class="reading-type-btn active" data-type="Oxygen Saturation">
                    Oxygen Level
                    <div class="btn-description">SpO2 percentage</div>
                </button>
                <button type="button" class="reading-type-btn" data-type="Breathlessness Score">
                    Breathlessness
                    <div class="btn-description">1-10 scale</div>
                </button>
            `;
            html = `<div class="form-group">
                <label id="metric-label" for="health-value">Oxygen Saturation (%)</label>
                <input type="number" id="health-value" min="80" max="100" placeholder="e.g., 98" required>
                <small>Normal range: 95-100%</small>
            </div>`;
            break;
            
        default:
            selectorHtml = `<button type="button" class="reading-type-btn active" data-type="General Reading">General Reading</button>`;
            html = `<div class="form-group">
                <label id="metric-label" for="health-value">Reading Value</label>
                <input type="number" id="health-value" placeholder="Enter your reading" required>
            </div>`;
    }
    
    selector.innerHTML = selectorHtml;
    container.innerHTML = html;
    
    // Add event listeners to reading type buttons
    const buttons = selector.querySelectorAll('.reading-type-btn');
    buttons.forEach(btn => {
        btn.addEventListener('click', function() {
            buttons.forEach(b => b.classList.remove('active'));
            this.classList.add('active');
            updateFormForMetricType(this.dataset.type);
        });
    });
    
    // Initialize with first button active
    if (buttons.length > 0) {
        updateFormForMetricType(buttons[0].dataset.type);
    }
}

// Enhanced function to update form based on metric type
function updateFormForMetricType(metricType) {
    const label = document.getElementById('metric-label');
    const input = document.getElementById('health-value');
    const bpContainer = document.getElementById('bp-fields');
    const normalContainer = document.getElementById('condition-fields');
    
    // Reset all fields
    input.style.display = 'block';
    input.min = '';
    input.max = '';
    input.step = 'any';
    input.placeholder = '';
    input.required = true;
    
    // Hide BP container by default, show normal container
    if (bpContainer) bpContainer.style.display = 'none';
    if (normalContainer) normalContainer.style.display = 'block';
    
    switch(metricType) {
        case 'Fasting Blood Sugar':
            label.textContent = 'Fasting Blood Sugar (mg/dL)';
            input.placeholder = 'e.g., 120';
            input.min = 50;
            input.max = 400;
            break;
            
        case 'Post-Meal Blood Sugar':
            label.textContent = 'Post-Meal Blood Sugar (mg/dL)';
            input.placeholder = 'e.g., 180';
            input.min = 50;
            input.max = 400;
            break;
            
        case 'Blood Pressure':
            // Special handling for BP - show two inputs
            if (bpContainer) {
                bpContainer.style.display = 'grid';
                if (normalContainer) normalContainer.style.display = 'none';
                
                // Add real-time BP classification
                const systolicInput = document.getElementById('bp-systolic');
                const diastolicInput = document.getElementById('bp-diastolic');
                
                const updateBPClassification = () => {
                    const systolic = parseInt(systolicInput.value);
                    const diastolic = parseInt(diastolicInput.value);
                    classifyBloodPressure(systolic, diastolic);
                };
                
                systolicInput.addEventListener('input', updateBPClassification);
                diastolicInput.addEventListener('input', updateBPClassification);
            }
            break;
            
        case 'Heart Rate':
            label.textContent = 'Heart Rate (BPM)';
            input.placeholder = 'e.g., 72';
            input.min = 40;
            input.max = 200;
            break;
            
        case 'Peak Flow':
            label.textContent = 'Peak Flow Reading (L/min)';
            input.placeholder = 'e.g., 450';
            input.min = 100;
            input.max = 800;
            break;
            
        case 'Symptom Score':
            label.textContent = 'Asthma Symptom Score (1-10)';
            input.placeholder = '1 (no symptoms) to 10 (severe)';
            input.min = 1;
            input.max = 10;
            input.step = '1';
            break;
            
        case 'Pain Level':
            label.textContent = 'Pain Level (1-10 Scale)';
            input.placeholder = '1 (no pain) to 10 (worst pain)';
            input.min = 1;
            input.max = 10;
            input.step = '1';
            break;
            
        case 'Stiffness Level':
            label.textContent = 'Stiffness Level (1-10 Scale)';
            input.placeholder = '1 (no stiffness) to 10 (severe)';
            input.min = 1;
            input.max = 10;
            input.step = '1';
            break;
            
        case 'Oxygen Saturation':
            label.textContent = 'Oxygen Saturation (%)';
            input.placeholder = 'e.g., 98';
            input.min = 80;
            input.max = 100;
            break;
            
        case 'Breathlessness Score':
            label.textContent = 'Breathlessness Score (1-10)';
            input.placeholder = '1 (no breathlessness) to 10 (severe)';
            input.min = 1;
            input.max = 10;
            input.step = '1';
            break;
            
        default:
            label.textContent = 'Reading Value';
            input.placeholder = 'Enter your reading';
    }
}

// Blood Pressure Classification Function
function classifyBloodPressure(systolic, diastolic) {
    const classificationEl = document.getElementById('bp-classification');
    
    if (!systolic || !diastolic) {
        classificationEl.textContent = 'Enter values to see classification';
        classificationEl.className = '';
        return;
    }
    
    let classification = '';
    let className = '';
    
    if (systolic < 90 || diastolic < 60) {
        classification = 'Low Blood Pressure';
        className = 'bp-low';
    } else if (systolic < 120 && diastolic < 80) {
        classification = 'Normal';
        className = 'bp-normal';
    } else if (systolic < 130 && diastolic < 80) {
        classification = 'Elevated';
        className = 'bp-elevated';
    } else if (systolic < 140 || diastolic < 90) {
        classification = 'Hypertension Stage 1';
        className = 'bp-hypertension1';
    } else if (systolic < 180 || diastolic < 120) {
        classification = 'Hypertension Stage 2';
        className = 'bp-hypertension2';
    } else {
        classification = 'Hypertensive Crisis - Seek Medical Care';
        className = 'bp-crisis';
    }
    
    classificationEl.textContent = classification;
    classificationEl.className = className;
}

function updateMetricLabel(metricType) {
    const label = document.getElementById('metric-label');
    const input = document.getElementById('health-value');
    const bpContainer = document.getElementById('bp-fields');
    
    // Reset all fields
    input.style.display = 'block';
    input.min = '';
    input.max = '';
    input.step = 'any';
    input.placeholder = '';
    
    // Hide BP container by default
    if (bpContainer) bpContainer.style.display = 'none';
    
    switch(metricType) {
        case 'Fasting Blood Sugar':
            label.textContent = 'Fasting Blood Sugar (mg/dL)';
            input.placeholder = 'e.g., 120 (70-130 normal range)';
            input.min = 50;
            input.max = 400;
            break;
            
        case 'Post-Meal Blood Sugar':
            label.textContent = 'Post-Meal Blood Sugar (mg/dL)';
            input.placeholder = 'e.g., 180 (less than 180 target)';
            input.min = 50;
            input.max = 400;
            break;
            
        case 'Blood Pressure':
            // Special handling for BP - show two inputs
            label.textContent = 'Blood Pressure (mmHg)';
            if (bpContainer) {
                bpContainer.style.display = 'grid';
                input.style.display = 'none';
            }
            break;
            
        case 'Heart Rate':
            label.textContent = 'Heart Rate (BPM)';
            input.placeholder = 'e.g., 72 (60-100 normal range)';
            input.min = 40;
            input.max = 200;
            break;
            
        case 'Peak Flow':
            label.textContent = 'Peak Flow Reading (L/min)';
            input.placeholder = 'e.g., 450 (varies by person)';
            input.min = 100;
            input.max = 800;
            break;
            
        case 'Symptom Score':
            label.textContent = 'Asthma Symptom Score (1-10)';
            input.placeholder = '1 (no symptoms) to 10 (severe)';
            input.min = 1;
            input.max = 10;
            input.step = '1';
            break;
            
        case 'Pain Level':
            label.textContent = 'Pain Level (1-10 Scale)';
            input.placeholder = '1 (no pain) to 10 (worst pain)';
            input.min = 1;
            input.max = 10;
            input.step = '1';
            break;
            
        case 'Stiffness Level':
            label.textContent = 'Stiffness Level (1-10 Scale)';
            input.placeholder = '1 (no stiffness) to 10 (severe)';
            input.min = 1;
            input.max = 10;
            input.step = '1';
            break;
            
        case 'Oxygen Saturation':
            label.textContent = 'Oxygen Saturation (%)';
            input.placeholder = 'e.g., 98 (95-100% normal range)';
            input.min = 80;
            input.max = 100;
            break;
            
        case 'Breathlessness Score':
            label.textContent = 'Breathlessness Score (1-10)';
            input.placeholder = '1 (no breathlessness) to 10 (severe)';
            input.min = 1;
            input.max = 10;
            input.step = '1';
            break;
            
        default:
            label.textContent = 'Reading Value';
            input.placeholder = 'Enter your reading';
    }
}

async function handleHealthDataSubmit(e) {
    e.preventDefault();
    
    const activeButton = document.querySelector('.reading-type-btn.active');
    const metricType = activeButton ? activeButton.dataset.type : 'General Reading';
    const notes = document.getElementById('health-notes').value;
    
    let value = '';
    let value2 = '';
    
    // Handle blood pressure separately
    if (metricType === 'Blood Pressure') {
        const systolic = document.getElementById('bp-systolic').value;
        const diastolic = document.getElementById('bp-diastolic').value;
        
        if (!systolic || !diastolic) {
            showNotification('Please enter both systolic and diastolic values', 'error');
            return;
        }
        
        value = systolic;
        value2 = diastolic;
    } else {
        value = document.getElementById('health-value').value;
        if (!value) {
            showNotification('Please enter a reading value', 'error');
            return;
        }
    }
    
    try {
        const response = await fetch(`${API_BASE}/health-data`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                patientEmail: currentUser.email,
                metricType: metricType,
                value: value,
                value2: value2, // For blood pressure
                notes: notes
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Health data saved successfully!', 'success');
            document.getElementById('health-data-form').reset();
            loadPatientData(); // Reload dashboard data
            
            // Show streak celebration for milestones
            if (data.streak === 7 || data.streak === 30 || data.streak === 100) {
                showNotification(`🎉 Amazing! You've reached a ${data.streak}-day streak!`, 'success');
            }
        } else {
            showNotification(data.error || 'Error saving health data', 'error');
        }
    } catch (error) {
        console.error('Error saving health data:', error);
        showNotification('Network error saving data', 'error');
    }
}

// Reminder System
function setupDailyReminder() {
    // Set default reminder time to 9 AM
    const reminderTime = new Date();
    reminderTime.setHours(9, 0, 0, 0);
    
    // If it's already past 9 AM, set for tomorrow
    if (new Date() > reminderTime) {
        reminderTime.setDate(reminderTime.getDate() + 1);
    }
    
    startCountdown(reminderTime);
    
    // Check if today's entry is missing and show reminder
    checkTodaysEntry();
}

function startCountdown(targetTime) {
    function updateCountdown() {
        const now = new Date();
        const timeDiff = targetTime - now;
        
        if (timeDiff <= 0) {
            // Time's up - show reminder
            showReminderNotification();
            // Set next reminder for tomorrow
            targetTime.setDate(targetTime.getDate() + 1);
        }
        
        const hours = Math.floor((timeDiff % (1000 * 60 * 60 * 24)) / (1000 * 60 * 60));
        const minutes = Math.floor((timeDiff % (1000 * 60 * 60)) / (1000 * 60));
        const seconds = Math.floor((timeDiff % (1000 * 60)) / 1000);
        
        document.getElementById('next-reminder').textContent = 
            `${hours.toString().padStart(2, '0')}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    }
    
    // Update immediately and every second
    updateCountdown();
    reminderInterval = setInterval(updateCountdown, 1000);
}

function showReminderNotification() {
    const notification = `⏰ Time to log your health reading! Don't break your streak!`;
    showNotification(notification, 'warning');
    
    // Browser notification if supported
    if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('HealthSync Reminder', {
            body: notification,
            icon: '/favicon.ico'
        });
    }
}

function checkTodaysEntry() {
    // This would check if today's entry is missing and remind accordingly
    // For now, we'll rely on the status display
}

function snoozeReminder(hours) {
    const newTime = new Date();
    newTime.setHours(newTime.getHours() + hours);
    startCountdown(newTime);
    showNotification(`Reminder snoozed for ${hours} hours`, 'success');
}

function logReadingNow() {
    document.getElementById('health-data-form').scrollIntoView({ behavior: 'smooth' });
    showNotification('Ready to log your reading!', 'success');
}

function showHealthForm() {
    document.getElementById('health-data-form').style.display = 'block';
    document.getElementById('today-completed').style.display = 'none';
}

// Clinician Functions
async function loadClinicianData() {
    try {
        const response = await fetch(`${API_BASE}/clinician-patients/${currentUser.email}`);
        const patients = await response.json();
        
        const allPatientsResponse = await fetch(`${API_BASE}/all-patients`);
        const allPatients = await allPatientsResponse.json();
        
        updateClinicianDashboard(patients, allPatients);
    } catch (error) {
        console.error('Error loading clinician data:', error);
    }
}

function updateClinicianDashboard(myPatients, allPatients) {
    updatePatientsList('patients-list', myPatients, true);
    updatePatientsList('all-patients', allPatients, false);
}

function updatePatientsList(containerId, patients, isMyPatients) {
    const container = document.getElementById(containerId);
    
    if (patients.length === 0) {
        container.innerHTML = `<p>No patients found</p>`;
        return;
    }
    
    let html = '';
    patients.forEach(patient => {
        html += `<div class="patient-card" onclick="viewPatient('${patient.email}')">
            <div class="patient-header">
                <div class="patient-name">${patient.name}</div>
                <div class="patient-streak">${patient.streak || 0} day streak</div>
            </div>
            <div class="patient-info">
                <div><strong>Condition:</strong> ${patient.condition || 'Not specified'}</div>
                <div><strong>Age:</strong> ${patient.age || 'Not specified'}</div>
                <div><strong>Stage:</strong> ${patient.currentStage || 'Not specified'}</div>
            </div>
            ${isMyPatients ? '' : `<button onclick="pairWithPatient('${patient.email}')" class="btn-primary">Pair with Patient</button>`}
        </div>`;
    });
    
    container.innerHTML = html;
}

async function pairWithPatient(patientEmail) {
    try {
        const response = await fetch(`${API_BASE}/pair-patient`, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                clinicianEmail: currentUser.email,
                patientEmail: patientEmail
            })
        });
        
        const data = await response.json();
        
        if (data.success) {
            showNotification('Patient paired successfully!', 'success');
            loadClinicianData(); // Reload the list
        } else {
            showNotification(data.error || 'Error pairing with patient', 'error');
        }
    } catch (error) {
        console.error('Error pairing with patient:', error);
        showNotification('Network error', 'error');
    }
}

function viewPatient(patientEmail) {
    showNotification(`Viewing patient ${patientEmail} - Feature coming soon!`, 'success');
}

// Utility Functions
function loadUserProfile() {
    const user = JSON.parse(localStorage.getItem('currentUser'));
    
    if (!user) {
        window.location.href = 'index.html';
        return;
    }

    currentUser = user;
    
    document.getElementById('user-name').textContent = user.name;
    document.getElementById('user-role').textContent = user.role === 'patient' ? 'Patient' : 'Clinician';
}

function handleLogout() {
    if (reminderInterval) {
        clearInterval(reminderInterval);
    }
    localStorage.removeItem('currentUser');
    window.location.href = 'index.html';
}

function showNotification(message, type = 'info') {
    const notificationArea = document.getElementById('notification-area');
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.textContent = message;
    
    notificationArea.appendChild(notification);
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.remove();
    }, 5000);
}

function formatDate(dateString) {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date(today);
    yesterday.setDate(yesterday.getDate() - 1);
    
    if (date.toDateString() === today.toDateString()) {
        return 'Today';
    } else if (date.toDateString() === yesterday.toDateString()) {
        return 'Yesterday';
    } else {
        return date.toLocaleDateString();
    }
}

// Request notification permission
if ('Notification' in window) {
    Notification.requestPermission();
}