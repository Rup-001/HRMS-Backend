const mongoose = require('mongoose');

const shiftTemplateSchema = new mongoose.Schema({
  companyId: { type: mongoose.Schema.Types.ObjectId, ref: 'Company', required: true },
  code: { type: String, required: true, trim: true },
  label: { type: String, required: true, trim: true },
  onSiteHours: { type: Number, default: 0 },
  remoteHours: { type: Number, default: 0 },
  onSiteShiftId: { type: mongoose.Schema.Types.ObjectId, ref: 'Shift', default: null },
  description: { type: String, default: '' },
  isOff: { type: Boolean, default: false }
}, { timestamps: true });

shiftTemplateSchema.index({ companyId: 1, code: 1 }, { unique: true });

module.exports = mongoose.models.ShiftTemplate || mongoose.model('ShiftTemplate', shiftTemplateSchema);
