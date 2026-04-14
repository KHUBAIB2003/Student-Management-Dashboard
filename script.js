const form = document.getElementById('studentForm');
const tableBody = document.querySelector('#studentTable tbody');
const totalEl = document.getElementById('total');
const activeEl = document.getElementById('active');
const avgGpaEl = document.getElementById('avgGpa');
const searchEl = document.getElementById('search');
const filterStatus = document.getElementById('filterStatus');
const filterDept = document.getElementById('filterDept');

let students = [];
let db;

const DB_NAME = 'StudentDB';
const DB_VERSION = 1;
const STORE_NAME = 'students';

function debounce(func, delay) {
  let timeoutId;
  return function (...args) {
    clearTimeout(timeoutId);
    timeoutId = setTimeout(() => func.apply(this, args), delay);
  };
}

// IndexedDB Functions
async function initDB() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      db = request.result;
      resolve(db);
    };

    request.onupgradeneeded = (e) => {
      db = e.target.result;
      const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      store.createIndex('status', 'status', { unique: false });
      store.createIndex('dept', 'dept', { unique: false });
    };
  });
}

async function addStudent(student) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.add(student);

    request.onsuccess = () => {
      console.log('Added:', request.result);
      resolve(request.result);
    };
    request.onerror = () => reject(request.error);
  });
}

async function loadStudents() {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const request = store.getAll();

    request.onsuccess = () => {
      students = request.result;
      resolve(students);
    };
    request.onerror = () => reject(request.error);
  });
}

async function deleteFromDB(id) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    const request = store.delete(id);

    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

async function loadStudentsAndRender() {
  await loadStudents();
  updateTable();
  updateSummary();
}

function updateTable() {
  tableBody.innerHTML = '';
  let filtered = students.filter(s => {
    return (
      (!searchEl.value || s.name.toLowerCase().includes(searchEl.value.toLowerCase()) || s.email.toLowerCase().includes(searchEl.value.toLowerCase())) &&
      (!filterStatus.value || s.status === filterStatus.value) &&
      (!filterDept.value || s.dept === filterDept.value)
    );
  });

  filtered.forEach(s => {
    const row = document.createElement('tr');
    row.innerHTML = `
      <td>${s.name}</td>
      <td>${s.email}</td>
      <td>${s.dept}</td>
      <td>${s.gpa.toFixed(1)}</td>
      <td>${s.status}</td>
      <td class="actions">
        <button class="edit" onclick="editStudent(${s.id})">Edit</button>
        <button class="delete" onclick="deleteStudent(${s.id})">Delete</button>
      </td>`;
    tableBody.appendChild(row);
  });
}

function updateSummary() {
  totalEl.textContent = students.length;
  activeEl.textContent = students.filter(s => s.status === 'Active').length;
  const avg = students.length ? 
    (students.reduce((sum, s) => sum + s.gpa, 0) / students.length).toFixed(2) : '0.0';
  avgGpaEl.textContent = avg;
}

async function deleteStudent(id) {
  const confirmDelete = confirm('⚠️ Are you sure you want to delete this student?');
  if (confirmDelete) {
    await deleteFromDB(id);
    await loadStudentsAndRender();
  }
}

async function editStudent(id) {
  const s = students.find(st => st.id === id);
  if (s) {
    document.getElementById('name').value = s.name;
    document.getElementById('email').value = s.email;
    document.getElementById('dept').value = s.dept;
    document.getElementById('gpa').value = s.gpa;
    document.getElementById('status').value = s.status;
    await deleteFromDB(id);  // Delete old, user re-adds edited
    await loadStudentsAndRender();
  }
}

// Form submit handler - FIX: Add student and show in table
form.addEventListener('submit', async (e) => {
  e.preventDefault();
  try {
    const name = document.getElementById('name').value.trim();
    const email = document.getElementById('email').value.trim();
    const dept = document.getElementById('dept').value.trim();
    const gpa = parseFloat(document.getElementById('gpa').value);
    const status = document.getElementById('status').value;

if (!name || !email || !dept || gpa < 0 || gpa > 10) {
  alert("Please fill all fields correctly (GPA 0–10).");
  return;
}


    const student = {
      id: Date.now(),
      name,
      email,
      dept,
      gpa,
      status
    };

    await addStudent(student);
    form.reset();
    await loadStudentsAndRender();
    console.log('Student added:', student);
  } catch (error) {
    console.error('Add failed:', error);
    alert('Failed to add student.');
  }
});

// Optimized filter listeners
searchEl.addEventListener('input', debounce(updateTable, 300));
filterStatus.addEventListener('change', debounce(updateTable, 300));
filterDept.addEventListener('change', debounce(updateTable, 300));

// Initialize
initDB().then(() => loadStudentsAndRender()).catch(console.error);

