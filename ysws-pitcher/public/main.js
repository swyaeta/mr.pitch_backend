
const welcome = document.getElementById("welcome");
const office = document.getElementById("office");
const officeTitle = document.querySelector(".office-title");
const form = document.getElementById("ideaForm");
const cat = document.getElementById("cat");
const description = document.getElementById("description");
const wordCount = document.getElementById("wordCount");
const pitchForm = document.getElementById("pitchForm");

// Show the office after the welcome animation
setTimeout(() => {
    welcome.style.display = "none";
    office.style.display = "block";
    officeTitle.style.display = "block";
    form.style.display = "block";
    cat.style.display = "block";
}, 2500);

// Click the office cat
cat.addEventListener("click", () => {
    cat.style.opacity = "0";
    cat.style.pointerEvents = "none";

    setTimeout(() => {
        cat.style.opacity = "1";
        cat.style.pointerEvents = "auto";
    }, 5000);
});

// 150 character limit
description.addEventListener("input", () => {
    wordCount.textContent = `${description.value.length} / 150 characters`;
});

// Check before submitting
pitchForm.addEventListener("submit", (e) => {
    if (description.value.length > 150) {
        e.preventDefault();
        alert("Description must be 150 characters or less.");
        description.focus();
    }
});
