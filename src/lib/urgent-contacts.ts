const CONTACTS_KEY = "semsite:urgent-contacts:v1";

export function readUrgentContacts(storage: Pick<Storage, "getItem">): Set<string> {
  try {
    const saved: unknown = JSON.parse(storage.getItem(CONTACTS_KEY) ?? "[]");
    return new Set(Array.isArray(saved) ? saved.filter((id): id is string => typeof id === "string" && id.length > 0) : []);
  } catch {
    return new Set();
  }
}

export function setUrgentContact(storage: Pick<Storage, "getItem" | "setItem">, id: string, contacted: boolean): Set<string> {
  const contacts = readUrgentContacts(storage);
  if (contacted) contacts.add(id);
  else contacts.delete(id);
  storage.setItem(CONTACTS_KEY, JSON.stringify([...contacts]));
  return contacts;
}

export function isUrgentContactsChange(key: string | null): boolean {
  return key === CONTACTS_KEY || key === null;
}
