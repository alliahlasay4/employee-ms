const express = require('express');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs'); // Keep bcrypt or replace with another strong hashing algorithm like argon2 or scrypt
const jwt = require('jsonwebtoken');
const cookieParser = require('cookie-parser');
const path = require('path');
const app = express();
const PORT = process.env.PORT || 3000;
const JWT_SECRET = 'your_jwt_secret_key'; // !! IMPORTANT: CHANGE THIS IN PRODUCTION TO A STRONG, RANDOM KEY !!
// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());
app.use(express.static(path.join(__dirname, 'public')));
// MongoDB Connection
const DB_URI = 'mongodb://localhost:27017/acmecorp_ems';
mongoose.connect(DB_URI)
    .then(() => {
        console.log('MongoDB connected successfully!');
        createInitialAdmin();
    })
    .catch(err => console.error('MongoDB connection error:', err));
// --- MongoDB Schemas ---
const employeeSchema = new mongoose.Schema({
    empid: { type: String, required: true, unique: true }, // This is the business ID, _id is internal
    empname: { type: String, required: true },
    position: { type: String, required: true },
    department: { type: String, required: true },
    hourlyRate: { type: Number, required: true },
    hoursWorked: { type: Number, required: true },
});
















const Employee = mongoose.model('Employee', employeeSchema);
















const archivedEmployeeSchema = new mongoose.Schema({
    empid: { type: String, required: true },
    empname: { type: String, required: true },
    position: { type: String, required: true },
    department: { type: String, required: true },
    hourlyRate: { type: Number, required: true },
    hoursWorked: { type: Number, required: true },
    deletedAt: { type: Date, default: Date.now },
    deletedBy: { type: String } // Admin username or empid
});








const ArchivedEmployee = mongoose.model('ArchivedEmployee', archivedEmployeeSchema);








const userSchema = new mongoose.Schema({
    username: { type: String, required: true, unique: true },
    password: { type: String, required: true },
    role: { type: String, enum: ['employee', 'admin'], default: 'employee' }
});
// IMPORTANT: DO NOT REMOVE PASSWORD HASHING!
// This pre-save hook automatically hashes passwords before saving them.
// Removing this will store passwords in plain text, which is a severe security risk.
// If you want to use a different hashing algorithm (e.g., argon2), replace bcrypt here.
userSchema.pre('save', async function(next) {
    if (this.isModified('password')) {
        this.password = await bcrypt.hash(this.password, 10);
    }
    next();
});
const User = mongoose.model('User', userSchema);
const activityLogSchema = new mongoose.Schema({
    empid: { type: String, required: true }, // This empid is the user's username (string)
    action: { type: String, required: true },
    details: { type: String },
    timestamp: { type: Date, default: Date.now }
});
const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);
// NEW SCHEMA: Attendance - empid now references Employee's _id (ObjectId)
const attendanceSchema = new mongoose.Schema({
    empid: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Employee' }, // Changed to ObjectId
    date: { type: Date, required: true },
    status: { type: String, enum: ['Present', 'Absent', 'Late'], required: true },
    checkIn: { type: Date },
    checkOut: { type: Date },
    remarks: { type: String },
    recordedBy: { type: String } // Admin who recorded it (username/empid string)
});
attendanceSchema.index({ empid: 1, date: 1 }, { unique: true }); // Ensure one attendance record per employee per day
const Attendance = mongoose.model('Attendance', attendanceSchema);








const archivedAttendanceSchema = new mongoose.Schema({
  empid: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  date: { type: Date, required: true },
  status: { type: String, enum: ['Present', 'Absent', 'Late'], required: true },
  checkIn: { type: Date },
  checkOut: { type: Date },
  remarks: { type: String },
  recordedBy: { type: String },
  deletedAt: { type: Date, default: Date.now },
  deletedBy: { type: String } // admin username/empid
});
const ArchivedAttendance = mongoose.model('ArchivedAttendance', archivedAttendanceSchema);








const archivedLeaveRequestSchema = new mongoose.Schema({
  empid: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  type: { type: String, enum: ['Sick', 'Vacation', 'Bereavement', 'Maternity', 'Paternity', 'Unpaid'], required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  requestedAt: { type: Date, required: true },
  reviewedBy: { type: String },
  reviewedAt: { type: Date },
  deletedAt: { type: Date, default: Date.now },
  deletedBy: { type: String } // admin who deleted
});








const ArchivedLeaveRequest = mongoose.model('ArchivedLeaveRequest', archivedLeaveRequestSchema);




const overtimeUndertimeSchema = new mongoose.Schema({
  empid: { type: mongoose.Schema.Types.ObjectId, ref: 'Employee', required: true },
  type: { type: String, enum: ['Overtime', 'Undertime'], required: true },
  date: { type: Date, required: true },
  hours: { type: Number, required: true },
  reason: { type: String, required: true },
  status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
  requestedAt: { type: Date, default: Date.now },
  reviewedBy: { type: String },
  reviewedAt: { type: Date }
});
const OvertimeUndertime = mongoose.model('OvertimeUndertime', overtimeUndertimeSchema);




































































// NEW SCHEMA: Leave - empid now references Employee's _id (ObjectId)
const leaveSchema = new mongoose.Schema({
    empid: { type: mongoose.Schema.Types.ObjectId, required: true, ref: 'Employee' }, // Changed to ObjectId
    type: { type: String, enum: ['Sick', 'Vacation', 'Bereavement', 'Maternity', 'Paternity', 'Unpaid'], required: true },
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    reason: { type: String, required: true },
    status: { type: String, enum: ['Pending', 'Approved', 'Rejected'], default: 'Pending' },
    requestedAt: { type: Date, default: Date.now },
    reviewedBy: { type: String }, // Admin who reviewed it (username/empid string)
    reviewedAt: { type: Date }
});
leaveSchema.pre('save', function(next) {
    if (this.startDate > this.endDate) {
        return next(new Error('Start date cannot be after end date for leave.'));
    }
    next();
});
const Leave = mongoose.model('Leave', leaveSchema);
// --- Authentication Middleware ---
const authenticateToken = (req, res, next) => {
    const token = req.cookies.token;
    if (!token) return res.status(401).json({ error: 'Access Denied: No token provided.', redirect: '/login.html' });
    try {
        const verified = jwt.verify(token, JWT_SECRET);
        req.user = verified;
        next();
    } catch (err) {
        res.clearCookie('token');
        res.status(403).json({ error: 'Invalid or expired token. Please log in again.', redirect: '/login.html' });
    }
};
const authorizeRole = (role) => {
    return (req, res, next) => {
        if (req.user.role !== role) {
            return res.status(403).json({ error: 'Access Denied: Insufficient permissions.' });
        }
        next();
    };
};


app.post('/employee/request-leave', authenticateToken, authorizeRole('employee'), async (req, res) => {
    const { type, startDate, endDate, reason } = req.body;
    try {
        const employee = await Employee.findOne({ empid: req.user.empid });
        if (!employee) {
            return res.status(404).json({ error: 'Employee record not found.' });
        }


        const newLeave = new Leave({
            empid: employee._id,
            type,
            startDate,
            endDate,
            reason,
            status: 'Pending'
        });


        await newLeave.save();


        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Leave Requested',
            details: `${type} leave from ${startDate} to ${endDate}`
        });


        res.status(201).json({ message: 'Leave request submitted successfully.' });
    } catch (err) {
        console.error('Error submitting leave:', err);
        res.status(500).json({ error: 'Failed to submit leave request.' });
    }
});


// Employee submits their own attendance
app.post('/employee/attendance', authenticateToken, authorizeRole('employee'), async (req, res) => {
    const { date, status, checkIn, checkOut, remarks } = req.body;
    try {
        const employee = await Employee.findOne({ empid: req.user.empid });
        if (!employee) {
            return res.status(404).json({ error: 'Employee record not found.' });
        }


        const attendanceDate = new Date(date);
        attendanceDate.setUTCHours(0, 0, 0, 0);
        const existing = await Attendance.findOne({ empid: employee._id, date: attendanceDate });
        if (existing) {
            return res.status(400).json({ error: 'Attendance for this date already exists.' });
        }


        const newAttendance = new Attendance({
            empid: employee._id,
            date: attendanceDate,
            status,
            checkIn: checkIn ? new Date(`${date}T${checkIn}`) : undefined,
            checkOut: checkOut ? new Date(`${date}T${checkOut}`) : undefined,
            remarks,
            recordedBy: req.user.empid
        });


        await newAttendance.save();


        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Attendance Submitted',
            details: `Submitted attendance on ${attendanceDate.toDateString()}`
        });


        res.status(201).json({ message: 'Attendance submitted successfully.' });
    } catch (err) {
        console.error('Employee attendance error:', err);
        res.status(500).json({ error: 'Failed to submit attendance.' });
    }
});


// Login and Logout routes
app.post('/login', async (req, res) => {
    const { username, password } = req.body;
    try {
        const user = await User.findOne({ username });
        if (!user) {
            return res.status(400).json({ error: 'Invalid username or password.' });
        }
        // IMPORTANT: Password comparison must use bcrypt.compare (or equivalent for your chosen hashing lib)
        const isMatch = await bcrypt.compare(password, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Invalid username or password.' });
        }
        const token = jwt.sign(
            { id: user._id, role: user.role, empid: user.username }, // empid here is the user's login username string
            JWT_SECRET,
            { expiresIn: '1h' }
        );
        res.cookie('token', token, {
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict'
        });
        await ActivityLog.create({
            empid: user.username,
            action: 'Login',
            details: `User ${user.username} logged in as ${user.role}`
        });
        if (user.role === 'admin') {
            res.json({ message: 'Login successful!', redirect: '/admin.html' });
        } else {
            res.json({ message: 'Login successful!', redirect: '/employee.html' });
        }
































































    } catch (err) {
        console.error('Login error:', err);
        res.status(500).json({ error: 'An unexpected error occurred during login.' });
    }
});
app.post('/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ message: 'Logged out successfully.', redirect: '/login.html' });
});
app.get('/admin.html', authenticateToken, authorizeRole('admin'), (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});
app.get('/employee.html', authenticateToken, authorizeRole('employee'), (req, res) => {
    res.sendFile(path.join(__dirname, 'public', 'employee.html'));
});
app.get('/', (req, res) => {
    res.redirect('/login.html');
});
// Employee CRUD Operations (Admin Only)
app.post('/insertEmployee', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid, empname, position, department, hourlyRate, hoursWorked } = req.body;
    try {
        const existingEmployee = await Employee.findOne({ empid });
        if (existingEmployee) {
            return res.status(400).json({ error: 'Employee ID already exists. Please use a unique ID.' });
        }
        const newEmployee = new Employee({ empid, empname, position, department, hourlyRate, hoursWorked });
        await newEmployee.save();
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Record Added',
            details: `Employee ${empname} (ID: ${empid}) added by ${req.user.empid}.`
        });
        res.status(201).json({ message: 'Employee record inserted successfully.' });
    } catch (err) {
        console.error('Error inserting employee:', err);
        res.status(500).json({ error: 'Failed to insert employee record.' });
    }
});
















app.post('/admin/recover-employee', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid } = req.body;
















    try {
        const archivedEmp = await ArchivedEmployee.findOne({ empid });
















        if (!archivedEmp) {
            return res.status(404).json({ error: 'Archived employee not found.' });
        }
















        // Recreate the employee in the active Employee collection
        const newEmployee = new Employee({
            empid: archivedEmp.empid,
            empname: archivedEmp.empname,
            position: archivedEmp.position,
            department: archivedEmp.department,
            hourlyRate: archivedEmp.hourlyRate,
            hoursWorked: archivedEmp.hoursWorked
        });
















        await newEmployee.save();
















        // Remove from archive
        await ArchivedEmployee.deleteOne({ empid });
















        // Log activity
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Record Recovered',
            details: `Archived employee ${archivedEmp.empname} (ID: ${archivedEmp.empid}) recovered by ${req.user.empid}.`
        });
















        res.json({ message: 'Employee record successfully recovered.' });
















    } catch (error) {
        console.error('Error recovering employee:', error);
        res.status(500).json({ error: 'Failed to recover employee.' });
    }
});
















app.get('/searchEmployee', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid } = req.query;
    try {
        const employee = await Employee.findOne({ empid });
        if (!employee) {
            return res.status(404).json({ error: `Employee with ID '${empid}' not found.` });
        }
        res.json(employee);
    } catch (err) {
        console.error('Error searching employee:', err);
        res.status(500).json({ error: 'Failed to search employee record.' });
    }
});
































































app.post('/updateEmployee', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid, empname, position, department, hourlyRate, hoursWorked } = req.body;
    try {
        const updatedEmployee = await Employee.findOneAndUpdate(
            { empid },
            { empname, position, department, hourlyRate, hoursWorked },
            { new: true, runValidators: true }
        );
        if (!updatedEmployee) {
            return res.status(404).json({ error: `Employee with ID '${empid}' not found for update.` });
        }
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Record Updated',
            details: `Employee ${updatedEmployee.empname} (ID: ${empid}) updated by ${req.user.empid}.`
        });
        res.json({ message: 'Employee record updated successfully.' });
    } catch (err) {
        console.error('Error updating employee:', err);
        res.status(500).json({ error: 'Failed to update employee record.' });
    }
});
































































app.post('/deleteEmployee', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid } = req.body;
    try {
        const employeeToDelete = await Employee.findOne({ empid });
















        if (!employeeToDelete) {
            return res.status(404).json({ error: `Employee with ID '${empid}' not found for deletion.` });
        }
















        // Archive the employee
        await ArchivedEmployee.create({
            ...employeeToDelete.toObject(),
            deletedBy: req.user.empid
        });
















        // Delete from original collection
        await Employee.deleteOne({ empid });
















        // Log activity
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Record Deleted',
            details: `Employee ${employeeToDelete.empname} (ID: ${employeeToDelete.empid}) deleted and archived by ${req.user.empid}.`
        });
















        res.json({ message: 'Employee record archived and deleted successfully.' });
















    } catch (err) {
        console.error('Error deleting employee:', err);
        res.status(500).json({ error: 'Failed to delete and archive employee record.' });
    }
});
















app.post('/create-employee-account', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid, password, role } = req.body;
    try {
        if (!['employee', 'admin'].includes(role)) {
            return res.status(400).json({ error: 'Invalid role specified. Must be "employee" or "admin".' });
        }
        const employeeRecord = await Employee.findOne({ empid });
        if (!employeeRecord) {
            return res.status(404).json({ error: `No employee record found for Employee ID '${empid}'. Please create the employee record first.` });
        }
































        const existingUser = await User.findOne({ username: empid });
        if (existingUser) {
            return res.status(400).json({ error: `An account for Employee ID '${empid}' already exists.` });
        }
        const newUser = new User({ username: empid, password, role });
        await newUser.save();
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Account Created',
            details: `User account for Employee ID ${empid} (${role}) created by ${req.user.empid}.`
        });
        res.status(201).json({ message: 'Employee account created successfully.' });
    } catch (err) {
        console.error('Error creating employee account:', err);
        res.status(500).json({ error: 'Failed to create employee account. Ensure the Employee ID is correct.' });
    }
});
// Analytics Endpoints (Admin Only)
app.get('/analytics/employee-count', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const count = await Employee.countDocuments();
        res.json({ count });
    } catch (err) {
        console.error('Error fetching employee count:', err);
        res.status(500).json({ error: 'Failed to fetch employee count.' });
    }
});
app.get('/analytics/employees-per-department', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const employeesPerDepartment = await Employee.aggregate([
            { $group: { _id: '$department', count: { $sum: 1 } } },
            { $sort: { _id: 1 } }
        ]);
        res.json(employeesPerDepartment);
    } catch (err) {
        console.error('Error fetching employees per department:', err);
        res.status(500).json({ error: 'Failed to fetch employees per department.' });
    }
});
app.get('/analytics/total-payroll', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const employees = await Employee.find({});
        const totalPayroll = employees.reduce((sum, emp) => {
            const grossSalary = emp.hourlyRate * emp.hoursWorked;
            const tax = grossSalary * 0.10;
            const netSalary = grossSalary - tax;
            return sum + netSalary;
        }, 0);
        res.json({ totalPayroll: parseFloat(totalPayroll.toFixed(2)) });
    } catch (err) {
        console.error('Error calculating total payroll:', err);
        res.status(500).json({ error: 'Failed to calculate total payroll.' });
    }
});
app.get('/analytics/average-salary', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const result = await Employee.aggregate([
            {
                $project: {
                    _id: 0,
                    grossSalary: { $multiply: ['$hourlyRate', '$hoursWorked'] }
                }
            },
            {
                $project: {
                    netSalary: { $subtract: ['$grossSalary', { $multiply: ['$grossSalary', 0.10] }] }
                }
            },
            {
                $group: {
                    _id: null,
                    averageSalary: { $avg: '$netSalary' }
                }
            }
        ]);
        if (result.length > 0) {
            res.json({ averageSalary: parseFloat(result[0].averageSalary.toFixed(2)) });
        } else {
            res.json({ averageSalary: 0 });
        }
    } catch (err) {
        console.error('Error calculating average salary:', err);
        res.status(500).json({ error: 'Failed to calculate average salary.' });
    }
});
app.get('/analytics/all-employees-report', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const employees = await Employee.find({});
        res.json(employees);
    } catch (err) {
        console.error('Error fetching all employees report:', err);
        res.status(500).json({ error: 'Failed to fetch employee reports.' });
    }
});
// Employee Self-Service Endpoints
app.get('/employee/my-info', authenticateToken, authorizeRole('employee'), async (req, res) => {
    try {
        const employee = await Employee.findOne({ empid: req.user.empid });
        if (!employee) {
            return res.status(404).json({ error: 'Your employee record was not found.' });
        }
        res.json(employee);
    } catch (err) {
        console.error('Error fetching employee self-info:', err);
        res.status(500).json({ error: 'Failed to retrieve your employee information.' });
    }
});
app.post('/employee/update-my-info', authenticateToken, authorizeRole('employee'), async (req, res) => {
    const { empname, position, department, hourlyRate, hoursWorked } = req.body;
    try {
        const updatedEmployee = await Employee.findOneAndUpdate(
            { empid: req.user.empid },
            { empname, position, department, hourlyRate, hoursWorked },
            { new: true, runValidators: true }
        );
        if (!updatedEmployee) {
            return res.status(404).json({ error: 'Your employee record was not found for update.' });
        }
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Self-Record Updated',
            details: `Employee ${updatedEmployee.empname} (ID: ${req.user.empid}) updated their own record.`
        });
        res.json({ message: 'Your employee record updated successfully.' });
    } catch (err) {
        console.error('Error updating employee self-info:', err);
        res.status(500).json({ error: 'Failed to update your employee information.' });
    }
});
app.post('/employee/change-password', authenticateToken, authorizeRole('employee'), async (req, res) => {
    const { currentPassword, newPassword } = req.body;
    try {
        const user = await User.findById(req.user.id);
        if (!user) {
            return res.status(404).json({ error: 'User account not found.' });
        }
        // IMPORTANT: Password comparison must use bcrypt.compare
        const isMatch = await bcrypt.compare(currentPassword, user.password);
        if (!isMatch) {
            return res.status(400).json({ error: 'Incorrect current password.' });
        }
        user.password = newPassword; // The pre-save hook will hash this new password
        await user.save();
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Password Change',
            details: `Employee ${req.user.empid} changed their password.`
        });
        res.json({ message: 'Password changed successfully.' });
    } catch (err) {
        console.error('Error changing employee password:', err);
        res.status(500).json({ error: 'Failed to change password.' });
    }
});
app.get('/employee/my-activity', authenticateToken, authorizeRole('employee'), async (req, res) => {
    try {
        const activities = await ActivityLog.find({ empid: req.user.empid })
                                           .sort({ timestamp: -1 })
                                           .limit(10);
        res.json(activities);
    } catch (err) {
        console.error('Error fetching employee activity log:', err);
        res.status(500).json({ error: 'Failed to fetch activity log.' });
    }
});
















app.get('/admin/archived-employees', authenticateToken, authorizeRole('admin'), async (req, res) => {
    try {
        const archived = await ArchivedEmployee.find().sort({ deletedAt: -1 });
        res.json(archived);
    } catch (err) {
        console.error('Error fetching archived records:', err);
        res.status(500).json({ error: 'Failed to fetch archived records.' });
    }
});
// Record Attendance
app.post('/admin/attendance', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid, date, status, checkIn, checkOut, remarks } = req.body;
    try {
        // Find the employee by their string empid to get their Mongoose _id
        const employee = await Employee.findOne({ empid });
        if (!employee) {
            return res.status(404).json({ error: `Employee with ID '${empid}' not found.` });
        }
































































        const attendanceDate = new Date(date);
        attendanceDate.setUTCHours(0, 0, 0, 0);
        const existingAttendance = await Attendance.findOne({ empid: employee._id, date: attendanceDate });
        if (existingAttendance) {
            return res.status(400).json({ error: `Attendance for Employee ID '${empid}' on ${attendanceDate.toDateString()} already exists.` });
        }
       const newAttendance = new Attendance({
            empid: employee._id, // Store the ObjectId here
            date: attendanceDate,
            status,
            checkIn: checkIn ? new Date(`${date}T${checkIn}`) : undefined,
            checkOut: checkOut ? new Date(`${date}T${checkOut}`) : undefined,
            remarks,
            recordedBy: req.user.empid
        });
        await newAttendance.save();
































































        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Attendance Recorded',
            details: `Attendance for Employee ID ${empid} on ${attendanceDate.toDateString()} marked as ${status} by ${req.user.empid}.`
        });
       res.status(201).json({ message: 'Attendance recorded successfully.' });
    } catch (err) {
        console.error('Error recording attendance:', err);
        res.status(500).json({ error: 'Failed to record attendance. ' + err.message });
    }
});
// Get Attendance Records (for a specific employee or all, with optional date range)
app.get('/admin/attendance', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid: queryEmpid, startDate, endDate } = req.query; // Rename empid to avoid conflict
    let query = {};
   try {
        // If an empid string is provided in the query, find the corresponding Employee _id
        if (queryEmpid) {
            const employee = await Employee.findOne({ empid: queryEmpid });
            if (!employee) {
                return res.status(404).json({ error: `Employee with ID '${queryEmpid}' not found.` });
            }
            query.empid = employee._id; // Query using the ObjectId
        }
































































        if (startDate || endDate) {
            query.date = {};
            if (startDate) {
                const start = new Date(startDate);
                start.setUTCHours(0, 0, 0, 0);
                query.date.$gte = start;
            }
            if (endDate) {
                const end = new Date(endDate);
                end.setUTCHours(23, 59, 59, 999);
                query.date.$lte = end;
            }
        }
        // Now populate works correctly because empid in Attendance is an ObjectId
        const attendanceRecords = await Attendance.find(query).sort({ date: -1 }).populate('empid', 'empid empname'); // Populate both empid string and empname
        res.json(attendanceRecords);
    } catch (err) {
        console.error('Error fetching attendance records:', err);
        res.status(500).json({ error: 'Failed to fetch attendance records.' });
    }
});
// Update Attendance Record
app.put('/admin/attendance/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { id } = req.params;
    const { empid: bodyEmpid, date, status, checkIn, checkOut, remarks } = req.body;
    let employeeObjectId = null;
































































    try {
        if (bodyEmpid) {
            const employee = await Employee.findOne({ empid: bodyEmpid });
            if (!employee) {
                return res.status(404).json({ error: `Employee with ID '${bodyEmpid}' not found.` });
            }
            employeeObjectId = employee._id;
        }
       const attendanceDate = new Date(date);
        attendanceDate.setUTCHours(0, 0, 0, 0);
































































        const updatedAttendance = await Attendance.findByIdAndUpdate(
            id,
            {
                empid: employeeObjectId, // Use the ObjectId here
                date: attendanceDate,
                status,
                checkIn: checkIn ? new Date(`${date}T${checkIn}`) : undefined,
                checkOut: checkOut ? new Date(`${date}T${checkOut}`) : undefined,
                remarks,
                recordedBy: req.user.empid
            },
            { new: true, runValidators: true }
        ).populate('empid', 'empid empname'); // Repopulate after update
































































        if (!updatedAttendance) {
            return res.status(404).json({ error: 'Attendance record not found.' });
        }
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Attendance Updated',
            details: `Attendance for Employee ID ${updatedAttendance.empid.empid} on ${updatedAttendance.date.toDateString()} updated by ${req.user.empid}. New status: ${status}.`
        });
        res.json({ message: 'Attendance record updated successfully.', updatedAttendance });
    } catch (err) {
        console.error('Error updating attendance record:', err);
        res.status(500).json({ error: 'Failed to update attendance record. ' + err.message });
    }
});
// Delete Attendance Record
app.delete('/admin/attendance/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    const attendance = await Attendance.findById(id);
    if (!attendance) {
      return res.status(404).json({ error: 'Attendance record not found.' });
    }








    // Archive it first
    await ArchivedAttendance.create({
      empid: attendance.empid,
      date: attendance.date,
      status: attendance.status,
      checkIn: attendance.checkIn,
      checkOut: attendance.checkOut,
      remarks: attendance.remarks,
      recordedBy: attendance.recordedBy,
      deletedBy: req.user.empid,
      deletedAt: new Date()
    });








    // Then delete from main collection
    await Attendance.findByIdAndDelete(id);








    // Log
    await ActivityLog.create({
      empid: req.user.empid,
      action: 'Attendance Archived & Deleted',
      details: `Attendance for employee ${attendance.empid} on ${attendance.date.toDateString()} archived and deleted by ${req.user.empid}.`
    });








    res.json({ message: 'Attendance archived and deleted successfully.' });
  } catch (err) {
    console.error('Error archiving/deleting attendance:', err);
    res.status(500).json({ error: 'Failed to archive and delete attendance record.' });
  }
});








// Request Leave (Admin can request for others)
app.post('/admin/leave', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid, type, startDate, endDate, reason } = req.body;
    try {
        // Find the employee by their string empid to get their Mongoose _id
        const employee = await Employee.findOne({ empid });
        if (!employee) {
            return res.status(404).json({ error: `Employee with ID '${empid}' not found.` });
        }
        const newLeave = new Leave({
            empid: employee._id, // Store the ObjectId here
            type,
            startDate: new Date(startDate),
            endDate: new Date(endDate),
            reason,
            status: 'Pending',
            requestedAt: new Date()
        });
        await newLeave.save();
        await ActivityLog.create({
            empid: req.user.empid,
            action: 'Leave Requested (Admin)',
            details: `Leave for Employee ID ${empid} (${type} from ${startDate} to ${endDate}) requested by ${req.user.empid}.`
        });
































































        res.status(201).json({ message: 'Leave request submitted successfully.' });
    } catch (err) {
        console.error('Error submitting leave request:', err);
        res.status(500).json({ error: 'Failed to submit leave request. ' + err.message });
    }
});
// Get All Leave Requests (Admin Only)
app.get('/admin/leave-requests', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { empid: queryEmpid, status } = req.query; // Rename to avoid conflict
    let query = {};
    try {
        if (queryEmpid) {
            const employee = await Employee.findOne({ empid: queryEmpid });
            if (!employee) {
                return res.status(404).json({ error: `Employee with ID '${queryEmpid}' not found.` });
            }
            query.empid = employee._id; // Query using the ObjectId
        }
        if (status) query.status = status;
       // Now populate works correctly because empid in Leave is an ObjectId
        const leaveRequests = await Leave.find(query).sort({ requestedAt: -1 }).populate('empid', 'empid empname'); // Populate both empid string and empname
        res.json(leaveRequests);
    } catch (err) {
        console.error('Error fetching leave requests:', err);
        res.status(500).json({ error: 'Failed to fetch leave requests.' });
    }
});
// Update Leave Request Status (Approve/Reject) (Admin Only)
app.put('/admin/leave-requests/:id/status', authenticateToken, authorizeRole('admin'), async (req, res) => {
    const { id } = req.params;
    const { status } = req.body;
    if (!['Approved', 'Rejected'].includes(status)) {
        return res.status(400).json({ error: 'Invalid leave status. Must be "Approved" or "Rejected".' });
    }
    try {
        const updatedLeave = await Leave.findByIdAndUpdate(
            id,
            { status, reviewedBy: req.user.empid, reviewedAt: new Date() },
            { new: true }
        ).populate('empid', 'empid empname'); // Repopulate after update
































































        if (!updatedLeave) {
            return res.status(404).json({ error: 'Leave request not found.' });
        }
        await ActivityLog.create({
            empid: req.user.empid,
            action: `Leave ${status}`,
            details: `Leave request for Employee ID ${updatedLeave.empid.empid} (${updatedLeave.type} from ${updatedLeave.startDate.toDateString()} to ${updatedLeave.endDate.toDateString()}) was ${status} by ${req.user.empid}.`
        });
        res.json({ message: `Leave request ${status.toLowerCase()} successfully.`, updatedLeave });
    } catch (err) {
        console.error('Error updating leave request status:', err);
        res.status(500).json({ error: 'Failed to update leave request status.' });
    }
});
// Delete Leave Request (Admin Only)
app.delete('/admin/leave-requests/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    const deletedLeave = await Leave.findById(id).populate('empid', 'empid empname');
    if (!deletedLeave) {
      return res.status(404).json({ error: 'Leave request not found.' });
    }








    // Archive it
    await ArchivedLeaveRequest.create({
      empid: deletedLeave.empid._id,
      type: deletedLeave.type,
      startDate: deletedLeave.startDate,
      endDate: deletedLeave.endDate,
      reason: deletedLeave.reason,
      status: deletedLeave.status,
      requestedAt: deletedLeave.requestedAt,
      reviewedBy: deletedLeave.reviewedBy,
      reviewedAt: deletedLeave.reviewedAt,
      deletedBy: req.user.empid
    });








    await deletedLeave.deleteOne();








    await ActivityLog.create({
      empid: req.user.empid,
      action: 'Leave Request Deleted',
      details: `Leave request for ${deletedLeave.empid.empid} (${deletedLeave.type}) archived and deleted.`
    });








    res.json({ message: 'Leave request archived and deleted successfully.' });
  } catch (err) {
    console.error('Error deleting leave request:', err);
    res.status(500).json({ error: 'Failed to delete leave request.' });
  }
});








app.get('/admin/archived-leave-requests', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const archived = await ArchivedLeaveRequest.find().populate('empid', 'empid empname').sort({ deletedAt: -1 });
    res.json(archived);
  } catch (err) {
    console.error('Error fetching archived leave requests:', err);
    res.status(500).json({ error: 'Failed to fetch archived leave requests.' });
  }
});








app.post('/admin/recover-leave-request/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  const { id } = req.params;
  try {
    const archived = await ArchivedLeaveRequest.findById(id);
    if (!archived) {
      return res.status(404).json({ error: 'Archived leave request not found.' });
    }








    // Recreate in Leave collection
    const restored = new Leave({
      empid: archived.empid,
      type: archived.type,
      startDate: archived.startDate,
      endDate: archived.endDate,
      reason: archived.reason,
      status: archived.status,
      requestedAt: archived.requestedAt,
      reviewedBy: archived.reviewedBy,
      reviewedAt: archived.reviewedAt
    });
    await restored.save();








    // Remove from archive
    await ArchivedLeaveRequest.findByIdAndDelete(id);








    await ActivityLog.create({
      empid: req.user.empid,
      action: 'Leave Request Recovered',
      details: `Archived leave request for employee ${archived.empid} (${archived.type}) was recovered.`
    });








    res.json({ message: 'Leave request recovered successfully.' });
  } catch (err) {
    console.error('Error recovering leave request:', err);
    res.status(500).json({ error: 'Failed to recover leave request.' });
  }
});
























// Start the server
app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    console.log(`Open http://localhost:${PORT} in your browser`);
});
// Initial Admin User Creation
async function createInitialAdmin() {
    try {
        const adminExists = await User.findOne({ username: 'admin' });
        if (!adminExists) {
            const adminUser = new User({
                username: 'admin',
                password: 'adminpassword', // !! IMPORTANT: CHANGE THIS TO A STRONG PASSWORD IN PRODUCTION !!
                role: 'admin'
            });
            await adminUser.save();
            console.log('Default admin user created: admin/adminpassword');
        }
    } catch (error) {
        console.error('Error creating initial admin user:', error);
    }
}








// Get my attendance records
app.get('/employee/my-attendance', authenticateToken, authorizeRole('employee'), async (req, res) => {
    try {
        const employee = await Employee.findOne({ empid: req.user.empid });
        if (!employee) {
            return res.status(404).json({ error: 'Employee record not found.' });
        }








        const attendanceRecords = await Attendance.find({ empid: employee._id })
            .sort({ date: -1 });








        res.json(attendanceRecords);
    } catch (err) {
        console.error('Error fetching my attendance:', err);
        res.status(500).json({ error: 'Failed to fetch attendance records.' });
    }
});








// Get my leave requests
app.get('/employee/my-leave', authenticateToken, authorizeRole('employee'), async (req, res) => {
    try {
        const employee = await Employee.findOne({ empid: req.user.empid });
        if (!employee) {
            return res.status(404).json({ error: 'Employee record not found.' });
        }








        const leaveRequests = await Leave.find({ empid: employee._id })
            .sort({ requestedAt: -1 });








        res.json(leaveRequests);
    } catch (err) {
        console.error('Error fetching my leave requests:', err);
        res.status(500).json({ error: 'Failed to fetch leave requests.' });
    }
});








app.get('/admin/archived-attendance', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const archived = await ArchivedAttendance.find()
      .sort({ deletedAt: -1 })
      .populate('empid', 'empid empname'); // populate empid and name
    res.json(archived);
  } catch (err) {
    console.error('Error fetching archived attendance:', err);
    res.status(500).json({ error: 'Failed to fetch archived attendance records.' });
  }
});








app.get('/admin/archived-leave-requests', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const archived = await ArchivedLeaveRequest.find()
      .sort({ deletedAt: -1 })
      .populate('empid', 'empid empname');
    res.json(archived);
  } catch (err) {
    console.error('Error fetching archived leave requests:', err);
    res.status(500).json({ error: 'Failed to fetch archived leave requests.' });
  }
});








app.post('/admin/recover-attendance/:id', authenticateToken, authorizeRole('admin'), async (req, res) => {
  const { id } = req.params; // id of archived record








  try {
    // Find archived record
    const archived = await ArchivedAttendance.findById(id);
    if (!archived) {
      return res.status(404).json({ error: 'Archived attendance record not found.' });
    }








    // Before recovering, check if attendance for that employee/date already exists
    const existing = await Attendance.findOne({
      empid: archived.empid,
      date: archived.date
    });








    if (existing) {
      return res.status(400).json({ error: 'Attendance for this employee and date already exists in active records.' });
    }








    // Re-create attendance
    const recovered = new Attendance({
      empid: archived.empid,
      date: archived.date,
      status: archived.status,
      checkIn: archived.checkIn,
      checkOut: archived.checkOut,
      remarks: archived.remarks,
      recordedBy: archived.recordedBy
    });
    await recovered.save();








    // Remove from archive
    await ArchivedAttendance.findByIdAndDelete(id);








    // Log activity
    await ActivityLog.create({
      empid: req.user.empid,
      action: 'Attendance Recovered',
      details: `Archived attendance for employee ${archived.empid} on ${archived.date.toDateString()} recovered by ${req.user.empid}.`
    });








    res.json({ message: 'Attendance record successfully recovered.' });
  } catch (err) {
    console.error('Error recovering attendance:', err);
    res.status(500).json({ error: 'Failed to recover attendance record.' });
  }
});




app.post('/employee/overtime-undertime', authenticateToken, authorizeRole('employee'), async (req, res) => {
  const { type, date, hours, reason } = req.body;
  try {
    const emp = await Employee.findOne({ empid: req.user.empid });
    if (!emp) return res.status(404).json({ error: 'Employee not found.' });




    const reqDoc = new OvertimeUndertime({
      empid: emp._id,
      type,
      date: new Date(date),
      hours,
      reason
    });
    await reqDoc.save();
    res.json({ message: 'Request submitted successfully!' });
  } catch (e) {
    console.error('Submit overtime/undertime error:', e);
    res.status(500).json({ error: 'Failed to submit request.' });
  }
});




app.get('/admin/overtime-undertime', authenticateToken, authorizeRole('admin'), async (req, res) => {
  try {
    const requests = await OvertimeUndertime.find().sort({ requestedAt: -1 }).populate('empid', 'empid empname');
    res.json(requests);
  } catch (e) {
    res.status(500).json({ error: 'Failed to fetch requests.' });
  }
});




app.put('/admin/overtime-undertime/:id/status', authenticateToken, authorizeRole('admin'), async (req, res) => {
  const { status } = req.body;
  try {
    const updated = await OvertimeUndertime.findByIdAndUpdate(req.params.id, {
      status,
      reviewedBy: req.user.empid,
      reviewedAt: new Date()
    }, { new: true }).populate('empid', 'empid empname');
    res.json({ message: `Request ${status.toLowerCase()}!`, updated });
  } catch (e) {
    res.status(500).json({ error: 'Failed to update request.' });
  }
});




// Get my overtime/undertime requests
app.get('/employee/my-overtime-undertime', authenticateToken, authorizeRole('employee'), async (req, res) => {
  try {
    const employee = await Employee.findOne({ empid: req.user.empid });
    if (!employee) {
      return res.status(404).json({ error: 'Employee record not found.' });
    }




    const requests = await OvertimeUndertime.find({ empid: employee._id }).sort({ requestedAt: -1 });
    res.json(requests);
  } catch (err) {
    console.error('Error fetching my overtime/undertime requests:', err);
    res.status(500).json({ error: 'Failed to fetch requests.' });
  }
});









































































