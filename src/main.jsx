import React from "react";
import ReactDOM from "react-dom/client";
import App from "./App.jsx";
import "../assets/css/main.css";

// Remove the pre-React static pages' data attributes if they linger in the DOM.
document.body.removeAttribute("data-page");
document.body.removeAttribute("data-auth");
document.body.classList.remove("no-scroll");

ReactDOM.createRoot(document.getElementById("root")).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
