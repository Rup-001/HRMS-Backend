const express = require('express');
const router = express.Router();
const ShiftTemplate = require('../models/shiftTemplate');
const Shift = require('../models/shift');
const { restrictTo } = require('../middleware/auth');

const manageRoles = ['HR Manager', 'Super Admin', 'Company Admin'];

router.get('/', restrictTo(...manageRoles), async (req, res) => {
  try {
    const query = req.user.role === 'Super Admin' ? {} : { companyId: req.user.companyId };
    const templates = await ShiftTemplate.find(query).populate('onSiteShiftId', 'name startTime endTime');
    res.json({ success: true, data: templates });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

router.post('/', restrictTo(...manageRoles), async (req, res) => {
  try {
    const companyId = req.user.role === 'Super Admin' ? req.body.companyId : req.user.companyId;
    if (!companyId) return res.status(400).json({ success: false, error: 'Company ID is required' });

    if (req.body.onSiteShiftId) {
      const shift = await Shift.findOne({ _id: req.body.onSiteShiftId, companyId });
      if (!shift) return res.status(400).json({ success: false, error: 'Invalid on-site shift' });
    }

    const template = await ShiftTemplate.create({ ...req.body, companyId });
    res.status(201).json({ success: true, data: await template.populate('onSiteShiftId', 'name startTime endTime') });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

router.put('/:id', restrictTo(...manageRoles), async (req, res) => {
  try {
    const query = req.user.role === 'Super Admin' ? { _id: req.params.id } : { _id: req.params.id, companyId: req.user.companyId };
    const template = await ShiftTemplate.findOne(query);
    if (!template) return res.status(404).json({ success: false, error: 'Shift template not found' });

    Object.assign(template, req.body);
    await template.save();
    res.json({ success: true, data: await template.populate('onSiteShiftId', 'name startTime endTime') });
  } catch (error) {
    res.status(400).json({ success: false, error: error.message });
  }
});

router.delete('/:id', restrictTo(...manageRoles), async (req, res) => {
  try {
    const query = req.user.role === 'Super Admin' ? { _id: req.params.id } : { _id: req.params.id, companyId: req.user.companyId };
    const template = await ShiftTemplate.findOneAndDelete(query);
    if (!template) return res.status(404).json({ success: false, error: 'Shift template not found' });
    res.json({ success: true, message: 'Shift template deleted successfully' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
