const contacts = [
  {
    name: "Karthik.K",
    email: "karthik2025university@gmail.com",
    phone: "+918904887972",
    formattedPhone: "+91 89048 87972",
  },
  {
    name: "Muqhthaar Ahmad",
    email: "thorvu7@gmail.com",
    phone: "+917032341756",
    formattedPhone: "+91 70323 41756",
  },
] as const;

export function ContactDetails() {
  return (
    <ul className="mt-3 space-y-3 text-sm text-muted">
      {contacts.map((contact) => (
        <li key={contact.email} className="space-y-1">
          <p className="font-medium text-foreground">{contact.name}</p>
          <a className="block break-all hover:text-foreground" href={`mailto:${contact.email}`}>
            {contact.email}
          </a>
          <a className="block hover:text-foreground" href={`tel:${contact.phone}`}>
            {contact.formattedPhone}
          </a>
        </li>
      ))}
    </ul>
  );
}
