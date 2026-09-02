const asyncHandler = require('../utils/asyncHandler');
const User = require('../models/User');
const Membership = require('../models/Membership');
const Payment = require('../models/Payment');
const Attendance = require('../models/Attendance');

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// Builds an array of { key: 'YYYY-M', label: 'Mon' } for the last `count` months, oldest first.
const lastNMonths = (count) => {
  const months = [];
  const now = new Date();
  for (let i = count - 1; i >= 0; i -= 1) {
    const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
    months.push({ key: `${d.getFullYear()}-${d.getMonth()}`, label: MONTH_LABELS[d.getMonth()] });
  }
  return months;
};

// @desc    Aggregated stats + chart data for the admin dashboard.
//          Every number here comes from a real database query — no static
//          or placeholder values — and each is computed server-side so the
//          frontend never has to pull full collections into the browser.
// @route   GET /api/analytics/dashboard
// @access  Private/Admin
const getDashboardAnalytics = asyncHandler(async (req, res) => {
  const now = new Date();
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  const endOfToday = new Date(now);
  endOfToday.setHours(23, 59, 59, 999);

  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);
  const in7Days = new Date(now);
  in7Days.setDate(in7Days.getDate() + 7);

  const months = lastNMonths(6);
  const monthsStart = new Date(months[0].key.split('-')[0], months[0].key.split('-')[1], 1);

  const [
    totalMembers,
    activeMembers,
    newMembersThisMonth,
    activeMemberships,
    expiringMemberships,
    todayAttendanceCount,
    totalMembersForRate,
    revenueAgg,
    pendingPayments,
    revenueByMonthAgg,
    memberGrowthAgg,
    attendanceTrendAgg,
    planDistributionAgg,
    revenueByPlanAgg,
    recentMembers,
    recentPayments,
    expiringSoonList,
  ] = await Promise.all([
    User.countDocuments({ role: 'member' }),
    User.countDocuments({ role: 'member', isActive: true }),
    User.countDocuments({ role: 'member', createdAt: { $gte: startOfMonth } }),
    Membership.countDocuments({ status: 'active' }),
    Membership.countDocuments({ status: 'active', endDate: { $gte: now, $lte: in7Days } }),
    Attendance.countDocuments({ date: { $gte: startOfToday, $lte: endOfToday }, status: 'present' }),
    User.countDocuments({ role: 'member', isActive: true }),
    Payment.aggregate([
      { $match: { status: 'completed' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    Payment.countDocuments({ status: 'pending' }),
    Payment.aggregate([
      { $match: { status: 'completed', paymentDate: { $gte: monthsStart } } },
      {
        $group: {
          _id: { y: { $year: '$paymentDate' }, m: { $month: '$paymentDate' } },
          total: { $sum: '$amount' },
        },
      },
    ]),
    User.aggregate([
      { $match: { role: 'member', createdAt: { $gte: monthsStart } } },
      {
        $group: {
          _id: { y: { $year: '$createdAt' }, m: { $month: '$createdAt' } },
          count: { $sum: 1 },
        },
      },
    ]),
    Attendance.aggregate([
      { $match: { date: { $gte: monthsStart }, status: 'present' } },
      {
        $group: {
          _id: { y: { $year: '$date' }, m: { $month: '$date' } },
          count: { $sum: 1 },
        },
      },
    ]),
    Membership.aggregate([
      { $match: { status: 'active' } },
      { $group: { _id: '$plan', count: { $sum: 1 } } },
    ]),
    Payment.aggregate([
      { $match: { status: 'completed' } },
      { $lookup: { from: 'memberships', localField: 'membership', foreignField: '_id', as: 'm' } },
      { $unwind: { path: '$m', preserveNullAndEmptyArrays: false } },
      { $group: { _id: '$m.plan', total: { $sum: '$amount' } } },
    ]),
    User.find({ role: 'member' }).sort({ createdAt: -1 }).limit(5).select('name email createdAt isActive'),
    Payment.find({ status: 'completed' })
      .sort({ paymentDate: -1 })
      .limit(5)
      .populate('user', 'name email'),
    Membership.find({ status: 'active', endDate: { $gte: now, $lte: in7Days } })
      .sort({ endDate: 1 })
      .limit(10)
      .populate('user', 'name email'),
  ]);

  const monthlyRevenueMap = new Map(
    revenueByMonthAgg.map((r) => [`${r._id.y}-${r._id.m - 1}`, r.total])
  );
  const memberGrowthMap = new Map(
    memberGrowthAgg.map((r) => [`${r._id.y}-${r._id.m - 1}`, r.count])
  );
  const attendanceTrendMap = new Map(
    attendanceTrendAgg.map((r) => [`${r._id.y}-${r._id.m - 1}`, r.count])
  );

  const revenueTrend = months.map((m) => ({ label: m.label, value: monthlyRevenueMap.get(m.key) || 0 }));
  const memberGrowth = months.map((m) => ({ label: m.label, value: memberGrowthMap.get(m.key) || 0 }));
  const attendanceTrend = months.map((m) => ({ label: m.label, value: attendanceTrendMap.get(m.key) || 0 }));

  const totalRevenue = revenueAgg[0]?.total || 0;
  const monthlyRevenue = revenueTrend[revenueTrend.length - 1]?.value || 0;
  const attendanceRate = totalMembersForRate > 0 ? +((todayAttendanceCount / totalMembersForRate) * 100).toFixed(1) : 0;

  res.status(200).json({
    success: true,
    stats: {
      totalMembers,
      activeMembers,
      newMembersThisMonth,
      activeMemberships,
      expiringMemberships,
      todayAttendanceCount,
      attendanceRate,
      totalRevenue,
      monthlyRevenue,
      pendingPayments,
    },
    charts: {
      revenueTrend,
      memberGrowth,
      attendanceTrend,
      planDistribution: planDistributionAgg.map((p) => ({ plan: p._id, count: p.count })),
      revenueByPlan: revenueByPlanAgg.map((p) => ({ plan: p._id, total: p.total })),
    },
    recent: {
      members: recentMembers,
      payments: recentPayments,
      expiringMemberships: expiringSoonList,
    },
  });
});

module.exports = { getDashboardAnalytics };
