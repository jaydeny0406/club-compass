import "@testing-library/jest-dom/vitest";
import { configure } from "@testing-library/react";

// Waiting only takes long when something is wrong, or when the computer is busy with other checks.
configure({ asyncUtilTimeout: 3000 });

// The test browser (jsdom) has no pop-up windows of its own, and never scrolls.
if (typeof HTMLDialogElement !== "undefined") {
  HTMLDialogElement.prototype.showModal = function () {
    this.open = true;
  };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
  Element.prototype.scrollIntoView = () => {};
}
