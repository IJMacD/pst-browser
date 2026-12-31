import React, { useEffect, useMemo, useRef, useState } from 'react';
import { useSavedState } from '../hooks/useSavedState';
import { AttachmentView } from './AttachmentView';
import { ValueView } from "./ValueView";
import { ContactView } from "./ContactView";
import { AppointmentView } from "./AppointmentView";
import { decompressLzFuRtf, isLzFuCompressedRtf } from "../util/decompressLzFuRtf";
import { rtfToHtml } from "../util/rtfToHtml";

const KEY_DEFAULT_VIEW = "pst-browser.messagePreview.defaultView";

const RECIPIENT_TYPE = {
  0x01: "To",
  0x02: "CC",
  0x03: "Bcc"
};

const CONTACT_PROPERTY_MARKERS = [
  "givenName",
  "surname",
  "contactVersion",
  "email1EmailAddress",
  "businessAddress",
  "homeAddress",
  "otherAddress"
];

/**
 *
 * @param {object} props
 * @param {import("pst-parser").Message} props.message
 * @returns
 */
export function MessageView({ message }) {
  const [mode, setMode] = useSavedState(KEY_DEFAULT_VIEW, "auto");
  const [ iframeHeight, setIframeHeight ] = useState(800);
  /** @type {import('react').MutableRefObject<HTMLDivElement?>} */
  const containerRef = useRef(null);

  useEffect(() => {
    containerRef.current?.scroll(0, 0);
  }, [message]);

  const props = message.getAllProperties();
  const isContact = (
    typeof props.messageClass === "string" &&
    /^IPM\.Contact(?:\.|$)/i.test(props.messageClass)
  ) || CONTACT_PROPERTY_MARKERS.some(key => (
    props[key] !== undefined ||
    props[key[0].toUpperCase() + key.slice(1)] !== undefined
  ));
  const isAppointment = (
    typeof props.messageClass === "string" &&
    /^IPM\.Appointment(?:\.|$)/i.test(props.messageClass)
  );
  const bodyHTML = message.bodyHTML;
  const hasHtmlBody = typeof bodyHTML === "string";
  const rtfCompressed = props.rtfCompressed;
  const hasRtfBody = isLzFuCompressedRtf(rtfCompressed);
  const modeUnavailable = (
    (mode === "html" || mode === "html-source") && !hasHtmlBody
  ) || (
    (mode === "rtf" || mode === "rtf-source") && !hasRtfBody
  ) || (
    (mode === "contact" && !isContact) ||
    ((mode === "appointment" || mode === "appointment-plain") && !isAppointment)
  );
  const defaultMode = isContact ? "contact" : isAppointment ? "appointment" : "plain";
  const visibleMode = mode === "auto" || modeUnavailable || ((isContact || isAppointment) && mode === "plain")
    ? defaultMode
    : mode;
  const rtfResult = useMemo(() => {
    if (!hasRtfBody) return { body: null, html: null, error: null };

    try {
      const body = decompressLzFuRtf(rtfCompressed);
      return { body, html: rtfToHtml(body), error: null };
    } catch (error) {
      return {
        body: null,
        html: null,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }, [hasRtfBody, rtfCompressed]);

  return (
    <div className="MessageView" ref={containerRef}>
      <select value={visibleMode} onChange={e => setMode(e.target.value)}>
        {!isContact && <option value={isAppointment ? "appointment-plain" : "plain"}>Plain</option>}
        {isContact && <option value="contact">Contact</option>}
        {isAppointment && <option value="appointment">Appointment</option>}
        {hasHtmlBody && <option value="html">HTML</option>}
        {hasHtmlBody && <option value="html-source">HTML (source)</option>}
        {hasRtfBody && <option value="rtf">RTF</option>}
        {hasRtfBody && <option value="rtf-source">RTF (source)</option>}
        <option value="props">Properties</option>
        <option value="attach">Attachments</option>
      </select>
      <h3>{message.subject}</h3>
      {!isContact && !isAppointment && <>
        <p style={{ margin: 0 }}>From: {props.senderName}</p>
        <ul style={{margin:0,padding:0,listStyle:"none"}}>
          {
            message.getAllRecipients().map((recipient, i) => <li key={i}>{RECIPIENT_TYPE[recipient.recipientType]}: {recipient.displayName}</li>)
          }
        </ul>
      </>}
      {visibleMode === "contact" &&
        <ContactView properties={props} />
      }
      {visibleMode === "appointment" &&
        <AppointmentView
          message={message}
          properties={props}
          descriptionHtml={bodyHTML || rtfResult.html}
          descriptionError={rtfResult.error}
          descriptionHeight={iframeHeight}
          onDescriptionLoad={e => setIframeHeight(e.currentTarget.contentDocument?.documentElement.scrollHeight || 800)}
        />
      }
      {(visibleMode === "plain" || visibleMode === "appointment-plain") &&
        <div style={{wordBreak:"break-word"}}>
          <p style={{ margin: 0, fontFamily: "monospace", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>{message.body}</p>
        </div>}
      {visibleMode === "html" &&
        <iframe
          srcDoc={`<base target="_blank">${bodyHTML}`}
          style={{ width: "100%", height: iframeHeight, border: "none", background: "white", marginTop: "1em" }}
          title="Message Preview"
          onLoad={e => setIframeHeight(e.currentTarget.contentDocument?.documentElement.scrollHeight||800)}
          sandbox="allow-popups"
        />}
      {visibleMode === "html-source" &&
        <div style={{wordBreak:"break-word"}}>
          <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}><code>{bodyHTML}</code></pre>
        </div>
      }
      {visibleMode === "rtf" &&
        (rtfResult.error
          ? <p role="alert">Unable to render RTF: {rtfResult.error}</p>
          : <iframe
              srcDoc={rtfResult.html}
              style={{ width: "100%", height: iframeHeight, border: "none", background: "white", marginTop: "1em" }}
              title="RTF Message Preview"
              onLoad={e => setIframeHeight(e.currentTarget.contentDocument?.documentElement.scrollHeight || 800)}
              sandbox="allow-popups"
            />)}
      {visibleMode === "rtf-source" &&
        <div style={{wordBreak:"break-word"}}>
          {rtfResult.error
            ? <p role="alert">Unable to decompress RTF: {rtfResult.error}</p>
            : <pre style={{ whiteSpace: "pre-wrap", wordBreak: "break-word" }}><code>{rtfResult.body}</code></pre>}
        </div>
      }
      {visibleMode === "props" &&
        <div style={{wordBreak:"break-word"}}>
          <dl style={{ fontFamily: "monospace" }}>
            {Object.entries(props).map(([key, value]) => (
              <React.Fragment key={key}>
                <dt style={{ fontWeight: "bold" }}>{key}</dt>
                <dd><ValueView value={value} /></dd>
              </React.Fragment>
            ))}
          </dl>
        </div>
      }
      { visibleMode === "attach" &&
        <AttachmentView message={message} />
      }
    </div>
  );
}
