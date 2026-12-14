
// ==========================================
// CYBERSMITH AI - CHATBOT
// Gemini API + Saved Chat History
// ==========================================


// 1. CONFIGURATION
const API_KEY = prompt("Enter your Gemini API key:");

const MODEL = "gemini-3.5-flash-lite";

const API_URL = `https://generativelanguage.googleapis.com/v1beta/models/${MODEL}:generateContent`;

const STORAGE_KEY = "cybersmith_chats";
const ACTIVE_CHAT_KEY = "cybersmith_active_chat";


// 2. GET HTML ELEMENTS
const chatForm = document.getElementById("chatForm");
const messageInput = document.getElementById("messageInput");
const chatMessages = document.getElementById("chatMessages");
const loading = document.getElementById("loading");
const sendBtn = document.getElementById("sendBtn");

const clearChatBtn = document.getElementById("clearChatBtn");
const newChatBtn = document.getElementById("newChatBtn");
const chatHistory = document.getElementById("chatHistory");


// 3. APPLICATION DATA
let chats = loadChats();

let activeChatId = localStorage.getItem(ACTIVE_CHAT_KEY);

let isLoading = false;


// 4. GENERATE UNIQUE CHAT ID
function generateId() {
    return Date.now().toString() +
        Math.random().toString(36).substring(2, 9);
}


// 5. LOAD SAVED CHATS
function loadChats() {

    try {
        const savedChats = localStorage.getItem(STORAGE_KEY);

        if (!savedChats) {
            return [];
        }

        const parsedChats = JSON.parse(savedChats);

        return Array.isArray(parsedChats) ? parsedChats : [];

    } catch (error) {

        console.error("Could not load chats:", error);

        return [];
    }
}


// 6. SAVE CHATS
function saveChats() {

    try {

        localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify(chats)
        );

        localStorage.setItem(
            ACTIVE_CHAT_KEY,
            activeChatId || ""
        );

    } catch (error) {

        console.error("Could not save chats:", error);

        alert("Your browser could not save the chat history. Check your available storage.");
    }
}


// 7. CREATE A NEW CHAT
function createNewChat() {

    const newChat = {
        id: generateId(),
        title: "New chat",
        messages: [],
        updatedAt: Date.now()
    };

    chats.unshift(newChat);

    activeChatId = newChat.id;

    saveChats();

    renderChatHistory();

    showWelcomeScreen();
}


// 8. GET THE CURRENT CHAT
function getActiveChat() {

    return chats.find(chat => chat.id === activeChatId);
}


// 9. SHOW WELCOME SCREEN
function showWelcomeScreen() {

    chatMessages.innerHTML = `
        <div class="welcome">
            <h2>Welcome to CyberSmith AI</h2>
            <p>How can I help you today?</p>
        </div>
    `;
}


// 10. DISPLAY A MESSAGE
function displayMessage(text, sender) {

    const message = document.createElement("div");

    message.className = `message ${sender}`;

    const messageText = document.createElement("p");

    messageText.textContent = text;

    message.appendChild(messageText);

    chatMessages.appendChild(message);

    chatMessages.scrollTop = chatMessages.scrollHeight;
}


// 11. DISPLAY ALL MESSAGES IN A CHAT
function displayChatMessages(chat) {

    chatMessages.innerHTML = "";

    if (!chat || chat.messages.length === 0) {

        showWelcomeScreen();

        return;
    }

    chat.messages.forEach(message => {

        displayMessage(
            message.text,
            message.role === "user" ? "user" : "assistant"
        );

    });
}


// 12. RENDER SIDEBAR CHAT HISTORY
function renderChatHistory() {

    chatHistory.innerHTML = "";

    chats.forEach(chat => {

        const chatItem = document.createElement("div");

        chatItem.className = "history-item";

        if (chat.id === activeChatId) {
            chatItem.classList.add("active");
        }

        // Open chat button
        const openButton = document.createElement("button");

        openButton.type = "button";
        openButton.className = "history-open";
        openButton.textContent = chat.title;

        openButton.addEventListener("click", () => {
            openChat(chat.id);
        });


        // Delete chat button
        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.className = "history-delete";
        deleteButton.textContent = "×";
        deleteButton.title = "Delete chat";

        deleteButton.addEventListener("click", (event) => {

            event.stopPropagation();

            deleteChat(chat.id);

        });


        chatItem.appendChild(openButton);
        chatItem.appendChild(deleteButton);

        chatHistory.appendChild(chatItem);

    });
}


// 13. OPEN AN OLD CHAT
function openChat(chatId) {

    const selectedChat = chats.find(
        chat => chat.id === chatId
    );

    if (!selectedChat) {
        return;
    }

    activeChatId = chatId;

    saveChats();

    renderChatHistory();

    displayChatMessages(selectedChat);
}


// 14. DELETE AN INDIVIDUAL CHAT
function deleteChat(chatId) {

    const confirmDelete = confirm(
        "Are you sure you want to delete this conversation?"
    );

    if (!confirmDelete) {
        return;
    }

    chats = chats.filter(chat => chat.id !== chatId);

    if (activeChatId === chatId) {

        activeChatId = null;

        if (chats.length > 0) {

            activeChatId = chats[0].id;

        } else {

            createNewChat();

            return;
        }
    }

    saveChats();

    renderChatHistory();

    displayChatMessages(getActiveChat());
}


// 15. RENAME CHAT AUTOMATICALLY
function updateChatTitle(chat) {

    if (chat.messages.length === 1) {

        const firstMessage = chat.messages[0].text;

        chat.title = firstMessage.length > 28
            ? firstMessage.substring(0, 28) + "..."
            : firstMessage;
    }
}


// 16. ASK GEMINI
async function askGemini(chat) {

    if (!API_KEY || !API_KEY.trim()) {

        throw new Error("No API key entered. Reload the page and enter your Gemini API key.");

    }

    const contents = chat.messages.map(message => ({

        role: message.role,

        parts: [
            {
                text: message.text
            }
        ]

    }));


    const response = await fetch(API_URL, {

        method: "POST",

        headers: {
            "Content-Type": "application/json",
            "x-goog-api-key": API_KEY
        },

        body: JSON.stringify({

            contents: contents,

            generationConfig: {
                maxOutputTokens: 700
            }

        })

    });


    const data = await response.json();


    if (!response.ok) {

        throw new Error(
            data.error?.message || "Gemini could not process your request."
        );

    }


    const answer =
        data.candidates?.[0]?.content?.parts
            ?.map(part => part.text || "")
            .join("")
            .trim();


    if (!answer) {

        throw new Error("Gemini returned an empty response.");

    }

    return answer;
}


// 17. SEND MESSAGE
async function sendMessage() {

    const userText = messageInput.value.trim();

    if (!userText || isLoading) {
        return;
    }


    let chat = getActiveChat();

    if (!chat) {

        createNewChat();

        chat = getActiveChat();

    }


    // Save user message
    const userMessage = {
        role: "user",
        text: userText
    };

    chat.messages.push(userMessage);

    updateChatTitle(chat);

    chat.updatedAt = Date.now();

    saveChats();

    renderChatHistory();


    // Display user message
    displayMessage(userText, "user");

    messageInput.value = "";


    // Start loading
    isLoading = true;

    sendBtn.disabled = true;

    loading.classList.remove("hidden");


    try {

        const answer = await askGemini(chat);


        // Save Gemini response
        chat.messages.push({

            role: "model",

            text: answer

        });


        chat.updatedAt = Date.now();

        saveChats();


        // Display Gemini response
        displayMessage(answer, "assistant");


    } catch (error) {

        console.error("Gemini error:", error);

        displayMessage(
            "Sorry, something went wrong: " + error.message,
            "assistant"
        );

    } finally {

        isLoading = false;

        sendBtn.disabled = false;

        loading.classList.add("hidden");

        messageInput.focus();

    }
}


// 18. FORM SUBMISSION
chatForm.addEventListener("submit", function(event) {

    event.preventDefault();

    sendMessage();

});


// 19. NEW CHAT BUTTON
newChatBtn.addEventListener("click", function() {

    createNewChat();

});


// 20. CLEAR CURRENT CHAT
clearChatBtn.addEventListener("click", function() {

    const chat = getActiveChat();

    if (!chat) {
        return;
    }

    const confirmClear = confirm(
        "Are you sure you want to clear this conversation?"
    );

    if (!confirmClear) {
        return;
    }

    chat.messages = [];

    chat.title = "New chat";

    chat.updatedAt = Date.now();

    saveChats();

    renderChatHistory();

    showWelcomeScreen();

});


// 21. ENTER KEY TO SEND
messageInput.addEventListener("keydown", function(event) {

    if (event.key === "Enter" && !event.shiftKey) {

        event.preventDefault();

        sendMessage();

    }

});


// 22. START APPLICATION
function initializeApp() {

    if (chats.length === 0) {

        createNewChat();

        return;
    }


    const savedActiveChat = chats.find(
        chat => chat.id === activeChatId
    );


    if (!savedActiveChat) {

        activeChatId = chats[0].id;

    }


    saveChats();

    renderChatHistory();

    displayChatMessages(getActiveChat());

}


// Start CyberSmith AI
initializeApp();