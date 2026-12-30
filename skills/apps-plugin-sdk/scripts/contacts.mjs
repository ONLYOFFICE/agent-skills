/*
 * (c) Copyright Ascensio System SIA 2026
 *
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *
 *     http://www.apache.org/licenses/LICENSE-2.0
 *
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

/*
 * Contacts, where the portal hands a plugin a person or a group instead of a file: to a click
 * of a menu item and to a widget, when the item lists `contactTypes`. The validator runs the
 * clicks and renders the widgets with these; the browser harness gets them serialised.
 */

/** The runtime's currentContact by ContactType. A group has no email address. */
export const CONTACTS = {
  member: { id: "00000000-0000-0000-0000-000000000001", displayName: "Jane Smith", email: "jane@localhost", type: "member" },
  guest: { id: "00000000-0000-0000-0000-000000000002", displayName: "John Brown", email: "john@localhost", type: "guest" },
  group: { id: "00000000-0000-0000-0000-000000000003", displayName: "Sales", type: "group" },
};

/** One contact for each type the item is meant for. */
export const contactsOf = (item) =>
  Array.isArray(item?.contactTypes) ? item.contactTypes.map((type) => CONTACTS[type]).filter(Boolean) : [];

/**
 * What a menu item is clicked on: a file, a contact, or first one and then the other when the
 * item is meant for both. A submenu child is only where its parent is, and takes the parent's
 * contactTypes when it lists neither its own nor any file types.
 */
export const menuTargets = (item, parent) => {
  const isOnFiles = (entry) => !entry || (entry.fileType ? entry.fileType.length > 0 : !entry.contactTypes);
  const contactTypes = item.contactTypes ?? (item.fileType?.length ? undefined : parent?.contactTypes);
  const [contact] = contactsOf({ contactTypes }).filter((each) => !parent || contactsOf(parent).includes(each));
  const isWithoutContacts = !item.contactTypes && !parent?.contactTypes;
  const targets = isWithoutContacts || (isOnFiles(item) && isOnFiles(parent)) ? [{ id: 1, itemType: "file" }] : [];

  return contact ? [...targets, { id: contact.id, itemType: contact.type }] : targets;
};
