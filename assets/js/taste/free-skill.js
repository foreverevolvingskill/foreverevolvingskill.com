// "Free skill by email": one button that opens a small form: first name, email and an empty news box (taste.html, under the two buttons). Plain script.
// THE ADDRESS THE FORM POSTS TO, in one place. Paste the sign-up address of the email tool between the quotes.
// While it is empty, nothing is sent anywhere and the form says "Opens soon."
var FREE_SKILL_FORM = "https://app.kit.com/forms/10378376/subscriptions";   // Kit form "Free skill by email (website)", made 24 Dec 2026
// The name of the email field the tool expects. The tool picked on 24 Dec is Kit (kit.com): its forms take
// "email_address", and its address looks like https://app.kit.com/forms/<form id>/subscriptions (copy it from
// Kit's own Embed > HTML snippet; see newsletter\\EMAIL_TOOL_CHOICE.md).
var FREE_SKILL_FIELD = "email_address";
var FREE_SKILL_NEWS_FIELD = "tags[]", FREE_SKILL_NEWS_TAG = "27817710";   // Kit's tag "FES news": set only when the visitor ticks the box
var FREE_SKILL_NAME_FIELD = "fields[first_name]";   // Kit's own name for the first-name field

(function () {
  var boxes = document.querySelectorAll(".free-skill");
  for (var i = 0; i < boxes.length; i++) (function (box) {
    var open = box.querySelector(".free-open"), form = box.querySelector(".free-form"), note = box.querySelector(".free-note"), input = form.querySelector(".free-email"), nameIn = form.querySelector(".free-name"), news = form.querySelector(".free-news-box");
    open.addEventListener("click", function () {
      var show = form.hidden;
      form.hidden = !show; open.setAttribute("aria-expanded", String(show));
      if (show) nameIn.focus();
    });
    form.addEventListener("submit", function (e) {
      e.preventDefault();
      note.classList.remove("is-ok");
      var who = nameIn.value.replace(/\s+/g, " ").trim();
      if (!who) { note.textContent = "Please type your name."; nameIn.focus(); return; }
      if (!input.value || !input.checkValidity()) { note.textContent = "Please type your email address."; input.focus(); return; }
      if (!FREE_SKILL_FORM) { note.textContent = "Opens soon. Come back on launch day, January 7."; return; }
      var data = new URLSearchParams(); data.append(FREE_SKILL_NAME_FIELD, who); data.append(FREE_SKILL_FIELD, input.value.trim());
      if (news && news.checked && FREE_SKILL_NEWS_TAG) data.append(FREE_SKILL_NEWS_FIELD, FREE_SKILL_NEWS_TAG);
      note.textContent = "Sending...";
      fetch(FREE_SKILL_FORM, { method: "POST", mode: "no-cors", headers: { "Content-Type": "application/x-www-form-urlencoded" }, body: data.toString() })
        .then(function () { note.textContent = "Done. Check your inbox: one tap to confirm, and the free skill is yours. Not there in a minute? Look in Promotions or spam."; note.classList.add("is-ok"); input.value = ""; nameIn.value = ""; if (news) news.checked = false; })
        .catch(function () { note.textContent = "That did not go through. Please try again in a minute."; });
    });
  })(boxes[i]);
})();
