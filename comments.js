import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import {
  getFirestore, collection, addDoc, query, where, onSnapshot, serverTimestamp
} from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyCNFkFAym17XIRMJGgSzs_Y-gUh5ADnDhM",
    authDomain: "greekgods-e7744.firebaseapp.com",
    projectId: "greekgods-e7744",
    storageBucket: "greekgods-e7744.firebasestorage.app",
    messagingSenderId: "685185275711",
    appId: "1:685185275711:web:cdf10da48e10df0104658a",
    measurementId: "G-ETX6R1ZN6N"
  };

const COOLDOWN_MS = 30000;

const root = document.getElementById("comments-root");

if (root) {
  const page = root.dataset.page;
  const showGodField = root.dataset.godField === "true";

  root.innerHTML = `
    <form class="comment-form" id="commentForm">
      <input id="commentName" maxlength="40" placeholder="Your name" required>
      ${showGodField ? '<input id="commentGod" maxlength="40" placeholder="Which god? (optional)">' : ""}
      <textarea id="commentMessage" maxlength="500" placeholder="Write a comment..." required></textarea>
      <input class="honeypot" id="commentWebsite" tabindex="-1" autocomplete="off" aria-hidden="true">
      <button type="submit" class="btn-primary" id="commentSubmit">Post comment</button>
      <p class="comment-status" id="commentStatus"></p>
    </form>
    <div class="comment-list" id="commentList"><p class="comment-status">Loading comments...</p></div>
  `;

  const form = document.getElementById("commentForm");
  const list = document.getElementById("commentList");
  const status = document.getElementById("commentStatus");
  const submitBtn = document.getElementById("commentSubmit");
  const nameInput = document.getElementById("commentName");

  nameInput.value = localStorage.getItem("commenterName") || "";

  function setStatus(text, isError) {
    status.textContent = text;
    status.classList.toggle("error", Boolean(isError));
  }

  if (firebaseConfig.apiKey === "PASTE_HERE") {
    list.innerHTML = "";
    setStatus("Comments are not set up yet. Add your Firebase config in comments.js.", true);
    submitBtn.disabled = true;
  } else {
    const db = getFirestore(initializeApp(firebaseConfig));
    const commentsRef = collection(db, "comments");

    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      if (document.getElementById("commentWebsite").value) return;

      const last = Number(localStorage.getItem("lastCommentAt") || 0);
      const wait = COOLDOWN_MS - (Date.now() - last);
      if (wait > 0) {
        setStatus(`Please wait ${Math.ceil(wait / 1000)} seconds before posting again.`, true);
        return;
      }

      const name = nameInput.value.trim();
      const message = document.getElementById("commentMessage").value.trim();
      const godInput = document.getElementById("commentGod");
      const god = godInput ? godInput.value.trim() : "";
      if (!name || !message) return;

      submitBtn.disabled = true;
      setStatus("Posting...");

      try {
        await addDoc(commentsRef, { name, god, message, page, createdAt: serverTimestamp() });
        localStorage.setItem("commenterName", name);
        localStorage.setItem("lastCommentAt", String(Date.now()));
        document.getElementById("commentMessage").value = "";
        if (godInput) godInput.value = "";
        setStatus("Comment posted. Thank you!");
      } catch (err) {
        setStatus("Could not post your comment. Please try again.", true);
      } finally {
        submitBtn.disabled = false;
      }
    });

    onSnapshot(
      query(commentsRef, where("page", "==", page)),
      (snapshot) => {
        const comments = snapshot.docs
          .map((d) => d.data())
          .sort((a, b) => (b.createdAt?.toMillis() ?? Date.now()) - (a.createdAt?.toMillis() ?? Date.now()));

        list.innerHTML = "";

        if (comments.length === 0) {
          list.innerHTML = '<p class="comment-status">No comments yet. Be the first to write one.</p>';
          return;
        }

        comments.forEach((c) => {
          const item = document.createElement("article");
          item.className = "comment-item";

          const head = document.createElement("div");
          head.className = "comment-head";

          const who = document.createElement("strong");
          who.textContent = c.name;
          head.appendChild(who);

          if (c.god) {
            const on = document.createElement("span");
            on.textContent = " on ";
            const god = document.createElement("span");
            god.className = "comment-god";
            god.textContent = c.god;
            head.append(on, god);
          }

          if (c.createdAt) {
            const date = document.createElement("small");
            date.textContent = c.createdAt.toDate().toLocaleString();
            head.appendChild(date);
          }

          const text = document.createElement("p");
          text.className = "comment-text";
          text.textContent = c.message;

          item.append(head, text);
          list.appendChild(item);
        });
      },
      () => {
        list.innerHTML = '<p class="comment-status error">Could not load comments right now.</p>';
      }
    );
  }
}
