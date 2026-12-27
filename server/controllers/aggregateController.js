const asyncHandler = require('../middleware/asyncHandler');
const Owner = require('../models/Owner');
const Pet = require('../models/Pet');
const Appointment = require('../models/Appointment');
const MedRecord = require('../models/MedRecord');
const MedStock = require('../models/MedStock');
const Invoice = require('../models/Invoice');
const Staff = require('../models/Staff');
const Boarding = require('../models/Boarding');
const Grooming = require('../models/Grooming');
const Vaccination = require('../models/Vaccination');
const Prescription = require('../models/Prescription');
const Surgery = require('../models/Surgery');
const LabTest = require('../models/LabTest');
const Supplier = require('../models/Supplier');
const Purchase = require('../models/Purchase');
const PharmacySale = require('../models/PharmacySale');
const Warehouse = require('../models/Warehouse');
const InventoryItem = require('../models/InventoryItem');
const StockTransfer = require('../models/StockTransfer');
const StockAdjustment = require('../models/StockAdjustment');
const Expense = require('../models/Expense');
const Campaign = require('../models/Campaign');
const Segment = require('../models/Segment');
const Message = require('../models/Message');
const SiteReview = require('../models/SiteReview');
const Subscriber = require('../models/Subscriber');
const DiagnosticReport = require('../models/DiagnosticReport');
const Certificate = require('../models/Certificate');
const XrayStudy = require('../models/XrayStudy');
const { ROOT_SUPER_ADMIN_EMAIL } = require('../services/superAdmin');

const mapId = (d) => ({ ...d, id: d._id.toString() });
const stripStaffSecrets = ({ password, resetToken, resetTokenExpiry, ...rest }) => mapId(rest);

const aggregate = asyncHandler(async (req, res) => {
  const isStaff = req.user && req.user.role === 'Staff';
  const hospitalId = req.user?.hospitalId || 'default';
  const scope = { hospitalId };

  const [
    owners,
    pets,
    appointments,
    medRecords,
    medStock,
    invoices,
    expenses,
    staff,
    boarding,
    grooming,
    vaccinations,
    prescriptions,
    surgeries,
    labTests,
    suppliers,
    purchases,
    pharmacySales,
    warehouses,
    inventoryItems,
    stockTransfers,
    stockAdjustments,
    campaigns,
    segments,
    messages,
    siteReviews,
    subscribers,
    reports,
    certificates,
    xrays,
  ] = await Promise.all([
    isStaff ? [] : Owner.find(scope).lean(),
    isStaff ? [] : Pet.find(scope).lean(),
    Appointment.find(scope).lean(),
    isStaff ? [] : MedRecord.find(scope).lean(),
    isStaff ? [] : MedStock.find(scope).lean(),
    isStaff ? [] : Invoice.find(scope).lean(),
    isStaff ? [] : Expense.find(scope).lean(),
    Staff.find({ hospitalId, email: { $ne: ROOT_SUPER_ADMIN_EMAIL } }).lean(),
    isStaff ? [] : Boarding.find(scope).lean(),
    isStaff ? [] : Grooming.find(scope).lean(),
    isStaff ? [] : Vaccination.find(scope).lean(),
    isStaff ? [] : Prescription.find(scope).lean(),
    isStaff ? [] : Surgery.find(scope).lean(),
    isStaff ? [] : LabTest.find(scope).lean(),
    isStaff ? [] : Supplier.find(scope).lean(),
    isStaff ? [] : Purchase.find(scope).lean(),
    isStaff ? [] : PharmacySale.find(scope).lean(),
    isStaff ? [] : Warehouse.find(scope).lean(),
    isStaff ? [] : InventoryItem.find(scope).lean(),
    isStaff ? [] : StockTransfer.find(scope).lean(),
    isStaff ? [] : StockAdjustment.find(scope).lean(),
    isStaff ? [] : Campaign.find(scope).lean(),
    isStaff ? [] : Segment.find(scope).lean(),
    isStaff ? [] : Message.find(scope).lean(),
    isStaff ? [] : SiteReview.find(scope).lean(),
    isStaff ? [] : Subscriber.find(scope).lean(),
    isStaff ? [] : DiagnosticReport.find(scope, { pdfData: 0 }).sort({ createdAt: -1 }).lean(),
    isStaff ? [] : Certificate.find(scope, { pdfData: 0 }).sort({ createdAt: -1 }).lean(),
    XrayStudy.find(scope, { pdfData: 0 }).sort({ createdAt: -1 }).lean(),
  ]);

  res.json({
    owners: owners.map(mapId),
    pets: pets.map(mapId),
    appointments: appointments.map(mapId),
    medRecords: medRecords.map(mapId),
    medStock: medStock.map(mapId),
    invoices: invoices.map(mapId),
    expenses: expenses.map(mapId),
    staff: staff.map(stripStaffSecrets),
    boarding: boarding.map(mapId),
    grooming: grooming.map(mapId),
    vaccinations: vaccinations.map(mapId),
    prescriptions: prescriptions.map(mapId),
    surgeries: surgeries.map(mapId),
    labTests: labTests.map(mapId),
    suppliers: suppliers.map(mapId),
    purchases: purchases.map(mapId),
    pharmacySales: pharmacySales.map(mapId),
    warehouses: warehouses.map(mapId),
    inventoryItems: inventoryItems.map(mapId),
    stockTransfers: stockTransfers.map(mapId),
    stockAdjustments: stockAdjustments.map(mapId),
    campaigns: campaigns.map(mapId),
    segments: segments.map(mapId),
    messages: messages.map(mapId),
    siteReviews: siteReviews.map(mapId),
    subscribers: subscribers.map(mapId),
    reports: reports.map(mapId),
    certificates: certificates.map(mapId),
    xrays: xrays.map((d) => ({ ...mapId(d), hasPdf: false })),
  });
});

module.exports = { aggregate };
