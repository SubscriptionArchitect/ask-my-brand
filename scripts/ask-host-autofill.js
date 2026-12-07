/*!
 * Project: ask-my-brand (Host Page Helper)
 * File: scripts/ask-host-autofill.js
 * Version: 1.3.0
 * Description: Reads ?ask= / ?question= / ?q=, waits for the Ask widget,
 *              fills its input, scrolls to it, and clicks Ask once.
 *
 * Author: Brandon Decker
 * Copyright: © 2025 Brandon Decker
 * License: Apache-2.0
 * Repository: https://github.com/SubscriptionArchitect/ask-my-brand
 * Issues: https://github.com/SubscriptionArchitect/ask-my-brand/issues
 *
 * Usage: Replace the existing autofill script with this file.
 * If pasting directly into HTML, wrap it in <script> tags.
 */

(function () {
  "use strict";

  // Prevent duplicate initialization if this script loads twice.
  if (window.__askHostAutofillLoaded) return;
  window.__askHostAutofillLoaded = true;

  var INITIAL_DELAY = 4000;
  var WAIT_TIMEOUT = 30000;
  var POLL_INTERVAL = 100;

  function getQuestion() {
    var params = new URLSearchParams(window.location.search);
    var names = ["ask", "question", "q"];

    for (var i = 0; i < names.length; i++) {
      var value = params.get(names[i]);

      // URLSearchParams already decodes the query value.
      if (value && value.trim()) return value.trim();
    }

    return null;
  }

  function getWidget() {
    var host = document.getElementById("ai-search-client");
    if (!host) return null;

    // Support both Shadow DOM and a regular DOM widget.
    var root = host.shadowRoot || host;
    return root.querySelector("#ai-search-root") || root;
  }

  function getInput(widget) {
    return widget.querySelector(
      'textarea:not([disabled]):not([readonly]), ' +
      'input:not([disabled]):not([readonly]):is(' +
        '[type="text"], [type="search"], :not([type])' +
      ')'
    );
  }

  function getAskButton(widget) {
    var buttons = Array.from(widget.querySelectorAll("button"))
      .filter(function (button) {
        return !button.closest("#achr-modern-widget-topics");
      });

    // Prefer a button explicitly labeled Ask, Search, or Send.
    var labeledButton = buttons.find(function (button) {
      var label = [
        button.textContent,
        button.getAttribute("aria-label"),
        button.getAttribute("title")
      ].filter(Boolean).join(" ").trim();

      return /\b(ask|search|send)\b/i.test(label);
    });

    if (labeledButton) return labeledButton;

    // Fall back to an explicit submit button.
    return buttons.find(function (button) {
      return button.getAttribute("type") === "submit";
    }) || null;
  }

  function setInputValue(input, question) {
    var prototype = input.tagName === "TEXTAREA"
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;

    var descriptor = Object.getOwnPropertyDescriptor(prototype, "value");

    if (descriptor && descriptor.set) {
      descriptor.set.call(input, question);
    } else {
      input.value = question;
    }

    input.dispatchEvent(new Event("input", {
      bubbles: true,
      composed: true
    }));

    input.dispatchEvent(new Event("change", {
      bubbles: true,
      composed: true
    }));
  }

  function start() {
    var question = getQuestion();
    if (!question) return;

    setTimeout(function () {
      var deadline = Date.now() + WAIT_TIMEOUT;
      var filledInput = null;
      var filledAt = 0;

      function poll() {
        if (Date.now() >= deadline) {
          console.warn(
            "[Ask autofill] Timed out waiting for the widget or Ask button."
          );
          return;
        }

        var widget = getWidget();
        var input = widget && getInput(widget);

        if (!input) {
          setTimeout(poll, POLL_INTERVAL);
          return;
        }

        // Fill once per input element, allowing for a widget remount.
        if (input !== filledInput) {
          setInputValue(input, question);
          filledInput = input;
          filledAt = Date.now();

          var section = document.getElementById("discoverySection");

          if (section) {
            section.scrollIntoView({
              behavior: "smooth",
              block: "center"
            });
          }

          // Allow the widget to process its updated input state.
          setTimeout(poll, POLL_INTERVAL);
          return;
        }

        // Stop if the visitor changes the question before submission.
        if (input.value !== question) return;

        var button = getAskButton(widget);

        if (
          Date.now() - filledAt >= POLL_INTERVAL &&
          button &&
          !button.matches(":disabled") &&
          button.getAttribute("aria-disabled") !== "true"
        ) {
          button.click();
          return;
        }

        setTimeout(poll, POLL_INTERVAL);
      }

      poll();
    }, INITIAL_DELAY);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
