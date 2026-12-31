import React from "react";
import { ValueView } from "./ValueView";

const BUSY_STATUS = {
  0: "Free",
  1: "Tentative",
  2: "Busy",
  3: "Out of office",
  4: "Working elsewhere"
};

const MEETING_STATUS = {
  0: "Not a meeting",
  1: "Meeting",
  3: "Meeting request received",
  5: "Meeting cancelled",
  7: "Meeting request received and cancelled"
};

const RESPONSE_STATUS = {
  0: "None",
  1: "Organizer",
  2: "Tentatively accepted",
  3: "Accepted",
  4: "Declined",
  5: "Not responded"
};

const RECURRENCE_TYPE = {
  0: "Daily",
  1: "Weekly",
  2: "Monthly",
  3: "Monthly (day of week)",
  4: "Yearly",
  5: "Yearly (day of week)"
};

const RECIPIENT_TYPE = {
  0x01: "Required",
  0x02: "Optional",
  0x03: "Bcc"
};

/**
 * @param {object} props
 * @param {import("pst-parser").Message} props.message
 * @param {Record<string, any>} props.properties
 * @param {string?} props.descriptionHtml
 * @param {string?} props.descriptionError
 * @param {number} props.descriptionHeight
 * @param {(event: React.SyntheticEvent<HTMLIFrameElement>) => void} props.onDescriptionLoad
 */
export function AppointmentView({
  message,
  properties,
  descriptionHtml,
  descriptionError,
  descriptionHeight,
  onDescriptionLoad
}) {
  const allDay = getProperty(properties, "AllDayEvent") === true;
  const start = getProperty(properties, "AppointmentStartWhole", "startDate");
  const end = getProperty(properties, "AppointmentEndWhole", "endDate");
  const recipients = message.getAllRecipients();
  const organizer = getProperty(properties, "OwnerName", "senderName", "OrganizerAlias");
  const organizerEmail = getProperty(properties, "senderSMTPAddress");
  const recurring = (
    getProperty(properties, "Recurring") === true ||
    getProperty(properties, "IsRecurring") === true
  );
  const recurrencePattern = getProperty(properties, "RecurrencePattern");
  const recurrenceType = getProperty(properties, "RecurrenceType");
  const recurrenceDescription = typeof recurrencePattern === "string" && recurrencePattern.trim()
    ? recurrencePattern
    : undefined;
  const recurrenceTypeLabel = getMappedValue(RECURRENCE_TYPE, recurrenceType);
  const recurrenceStart = getProperty(properties, "ClipStart");
  const recurrenceEnd = getFiniteRecurrenceEnd(getProperty(properties, "ClipEnd"));
  const timeZone = getProperty(properties, "TimeZoneDescription");
  const duration = getProperty(properties, "AppointmentDuration");
  const busyStatus = getProperty(properties, "BusyStatus", "IntendedBusyStatus");
  const meetingStatus = getProperty(properties, "MeetingStatus");
  const responseStatus = getProperty(properties, "ResponseStatus");
  const isPrivate = getProperty(properties, "Private");
  const location = getProperty(properties, "Location");
  const workspaceUrl = getProperty(properties, "MeetingWorkspaceUrl");
  const conferenceUrl = getProperty(properties, "NetShowUrl");
  const requiredAttendees = getProperty(properties, "RequiredAttendees", "ToAttendeesString");
  const optionalAttendees = getProperty(properties, "OptionalAttendees", "CcAttendeesString");
  const resourceAttendees = getProperty(properties, "ResourceAttendees");
  const allAttendees = getProperty(properties, "AllAttendeesString");
  const hasAttendeeStrings = Boolean(requiredAttendees || optionalAttendees || resourceAttendees || allAttendees);

  return (
    <div className="AppointmentView">
      {(start || end || duration !== undefined || allDay || timeZone) &&
        <section>
          <h4>When</h4>
          <dl>
            <Field label="Starts" value={formatDate(start, allDay)} />
            <Field label="Ends" value={formatDate(end, allDay, allDay)} />
            <Field label="Duration" value={formatDuration(duration)} />
            <Field label="All day" value={formatBoolean(getProperty(properties, "AllDayEvent"))} />
            <Field label="Time zone" value={timeZone} />
          </dl>
        </section>
      }

      {(location || organizer || organizerEmail || busyStatus !== undefined || meetingStatus !== undefined || responseStatus !== undefined || isPrivate !== undefined) &&
        <section>
          <h4>Details</h4>
          <dl>
            <Field label="Location" value={location} />
            <Field label="Organizer" value={organizer} />
            {organizerEmail && organizerEmail !== organizer &&
              <Field label="Organizer email" value={organizerEmail} />
            }
            <MappedField label="Show as" value={busyStatus} mapping={BUSY_STATUS} />
            <MappedField label="Meeting status" value={meetingStatus} mapping={MEETING_STATUS} />
            <MappedField label="Response" value={responseStatus} mapping={RESPONSE_STATUS} />
            <Field label="Private" value={formatBoolean(isPrivate)} />
          </dl>
        </section>
      }

      {(recipients.length > 0 || hasAttendeeStrings) &&
        <section>
          <h4>Attendees</h4>
          {recipients.length > 0
            ? <>
                <ul>
                {recipients.map((recipient, index) => {
                  const name = recipient.displayName || recipient.emailAddress;
                  const email = recipient.emailAddress && recipient.emailAddress !== name
                    ? ` (${recipient.emailAddress})`
                    : "";
                  const type = RECIPIENT_TYPE[recipient.recipientType] || "Attendee";
                  return (
                    <li key={index}>
                      {type}: {name}{email}
                      {recipient.responseStatus !== undefined &&
                        <> — {formatMappedValue(recipient.responseStatus, RESPONSE_STATUS)}</>
                      }
                    </li>
                  );
                })}
                </ul>
                {resourceAttendees &&
                  <dl><AttendeeField label="Resources" value={resourceAttendees} /></dl>
                }
              </>
            : <dl>
                <AttendeeField label="Required" value={requiredAttendees} />
                <AttendeeField label="Optional" value={optionalAttendees} />
                <AttendeeField label="Resources" value={resourceAttendees} />
                {!requiredAttendees && !optionalAttendees && !resourceAttendees &&
                  <AttendeeField label="Attendees" value={allAttendees} />
                }
              </dl>
          }
        </section>
      }

      {(recurring || recurrenceDescription || recurrenceType !== undefined) &&
        <section>
          <h4>Recurrence</h4>
          <dl>
            <Field label="Repeats" value={recurring ? "Yes" : "No"} />
            <Field label="Pattern" value={recurrenceDescription} />
            <Field label="Type" value={recurrenceTypeLabel ?? recurrenceType} />
            <Field label="Range starts" value={formatDate(recurrenceStart, allDay)} />
            <Field label="Range ends" value={formatDate(recurrenceEnd, allDay, allDay)} />
          </dl>
        </section>
      }

      {getProperty(properties, "ReminderSet") !== undefined &&
        <section>
          <h4>Reminder</h4>
          <dl>
            <Field label="Reminder" value={getProperty(properties, "ReminderSet") ? "On" : "Off"} />
            {getProperty(properties, "ReminderSet") === true &&
              <>
                <Field label="Before start" value={formatDuration(getProperty(properties, "ReminderMinutesBeforeStart"))} />
                <Field label="Reminder time" value={formatDate(getProperty(properties, "ReminderTime"))} />
              </>
            }
          </dl>
        </section>
      }

      <section>
        <h4>Description</h4>
        {descriptionHtml
          ? <iframe
              srcDoc={descriptionHtml}
              title="Appointment Description"
              sandbox="allow-popups"
              style={{ width: "100%", height: descriptionHeight, border: "none", background: "white" }}
              onLoad={onDescriptionLoad}
            />
          : message.body
            ? <p style={{ whiteSpace: "pre-wrap" }}>{message.body}</p>
            : descriptionError
              ? <p role="alert">Unable to render appointment description: {descriptionError}</p>
              : <p>No description.</p>
        }
      </section>

      {(hasValue(workspaceUrl) || hasValue(conferenceUrl)) &&
        <section>
          <h4>Meeting links</h4>
          <dl>
            <UrlField label="Workspace" value={workspaceUrl} />
            <UrlField label="Conference" value={conferenceUrl} />
          </dl>
        </section>
      }
    </div>
  );
}

function getProperty(properties, ...keys) {
  for (const key of keys) {
    const pascalKey = key[0].toUpperCase() + key.slice(1);
    const value = properties[key] ?? properties[pascalKey];
    if (value !== undefined && value !== null) return value;
  }
}

function hasValue(value) {
  return value !== undefined && value !== null && value !== "";
}

function getFiniteRecurrenceEnd(value) {
  if (!(value instanceof Date) || Number.isNaN(value.getTime()) || value.getUTCFullYear() >= 4500) {
    return undefined;
  }
  return value;
}

function Field({ label, value }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <>
      <dt>{label}</dt>
      <dd><ValueView value={value} /></dd>
    </>
  );
}

function MappedField({ label, value, mapping }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <>
      <dt>{label}</dt>
      <dd>{formatMappedValue(value, mapping)}</dd>
    </>
  );
}

function AttendeeField({ label, value }) {
  if (value === undefined || value === null || value === "") return null;
  return (
    <>
      <dt>{label}</dt>
      <dd style={{ whiteSpace: "pre-wrap" }}><ValueView value={value} /></dd>
    </>
  );
}

function UrlField({ label, value }) {
  if (typeof value !== "string" || !value.trim()) return null;
  let url;
  try {
    url = new URL(value);
  } catch {
    return <Field label={label} value={value} />;
  }

  if (url.protocol !== "http:" && url.protocol !== "https:") {
    return <Field label={label} value={value} />;
  }

  return (
    <>
      <dt>{label}</dt>
      <dd><a href={url.href} target="_blank" rel="noreferrer">{value}</a></dd>
    </>
  );
}

function formatMappedValue(value, mapping) {
  return typeof value === "number" && mapping[value] !== undefined
    ? mapping[value]
    : <ValueView value={value} />;
}

function getMappedValue(mapping, value) {
  if (typeof value === "number" && mapping[value] !== undefined) {
    return mapping[value];
  }
}

function formatBoolean(value) {
  return typeof value === "boolean" ? (value ? "Yes" : "No") : undefined;
}

function formatDuration(value) {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) return undefined;

  const hours = Math.floor(value / 60);
  const minutes = value % 60;
  const parts = [];
  if (hours) parts.push(`${hours} ${hours === 1 ? "hour" : "hours"}`);
  if (minutes || !hours) parts.push(`${minutes} ${minutes === 1 ? "minute" : "minutes"}`);
  return parts.join(" ");
}

function formatDate(value, allDay = false, endIsExclusive = false) {
  if (value === undefined || value === null) return undefined;
  const date = value instanceof Date
    ? new Date(value.getTime())
    : typeof value === "string" || typeof value === "number"
      ? new Date(value)
      : null;
  if (!date || Number.isNaN(date.getTime())) return value;

  if (endIsExclusive) date.setDate(date.getDate() - 1);

  const options = allDay
    ? { dateStyle: "full" }
    : {
        year: "numeric",
        month: "short",
        day: "numeric",
        hour: "numeric",
        minute: "2-digit",
        timeZoneName: "short"
      };
  return new Intl.DateTimeFormat(undefined, options).format(date);
}
