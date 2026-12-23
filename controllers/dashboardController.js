const Employee = require('../models/employee');
const EmployeesAttendance = require('../models/employeesAttendance');
const Payslip = require('../models/payslip');
const LeaveRequest = require('../models/leaveRequest');
const HolidayCalendar = require('../models/holidayCalendar');
const moment = require('moment-timezone');

exports.getEmployeeDashboard = async (req, res) => {
  try {
    const { employeeId, companyId } = req.user;
    // if (req.user.role !== 'Employee') {
    //   return res.status(403).json({ success: false, error: 'Access restricted to Employee role' });
    // }

    if (!employeeId) {
      return res.status(200).json({ success: true, data: null, message: 'No employee profile is linked to this account' });
    }

    const employee = await Employee.findOne({ _id: employeeId, companyId })
      .select('fullName newEmployeeCode designation department joiningDate email personalPhoneNumber')
      .populate('department', 'name');

    if (!employee) {
      return res.status(404).json({ success: false, error: 'Employee not found' });
    }

    const startDate = moment().tz('Asia/Dhaka').subtract(7, 'days').startOf('day');
    const attendance = await EmployeesAttendance.find({
      employeeId,
      companyId,
      date: { $gte: startDate.toDate() }
    }).select('date check_in check_out work_hours status leave_type');

    const payslips = await Payslip.find({
      employeeId,
      companyId,
      month: { $gte: moment().subtract(3, 'months').format('YYYY-MM') }
    }).select('month netPay status generatedDate');

    const leaveRequests = await LeaveRequest.find({
      employeeId,
      companyId,
      startDate: { $gte: moment().startOf('day').toDate() }
    }).select('startDate endDate type status isHalfDay');

    const currentYear = moment().year();
    const holidayCalendar = await HolidayCalendar.findOne({ companyId, year: currentYear });

    const upcomingHolidays = holidayCalendar ? holidayCalendar.holidays.filter(h => {
      const holidayDate = moment(h.startDate);
      return holidayDate.isBetween(moment().startOf('day'), moment().add(30, 'days').endOf('day'));
    }) : [];

    const response = {
      personalInfo: {
        fullName: employee.fullName,
        employeeCode: employee.newEmployeeCode,
        designation: employee.designation,
        department: employee.department ? employee.department.name : null,
        joiningDate: moment(employee.joiningDate).format('YYYY-MM-DD'),
        email: employee.email,
        phone: employee.personalPhoneNumber
      },
      attendance: attendance.map(a => ({
        date: moment(a.date).tz('Asia/Dhaka').format('YYYY-MM-DD'),
        check_in: a.check_in ? moment(a.check_in).tz('Asia/Dhaka').format('HH:mm:ss') : null,
        check_out: a.check_out ? moment(a.check_out).tz('Asia/Dhaka').format('HH:mm:ss') : null,
        work_hours: a.work_hours ? a.work_hours.toFixed(2) : null,
        status: a.status,
        leave_type: a.leave_type
      })),
      payslips: payslips.map(p => ({
        month: p.month,
        netPay: p.netPay,
        status: p.status,
        generatedDate: moment(p.generatedDate).format('YYYY-MM-DD')
      })),
      leaveRequests: leaveRequests.map(l => ({
        startDate: moment(l.startDate).format('YYYY-MM-DD'),
        endDate: moment(l.endDate).format('YYYY-MM-DD'),
        type: l.type,
        status: l.status,
        isHalfDay: l.isHalfDay
      })),
      holidays: upcomingHolidays.map(h => ({
        date: moment(h.startDate).format('YYYY-MM-DD'),
        name: h.name,
        type: h.type
      }))
    };

    res.status(200).json({ success: true, data: response });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
};

// 🔹 Admin/company-level dashboard stats
exports.getDashboardStats = async (req, res) => {
  try {
    const today = moment().tz('Asia/Dhaka').startOf('day');

    const companyFilter = req.user.role === 'Super Admin'
      ? {}
      : { companyId: req.user.companyId };

    if (!req.user.companyId && req.user.role !== 'Super Admin') {
      return res.status(403).json({ success: false, error: 'User is not associated with a company' });
    }

    const totalEmployees = await Employee.countDocuments(companyFilter);

    const absentToday = await EmployeesAttendance.countDocuments({
      ...companyFilter,
      date: today.toDate(),
      status: 'Absent'
    });

    const remoteToday = await EmployeesAttendance.countDocuments({
      ...companyFilter,
      date: today.toDate(),
      status: 'Remote'
    });

    const leaveToday = await LeaveRequest.countDocuments({
      ...companyFilter,
      status: 'approved',
      startDate: { $lte: today.toDate() },
      endDate: { $gte: today.toDate() }
    });

    res.json({
      totalEmployees,
      absentToday,
      remoteToday,
      leaveToday
    });
  } catch (error) {
    res.status(500).json({ error: error.message });
  }
};