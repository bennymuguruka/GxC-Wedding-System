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
