const User = require('../models/User');

/**
 * Returns the list of member ObjectIds assigned to a given trainer.
 */
const getAssignedMemberIds = async (trainerId) => {
  const members = await User.find({ trainer: trainerId, role: 'member' }).select('_id');
  return members.map((m) => m._id);
};

/**
 * Confirms that `memberId` is currently assigned to `trainerId`.
 * Used before a trainer creates/updates a plan for a specific member so a
 * trainer can never act on a member who isn't theirs, no matter what the
 * client sends.
 */
const isAssignedToTrainer = async (trainerId, memberId) => {
  if (!memberId) return false;
  const member = await User.findOne({ _id: memberId, trainer: trainerId, role: 'member' }).select('_id');
  return !!member;
};

module.exports = { getAssignedMemberIds, isAssignedToTrainer };
