const { Op } = require('sequelize');
const { Meeting, ClientPromise, Client, User } = require('../models');
const { createNotification } = require('./notification.service');
const { sendEmail } = require('./email.service');

async function processUpcomingReminders(now = new Date(), windowMinutes = 60) {
  const cutoff = new Date(new Date(now).getTime() + windowMinutes * 60000);

  const upcomingMeetings = await Meeting.findAll({
    where: {
      status: 'scheduled',
      reminderSent: false,
      startTimeUtc: { [Op.between]: [now, cutoff] },
    },
    include: [
      { model: Client, as: 'client', attributes: ['id', 'companyName', 'timezone'] },
      { model: User, as: 'organizer', attributes: ['id', 'name', 'email'] },
    ],
  });

  let meetingsReminded = 0;
  for (const meeting of upcomingMeetings) {
    await meeting.update({ reminderSent: true });
    meetingsReminded += 1;

    await createNotification({
      userId: meeting.organizerId,
      type: 'meeting_reminder',
      title: `Upcoming meeting: ${meeting.title}`,
      message: `Meeting with ${meeting.client?.companyName || 'client'} starts at ${new Date(meeting.startTimeUtc).toISOString()}.`,
      entityType: 'meeting',
      entityId: meeting.id,
    });

    if (meeting.organizer?.email) {
      await sendEmail({
        to: meeting.organizer.email,
        subject: `Meeting Reminder: ${meeting.title}`,
        text: `Your meeting "${meeting.title}" with ${meeting.client?.companyName || 'client'} starts soon.`,
      });
    }
  }

  const overduePromises = await ClientPromise.findAll({
    where: {
      status: 'open',
      dueDateUtc: { [Op.lt]: now },
    },
  });

  for (const promise of overduePromises) {
    await promise.update({ status: 'overdue' });
    await createNotification({
      userId: promise.ownerId,
      type: 'promise_overdue',
      title: `Promise overdue: ${promise.title}`,
      message: `Commitment "${promise.title}" is past its due date.`,
      entityType: 'promise',
      entityId: promise.id,
    });
  }

  return {
    meetingsReminded,
    promisesMarkedOverdue: overduePromises.length,
    executedAt: new Date(now).toISOString(),
  };
}

module.exports = { processUpcomingReminders };
