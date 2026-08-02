import React from "react"
import ReactDOM from "react-dom/client"
import App from "./App"
import "./index.css"

// Bootstrap React application into the HTML DOM root element
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
)
