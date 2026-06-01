// Content Script running inside Lever/Greenhouse tab environments
console.log("AutoApply AI Copilot content script initialized on: " + window.location.href);

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "autofillForm") {
    try {
      const profile = message.profile;
      const url = window.location.href;

      if (url.includes("lever.co")) {
        fillLeverForm(profile);
      } else if (url.includes("greenhouse.io")) {
        fillGreenhouseForm(profile);
      }

      sendResponse({ status: "completed" });
    } catch (err) {
      console.error("Autofill script failed: ", err);
      sendResponse({ status: "error", message: err.message });
    }
    return true;
  }
});

function fillLeverForm(profile) {
  _safeFill("input[name='name']", profile.fullName);
  _safeFill("input[name='email']", profile.email);
  _safeFill("input[name='phone']", profile.phone);
  _safeFill("input[name='org']", ""); // Company if needed
  
  // Fill LinkedIn URL if present
  _safeFill("input[name='urls[LinkedIn]']", profile.linkedin);
}

function fillGreenhouseForm(profile) {
  const names = profile.fullName.split(" ");
  const firstName = names[0] || "";
  const lastName = names.slice(1).join(" ") || "Name";

  _safeFill("input#first_name", firstName);
  _safeFill("input#last_name", lastName);
  _safeFill("input#email", profile.email);
  _safeFill("input#phone", profile.phone);
  
  // Look for LinkedIn field under answers attributes
  const linkedinInput = document.querySelector("input[id*='linkedin'], input[name*='linkedin'], input[id*='job_application_answers']");
  if (linkedinInput && profile.linkedin) {
    linkedinInput.value = profile.linkedin;
    linkedinInput.dispatchEvent(new Event("input", { bubbles: true }));
  }
}

function _safeFill(selector, value) {
  if (!value) return;
  const element = document.querySelector(selector);
  if (element) {
    element.value = value;
    // Dispatch events so input state bindings (React/Vue/etc.) update
    element.dispatchEvent(new Event("input", { bubbles: true }));
    element.dispatchEvent(new Event("change", { bubbles: true }));
    console.log(`AutoFilled: ${selector} -> ${value}`);
  }
}
