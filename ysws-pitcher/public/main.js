
const welcome = document.getElementById("welcome");
const office = document.getElementById("office");
const officeTitle = document.querySelector(".office-title");
const form = document.getElementById("ideaForm");
const cat = document.getElementById("cat");
const description = document.getElementById("description");
const wordCount = document.getElementById("wordCount");
const pitchForm = document.getElementById("pitchForm");

// Backend endpoint
const API_URL = "/submit-idea";

// Count words
function countWords(text) {
    return text.trim().split(/\s+/).filter(word => word.length > 0).length;
}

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

// Prevent pasting into the description
description.addEventListener("paste", (e) => {
    e.preventDefault();
    alert("Please use your own creativity and write your idea. Don't paste!");
});

// Prevent dropping copied text into the description
description.addEventListener("drop", (e) => {
    e.preventDefault();
    alert("Please use your own creativity and write your idea. Don't paste!");
});

// Prevent cutting and copying from the description (optional)
description.addEventListener("copy", (e) => {
    e.preventDefault();
});

description.addEventListener("cut", (e) => {
    e.preventDefault();
});

// 100 word limit counter
description.addEventListener("input", () => {
    const words = countWords(description.value);
    wordCount.textContent = `${words} / 100 words`;
});

// Submit the idea to the backend
pitchForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    const ysws = document.getElementById("ysws").value.trim();
    const hook = document.getElementById("hook").value.trim();
    const descriptionText = description.value.trim();
    const link = document.getElementById("link").value.trim();

    const words = countWords(descriptionText);

    // Check the word limit
    if (words > 100) {
        alert("Description must be maximum 100 words.");
        description.focus();
        return;
    }

    // Check required fields
    if (!ysws || !hook || !descriptionText) {
        alert("Please fill in all required fields.");
        return;
    }

    // Prevent multiple submissions
    const submitButton = pitchForm.querySelector('[type="submit"]');
    submitButton.disabled = true;
    submitButton.textContent = "Submitting...";

    try {
        const response = await fetch(API_URL, {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({
                ysws,
                hook,
                description: descriptionText,
                link
            })
        });

        const result = await response.json();

        if (!response.ok) {
            throw new Error(
                result.message || result.error || "Something went wrong."
            );
        }

        alert(result.message || "Your idea has been submitted successfully!");

        pitchForm.reset();
        wordCount.textContent = "0 / 100 words";

    } catch (error) {
        console.error("Submission error:", error);
        alert(error.message || "Couldn't submit your idea. Please try again.");
    } finally {
        submitButton.disabled = false;
        submitButton.textContent = "Submit";
    }
});
