import {Amplify} from "aws-amplify";
import outputs from "./amplify_outputs.json";

Amplify.configure(outputs);

//==========Header==========//
const header = document.querySelector('header');

window.addEventListener('scroll', () => {
    if (window.scrollY > 0.55) {
        header.classList.add('scrolled');

    }
    else { header.classList.remove('scrolled') };
})

//=============Countdown==============//
const weddingDate = new Date("2026-12-12T14:00:00+02:00");

const Countdown = document.querySelector("#counter");
const daysElement = document.querySelector("#days");
const hoursElement = document.querySelector("#hours");
const minutesElement = document.querySelector("#minutes");
const secondsElement = document.querySelector("#seconds");

function updateCountdown() {
    const timeRemaining = weddingDate.getTime() - Date.now();

    if (timeRemaining <= 0) {
        Countdown.innerHTML = "<h2>Today is the Day!</h2>";
        clearInterval(CountdownInterval);
        return
    }

    const days = Math.floor(timeRemaining / (1000 * 60 * 60* 24));
    const hours = Math.floor((timeRemaining / (1000 * 60 * 60)) % 24);
    const minutes = Math.floor((timeRemaining / (1000 * 60)) % 60);
    const seconds = Math.floor((timeRemaining / 1000) % 60);

    daysElement.textContent = days;
    hoursElement.textContent = String(hours).padStart(2, "0");
    minutesElement.textContent = String(minutes).padStart(2, "0");
    secondsElement.textContent = String(seconds).padStart(2, "0");
}

const CountdownInterval = setInterval(updateCountdown, 1000);

updateCountdown();

//=============RSVP steps==============//
const rsvpButton = document.querySelector("#rsvpButton");
const rsvpSection = document.querySelector("#RSVP");
const rsvpModal = document.querySelector("#rsvpModal");
const rsvpCloseButton = document.querySelector("#rsvpClose");
const rsvpForm = document.querySelector("#rsvpForm");
const attendanceStep = document.querySelector("#rsvp-attendance");
const partySizeStep = document.querySelector("#rsvp-party-size");
const attendanceNextButton = attendanceStep.querySelector(".next");
const confirmRsvpButton = document.querySelector("#Confirm");

function openRsvpModal() {
    attendanceStep.classList.remove("hidden");
    partySizeStep.classList.add("hidden");
    rsvpModal.classList.remove("hidden");
    document.body.classList.add("modal-open");
    rsvpCloseButton.focus();
}

function closeRsvpModal() {
    rsvpModal.classList.add("hidden");
    document.body.classList.remove("modal-open");
    rsvpButton.focus();
}

rsvpButton.addEventListener("click", openRsvpModal);
rsvpCloseButton.addEventListener("click", closeRsvpModal);

rsvpModal.addEventListener("click", (event) => {
    if (event.target === rsvpModal) {
        closeRsvpModal();
    }
});

document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && !rsvpModal.classList.contains("hidden")) {
        closeRsvpModal();
    }
});

attendanceNextButton.addEventListener("click", (event) => {
    event.preventDefault();
    attendanceStep.classList.add("hidden");
    partySizeStep.classList.remove("hidden");
});

confirmRsvpButton.addEventListener("click", (event) => {
    event.preventDefault();
    document.body.classList.remove("modal-open");
    rsvpSection.innerHTML = `
        <div class="rsvp-confirmation">
            <p class="rsvp-thanks">Thank you for replying</p>
            <h2>We can’t wait to celebrate with you.</h2>
            <p>Your response has been noted with love.</p>
        </div>
    `;
});
