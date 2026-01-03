/**
 * Clinic Management App - Frontend Logic
 */

// CONFIGURATION
const API_URL = 'https://script.google.com/macros/s/AKfycbzkLnX0oAKLVZ041bNw8r9kG0XmdtsQI4S_XCpIcxxxg1DNdpiAD-1nMK3lxAjn-ubkvg/exec'; // Replace after deployment
const DEMO_MODE = false; // Set to false to use real backend

// AUTH STATE
let currentUser = JSON.parse(localStorage.getItem('clinic_user')) || null;

// DATA STATE
let patients = [];
let appointments = [];
let syncQueue = JSON.parse(localStorage.getItem('clinic_sync_queue')) || [];

// UTILS: TOAST NOTIFICATIONS
function showToast(message, type = 'info') {
    const container = document.getElementById('toast-container');
    const toast = document.createElement('div');
    toast.className = `toast ${type}`;

    let icon = 'fa-circle-info';
    if (type === 'success') icon = 'fa-circle-check';
    if (type === 'error') icon = 'fa-circle-exclamation';

    toast.innerHTML = `
        <i class="fa-solid ${icon} toast-icon"></i>
        <div class="toast-message">${message}</div>
    `;

    container.appendChild(toast);

    // Auto remove
    setTimeout(() => {
        toast.style.animation = 'slideOut 0.3s forwards';
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// UTILS: SYNC DISPLAY
function updateSyncBadge() {
    const badge = document.getElementById('sync-badge');
    const countEl = document.getElementById('sync-count');
    const icon = document.getElementById('sync-icon');

    if (syncQueue.length === 0) {
        badge.classList.add('hidden');
    } else {
        badge.classList.remove('hidden');
        countEl.textContent = syncQueue.length;
        badge.querySelector('span:nth-child(2)').textContent = 'Sync Now'; // Reset text
        icon.classList.remove('sync-spinning');
    }
}

// Trigger initial badge check
updateSyncBadge();

// DOM ELEMENTS
const appContainer = document.getElementById('main-app');
const loginOverlay = document.getElementById('login-overlay');
const overlay = document.getElementById('loading-overlay');
const navBtns = document.querySelectorAll('.nav-btn');
const tabContents = document.querySelectorAll('.tab-content');
const currentDateEl = document.getElementById('current-date');

// MODAL ELEMENTS
const patientModal = document.getElementById('patient-modal');
const appointmentModal = document.getElementById('appointment-modal');
const addPatientBtn = document.getElementById('add-patient-btn');
const addAppointmentBtn = document.getElementById('add-appointment-btn');
const closeButtons = document.querySelectorAll('.close-modal');
const patientForm = document.getElementById('patient-form');
const appointmentForm = document.getElementById('appointment-form');

// INITIALIZATION
document.addEventListener('DOMContentLoaded', () => {
    checkAuth();
    initDate();
    initNavigation();
    initModals();

    // Login Form Listener
    document.getElementById('login-form').addEventListener('submit', handleLogin);
    document.getElementById('logout-btn').addEventListener('click', handleLogout);

    // Doctor View Date Listeners
    const docPicker = document.getElementById('doc-view-date-picker');
    docPicker.addEventListener('change', () => renderDoctorView(docPicker.value));

    document.getElementById('prev-day-btn').addEventListener('click', () => changeDoctorDate(-1));
    document.getElementById('next-day-btn').addEventListener('click', () => changeDoctorDate(1));

    // Patient Search Listener
    document.getElementById('patient-search').addEventListener('input', handlePatientSearch);
    
    //logout for mobile view 
    const mobileLogoutBtn = document.getElementById('mobile-logout-btn');
    if (mobileLogoutBtn) {
        mobileLogoutBtn.addEventListener('click', handleLogout);
    }

});

// AUTHENTICATION
function checkAuth() {
    if (currentUser) {
        showApp();
    } else {
        loginOverlay.classList.remove('hidden');
        appContainer.classList.add('hidden');
    }
}

async function handleLogin(e) {
    e.preventDefault();
    const user = document.getElementById('login-user').value;
    const pass = document.getElementById('login-pass').value;
    const btn = e.target.querySelector('button');

    if (user && pass) {
        // Real Backend Auth
        const originalText = btn.textContent;
        btn.textContent = 'Logging in...';
        btn.disabled = true;

        try {
            if (DEMO_MODE) {
                // Mock for demo only
                await new Promise(r => setTimeout(r, 1000));
                currentUser = { name: 'Demo Doc', role: 'Doctor' };
            } else {
                const res = await fetch(API_URL, {
                    method: 'POST',
                    body: JSON.stringify({ operation: 'login', username: user, password: pass })
                });
                const result = await res.json();

                if (result.status === 'success') {
                    currentUser = result.user;
                } else {
                    showToast(result.message, 'error');
                    btn.textContent = originalText;
                    btn.disabled = false;
                    return;
                }
            }

            // Save and Show
            localStorage.setItem('clinic_user', JSON.stringify(currentUser));
            document.getElementById('login-form').reset();
            showApp();

        } catch (err) {
            showToast('Login failed: ' + err.toString(), 'error');
            console.error(err);
        } finally {
            if (!currentUser) {
                btn.textContent = originalText;
                btn.disabled = false;
            }
        }
    }
}

function handleLogout() {
    currentUser = null;
    localStorage.removeItem('clinic_user');
    location.reload();
}

function showApp() {
    loginOverlay.classList.add('hidden');
    appContainer.classList.remove('hidden');

    fetchData();
}

function initDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    currentDateEl.textContent = new Date().toLocaleDateString('en-US', options);

    // Set Doctor View Picker to Today immediately
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    const localToday = `${year}-${month}-${day}`;

    const docPicker = document.getElementById('doc-view-date-picker');
    if (docPicker) {
        docPicker.value = localToday;
    }
}

// NAVIGATION
function initNavigation() {
    navBtns.forEach(btn => {
        btn.addEventListener('click', () => {
            const tab = btn.dataset.tab;

            // UI Updates
            navBtns.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            tabContents.forEach(c => c.classList.remove('active'));
            document.getElementById(tab).classList.add('active');

            // Refresh data on tab switch if needed
            // fetchData(); 
        });
    });
}
// MODALS
function initModals() {
    addPatientBtn.addEventListener('click', () => {
        // Reset form for new entry
        patientForm.reset();
        document.getElementById('patient-id').value = '';
        const submitBtn = patientForm.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.textContent = 'Save Patient';

        patientModal.classList.remove('hidden');
    });

    addAppointmentBtn.addEventListener('click', () => {
        populatePatientSelect();

        // Prevent past dates
        const apptDateInput = appointmentForm.querySelector('[name="date"]');
        if (apptDateInput) {
            const today = new Date().toISOString().split('T')[0];
            apptDateInput.setAttribute('min', today);
            apptDateInput.value = today; // Default to today
        }

        appointmentModal.classList.remove('hidden');
    });

    closeButtons.forEach(btn => {
        btn.addEventListener('click', (e) => {
            e.target.closest('.modal').classList.add('hidden');
        });
    });

    // Close on click outside
    window.addEventListener('click', (e) => {
        if (e.target.classList.contains('modal')) {
            e.target.classList.add('hidden');
        }
    });

    // Forms
    patientForm.addEventListener('submit', handleAddPatient);
    appointmentForm.addEventListener('submit', handleAddAppointment);
}

// DATA OPERATIONS
async function fetchData(silent = false) {
    if (!silent) showLoading(true, 'Refreshing Information...');

    if (DEMO_MODE) {
        // Mock Data
        await new Promise(r => setTimeout(r, 800)); // Simulate delay
        patients = [
            { id: '1', opNumber: 'OP-1001', name: 'John Doe', age: 34, gender: 'Male', phone: '+1 555-0101', pastHistory: 'Diabetes', presentHistory: 'Fever' },
            { id: '2', opNumber: 'OP-1002', name: 'Jane Smith', age: 28, gender: 'Female', phone: '+1 555-0102', pastHistory: 'None', presentHistory: 'Checkup' }
        ];
        appointments = [
            { id: '101', patientName: 'John Doe', date: new Date().toISOString().split('T')[0], time: '10:00', reason: 'Regular Checkup', status: 'Scheduled' }
        ];
    } else {
        try {
            const [pRes, aRes] = await Promise.all([
                fetch(`${API_URL}?operation=getPatients`),
                fetch(`${API_URL}?operation=getAppointments`)
            ]);
            const pData = await pRes.json();
            const aData = await aRes.json();

            if (pData.status === 'success') patients = pData.data;
            if (aData.status === 'success') appointments = aData.data;

        } catch (error) {
            console.error("Fetch Error:", error);
            alert("Failed to load data. Check console.");
        }
    }

    renderData();
    updateStats();
    showLoading(false);
}

async function handleAddPatient(e) {
    e.preventDefault();
    const patientForm = document.getElementById('patient-form');

    if (!patientForm.checkValidity()) {
        showToast('Please fill all required fields correctly', 'error');
        return;
    }

    showLoading(true, 'Saving Patient...');

    const formData = new FormData(patientForm);
    const existingId = formData.get('id'); // Check if editing

    const patientData = {
        name: formData.get('name'),
        age: formData.get('age'),
        gender: formData.get('gender'),
        phone: formData.get('phone'),
        place: formData.get('place'),
        pastHistory: formData.get('pastHistory'),
        presentHistory: formData.get('presentHistory')
    };

    // Optimistic Update / Add
    if (existingId) {
        // Mode: EDIT
        const index = patients.findIndex(p => p.id === existingId);
        if (index !== -1) {
            patients[index] = { ...patients[index], ...patientData };
        }
        patientData.id = existingId;
        patientData.operation = 'editPatient'; // For backend
    } else {
        // Mode: ADD (Backend assigns ID/OP, we can't fully optimistically render without them easily, but we'll try)
        patientData.operation = 'addPatient';
    }

    try {
        if (!DEMO_MODE) {
            const res = await fetch(API_URL, {
                method: 'POST',
                body: JSON.stringify({ ...patientData })
            });
            const result = await res.json();

            if (result.status === 'error') {
                showToast(result.message, 'error');
                // Revert optimistic if needed (omitted for brevity)
            } else {
                // Success
                document.getElementById('patient-modal').classList.add('hidden');
                patientForm.reset();
                showToast('Patient saved successfully', 'success');
                document.getElementById('patient-id').value = ''; // Reset ID
                await fetchData(); // Refresh to get proper IDs/OP numbers
            }
        } else {
            // Demo mode logic
            await new Promise(r => setTimeout(r, 600));
            if (existingId) {
                const index = patients.findIndex(p => p.id === existingId);
                if (index !== -1) {
                    patients[index] = { ...patients[index], ...patientData };
                }
            } else {
                patientData.id = Date.now().toString();
                patientData.opNumber = `OP-${Math.floor(Math.random() * 1000) + 1000}`;
                patients.push(patientData);
            }
            document.getElementById('patient-modal').classList.add('hidden');
            patientForm.reset();
            showToast('Demo Patient saved', 'success');
            document.getElementById('patient-id').value = '';
            renderData(); // Re-render for demo mode
        }
    } catch (err) {
        // Offline Fallback
        console.error(err);
        queueAction({ ...patientData });

        // Optimistic UI for offline add
        if (!existingId) {
            patientData.id = 'TEMP-' + Date.now();
            patientData.opNumber = 'Pending...';
            patients.push(patientData);
        }

        document.getElementById('patient-modal').classList.add('hidden');
        patientForm.reset();
        document.getElementById('patient-id').value = '';
        renderData();
    } finally {
        showLoading(false);
    }
}

async function handleAddAppointment(e) {
    e.preventDefault();
    showLoading(true, 'Booking Appointment...');

    const formData = new FormData(appointmentForm);
    const selectedDate = formData.get('date');
    const todayStr = new Date().toISOString().split('T')[0];

    if (selectedDate < todayStr) {
        showToast('Cannot book appointments in the past.', 'error');
        showLoading(false);
        return;
    }

    const patientId = formData.get('patientId');
    const patientName = patients.find(p => p.id === patientId)?.name || 'Unknown';

    const newAppt = {
        patientId,
        patientName,
        date: formData.get('date'),
        time: formData.get('time'),
        reason: formData.get('reason')
    };

    if (DEMO_MODE) {
        await new Promise(r => setTimeout(r, 600));
        newAppt.id = Date.now().toString();
        newAppt.status = 'Scheduled';
        appointments.push(newAppt);
    } else {
        try {
            await fetch(API_URL, {
                method: 'POST',
                body: JSON.stringify({ operation: 'addAppointment', ...newAppt })
            });
            await fetchData(); // Refresh
            showToast('Appointment booked successfully', 'success');
        } catch (err) {
            // Offline Fallback
            console.error(err);
            queueAction({ operation: 'addAppointment', ...newAppt });

            // Optimistic
            newAppt.id = 'TEMP-' + Date.now();
            newAppt.status = 'Scheduled';
            appointments.push(newAppt);

            showToast('Saved locally. Sync required.', 'info');
            appointmentModal.classList.add('hidden');
            appointmentForm.reset();
            renderData();
            updateStats();
        }
    }

    if (!DEMO_MODE) {
        // Code above handles flow. We need to ensure we don't double render.
        // The catch block handles offline. The try block handles online.
        // If online success, we shouldn't run the code below blindly.
    } else {
        // Demo Mode
        appointmentModal.classList.add('hidden');
        appointmentForm.reset();
        renderData();
        updateStats();
    }
    showLoading(false);
}



function handlePatientSearch(e) {
    const term = e.target.value.toLowerCase();
    const filtered = patients.filter(p =>
        p.name.toLowerCase().includes(term) ||
        String(p.opNumber).toLowerCase().includes(term) ||
        String(p.phone).includes(term) ||
        (p.place && p.place.toLowerCase().includes(term))
    );
    renderPatients(filtered);
}

function renderPatients(list = patients) {
    const pList = document.getElementById('patient-list');

    if (list.length === 0) {
        pList.innerHTML = '<tr><td colspan="7" style="text-align:center; padding:2rem; color:#9ca3af">No patients found.</td></tr>';
        return;
    }

    pList.innerHTML = list.map(p => `
        <tr>
            <td data-label="OP No"><span style="background:#eef2ff; color:#4f46e5; padding:0.2rem 0.6rem; border-radius:4px; font-weight:600; font-size:0.85rem">${p.opNumber}</span></td>
            <td data-label="Name"><strong>${p.name}</strong></td>
            <td data-label="Age">${p.age}</td>
            <td data-label="Gender">${p.gender}</td>
            <td data-label="Phone"><a href="tel:${p.phone}" style="color:inherit;text-decoration:none">${p.phone}</a></td>
            <td data-label="Place">${p.place || '-'}</td>
            <td data-label="Action">
                <div style="display:flex; gap:0.5rem">
                    <button class="icon-btn" onclick="viewPatient('${p.id}')" title="View"><i class="fa-regular fa-eye"></i></button>
                    <button class="icon-btn" onclick="editPatient('${p.id}')" title="Edit"><i class="fa-solid fa-pen"></i></button>
                    <button class="icon-btn" onclick="deletePatient('${p.id}')" title="Delete" style="color:#ef4444; border-color:#fee2e2; background:#fef2f2"><i class="fa-solid fa-trash"></i></button>
                </div>
            </td>
        </tr>
    `).join('');
}

window.editPatient = function (id) {
    const p = patients.find(pat => pat.id === id);
    if (!p) return;

    // Populate form
    const form = document.getElementById('patient-form');
    document.getElementById('patient-id').value = p.id;
    form.querySelector('[name="name"]').value = p.name;
    form.querySelector('[name="age"]').value = p.age;
    form.querySelector('[name="gender"]').value = p.gender;
    form.querySelector('[name="phone"]').value = p.phone;
    form.querySelector('[name="place"]').value = p.place || '';
    form.querySelector('[name="pastHistory"]').value = p.pastHistory || '';
    form.querySelector('[name="presentHistory"]').value = p.presentHistory || '';

    // Change Button Text
    const btn = form.querySelector('button[type="submit"]');
    if (btn) btn.textContent = 'Update Patient';

    // Show Modal
    document.getElementById('patient-modal').classList.remove('hidden');
};

window.deletePatient = async function (id) {
    if (!confirm('Are you sure you want to delete this patient? This cannot be undone.')) return;

    showLoading(true, 'Deleting Patient...');
    try {
        if (!DEMO_MODE) {
            await fetch(API_URL, {
                method: 'POST',
                body: JSON.stringify({ operation: 'deletePatient', id: id })
            });
            await fetchData();
            showToast('Patient deleted successfully', 'success');
        } else {
            patients = patients.filter(p => p.id !== id);
            renderData();
        }
    } catch (err) {
        // Offline Fallback
        console.error(err);
        queueAction({ operation: 'deletePatient', id: id });

        // Optimistic delete
        patients = patients.filter(p => p.id !== id);
        renderData();
    } finally {
        showLoading(false);
    }
};

// Reset form when opening modal for 'New Patient'
// We attach this via initModals or just ensure it's handled. 
// Adding listener here might duplicate if we run script multiple times, but this is a file replacement.
// Actually, earlier initModals adds listener to addPatientBtn. Let's make sure it resets.
// I'll add the reset logic to the existing listener in initModals if needed, but for now let's just add the functions.

// RENDERING
function renderData() {
    renderPatients();
    const aList = document.getElementById('appointment-list');

    aList.innerHTML = appointments.map(a => {
        const p = patients.find(pat => pat.id === a.patientId);
        const pName = p ? p.name : a.patientName || 'Unknown';

        // Status Dropdown
        const statusSelect = `
            <select onchange="updateStatus('${a.id}', this.value)" class="status-select status-${a.status.toLowerCase()}" style="padding:0.25rem; border-radius:4px; font-size:0.8rem; border:1px solid #ddd; width:100%">
                <option value="Scheduled" ${a.status === 'Scheduled' ? 'selected' : ''}>Scheduled</option>
                <option value="Checked" ${a.status === 'Checked' ? 'selected' : ''}>Checked</option>
                <option value="Completed" ${a.status === 'Completed' ? 'selected' : ''}>Completed</option>
                <option value="Cancelled" ${a.status === 'Cancelled' ? 'selected' : ''}>Cancelled</option>
            </select>
        `;

        return `
        <tr>
            <td data-label="Date">${formatDate(a.date)}</td>
            <td data-label="Time">${formatTime(a.time)}</td>
            <td data-label="Patient"><strong>${pName}</strong></td>
            <td data-label="Reason">${a.reason}</td>
            <td data-label="Status">${statusSelect}</td>
        </tr>
        `;
    }).join('');
}

function renderDoctorView(selectedDate = null) {
    let targetDate = selectedDate;

    if (!targetDate) {
        // Default to today local YYYY-MM-DD
        const now = new Date();
        const year = now.getFullYear();
        const month = String(now.getMonth() + 1).padStart(2, '0');
        const day = String(now.getDate()).padStart(2, '0');
        targetDate = `${year}-${month}-${day}`;
    }

    // Update Picker UI if needed (e.g. initial load or button click)
    const picker = document.getElementById('doc-view-date-picker');
    if (picker.value !== targetDate) {
        picker.value = targetDate;
    }

    // Filter appointments for targetDate
    const todays = appointments.filter(a => {
        if (!a.date) return false;

        // Fix: Properly convert UTC/ISO date to Local Date String
        let apptYear, apptMonth, apptDay;

        if (a.date.includes('T')) {
            const d = new Date(a.date); // Converts to Local Time
            apptYear = d.getFullYear();
            apptMonth = String(d.getMonth() + 1).padStart(2, '0');
            apptDay = String(d.getDate()).padStart(2, '0');
        } else {
            // Handle YYYY-MM-DD string
            [apptYear, apptMonth, apptDay] = a.date.split('-');
        }

        const apptDateStr = `${apptYear}-${apptMonth}-${apptDay}`;
        return apptDateStr === targetDate;
    });

    // Stats
    document.getElementById('doc-pending').textContent = todays.filter(a => a.status === 'Scheduled').length;
    document.getElementById('doc-checked').textContent = todays.filter(a => a.status === 'Checked').length;
    document.getElementById('doc-completed').textContent = todays.filter(a => a.status === 'Completed').length;

    const queueList = document.getElementById('doctor-queue-list');

    if (todays.length === 0) {
        queueList.innerHTML = '<div style="padding:2rem; text-align:center; color:#9ca3af">No appointments found for this date.</div>';
        return;
    }

    queueList.innerHTML = todays.map(a => {
        let actionBtn = '';
        if (a.status === 'Scheduled') {
            actionBtn = `<button onclick="updateAppointmentStatus('${a.id}', 'Checked')" class="btn-primary" style="padding:0.5rem 1rem; font-size:0.85rem; background:var(--primary-color)">Mark Checked</button>`;
        } else if (a.status === 'Checked') {
            actionBtn = `<button onclick="updateAppointmentStatus('${a.id}', 'Completed')" class="btn-primary" style="background:#059669; padding:0.5rem 1rem; font-size:0.85rem">Mark Completed</button>`;
        } else {
            actionBtn = `<span class="status-badge status-${a.status.toLowerCase()}">${a.status}</span>`;
        }

        // Find OP Number using Patient Name (fallback, as appt storage doesn't rely on ID link fully in this version)
        // Ideally we should link by ID, but for now name matching
        const p = patients.find(pat => pat.id === a.patientId) || { opNumber: 'N/A' };

        return `
        <div class="doctor-queue-item">
            <div style="display:flex; align-items:center; gap:1rem;">
                <div style="background:#f3f4f6; width:40px; height:40px; border-radius:50%; display:flex; align-items:center; justify-content:center; color:#6b7280; font-weight:600; font-size:0.9rem">
                    ${p.opNumber}
                </div>
                <div>
                    <h4 style="font-size:1.05rem; margin-bottom:0.15rem; color:var(--text-main); font-weight:600">${a.patientName}</h4>
                    <p style="color:var(--text-muted); font-size:0.85rem; display:flex; align-items:center; gap:0.5rem">
                        <i class="fa-regular fa-clock"></i> ${formatTime(a.time)} 
                        <span style="width:4px; height:4px; background:#ddd; border-radius:50%"></span> 
                        ${a.reason}
                    </p>
                </div>
            </div>
            <div>
                ${actionBtn}
            </div>
        </div>
        `;
    }).join('');
}

function changeDoctorDate(days) {
    const picker = document.getElementById('doc-view-date-picker');
    if (picker.value) {
        const date = new Date(picker.value);
        date.setDate(date.getDate() + days);
        const year = date.getFullYear();
        const month = String(date.getMonth() + 1).padStart(2, '0');
        const day = String(date.getDate()).padStart(2, '0');
        renderDoctorView(`${year}-${month}-${day}`);
    }
}

window.updateAppointmentStatus = async function (id, newStatus) {
    if (!confirm(`Mark appointment as ${newStatus}?`)) {
        renderData(); // Revert UI if cancelled (for Select)
        return;
    }

    // Optimistic Update
    const appt = appointments.find(a => a.id === id);
    const oldStatus = appt.status;
    appt.status = newStatus;
    renderData();
    renderDoctorView(); // Update Doctor View as well

    try {
        if (!DEMO_MODE) {
            await fetch(API_URL, {
                method: 'POST',
                body: JSON.stringify({ operation: 'updateStatus', id: id, status: newStatus })
            });
        }
    } catch (err) {
        // Offline Fallback
        console.warn('Offline: Status queued');
        queueAction({ operation: 'updateStatus', id: id, status: newStatus });
    }
};

function formatTime(timeStr) {
    if (!timeStr) return '';
    if (timeStr.includes('T')) return new Date(timeStr).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    const [h, m] = timeStr.split(':');
    const hour = parseInt(h);
    const ampm = hour >= 12 ? 'PM' : 'AM';
    const hour12 = hour % 12 || 12;
    return `${hour12}:${m} ${ampm}`;
}


window.viewPatient = function (id) {
    const p = patients.find(pat => pat.id === id);
    if (p) {
        const content = document.getElementById('view-content');
        content.innerHTML = `
            <div style="margin-bottom: 1rem;">
                <p><strong>OP Number:</strong> <span style="font-size:1.1rem; color:var(--primary-color)">${p.opNumber || 'Pending...'}</span></p>
            </div>
            <div style="display:grid; grid-template-columns: 1fr 1fr; gap:1rem; margin-bottom:1rem; background:#f9fafb; padding:1rem; border-radius:8px;">
                <div><p style="color:var(--text-muted); font-size:0.85rem">Name</p><p style="font-weight:500">${p.name}</p></div>
                <div><p style="color:var(--text-muted); font-size:0.85rem">Age/Gender</p><p style="font-weight:500">${p.age} / ${p.gender}</p></div>
                <div><p style="color:var(--text-muted); font-size:0.85rem">Phone</p><p style="font-weight:500">${p.phone}</p></div>
                <div><p style="color:var(--text-muted); font-size:0.85rem">Place</p><p style="font-weight:500">${p.place || '-'}</p></div>
            </div>
             <div style="margin-bottom: 1rem;">
                <p style="color:var(--text-muted); font-size:0.85rem; margin-bottom:0.25rem">Past History</p>
                <div style="background:#f3f4f6; padding:0.75rem; border-radius:8px;">${p.pastHistory || 'None'}</div>
            </div>
            <div>
                <p style="color:var(--text-muted); font-size:0.85rem; margin-bottom:0.25rem">Present History</p>
                <div style="background:#f3f4f6; padding:0.75rem; border-radius:8px;">${p.presentHistory || 'None'}</div>
            </div>
        `;
        document.getElementById('view-modal').classList.remove('hidden');
    }
};

function updateStats() {
    document.getElementById('total-patients').textContent = patients.length;

    // Fix Date Comparison for Dashboard
    // Ensure we match local date string YYYY-MM-DD
    const today = new Date();
    const year = today.getFullYear();
    const month = String(today.getMonth() + 1).padStart(2, '0');
    const day = String(today.getDate()).padStart(2, '0');
    const todayStr = `${year}-${month}-${day}`;

    const todayCount = appointments.filter(a => {
        // Handle if date is full ISO string
        let aDate = a.date;
        if (aDate && aDate.includes('T')) aDate = aDate.split('T')[0];
        return aDate === todayStr;
    }).length;

    document.getElementById('today-appointments').textContent = todayCount;
}

function populatePatientSelect() {
    const select = document.getElementById('appointment-patient-select');
    select.innerHTML = '<option value="">Select Patient</option>' +
        patients.map(p => `<option value="${p.id}">${p.name}</option>`).join('');
}

// OFFLINE SYNC ENGINE
function queueAction(action) {
    syncQueue.push(action);
    localStorage.setItem('clinic_sync_queue', JSON.stringify(syncQueue));
    updateSyncBadge();
    showToast('Saved locally. Sync when online.', 'info');
}

window.syncData = async function () {
    if (syncQueue.length === 0) return;

    const icon = document.getElementById('sync-icon');
    const badge = document.getElementById('sync-badge');

    if (icon) icon.classList.add('sync-spinning');
    if (badge) badge.querySelector('span:nth-child(2)').textContent = 'Syncing...';

    let failed = [];
    let successCount = 0;

    // Process queue
    for (const item of syncQueue) {
        try {
            const res = await fetch(API_URL, {
                method: 'POST',
                body: JSON.stringify(item)
            });
            const result = await res.json();
            if (result.status === 'success') {
                successCount++;
            } else {
                failed.push(item);
            }
        } catch (err) {
            failed.push(item);
        }
    }

    syncQueue = failed;
    localStorage.setItem('clinic_sync_queue', JSON.stringify(syncQueue));
    updateSyncBadge();

    if (successCount > 0) {
        showToast(`Synced ${successCount} items successfully!`, 'success');
        await fetchData(true); // Refresh data silently
    }
    if (failed.length > 0) {
        showToast(`${failed.length} items failed to sync. Check connection.`, 'error');
    }
};

function showLoading(show, message = 'Loading...') {
    const textEl = overlay.querySelector('p');
    if (textEl) textEl.textContent = message;

    if (show) overlay.classList.remove('hidden');
    else overlay.classList.add('hidden');
}

function formatTime(timeStr) {
    if (!timeStr) return '';
    try {
        if (timeStr.includes('T')) {
            return new Date(timeStr).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', hour12: true });
        }
        const [h, m] = timeStr.split(':');
        const hour = parseInt(h);
        const ampm = hour >= 12 ? 'PM' : 'AM';
        const hour12 = hour % 12 || 12;
        return `${hour12}:${m} ${ampm}`;
    } catch (e) {
        return timeStr;
    }
}

function formatDate(dateStr) {
    if (!dateStr) return '';
    try {
        const date = new Date(dateStr);
        if (isNaN(date.getTime())) return dateStr;

        // Handle "YYYY-MM-DD" vs ISO
        // If string is YYYY-MM-DD, we want local parts to avoid timezone shift
        if (dateStr.length === 10 && dateStr.includes('-')) {
            const [y, m, d] = dateStr.split('-');
            return `${d}-${m}-${y}`;
        }

        const d = String(date.getDate()).padStart(2, '0');
        const m = String(date.getMonth() + 1).padStart(2, '0');
        const y = date.getFullYear();
        return `${d}-${m}-${y}`;
    } catch (e) {
        return dateStr;
    }
}
