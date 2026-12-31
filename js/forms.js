
document.addEventListener("DOMContentLoaded", () => {

  const forms = document.querySelectorAll("[data-lead-form]");

  const disposableDomains = [
    "mailinator.com",
    "tempmail.com",
    "10minutemail.com",
    "guerrillamail.com",
    "yopmail.com",
    "sharklasers.com",
    "trashmail.com"
  ];

  function validEmail(email) {

    const value = email.trim().toLowerCase();

    const emailPattern = /^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i;

    if (!emailPattern.test(value)) return false;

    const domain = value.split("@")[1];

    return !disposableDomains.includes(domain);

  }

  function validUKPhone(phone) {

    const raw = phone.trim();

    if (!/^[+0-9\s().-]+$/.test(raw)) {
      return false;
    }

    let digits = raw.replace(/\D/g, "");

    if (raw.startsWith("+44")) {
      digits = "0" + digits.substring(2);
    } else if (digits.startsWith("0044")) {
      digits = "0" + digits.substring(4);
    } else if (digits.startsWith("44")) {
      digits = "0" + digits.substring(2);
    }

    if (!/^0[1-9]\d{8,9}$/.test(digits)) {
      return false;
    }

    if (/^(\d)\1+$/.test(digits)) {
      return false;
    }

    if (/12345678|00000000|99999999/.test(digits)) {
      return false;
    }

    return true;

  }

  function containsInvalidPhone(message) {

    const internationalPattern = /(?:\+|00)\d[\d\s().-]{7,20}/g;

    const matches = message.match(internationalPattern) || [];

    return matches.some(number => {

      const cleaned = number.trim();

      return !cleaned.startsWith("+44") &&
             !cleaned.startsWith("0044");

    });

  }

  function updateStatus(form, message, type = "") {

    const status = form.querySelector(".form-status");

    if (!status) return;

    status.textContent = message;

    status.className = `form-status ${type}`;

  }

  // Display this confirmation only when the submission service returns success.
  let sweetAlertLoading;
  async function successPopup() {
    const title = "Thank you! We've received your enquiry.";
    const message = "Our team will be in touch with you soon to discuss how we can help.";
    if (!window.Swal?.fire && !sweetAlertLoading) {
      sweetAlertLoading = new Promise((resolve,reject) => {
        const script = document.createElement("script");
        script.src = "https://cdn.jsdelivr.net/npm/sweetalert2@11/dist/sweetalert2.all.min.js";
        script.async = true;
        script.onload = () => window.Swal?.fire ? resolve() : reject(Error("Library unavailable"));
        script.onerror = reject;
        document.head.appendChild(script);
      });
    }
    try {
      if (sweetAlertLoading) await sweetAlertLoading;
      await window.Swal.fire({
        title, text: message, icon: "success", confirmButtonText: "Close",
        confirmButtonColor: "#ba0d17", background: "#fff",
        color: "#090b0b", showCloseButton: true
      });
    } catch {
      window.alert(title + "\n\n" + message);
    }
  }

  // Parse the customer's address locally. Never open or fetch a submitted site.
  function websiteAddress(raw) {
    if (!raw || raw.length > 500 || /[\s\\<>]/.test(raw)) return null;
    try {
      const url = new URL(/^https?:\/\//i.test(raw) ? raw : "https://" + raw);
      if (!/^https?:$/.test(url.protocol) || url.username || url.password ||
          !/^(?:[a-z0-9](?:[a-z0-9-]*[a-z0-9])?\.)+[a-z]{2,}$/i.test(url.hostname)) return null;
      return url;
    } catch { return null; }
  }

  let lastSent = 0;
  forms.forEach(form => {
    let sending = false;

    const formStarted = Date.now();

    const pageField = form.querySelector('[name="page_url"]');

    if (pageField) {
      pageField.value = window.location.href;
    }

    form.addEventListener("submit", async event => {

      event.preventDefault();
      if (sending) return;

      updateStatus(form, "");
      if (!form.reportValidity()) return;

      const formData = new FormData(form);

      const name = String(formData.get("name") || "").trim();
      const email = String(formData.get("email") || "").trim();
      const phone = String(formData.get("phone") || "").trim();
      const message = String(formData.get("message") || "").trim();
      const botcheck = String(formData.get("botcheck") || "").trim();

      if (botcheck) {
        updateStatus(form, "Unable to submit your enquiry.", "error");
        return;
      }

      if (Date.now() - formStarted < 1800) {
        updateStatus(form, "Please check the form and try again.", "error");
        return;
      }

      if (name.length < 2 || name.length > 80) {
        updateStatus(form, "Please enter your full name.", "error");
        return;
      }

      if (/https?:\/\/|www\./i.test(name)) {
        updateStatus(form, "Please enter a valid name.", "error");
        return;
      }

      if (!validEmail(email)) {
        updateStatus(form, "Please enter a valid email address.", "error");
        return;
      }

      if (phone && !validUKPhone(phone)) {
        updateStatus(form, "Please enter a valid UK phone number.", "error");
        return;
      }

      const site = String(formData.get("current_site") || "").trim();
      const website = websiteAddress(site);
      if (site && !website) {
        updateStatus(form, "Check your website address, for example example.co.uk.", "error");
        form.elements.current_site.focus();
        return;
      }
      if (website) formData.set("current_site", website.href);

      const messageField = form.querySelector('[name="message"]');

      if (messageField) {

        if (message.length < 10 || message.length > 2000) {
          updateStatus(form, "Please provide your project details.", "error");
          return;
        }

        const links = message.match(/(?:https?:\/\/|www\.)[^\s<>]*/gi) || [];
        const embedded = links.length ? websiteAddress(links[0].replace(/[.,;!?)]+$/, "")) : null;
        const details = links.length ? message.replace(links[0], "").trim() : message;
        if (links.length > 1 || (links.length && !embedded) ||
            (embedded && website && embedded.hostname.replace(/^www\./, "") !== website.hostname.replace(/^www\./, ""))) {
          updateStatus(form, "Please include just one website address for your project.", "error");
          return;
        }
        if (links.length && details.length < 5) {
          updateStatus(form, "Please add a few words about what you want to change.", "error");
          return;
        }
        if (containsInvalidPhone(details)) {
          updateStatus(form, "Please only include UK phone numbers.", "error");
          return;
        }

      }

      let lastSubmission = lastSent;
      try {
        lastSubmission = Math.max(lastSent, Number(localStorage.getItem("cduk_last_submission")) || 0);
      } catch { /* Fall back to the in-memory limit when storage is disabled. */ }

      if (Date.now() - lastSubmission < 30000) {
        updateStatus(form, "Please wait before submitting another enquiry.", "error");
        return;
      }

      const button = form.querySelector('[type="submit"]');

      sending = true;
      const originalText = button?.textContent;

      if (button) {
        button.disabled = true;
        button.textContent = "Sending...";
      }

      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 20000);
      try {

        const response = await fetch(form.action, {
          signal: controller.signal,
          method: "POST",
          body: formData,
          headers: {
            Accept: "application/json"
          }
        });

        const result = await response.json();

        if (!response.ok || result.success !== true) {
          throw new Error("Submission failed");
        }

        lastSent = Date.now();
        try { localStorage.setItem("cduk_last_submission", String(lastSent)); } catch {}
        form.reset();
        if (pageField) pageField.value = window.location.href;
        try {
          if (localStorage.getItem("cduk_cookie_consent") === "accepted" && typeof window.gtag === "function") {
            window.gtag("event", "generate_lead", {form_name: form.querySelector('[name="name"]').id});
          }
        } catch { /* Optional measurement cannot change the delivery result. */ }

        updateStatus(
          form,
          "Thank you. Your enquiry has been sent successfully.",
          "success"
        );

        await successPopup();

      } catch (error) {

        updateStatus(
          form,
          "We couldn't send your enquiry. Please email jesse@cleandesignuk.com.",
          "error"
        );

      } finally {
        clearTimeout(timeout);
        sending = false;

        if (button) {
          button.disabled = false;
          button.textContent = originalText;
        }

      }

    });

  });

});
