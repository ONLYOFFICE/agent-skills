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
 * The notification panel of an ArticleNavigation or ArticleBadge item: the panel object as it
 * is registered, and the messages its onLoad returned under --invoke. And the notification card
 * a returned message shows.
 */

import { Check } from "./findings.mjs";

const isFn = (value) => typeof value === "function";
const isObject = (value) => value !== null && typeof value === "object";

const LIST_IS_DROPPED = "the portal drops the whole list with an error toast";
const CARD_IS_DROPPED = "the portal leaves the whole card out";
const MAX_CARD_BUTTONS = 2;

export class NotificationShapes extends Check {
  panel(where, panel) {
    if (!isObject(panel)) {
      this.error("item", `${where} notifications is not an object with an onLoad - opening the badge gives an error toast and no messages of this plugin`);
      return;
    }

    if (!isFn(panel.onLoad))
      this.error(
        "item",
        `${where} notifications has no onLoad function - opening the badge gives an error toast and no messages of this plugin`,
      );

    this.#callback(`${where} notifications`, "onMarkAsRead", panel.onMarkAsRead);
  }

  /** @returns the messages that can be looked into, or null when the result is not a list at all. */
  loaded(where, result) {
    if (!Array.isArray(result?.notifications)) {
      this.error(
        "message",
        `${where} did not return { notifications: [...] } - the portal takes it for a failed load: an error toast and no messages; return an empty array when there is nothing to show`,
      );
      return null;
    }

    const seen = new Set();

    for (const [index, notification] of result.notifications.entries()) {
      if (!isObject(notification)) {
        this.error(
          "message",
          `${where} notifications[${index}] is ${notification}, not a message - the portal drops the whole list with an error toast or draws an empty row; build a conditional list with .filter(Boolean)`,
        );
        continue;
      }

      this.#message(`${where} message "${notification.id ?? index}"`, notification);

      if (notification.id !== undefined && seen.has(notification.id))
        this.error(
          "message",
          `${where} returns two messages with the id "${notification.id}" - the portal tells the rows apart by it and may draw one of them twice or not at all`,
        );

      seen.add(notification.id);
    }

    return result.notifications.filter(isObject);
  }

  /** The INotificationCard of a message with Actions.showNotificationCard. */
  card(where, card) {
    const at = `${where} notificationCardProps`;

    if (!isObject(card)) {
      this.error("message", `${at} is ${card}, not a card - no card is shown`);
      return;
    }

    this.#text(at, "id", card.id, "the portal cannot tell an update from another card, and closeNotificationCard cannot take this one back");
    this.#text(at, "title", card.title, "the card does not say what it asks about", CARD_IS_DROPPED);
    if (card.text !== undefined) this.#text(at, "text", card.text, undefined, CARD_IS_DROPPED);

    this.#icon(at, card.icon);
    this.#avatar(at, card.avatar);
    this.#callback(at, "onClose", card.onClose);

    if (card.timeout > 0 && card.timeout < 1000)
      this.warn(
        "message",
        `${at} timeout is ${card.timeout} - it is counted in milliseconds, so the card is gone before anyone reads it`,
      );

    if (card.buttons === undefined || card.buttons === null) return;

    if (!Array.isArray(card.buttons)) {
      this.error("message", `${at} buttons is not an array - none of them is drawn`);
      return;
    }

    if (card.buttons.length > MAX_CARD_BUTTONS)
      this.error("message", `${at} has ${card.buttons.length} buttons - the portal draws the first two and drops the rest`);

    for (const [index, button] of card.buttons.entries()) {
      const buttonAt = `${at} buttons[${index}]`;

      if (!isObject(button)) {
        this.error(
          "message",
          `${buttonAt} is ${button}, not a button - ${CARD_IS_DROPPED}; build a conditional list with .filter(Boolean)`,
        );
        continue;
      }

      this.#text(buttonAt, "label", button.label, "the button is empty", CARD_IS_DROPPED);
      this.#callback(buttonAt, "onClick", button.onClick);
    }
  }

  #message(where, notification) {
    if (notification.id === undefined) this.error("message", `${where} has no id - the portal tells the rows apart by it`);

    this.#text(where, "title", notification.title, "its first line stays empty");
    if (notification.text !== undefined) this.#text(where, "text", notification.text);

    if (Number.isNaN(new Date(notification.date ?? NaN).getTime()))
      this.error(
        "message",
        `${where} date ${notification.date === undefined ? "is missing" : `"${notification.date}" is not a date`} - the portal sorts the messages by it and puts this one last, on a navigation item under a heading that is not a day; pass an ISO 8601 string`,
      );

    this.#icon(where, notification.icon);

    this.#avatar(where, notification.avatar);
    this.#callback(where, "onClick", notification.onClick);

    if (notification.attachments === undefined || notification.attachments === null) return;

    if (!Array.isArray(notification.attachments)) {
      this.error("message", `${where} attachments is not an array - none of them is drawn`);
      return;
    }

    for (const [index, attachment] of notification.attachments.entries()) {
      const at = `${where} attachments[${index}]`;

      if (!isObject(attachment)) {
        this.error("message", `${at} is ${attachment}, not an attachment - the portal drops the whole list with an error toast or draws an empty row`);
        continue;
      }

      this.#text(at, "title", attachment.title, "its row has no name");
      this.#icon(at, attachment.icon);
      this.#callback(at, "onClick", attachment.onClick);
      this.#callback(at, "onLocationClick", attachment.onLocationClick);
    }
  }

  #text(where, field, value, whenMissing, whenObject = LIST_IS_DROPPED) {
    if (value === undefined || value === null || value === "") {
      if (whenMissing) this.error("message", `${where} has no ${field} - ${whenMissing}`);
    } else if (isObject(value))
      this.error(
        "message",
        `${where} ${field} is an object, not a string - the portal expects plain text, and with an object it cannot draw ${whenObject}`,
      );
  }

  #icon(where, icon) {
    if (typeof icon === "string" && icon !== "" && !this.project.assetNames.includes(icon))
      this.error(
        "message",
        `${where} icon "${icon}" is not in assets/ - the image is broken; a picture by address, a user's photo for one, goes into avatar`,
      );
  }

  #avatar(where, avatar) {
    if (this.project.assetNames.includes(avatar))
      this.error(
        "message",
        `${where} avatar "${avatar}" is a file from assets/ - the portal takes avatar for an address, so the picture is broken; an asset goes into icon`,
      );
  }

  #callback(where, field, value) {
    if (value && !isFn(value))
      this.error("item", `${where} ${field} is not a function - the click ends in an error toast`);
  }
}
