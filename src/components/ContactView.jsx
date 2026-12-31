import React from "react";
import { ValueView } from "./ValueView";

const CONTACT_SECTIONS = [
  {
    title: "Name",
    fields: [
      ["Display name", "displayName"],
      ["Title", "displayNamePrefix"],
      ["First name", "givenName"],
      ["Middle name", "middleName"],
      ["Last name", "surname"],
      ["Suffix", "generation"],
      ["Nickname", "nickname"],
      ["File as", "fileUnder"]
    ]
  },
  {
    title: "Organization",
    fields: [
      ["Company", "companyName"],
      ["Job title", "title"],
      ["Department", "departmentName"],
      ["Office", "officeLocation"],
      ["Profession", "profession"],
      ["Manager", "managerName"],
      ["Assistant", "assistant"],
      ["Assistant phone", "assistantTelephoneNumber"]
    ]
  },
  {
    title: "Email",
    fields: [
      ["Email", "emailAddress"],
      ["Email 1", "email1EmailAddress"],
      ["Email 2", "email2EmailAddress"],
      ["Email 3", "email3EmailAddress"],
      ["Email display name", "emailDisplayName"],
      ["Email 1 display name", "email1DisplayName"],
      ["Email 2 display name", "email2DisplayName"],
      ["Email 3 display name", "email3DisplayName"]
    ]
  },
  {
    title: "Phone",
    fields: [
      ["Business", "businessTelephoneNumber"],
      ["Business 2", "secondaryBusinessTelephoneNumber"],
      ["Company", "companyMainTelephoneNumber"],
      ["Home", "homeTelephoneNumber"],
      ["Home 2", "secondaryHomeTelephoneNumber"],
      ["Mobile", "mobileTelephoneNumber"],
      ["Home fax", "homeFaxNumber"],
      ["Business fax", "businessFaxNumber"],
      ["Other fax", "primaryFaxNumber"],
      ["Pager", "pagerTelephoneNumber"],
      ["Car", "carTelephoneNumber"],
      ["Other", "otherTelephoneNumber"],
      ["Primary", "primaryTelephoneNumber"],
      ["Radio", "radioTelephoneNumber"],
      ["TTY/TDD", "ttyTddPhoneNumber"]
    ]
  },
  {
    title: "Business address",
    fields: [
      ["Address", "businessAddress"],
      ["Street", "businessAddressStreet"],
      ["City", "businessAddressCity"],
      ["State / Province", "businessAddressStateOrProvince"],
      ["Postal code", "businessAddressPostalCode"],
      ["Country / Region", "businessAddressCountry"],
      ["P.O. box", "businessAddressPostOfficeBox"]
    ]
  },
  {
    title: "Home address",
    fields: [
      ["Address", "homeAddress"],
      ["Street", "homeAddressStreet"],
      ["City", "homeAddressCity"],
      ["State / Province", "homeAddressStateOrProvince"],
      ["Postal code", "homeAddressPostalCode"],
      ["Country / Region", "homeAddressCountry"],
      ["P.O. box", "homeAddressPostOfficeBox"]
    ]
  },
  {
    title: "Other address",
    fields: [
      ["Address", "otherAddress"],
      ["Street", "otherAddressStreet"],
      ["City", "otherAddressCity"],
      ["State / Province", "otherAddressStateOrProvince"],
      ["Postal code", "otherAddressPostalCode"],
      ["Country / Region", "otherAddressCountry"],
      ["P.O. box", "otherAddressPostOfficeBox"]
    ]
  },
  {
    title: "Personal",
    fields: [
      ["Birthday", "birthday"],
      ["Anniversary", "weddingAnniversary"],
      ["Spouse", "spouseName"],
      ["Children", "childrensNames"],
      ["Hobbies", "hobbies"],
      ["Gender", "gender"]
    ]
  },
  {
    title: "Websites",
    fields: [
      ["Business", "businessHomePage"],
      ["Personal", "personalHomePage"],
      ["Webpage", "webpage"]
    ]
  }
];

/**
 * @param {object} props
 * @param {Record<string, any>} props.properties
 */
export function ContactView({ properties }) {
  const sections = CONTACT_SECTIONS.map(section => ({
    ...section,
    fields: section.fields.filter(([, key]) => {
      const value = getContactValue(properties, key);
      return value !== undefined && value !== null && value !== "";
    })
  })).filter(section => section.fields.length > 0);

  return (
    <div className="ContactView">
      {sections.map(section => (
        <section key={section.title}>
          <h4>{section.title}</h4>
          <dl>
            {section.fields.map(([label, key]) => (
              <React.Fragment key={key}>
                <dt>{label}</dt>
                <dd><ContactValue value={getContactValue(properties, key)} /></dd>
              </React.Fragment>
            ))}
          </dl>
        </section>
      ))}
    </div>
  );
}

function getContactValue(properties, key) {
  const namedPropertyKey = key[0].toUpperCase() + key.slice(1);
  return properties[key] ?? properties[namedPropertyKey];
}

function ContactValue({ value }) {
  if (value instanceof ArrayBuffer || value instanceof Date || value === null || typeof value !== "object") {
    return <ValueView value={value} />;
  }

  if (Array.isArray(value)) {
    return (
      <ul>
        {value.map((item, index) => <li key={index}><ContactValue value={item} /></li>)}
      </ul>
    );
  }

  return (
    <dl>
      {Object.entries(value).map(([key, item]) => (
        <React.Fragment key={key}>
          <dt>{key}</dt>
          <dd><ContactValue value={item} /></dd>
        </React.Fragment>
      ))}
    </dl>
  );
}
