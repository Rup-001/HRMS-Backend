require('dotenv').config({ path: require('path').resolve(__dirname, `../.env.${process.env.NODE_ENV || 'development'}`) });

const mongoose = require('mongoose');
const Company = require('../models/company');
const Department = require('../models/department');
const Designation = require('../models/designation');
const Employee = require('../models/employee');
const User = require('../models/user');
const Shift = require('../models/shift');
const LeavePolicy = require('../models/leavePolicy');
const LeaveEntitlement = require('../models/leaveEntitlement');
const Salary = require('../models/salary');

const DEMO_PASSWORD = 'Demo@123';

async function upsertEmployee({ code, fullName, email, role, department, designation, managerId = null }) {
  let employee = await Employee.findOne({ email });
  if (!employee) {
    employee = new Employee({
      newEmployeeCode: code,
      fullName,
      email,
      role,
      employeeStatus: 'active',
      joiningDate: new Date('2025-01-01'),
      hasUserAccount: true,
      managerId
    });
  } else {
    employee.fullName = fullName;
    employee.role = role;
    employee.employeeStatus = 'active';
    employee.hasUserAccount = true;
    employee.managerId = managerId;
  }
  employee.companyId = global.demoCompany._id;
  employee.department = department._id;
  employee.designation = designation._id;
  await employee.save();
  return employee;
}

async function upsertUser(employee, role) {
  let user = await User.findOne({ email: employee.email });
  if (!user) {
    user = new User({
      employeeId: employee._id,
      companyId: global.demoCompany._id,
      email: employee.email,
      password: DEMO_PASSWORD,
      role,
      isActive: true,
      invitationStatus: 'accepted'
    });
  } else {
    user.employeeId = employee._id;
    user.companyId = global.demoCompany._id;
    user.password = DEMO_PASSWORD;
    user.role = role;
    user.isActive = true;
    user.invitationStatus = 'accepted';
  }
  await user.save();
  return user;
}

async function seed() {
  if (!process.env.MONGODB_URI) throw new Error('MONGODB_URI is required');
  await mongoose.connect(process.env.MONGODB_URI);

  let company = await Company.findOne({ abbreviation: 'DEMO' });
  if (!company) {
    company = await Company.create({
      name: 'Demo Corporation',
      abbreviation: 'DEMO',
      employeeIdBase: 1000,
      isActive: true
    });
  }
  global.demoCompany = company;

  let humanResources = await Department.findOne({ name: 'Human Resources', company: company._id });
  if (!humanResources) humanResources = await Department.create({ name: 'Human Resources', company: company._id });

  let engineering = await Department.findOne({ name: 'Engineering', company: company._id });
  if (!engineering) engineering = await Department.create({ name: 'Engineering', company: company._id });

  let executiveDesignation = await Designation.findOne({ name: 'Executive', department: humanResources._id });
  if (!executiveDesignation) executiveDesignation = await Designation.create({ name: 'Executive', department: humanResources._id });

  let hrDesignation = await Designation.findOne({ name: 'HR Manager', department: humanResources._id });
  if (!hrDesignation) hrDesignation = await Designation.create({ name: 'HR Manager', department: humanResources._id });

  let managerDesignation = await Designation.findOne({ name: 'Engineering Manager', department: engineering._id });
  if (!managerDesignation) managerDesignation = await Designation.create({ name: 'Engineering Manager', department: engineering._id });

  let employeeDesignation = await Designation.findOne({ name: 'Software Engineer', department: engineering._id });
  if (!employeeDesignation) employeeDesignation = await Designation.create({ name: 'Software Engineer', department: engineering._id });

  let shift = await Shift.findOne({ companyId: company._id, name: 'General Shift' });
  if (!shift) {
    shift = await Shift.create({
      companyId: company._id,
      name: 'General Shift',
      startTime: '09:00',
      endTime: '17:00',
      gracePeriod: 10,
      overtimeThreshold: 30,
      workingHours: 8,
      weekendDays: [5, 6]
    });
  }

  const superAdmin = await upsertEmployee({ code: 'DEMO-1001', fullName: 'Demo Super Admin', email: 'superadmin@demo.local', role: 'Super Admin', department: humanResources, designation: executiveDesignation });
  const companyAdmin = await upsertEmployee({ code: 'DEMO-1002', fullName: 'Demo Company Admin', email: 'companyadmin@demo.local', role: 'Company Admin', department: humanResources, designation: executiveDesignation });
  const cLevel = await upsertEmployee({ code: 'DEMO-1003', fullName: 'Demo C-Level Executive', email: 'clevel@demo.local', role: 'C-Level Executive', department: humanResources, designation: executiveDesignation });
  const hrManager = await upsertEmployee({ code: 'DEMO-1004', fullName: 'Demo HR Manager', email: 'hrmanager@demo.local', role: 'HR Manager', department: humanResources, designation: hrDesignation });
  const manager = await upsertEmployee({ code: 'DEMO-1005', fullName: 'Demo Engineering Manager', email: 'manager@demo.local', role: 'Manager', department: engineering, designation: managerDesignation });
  const employee = await upsertEmployee({ code: 'DEMO-1006', fullName: 'Demo Employee', email: 'employee@demo.local', role: 'Employee', department: engineering, designation: employeeDesignation, managerId: manager._id });

  const employees = [superAdmin, companyAdmin, cLevel, hrManager, manager, employee];
  for (const demoEmployee of employees) {
    demoEmployee.shiftId = shift._id;
    await demoEmployee.save();
  }

  await upsertUser(superAdmin, 'Super Admin');
  await upsertUser(companyAdmin, 'Company Admin');
  await upsertUser(cLevel, 'C-Level Executive');
  await upsertUser(hrManager, 'HR Manager');
  await upsertUser(manager, 'Manager');
  await upsertUser(employee, 'Employee');

  const year = new Date().getFullYear();
  await LeavePolicy.findOneAndUpdate(
    { companyId: company._id, year },
    { $set: { casual: 10, sick: 14, sickLeaveLimit: 14, annual: 20, maternity: 84, festive: 11 } },
    { upsert: true, setDefaultsOnInsert: true }
  );

  for (const demoEmployee of employees) {
    await LeaveEntitlement.findOneAndUpdate(
      { employeeId: demoEmployee._id, year },
      { $set: { casual: 10, sick: 14, annual: 20, maternity: 84 } },
      { upsert: true, setDefaultsOnInsert: true }
    );
  }

  await Salary.findOneAndUpdate(
    { companyId: company._id, employeeId: employee._id },
    { $set: { basicSalary: 50000, allowances: [{ name: 'Transport', amount: 5000 }], deductions: [{ name: 'Tax', amount: 3000 }], effectiveDate: new Date('2025-01-01') } },
    { upsert: true, setDefaultsOnInsert: true }
  );

  console.log('Demo seed completed.');
  console.log('Password for every demo account:', DEMO_PASSWORD);
  console.log('Accounts:');
  employees.forEach((item) => console.log(`- ${item.role}: ${item.email}`));
}

seed()
  .then(() => mongoose.disconnect())
  .catch(async (error) => {
    console.error('Demo seed failed:', error.message);
    await mongoose.disconnect();
    process.exit(1);
  });
