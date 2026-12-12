const dateParts = /^(\d{4}-\d{2}-\d{2})(?:T(\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?)(Z|[+-]\d{2}:\d{2})?)?$/
const clock = /^(?:[01]\d|2[0-3]):[0-5]\d(?::[0-5]\d(?:\.\d{1,3})?)?$/

// Convert a Notion local date and time to an instant without using the
// deployment host's time zone. Round-trip to reject nonexistent DST times.
function inZone(wallTime, zone) {
  if (!zone || zone === 'UTC') return wallTime
  try {
    const format = new Intl.DateTimeFormat('en-GB', {
      timeZone: zone,
      hourCycle: 'h23',
      year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric'
    })
    let instant = wallTime
    for (let i = 0; i < 4; i++) {
      const fields = Object.fromEntries(format.formatToParts(instant)
        .map(({ type, value }) => [type, Number(value)]))
      const local = Date.UTC(fields.year, fields.month - 1, fields.day,
        fields.hour, fields.minute, fields.second, new Date(instant).getUTCMilliseconds())
      if (local === wallTime) return instant
      instant += wallTime - local
    }
  } catch {
    // Invalid IANA time zone.
  }
  return NaN
}

function publicationTime(post) {
  const date = post?.date
  if (!date) return post?.createdTime == null ? NaN : new Date(post.createdTime).getTime()
  if (typeof date.start_date !== 'string') return NaN
  const match = dateParts.exec(date.start_date)
  if (!match || (match[2] && date.start_time)) return NaN
  const [, day, embeddedTime, offset] = match
  const time = embeddedTime || date.start_time || '00:00'
  if (typeof time !== 'string' || !clock.test(time)) return NaN
  const wallTime = Date.parse(`${day}T${time}Z`)
  if (!Number.isFinite(wallTime) || new Date(wallTime).toISOString().slice(0, 10) !== day) return NaN
  return offset ? Date.parse(day + 'T' + time + offset) : inZone(wallTime, date.time_zone)
}

module.exports = { publicationTime }
