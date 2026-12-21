const { DateTime } = require('luxon');
const { isValidTimezone } = require('../utils/timezone');

/**
 * Find 30-minute overlapping meeting slots between a manager timezone and client timezone.
 * - Uses Luxon UTC window intersection
 * - Skips weekends (Sat/Sun in either timezone), holidays, and existing meetings
 * - Falls back to amber extended hours (07:00–21:00) when strict 09:00–18:00 overlap yields zero slots (e.g. India <-> New York)
 */
function findAvailableSlots({
  managerTimezone = 'Asia/Kolkata',
  clientTimezone = 'America/New_York',
  startDate = new Date(),
  daysAhead = 5,
  holidays = [],
  existingMeetings = [],
  slotMinutes = 30,
  maxSlots = 15,
}) {
  const mgrZone = isValidTimezone(managerTimezone) ? managerTimezone : 'UTC';
  const cliZone = isValidTimezone(clientTimezone) ? clientTimezone : 'UTC';

  const holidayDates = new Set(
    holidays.map((h) => String(h.holidayDate || h).slice(0, 10))
  );

  const busyRanges = existingMeetings.map((m) => ({
    startMs: new Date(m.startTimeUtc).getTime(),
    endMs: new Date(m.endTimeUtc).getTime(),
  }));

  const isBusy = (slotStartMs, slotEndMs) =>
    busyRanges.some((b) => slotStartMs < b.endMs && slotEndMs > b.startMs);

  const collectSlots = (startHour, endHour, tier) => {
    const results = [];
    const baseUtc = DateTime.fromJSDate(new Date(startDate), { zone: 'utc' }).startOf('hour').plus({ hours: 1 });

    for (let dayOffset = 0; dayOffset < daysAhead && results.length < maxSlots; dayOffset += 1) {
      const dayUtc = baseUtc.plus({ days: dayOffset }).startOf('day');

      for (let mOffset = 0; mOffset < 24 * 60 && results.length < maxSlots; mOffset += slotMinutes) {
        const slotStartUtc = dayUtc.plus({ minutes: mOffset });
        const slotEndUtc = slotStartUtc.plus({ minutes: slotMinutes });

        if (slotStartUtc < baseUtc) continue;

        const mgrStart = slotStartUtc.setZone(mgrZone);
        const mgrEnd = slotEndUtc.setZone(mgrZone);
        const cliStart = slotStartUtc.setZone(cliZone);
        const cliEnd = slotEndUtc.setZone(cliZone);

        // Skip weekends in either timezone
        if (mgrStart.weekday > 5 || cliStart.weekday > 5) continue;

        // Skip holidays in either timezone
        if (holidayDates.has(mgrStart.toISODate()) || holidayDates.has(cliStart.toISODate())) continue;

        // Check local working window on both sides
        const mgrOk =
          mgrStart.hour >= startHour &&
          (mgrEnd.hour < endHour || (mgrEnd.hour === endHour && mgrEnd.minute === 0)) &&
          mgrStart.toISODate() === mgrEnd.toISODate();

        const cliOk =
          cliStart.hour >= startHour &&
          (cliEnd.hour < endHour || (cliEnd.hour === endHour && cliEnd.minute === 0)) &&
          cliStart.toISODate() === cliEnd.toISODate();

        if (!mgrOk || !cliOk) continue;

        if (isBusy(slotStartUtc.toMillis(), slotEndUtc.toMillis())) continue;

        results.push({
          tier,
          startUtc: slotStartUtc.toISO(),
          endUtc: slotEndUtc.toISO(),
          managerLocal: mgrStart.toFormat('yyyy-LL-dd HH:mm ZZZZ'),
          clientLocal: cliStart.toFormat('yyyy-LL-dd HH:mm ZZZZ'),
          managerTimezone: mgrZone,
          clientTimezone: cliZone,
        });
      }
    }

    return results;
  };

  // Strict business hours (09:00 - 18:00)
  const greenSlots = collectSlots(9, 18, 'green');
  if (greenSlots.length > 0) {
    return {
      fallbackUsed: false,
      tier: 'green',
      slots: greenSlots,
    };
  }

  // Amber extended hours fallback (07:00 - 21:00) for wide timezone gaps (e.g. India - New York)
  const amberSlots = collectSlots(7, 21, 'amber');
  return {
    fallbackUsed: true,
    tier: 'amber',
    slots: amberSlots,
  };
}

module.exports = { findAvailableSlots };
