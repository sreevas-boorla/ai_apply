const API_URL = "http://localhost:8000/api";

document.addEventListener("DOMContentLoaded", async () => {
  const loginSection = document.getElementById("login-section");
  const mainPanel = document.getElementById("main-panel");
  const btnLogin = document.getElementById("btn-login");
  const btnAutofill = document.getElementById("btn-autofill");
  const loginError = document.getElementById("login-error");
  const userGreeting = document.getElementById("user-greeting");
  const detectorText = document.getElementById("detector-text");
  const actionStatus = document.getElementById("action-status");

  // Check current session state
  chrome.storage.local.get(["authToken", "userName"], async (res) => {
    if (res.authToken) {
      showMainPanel(res.userName || "Developer");
      checkActiveTab();
    } else {
      showLoginSection();
    }
  });

  btnLogin.addEventListener("click", async () => {
    const email = document.getElementById("email").value;
    const password = document.getElementById("password").value;
    loginError.classList.add("hidden");

    if (!email || !password) {
      showError("Please enter email and password");
      return;
    }

    try {
      // Build form data parameters
      const params = new URLSearchParams();
      params.append("username", email);
      params.append("password", password);

      const response = await fetch(`${API_URL}/auth/token`, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: params
      });

      if (!response.ok) {
        throw new Error("Invalid email or password");
      }

      const data = await response.json();
      
      // Save details to storage
      chrome.storage.local.set({ 
        authToken: data.access_token,
        userName: email.split("@")[0]
      }, () => {
        showMainPanel(email.split("@")[0]);
        checkActiveTab();
      });

    } catch (err) {
      showError(err.message);
    }
  });

  btnAutofill.addEventListener("click", async () => {
    actionStatus.textContent = "Fetching your resume profile data...";
    
    chrome.storage.local.get(["authToken"], async (res) => {
      if (!res.authToken) {
        actionStatus.textContent = "Please login first.";
        return;
      }

      try {
        // Fetch profiles / primary resume from backend
        const response = await fetch(`${API_URL}/resumes`, {
          headers: { "Authorization": `Bearer ${res.authToken}` }
        });

        if (!response.ok) throw new Error("Could not retrieve resume details");
        
        const resumesList = await response.json();
        const primaryResume = resumesList.find(r => r.is_primary) || resumesList[0];

        if (!primaryResume) {
          actionStatus.textContent = "No resume profiles found on your account. Please upload one via AutoApply Web UI.";
          return;
        }

        // Fetch User Account Details for profiles autofilling
        const userResp = await fetch(`${API_URL}/auth/me`, {
          headers: { "Authorization": `Bearer ${res.authToken}` }
        });
        if (!userResp.ok) throw new Error("Could not load account profile");
        const userProfile = await userResp.json();

        // Dispatch fill details to Active Tab content script
        chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
          const activeTab = tabs[0];
          actionStatus.textContent = "Injecting autofill scripts...";
          
          chrome.tabs.sendMessage(activeTab.id, {
            action: "autofillForm",
            profile: {
              fullName: userProfile.full_name,
              email: userProfile.email,
              phone: userProfile.phone || "",
              linkedin: userProfile.linkedin_url || "",
              resumeText: primaryResume.raw_text,
              skills: primaryResume.skills || []
            }
          }, (reply) => {
            if (chrome.runtime.lastError) {
              actionStatus.textContent = "Failed communicating with page. Refresh and try again.";
            } else if (reply && reply.status === "completed") {
              actionStatus.textContent = "Form autofilled successfully!";
            } else {
              actionStatus.textContent = "Form filling error.";
            }
          });
        });

      } catch (err) {
        actionStatus.textContent = `Error: ${err.message}`;
      }
    });
  });

  function showLoginSection() {
    loginSection.classList.remove("hidden");
    mainPanel.classList.add("hidden");
  }

  function showMainPanel(name) {
    loginSection.classList.add("hidden");
    mainPanel.classList.remove("hidden");
    userGreeting.textContent = `Hi, ${name}`;
  }

  function showError(msg) {
    loginError.textContent = msg;
    loginError.classList.remove("hidden");
  }

  function checkActiveTab() {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length === 0) return;
      const url = tabs[0].url || "";
      
      const isLever = url.includes("lever.co");
      const isGreenhouse = url.includes("greenhouse.io");

      if (isLever) {
        detectorText.innerHTML = "Detected: <strong>Lever</strong> application page.";
        btnAutofill.classList.remove("hidden");
      } else if (isGreenhouse) {
        detectorText.innerHTML = "Detected: <strong>Greenhouse</strong> application page.";
        btnAutofill.classList.remove("hidden");
      } else {
        detectorText.textContent = "Open a supported job post (Lever/Greenhouse) to start autofilling.";
        btnAutofill.classList.add("hidden");
      }
    });
  }
});
